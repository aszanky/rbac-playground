import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "./config.js";
import { BASE_ENV } from "./test/helpers.js";

describe("loadConfig", () => {
  it("normalizes URLs and bootstrap emails", () => {
    const config = loadConfig({
      ...BASE_ENV,
      APP_BASE_URL: "https://rbac.example.com/",
      BOOTSTRAP_ADMIN_EMAILS: " First@Example.com, second@example.com, ",
    });
    expect(config.appBaseUrl).toBe("https://rbac.example.com");
    expect(config.appOrigin).toBe("https://rbac.example.com");
    expect(config.isHttps).toBe(true);
    expect(config.bootstrapAdminEmails).toEqual(["first@example.com", "second@example.com"]);
  });

  it("reports every missing required variable by name", () => {
    for (const key of [
      "CASDOOR_URL",
      "CASDOOR_CLIENT_ID",
      "CASDOOR_CLIENT_SECRET",
      "APP_BASE_URL",
      "SESSION_SECRET",
    ]) {
      const env = { ...BASE_ENV };
      delete env[key];
      expect(() => loadConfig(env)).toThrow(key);
    }
  });

  it("rejects invalid values without echoing secrets", () => {
    const shortSecret = "too-short-secret";
    const cases: Array<[NodeJS.ProcessEnv, string]> = [
      [{ ...BASE_ENV, CASDOOR_URL: "not a url" }, "CASDOOR_URL"],
      [{ ...BASE_ENV, APP_BASE_URL: "http://localhost:3000/app" }, "APP_BASE_URL"],
      [{ ...BASE_ENV, SESSION_SECRET: shortSecret }, "SESSION_SECRET"],
      [{ ...BASE_ENV, PORT: "abc" }, "PORT"],
      [{ ...BASE_ENV, APP_BASE_URL: "ftp://example.com" }, "APP_BASE_URL"],
    ];
    for (const [env, expected] of cases) {
      try {
        loadConfig(env);
        throw new Error("Expected configuration to fail");
      } catch (error) {
        expect(error).toBeInstanceOf(ConfigError);
        const message = error instanceof Error ? error.message : String(error);
        expect(message).toContain(expected);
        expect(message).not.toContain(shortSecret);
        expect(message).not.toContain(BASE_ENV.CASDOOR_CLIENT_SECRET!);
      }
    }
  });

  it("applies defaults", () => {
    const env = { ...BASE_ENV };
    delete env.PORT;
    delete env.SESSION_TTL_HOURS;
    delete env.DATABASE_PATH;
    const config = loadConfig(env);
    expect(config.port).toBe(3000);
    expect(config.sessionTtlHours).toBe(168);
    expect(config.databasePath).toBe("./data/app.db");
  });
});
