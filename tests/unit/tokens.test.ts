import { describe, expect, it } from "vitest";
import {
  extractBearerToken,
  generateApiToken,
  hashToken,
  verifyTokenHash,
} from "@/lib/tokens";

describe("API tokens module", () => {
  it("generates vk_ token with 32 random bytes base64url, 8-char prefix, and 64-char sha256 hex hash", () => {
    const generated = generateApiToken();

    expect(generated.plaintext.startsWith("vk_")).toBe(true);
    // 32 random bytes in base64url = 43 chars + "vk_" (3 chars) = 46 chars
    expect(generated.plaintext).toHaveLength(46);
    expect(generated.prefix).toBe(generated.plaintext.slice(0, 8));
    expect(generated.prefix).toHaveLength(8);
    expect(generated.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(generated.tokenHash).toBe(hashToken(generated.plaintext));
    expect(generated.tokenHash).not.toBe(generated.plaintext);
  });

  it("generates distinct tokens on consecutive calls", () => {
    const a = generateApiToken();
    const b = generateApiToken();
    expect(a.plaintext).not.toBe(b.plaintext);
    expect(a.tokenHash).not.toBe(b.tokenHash);
  });

  it("verifies token hash with constant-time comparison", () => {
    const { plaintext, tokenHash } = generateApiToken();
    expect(verifyTokenHash(plaintext, tokenHash)).toBe(true);
    expect(verifyTokenHash(`${plaintext}x`, tokenHash)).toBe(false);
    expect(verifyTokenHash("vk_wrongtoken", tokenHash)).toBe(false);
    expect(verifyTokenHash(plaintext, "not-a-valid-hex-hash")).toBe(false);
  });

  it("extracts Bearer vk_ token from Authorization header", () => {
    expect(extractBearerToken("Bearer vk_abc123")).toBe("vk_abc123");
    expect(extractBearerToken("bearer vk_abc123")).toBe("vk_abc123");
    expect(extractBearerToken("Bearer invalid_prefix")).toBeNull();
    expect(extractBearerToken("Basic abc")).toBeNull();
    expect(extractBearerToken(null)).toBeNull();
  });
});

