import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { OAuthScope } from "@/lib/schemas/oauth";

export const OAUTH_CODE_PREFIX = "vkc_";
export const OAUTH_ACCESS_PREFIX = "vko_";
export const OAUTH_REFRESH_PREFIX = "vkr_";
export const OAUTH_CLIENT_PREFIX = "vkcl_";

export const OAUTH_CODE_TTL_MS = 5 * 60 * 1000;
export const OAUTH_ACCESS_TTL_MS = 60 * 60 * 1000;
export const OAUTH_REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const OAUTH_MCP_ENDPOINTS = [
  "/api/oauth/mcp",
  "/api/oauth/designkit/mcp",
  "/api/oauth/all/mcp",
] as const;

export type OAuthMcpEndpointPath = (typeof OAUTH_MCP_ENDPOINTS)[number];

const PKCE_VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/;

export function generateOAuthSecret(
  prefix:
    | typeof OAUTH_CODE_PREFIX
    | typeof OAUTH_ACCESS_PREFIX
    | typeof OAUTH_REFRESH_PREFIX
    | typeof OAUTH_CLIENT_PREFIX,
  byteLength = 32,
): { plaintext: string; hash: string } {
  const plaintext = `${prefix}${randomBytes(byteLength).toString("base64url")}`;
  return {
    plaintext,
    hash: hashOAuthValue(plaintext),
  };
}

export function hashOAuthValue(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function verifyOAuthHash(plaintext: string, expectedHex: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(expectedHex)) {
    return false;
  }
  const candidate = Buffer.from(hashOAuthValue(plaintext), "hex");
  const expected = Buffer.from(expectedHex, "hex");
  if (candidate.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(candidate, expected);
}

export function extractOAuthAccessToken(
  authorizationHeader: string | null | undefined,
): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+(vko_[A-Za-z0-9_-]+)$/i.exec(
    authorizationHeader.trim(),
  );
  return match?.[1] ?? null;
}

export function computePkceS256Challenge(codeVerifier: string): string {
  return createHash("sha256").update(codeVerifier, "ascii").digest("base64url");
}

export function verifyPkceS256(
  codeVerifier: string,
  expectedChallenge: string,
): boolean {
  if (!PKCE_VERIFIER_RE.test(codeVerifier)) {
    return false;
  }
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(expectedChallenge)) {
    return false;
  }
  const actual = Buffer.from(computePkceS256Challenge(codeVerifier), "utf8");
  const expected = Buffer.from(expectedChallenge, "utf8");
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

export function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "[::1]" ||
    normalized === "::1"
  );
}

/**
 * Validates OAuth 2.1 redirect URIs (strict HTTPS for web/cloud clients or
 * http loopback for local testing; blocks wildcards, fragments, and unsafe schemes).
 */
export function isValidOAuthRedirectUri(rawUri: string): boolean {
  const trimmed = rawUri.trim();
  if (!trimmed || trimmed.includes("*") || trimmed.includes("#")) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.username || parsed.password) {
    return false;
  }

  if (parsed.protocol === "https:") {
    return parsed.hostname.length > 0 && parsed.hostname.includes(".");
  }

  if (parsed.protocol === "http:") {
    return isLoopbackHostname(parsed.hostname);
  }

  return false;
}

function isPrivateOrDisallowedIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p))) {
    return false;
  }
  const nums = parts.map(Number);
  if (nums.some((n) => n < 0 || n > 255)) return true;
  const [a, b] = nums as [number, number, number, number];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

/**
 * Validates CIMD URLs (OAuth Client ID Metadata Documents) against SSRF:
 * requires HTTPS, non-root pathname, public DNS hostname (blocks IP literals and internal TLDs).
 */
export function isValidCimdClientId(rawClientId: string): boolean {
  const trimmed = rawClientId.trim();
  if (!trimmed.startsWith("https://")) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (
    parsed.protocol !== "https:" ||
    parsed.hash ||
    parsed.username ||
    parsed.password ||
    parsed.pathname === "/" ||
    parsed.pathname.length < 2
  ) {
    return false;
  }

  if (parsed.port && parsed.port !== "443") {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    !host.includes(".") ||
    host.includes(":") ||
    isLoopbackHostname(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost") ||
    isPrivateOrDisallowedIpv4(host)
  ) {
    return false;
  }

  return true;
}

/**
 * Resolves the public request origin cleanly behind Vercel or Cloudflare Tunnels.
 */
export function resolveCanonicalOrigin(
  request: Request,
  fallbackOrigin?: string,
): string {
  const forwardedHostRaw = request.headers.get("x-forwarded-host");
  const hostHeaderRaw = forwardedHostRaw ?? request.headers.get("host");
  const forwardedProtoRaw = request.headers.get("x-forwarded-proto");

  if (hostHeaderRaw) {
    const firstHost = hostHeaderRaw.split(",")[0]?.trim() ?? "";
    const validHost =
      /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(firstHost) ||
      /^\[[a-f0-9:]+\](?::\d{1,5})?$/i.test(firstHost);

    if (validHost) {
      const firstProto = forwardedProtoRaw?.split(",")[0]?.trim().toLowerCase();
      let protocol =
        firstProto === "https" || firstProto === "http" ? firstProto : null;
      if (!protocol) {
        try {
          const reqProto = new URL(request.url).protocol.replace(":", "");
          protocol = reqProto === "https" || reqProto === "http" ? reqProto : "http";
        } catch {
          protocol = "http";
        }
      }
      if (!isLoopbackHostname(firstHost.replace(/:\d+$/, "")) && forwardedProtoRaw?.includes("https")) {
        protocol = "https";
      }
      return `${protocol}://${firstHost}`;
    }
  }

  try {
    return new URL(request.url).origin;
  } catch {
    return (
      fallbackOrigin ??
      process.env.NEXT_PUBLIC_APP_URL ??
      process.env.BETTER_AUTH_URL ??
      "http://localhost:3000"
    ).replace(/\/+$/, "");
  }
}

export function normalizeOAuthResourceUri(
  rawResource: string | null | undefined,
): string | null {
  if (!rawResource) return null;
  const trimmed = rawResource.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return null;
  }
}

/**
 * Checks whether an issued token `resource` covers the target MCP endpoint URL.
 */
export function isOAuthResourceAllowedForEndpoint(params: {
  tokenResource: string | null | undefined;
  expectedResourceUrl: string;
}): boolean {
  if (!params.tokenResource) {
    return true;
  }
  const normalizedTokenRes = normalizeOAuthResourceUri(params.tokenResource);
  const normalizedExpected = normalizeOAuthResourceUri(params.expectedResourceUrl);
  if (!normalizedTokenRes || !normalizedExpected) {
    return false;
  }
  if (normalizedTokenRes === normalizedExpected) {
    return true;
  }
  try {
    const expectedUrl = new URL(normalizedExpected);
    if (normalizedTokenRes === expectedUrl.origin) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Resolves effective OAuth scopes based on requested scopes and target resource URI.
 * Unknown discovery/vendor scopes (e.g. `claudeai`, `openid`) are filtered gracefully
 * while preserving `vibekit`, `designkit`, and `offline_access`.
 */
export function resolveRequestedOAuthScopes(params: {
  rawScope?: string | null;
  resource?: string | null;
}): OAuthScope[] {
  const parsed = (params.rawScope ?? "")
    .split(/\s+/)
    .map((s) => s.trim().toLowerCase())
    .filter(
      (s): s is OAuthScope =>
        s === "vibekit" || s === "designkit" || s === "offline_access",
    );

  const unique = new Set<OAuthScope>(parsed);
  const hasAppScope = unique.has("vibekit") || unique.has("designkit");

  if (!hasAppScope) {
    const normRes = normalizeOAuthResourceUri(params.resource);
    if (normRes?.endsWith("/api/oauth/designkit/mcp")) {
      unique.add("designkit");
    } else if (normRes?.endsWith("/api/oauth/mcp")) {
      unique.add("vibekit");
    } else {
      unique.add("vibekit");
      unique.add("designkit");
    }
  }

  unique.add("offline_access");
  return [...unique];
}

export function buildOAuthWwwAuthenticateHeader(params: {
  resourceMetadataUrl: string;
  error?: "invalid_token" | "insufficient_scope";
  scope?: string;
}): string {
  const parts = [`resource_metadata="${params.resourceMetadataUrl}"`];
  if (params.error) {
    parts.push(`error="${params.error}"`);
  }
  if (params.scope) {
    parts.push(`scope="${params.scope}"`);
  }
  return `Bearer ${parts.join(", ")}`;
}

export function parseHttpBasicCredentials(
  authorizationHeader: string | null | undefined,
): { clientId: string; clientSecret: string } | null {
  if (!authorizationHeader) return null;
  const match = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(authorizationHeader.trim());
  if (!match?.[1]) return null;
  try {
    const decoded = Buffer.from(match[1], "base64").toString("utf8");
    const colonIdx = decoded.indexOf(":");
    if (colonIdx <= 0) return null;
    const rawId = decoded.slice(0, colonIdx);
    const rawSecret = decoded.slice(colonIdx + 1);
    return {
      clientId: decodeURIComponent(rawId),
      clientSecret: decodeURIComponent(rawSecret),
    };
  } catch {
    return null;
  }
}
