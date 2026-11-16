import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_PREFIX = "vk_";
const DISPLAY_PREFIX_LENGTH = 8;
const RANDOM_BYTE_LENGTH = 32;

export interface GeneratedApiToken {
  plaintext: string;
  prefix: string;
  tokenHash: string;
}

/**
 * Generates an API token formatted as `vk_` + 32 random base64url bytes,
 * along with its 8-character display prefix and SHA-256 hex digest.
 */
export function generateApiToken(): GeneratedApiToken {
  const randomPart = randomBytes(RANDOM_BYTE_LENGTH).toString("base64url");
  const plaintext = `${TOKEN_PREFIX}${randomPart}`;
  return {
    plaintext,
    prefix: plaintext.slice(0, DISPLAY_PREFIX_LENGTH),
    tokenHash: hashToken(plaintext),
  };
}

export function hashToken(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

export function verifyTokenHash(
  plaintext: string,
  expectedHexHash: string,
): boolean {
  if (!/^[a-f0-9]{64}$/i.test(expectedHexHash)) {
    return false;
  }

  const candidateBuf = Buffer.from(hashToken(plaintext), "hex");
  const expectedBuf = Buffer.from(expectedHexHash, "hex");
  if (candidateBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(candidateBuf, expectedBuf);
}

export function extractBearerToken(
  authorizationHeader: string | null | undefined,
): string | null {
  if (!authorizationHeader) {
    return null;
  }
  const match = /^Bearer\s+(vk_[A-Za-z0-9_-]+)$/i.exec(
    authorizationHeader.trim(),
  );
  return match?.[1] ?? null;
}

