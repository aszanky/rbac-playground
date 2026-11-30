import { createRemoteJWKSet, jwtVerify } from "jose";
import type { RemoteJWKSet } from "jose";
import type { AppConfig } from "../config.js";
import type {
  OidcExchangeInput,
  OidcIdentity,
  OidcMetadata,
  OidcProvider,
} from "./oidc-types.js";

interface TokenResponse {
  id_token?: string;
  access_token?: string;
}

function claimString(claims: Record<string, unknown>, key: string): string | undefined {
  const value = claims[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

export function createOidcProvider(config: AppConfig): OidcProvider {
  let metadataPromise: Promise<OidcMetadata> | null = null;
  let jwks: RemoteJWKSet | null = null;

  async function discovery(): Promise<OidcMetadata> {
    if (!metadataPromise) {
      metadataPromise = (async () => {
        const url = config.casdoorUrl + "/.well-known/openid-configuration";
        const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
        if (!response.ok) {
          throw new Error("OIDC discovery failed with status " + response.status);
        }
        const metadata = (await response.json()) as Partial<OidcMetadata>;
        if (
          !metadata.issuer ||
          !metadata.authorization_endpoint ||
          !metadata.token_endpoint ||
          !metadata.jwks_uri
        ) {
          throw new Error("OIDC discovery response is missing required endpoints");
        }
        return metadata as OidcMetadata;
      })().catch((error: unknown) => {
        metadataPromise = null;
        throw error;
      });
    }
    return metadataPromise;
  }

  function getJwks(metadata: OidcMetadata) {
    if (!jwks) {
      jwks = createRemoteJWKSet(new URL(metadata.jwks_uri));
    }
    return jwks;
  }

  async function identityFromClaims(
    claims: Record<string, unknown>,
    accessToken: string | undefined,
    metadata: OidcMetadata,
  ): Promise<OidcIdentity> {
    const sub = claimString(claims, "sub");
    if (!sub) {
      throw new Error("ID token is missing a subject");
    }

    let email =
      claimString(claims, "email") ??
      (claimString(claims, "preferred_username")?.includes("@")
        ? claimString(claims, "preferred_username")
        : undefined);
    let name = claimString(claims, "name") ?? claimString(claims, "preferred_username");
    let picture = claimString(claims, "picture");

    if (!email && accessToken && metadata.userinfo_endpoint) {
      const response = await fetch(metadata.userinfo_endpoint, {
        headers: { authorization: "Bearer " + accessToken, accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) {
        const info = (await response.json()) as Record<string, unknown>;
        email = claimString(info, "email") ?? claimString(info, "preferred_username");
        name = name ?? claimString(info, "name");
        picture = picture ?? claimString(info, "picture");
      }
    }

    return { sub, email, name, picture };
  }

  return {
    async authorizationUrl(input) {
      const metadata = await discovery();
      const url = new URL(metadata.authorization_endpoint);
      url.searchParams.set("client_id", config.casdoorClientId);
      url.searchParams.set("redirect_uri", input.redirectUri);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("scope", "openid profile email");
      url.searchParams.set("state", input.state);
      url.searchParams.set("nonce", input.nonce);
      url.searchParams.set("code_challenge", input.codeChallenge);
      url.searchParams.set("code_challenge_method", "S256");
      return url.toString();
    },

    async exchangeCode(input: OidcExchangeInput) {
      const metadata = await discovery();
      const body = new URLSearchParams({
        grant_type: "authorization_code",
        code: input.code,
        redirect_uri: input.redirectUri,
        code_verifier: input.codeVerifier,
      });
      const headers: Record<string, string> = {
        accept: "application/json",
        "content-type": "application/x-www-form-urlencoded",
      };
      const methods = metadata.token_endpoint_auth_methods_supported ?? ["client_secret_basic"];
      if (!methods.includes("client_secret_basic") && methods.includes("client_secret_post")) {
        body.set("client_id", config.casdoorClientId);
        body.set("client_secret", config.casdoorClientSecret);
      } else {
        headers.authorization =
          "Basic " +
          Buffer.from(config.casdoorClientId + ":" + config.casdoorClientSecret).toString(
            "base64",
          );
      }

      const response = await fetch(metadata.token_endpoint, {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        throw new Error("Token exchange failed with status " + response.status);
      }
      const tokens = (await response.json()) as TokenResponse;
      if (!tokens.id_token) {
        throw new Error("Token response is missing an ID token");
      }

      const { payload } = await jwtVerify(tokens.id_token, getJwks(metadata), {
        issuer: metadata.issuer,
        audience: config.casdoorClientId,
        clockTolerance: 60,
      });
      const claims = payload as Record<string, unknown>;
      if (claims.nonce !== input.nonce) {
        throw new Error("ID token nonce does not match");
      }

      return identityFromClaims(claims, tokens.access_token, metadata);
    },
  };
}
