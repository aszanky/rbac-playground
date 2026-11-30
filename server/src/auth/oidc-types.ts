export interface OidcIdentity {
  sub: string;
  email?: string;
  name?: string;
  picture?: string;
}

export interface OidcAuthorizationInput {
  state: string;
  nonce: string;
  codeChallenge: string;
  redirectUri: string;
}

export interface OidcExchangeInput {
  code: string;
  codeVerifier: string;
  nonce: string;
  redirectUri: string;
}

export interface OidcProvider {
  authorizationUrl(input: OidcAuthorizationInput): Promise<string>;
  exchangeCode(input: OidcExchangeInput): Promise<OidcIdentity>;
}

export interface OidcMetadata {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  userinfo_endpoint?: string;
  token_endpoint_auth_methods_supported?: string[];
}
