import { describe, expect, it } from "vitest";
import { redact } from "./logger.js";

describe("redact", () => {
  it("redacts sensitive keys and nested values", () => {
    const output = redact({
      cookie: "rbac_session=abc",
      authorization: "Bearer token",
      clientSecret: "super-secret",
      code: "auth-code",
      nested: { accessToken: "token-value", safe: "visible" },
      list: [{ idToken: "id-token" }],
    }) as Record<string, unknown>;
    expect(output.cookie).toBe("[REDACTED]");
    expect(output.authorization).toBe("[REDACTED]");
    expect(output.clientSecret).toBe("[REDACTED]");
    expect(output.code).toBe("[REDACTED]");

    const nested = output.nested as Record<string, unknown>;
    expect(nested.accessToken).toBe("[REDACTED]");
    expect(nested.safe).toBe("visible");
  });

  it("redacts codes and bearer tokens inside strings", () => {
    expect(redact("https://app/callback?code=abc123&state=xyz")).toBe(
      "https://app/callback?code=[REDACTED]&state=[REDACTED]",
    );
    expect(redact("Authorization: Bearer abc.def.ghi")).toBe(
      "Authorization: Bearer [REDACTED]",
    );
  });

  it("keeps error messages useful while redacting secrets", () => {
    const output = redact(new Error("token=secret-value")) as Record<string, unknown>;
    expect(output.message).toBe("token=[REDACTED]");
    expect(output.name).toBe("Error");
  });
});
