import { z } from "zod";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export interface AppConfig {
  casdoorUrl: string;
  casdoorClientId: string;
  casdoorClientSecret: string;
  appBaseUrl: string;
  appOrigin: string;
  isHttps: boolean;
  sessionSecret: string;
  bootstrapAdminEmails: string[];
  port: number;
  databasePath: string;
  sessionTtlHours: number;
}

const REQUIRED = [
  "CASDOOR_URL",
  "CASDOOR_CLIENT_ID",
  "CASDOOR_CLIENT_SECRET",
  "APP_BASE_URL",
  "SESSION_SECRET",
] as const;

function normalizeBaseUrl(value: string, name: string, errors: string[]): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      errors.push(`${name} must use http or https`);
      return null;
    }
    if (url.search || url.hash) {
      errors.push(`${name} must not include a query string or fragment`);
      return null;
    }
    if (url.pathname.replace(/\/+$/, "") !== "") {
      errors.push(`${name} must not include a path`);
      return null;
    }
    return url.origin;
  } catch {
    errors.push(`${name} must be a valid absolute URL`);
    return null;
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const missing = REQUIRED.filter((key) => !env[key]?.trim());
  if (missing.length > 0) {
    throw new ConfigError(`Missing required environment variables: ${missing.join(", ")}`);
  }

  const errors: string[] = [];
  const casdoorUrl = normalizeBaseUrl(env.CASDOOR_URL!, "CASDOOR_URL", errors);
  const appBaseUrl = normalizeBaseUrl(env.APP_BASE_URL!, "APP_BASE_URL", errors);

  const clientId = env.CASDOOR_CLIENT_ID!.trim();
  const clientSecret = env.CASDOOR_CLIENT_SECRET!.trim();
  const sessionSecret = env.SESSION_SECRET!.trim();

  if (sessionSecret.length < 32) {
    errors.push("SESSION_SECRET must be at least 32 characters");
  }

  const port = z.coerce.number().int().min(1).max(65535).safeParse(env.PORT ?? "3000");
  if (!port.success) {
    errors.push("PORT must be an integer between 1 and 65535");
  }

  const sessionTtl = z.coerce
    .number()
    .int()
    .min(1)
    .max(24 * 365)
    .safeParse(env.SESSION_TTL_HOURS ?? "168");
  if (!sessionTtl.success) {
    errors.push("SESSION_TTL_HOURS must be an integer between 1 and 8760");
  }

  if (errors.length > 0) {
    throw new ConfigError(`Invalid configuration: ${errors.join("; ")}`);
  }

  const normalizedAppUrl = appBaseUrl!;
  const bootstrapAdminEmails = (env.BOOTSTRAP_ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  return {
    casdoorUrl: casdoorUrl!,
    casdoorClientId: clientId,
    casdoorClientSecret: clientSecret,
    appBaseUrl: normalizedAppUrl,
    appOrigin: new URL(normalizedAppUrl).origin,
    isHttps: normalizedAppUrl.startsWith("https://"),
    sessionSecret,
    bootstrapAdminEmails: [...new Set(bootstrapAdminEmails)],
    port: port.success ? port.data : 3000,
    databasePath: (env.DATABASE_PATH ?? "./data/app.db").trim() || "./data/app.db",
    sessionTtlHours: sessionTtl.success ? sessionTtl.data : 168,
  };
}
