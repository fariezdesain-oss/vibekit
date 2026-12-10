import { describe, expect, it } from "vitest";
import {
  decryptApiToken,
  encryptApiToken,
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

  it("encrypts and decrypts API tokens with AES-256-GCM and rejects tampered payloads", () => {
    const { plaintext } = generateApiToken();
    const secret = "test-super-secret-key-with-at-least-32-chars";
    const encryptedA = encryptApiToken(plaintext, secret);
    const encryptedB = encryptApiToken(plaintext, secret);

    expect(encryptedA.startsWith("v1.")).toBe(true);
    expect(encryptedA).not.toBe(encryptedB);
    expect(encryptedA).not.toContain(plaintext);
    expect(decryptApiToken(encryptedA, secret)).toBe(plaintext);
    expect(decryptApiToken(encryptedB, secret)).toBe(plaintext);

    const parts = encryptedA.split(".");
    const tamperedCipher = `${parts[0]}.${parts[1]}.${parts[2]}.${parts[3]!.slice(0, -2)}AA`;
    expect(() => decryptApiToken(tamperedCipher, secret)).toThrow();
    expect(() => decryptApiToken(encryptedA, "wrong-secret-key-value-32chars")).toThrow();
    expect(() => decryptApiToken("invalid-payload", secret)).toThrow();
  });

  it("falls back to BETTER_AUTH_SECRET when API_TOKEN_ENCRYPTION_KEY is an empty string", () => {
    const prevKey = process.env.API_TOKEN_ENCRYPTION_KEY;
    const prevAuth = process.env.BETTER_AUTH_SECRET;
    process.env.API_TOKEN_ENCRYPTION_KEY = "   ";
    process.env.BETTER_AUTH_SECRET = "fallback-better-auth-secret-value-1234";
    try {
      const { plaintext } = generateApiToken();
      const encrypted = encryptApiToken(plaintext);
      expect(decryptApiToken(encrypted)).toBe(plaintext);
    } finally {
      if (prevKey === undefined) delete process.env.API_TOKEN_ENCRYPTION_KEY;
      else process.env.API_TOKEN_ENCRYPTION_KEY = prevKey;
      if (prevAuth === undefined) delete process.env.BETTER_AUTH_SECRET;
      else process.env.BETTER_AUTH_SECRET = prevAuth;
    }
  });

  it("decryptApiToken supports key rotation via API_TOKEN_ENCRYPTION_KEY_PREVIOUS", () => {
    const prevKey = process.env.API_TOKEN_ENCRYPTION_KEY;
    const prevPrevious = process.env.API_TOKEN_ENCRYPTION_KEY_PREVIOUS;
    const plaintext = "vk_live_rotate_test_123";

    try {
      const encryptedWithOldKey = encryptApiToken(plaintext, "old-key-secret");
      process.env.API_TOKEN_ENCRYPTION_KEY = "new-key-secret";
      process.env.API_TOKEN_ENCRYPTION_KEY_PREVIOUS =
        "older-key-secret, old-key-secret";

      expect(decryptApiToken(encryptedWithOldKey)).toBe(plaintext);
    } finally {
      if (prevKey === undefined) delete process.env.API_TOKEN_ENCRYPTION_KEY;
      else process.env.API_TOKEN_ENCRYPTION_KEY = prevKey;
      if (prevPrevious === undefined) {
        delete process.env.API_TOKEN_ENCRYPTION_KEY_PREVIOUS;
      } else {
        process.env.API_TOKEN_ENCRYPTION_KEY_PREVIOUS = prevPrevious;
      }
    }
  });
});

