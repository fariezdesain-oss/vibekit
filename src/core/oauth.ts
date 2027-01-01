import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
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
    return (
      isLoopbackHostname(parsed.hostname) ||
      (parsed.hostname.length > 0 && parsed.hostname.includes("."))
    );
  }

  if (parsed.protocol === "http:") {
    return isLoopbackHostname(parsed.hostname);
  }

  return false;
}

/**
 * Matches a requested redirect_uri against registered client redirect URIs,
 * supporting RFC 8252 §7.3 dynamic ephemeral port matching for HTTP loopback URIs.
 */
export function matchesRegisteredOAuthRedirectUri(
  requestedUri: string,
  registeredUris: readonly string[],
): boolean {
  if (registeredUris.includes(requestedUri)) {
    return true;
  }
  if (!isValidOAuthRedirectUri(requestedUri)) {
    return false;
  }

  let parsedReq: URL;
  try {
    parsedReq = new URL(requestedUri);
  } catch {
    return false;
  }

  if (parsedReq.protocol !== "http:" || !isLoopbackHostname(parsedReq.hostname)) {
    return false;
  }

  for (const candidate of registeredUris) {
    if (!isValidOAuthRedirectUri(candidate)) continue;
    try {
      const parsedReg = new URL(candidate);
      if (
        parsedReg.protocol === "http:" &&
        isLoopbackHostname(parsedReg.hostname) &&
        parsedReg.hostname.toLowerCase() === parsedReq.hostname.toLowerCase() &&
        parsedReg.pathname === parsedReq.pathname &&
        parsedReg.search === parsedReq.search
      ) {
        return true;
      }
    } catch {
      continue;
    }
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
  const [a, b, c] = nums as [number, number, number, number];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

function parseIpv6Hextets(rawIp: string): number[] | null {
  const withoutZone = rawIp.split("%")[0]?.toLowerCase() ?? "";
  if (!withoutZone.includes(":")) return null;

  let headAndTail = withoutZone;
  let embeddedIpv4: number[] | null = null;
  const lastColon = withoutZone.lastIndexOf(":");
  const maybeIpv4 = withoutZone.slice(lastColon + 1);
  if (maybeIpv4.includes(".")) {
    const parts = maybeIpv4.split(".");
    if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p))) {
      return null;
    }
    const nums = parts.map(Number);
    if (nums.some((n) => n < 0 || n > 255)) return null;
    embeddedIpv4 = [(nums[0]! << 8) | nums[1]!, (nums[2]! << 8) | nums[3]!];
    headAndTail = withoutZone.slice(0, lastColon);
    if (headAndTail.endsWith(":")) {
      headAndTail = `${headAndTail}:`;
    }
  }

  const targetLen = embeddedIpv4 ? 6 : 8;
  const halves = headAndTail.split("::");
  if (halves.length > 2) return null;

  const parsePart = (part: string): number[] | null => {
    if (!part) return [];
    const tokens = part.split(":");
    const out: number[] = [];
    for (const token of tokens) {
      if (!/^[0-9a-f]{1,4}$/i.test(token)) return null;
      out.push(Number.parseInt(token, 16));
    }
    return out;
  };

  const left = parsePart(halves[0] ?? "");
  if (!left) return null;
  if (halves.length === 1) {
    if (left.length !== targetLen) return null;
    return embeddedIpv4 ? [...left, ...embeddedIpv4] : left;
  }

  const right = parsePart(halves[1] ?? "");
  if (!right) return null;
  const missing = targetLen - (left.length + right.length);
  if (missing < 1) return null;
  const full = [...left, ...new Array<number>(missing).fill(0), ...right];
  return embeddedIpv4 ? [...full, ...embeddedIpv4] : full;
}

/**
 * Returns true if an IPv4 or IPv6 literal belongs to loopback, private, link-local,
 * CGNAT, multicast, or documentation/reserved ranges.
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const cleaned = rawIp.trim().replace(/^\[|\]$/g, "");
  if (!cleaned) return true;

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(cleaned)) {
    return isPrivateOrDisallowedIpv4(cleaned);
  }

  const hextets = parseIpv6Hextets(cleaned);
  if (!hextets || hextets.length !== 8) {
    return true;
  }

  const isAllZeroPrefix = hextets.slice(0, 5).every((h) => h === 0);
  // Unspecified (::) and loopback (::1)
  if (isAllZeroPrefix && hextets[5] === 0 && hextets[6] === 0 && (hextets[7] === 0 || hextets[7] === 1)) {
    return true;
  }
  // IPv4-mapped (::ffff:0:0/96) & IPv4-compatible (::/96)
  if (isAllZeroPrefix && (hextets[5] === 0xffff || hextets[5] === 0)) {
    const ipv4 = `${hextets[6]! >> 8}.${hextets[6]! & 0xff}.${hextets[7]! >> 8}.${hextets[7]! & 0xff}`;
    return isPrivateOrDisallowedIpv4(ipv4);
  }
  // ULA fc00::/7
  if ((hextets[0]! & 0xfe00) === 0xfc00) return true;
  // Link-local fe80::/10
  if ((hextets[0]! & 0xffc0) === 0xfe80) return true;
  // Deprecated site-local fec0::/10
  if ((hextets[0]! & 0xffc0) === 0xfec0) return true;
  // Multicast ff00::/8
  if ((hextets[0]! & 0xff00) === 0xff00) return true;
  // Documentation 2001:db8::/32
  if (hextets[0] === 0x2001 && hextets[1] === 0x0db8) return true;
  // Teredo 2001::/32
  if (hextets[0] === 0x2001 && hextets[1] === 0) return true;
  // 6to4 2002::/16 (embeds IPv4 in hextets[1..2])
  if (hextets[0] === 0x2002) return true;
  // NAT64 well-known 64:ff9b::/96 & local-use 64:ff9b:1::/48
  if (hextets[0] === 0x0064 && hextets[1] === 0xff9b) {
    if (
      hextets[2] === 0 &&
      hextets[3] === 0 &&
      hextets[4] === 0 &&
      hextets[5] === 0
    ) {
      return true;
    }
    if (hextets[2] === 0x0001) {
      return true;
    }
  }
  // IPv4-translated ::ffff:0:0:0/96 (RFC 2765)
  if (
    hextets[0] === 0 &&
    hextets[1] === 0 &&
    hextets[2] === 0 &&
    hextets[3] === 0 &&
    hextets[4] === 0xffff &&
    hextets[5] === 0
  ) {
    const ipv4 = `${hextets[6]! >> 8}.${hextets[6]! & 0xff}.${hextets[7]! >> 8}.${hextets[7]! & 0xff}`;
    return isPrivateOrDisallowedIpv4(ipv4);
  }
  // Discard 100::/64
  if (hextets[0] === 0x0100 && hextets[1] === 0 && hextets[2] === 0 && hextets[3] === 0) {
    return true;
  }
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
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) ||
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

function parseOriginUrl(raw?: string | null): URL | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isLocalTunnelHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower.endsWith(".trycloudflare.com") ||
    lower.endsWith(".ngrok-free.app") ||
    lower.endsWith(".ngrok.io") ||
    lower.endsWith(".loca.lt")
  );
}

function getTrustedOAuthHosts(): Set<string> {
  const raw = process.env.OAUTH_TRUSTED_HOSTS ?? "";
  return new Set(
    raw
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function resolveConfiguredProductionOrigin(
  fallbackOrigin?: string,
): URL | null {
  const configuredOrigin = parseOriginUrl(
    fallbackOrigin ??
      process.env.NEXT_PUBLIC_APP_URL ??
      process.env.BETTER_AUTH_URL,
  );
  if (configuredOrigin && !isLoopbackHostname(configuredOrigin.hostname)) {
    return configuredOrigin;
  }
  return null;
}

/**
 * Resolves the public request origin safely: trusts canonical configured app URLs
 * in production and restricts forwarded headers to explicitly trusted/tunnel hosts.
 */
export function resolveCanonicalOrigin(
  request: Request,
  fallbackOrigin?: string,
): string {
  const configuredOrigin = parseOriginUrl(
    fallbackOrigin ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL,
  );
  const requestUrl = parseOriginUrl(request.url);
  const trustedHosts = getTrustedOAuthHosts();

  const forwardedHostRaw = request.headers.get("x-forwarded-host");
  const hostHeaderRaw = forwardedHostRaw ?? request.headers.get("host");
  const forwardedProtoRaw = request.headers.get("x-forwarded-proto");

  if (hostHeaderRaw) {
    const hostParts = hostHeaderRaw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const candidateHost = hostParts.at(-1) ?? "";
    const validHostFormat =
      /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(candidateHost) ||
      /^\[[a-f0-9:]+\](?::\d{1,5})?$/i.test(candidateHost);

    if (validHostFormat) {
      const candidateLower = candidateHost.toLowerCase();
      const candidateHostname = candidateLower.replace(/:\d+$/, "");
      const hasProductionConfiguredOrigin =
        configuredOrigin !== null &&
        !isLoopbackHostname(configuredOrigin.hostname);

      const isExplicitlyTrusted =
        trustedHosts.has(candidateLower) || trustedHosts.has(candidateHostname);

      const isHostAllowed =
        isExplicitlyTrusted ||
        (hasProductionConfiguredOrigin
          ? candidateLower === configuredOrigin.host.toLowerCase()
          : isLoopbackHostname(candidateHostname) ||
          candidateLower === requestUrl?.host.toLowerCase() ||
          (process.env.NODE_ENV !== "production" &&
            isLocalTunnelHost(candidateHostname)));

      if (isHostAllowed) {
        if (
          hasProductionConfiguredOrigin &&
          candidateLower === configuredOrigin.host.toLowerCase()
        ) {
          return configuredOrigin.origin;
        }
        const protoParts =
          forwardedProtoRaw
            ?.split(",")
            .map((p) => p.trim().toLowerCase())
            .filter(Boolean) ?? [];
        const protoCandidate = protoParts.at(-1);
        let protocol: "https" | "http" | null =
          protoCandidate === "https" || protoCandidate === "http"
            ? protoCandidate
            : null;
        if (
          isExplicitlyTrusted &&
          !isLoopbackHostname(candidateHostname) &&
          process.env.NODE_ENV === "production"
        ) {
          protocol = "https";
        } else if (!protocol) {
          protocol =
            configuredOrigin?.protocol === "https:"
              ? "https"
              : requestUrl?.protocol === "https:"
                ? "https"
                : "http";
        }
        return `${protocol}://${candidateHost}`;
      }
    }
  }

  if (configuredOrigin && !isLoopbackHostname(configuredOrigin.hostname)) {
    return configuredOrigin.origin;
  }
  if (requestUrl) {
    return requestUrl.origin;
  }
  return configuredOrigin?.origin ?? "http://localhost:3000";
}

export function normalizeOAuthResourceUri(
  rawResource: string | null | undefined,
): string | null {
  if (!rawResource) return null;
  const trimmed = rawResource.trim();
  if (!trimmed || trimmed.includes("#")) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password ||
      parsed.hash ||
      parsed.search
    ) {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.origin}${cleanPath}`;
  } catch {
    return null;
  }
}

export function isValidVibeKitResourceForOrigin(
  rawResource: string,
  origin: string,
): boolean {
  const normResource = normalizeOAuthResourceUri(rawResource);
  const normOrigin = normalizeOAuthResourceUri(origin);
  if (!normResource || !normOrigin) {
    return false;
  }
  if (normResource === normOrigin) {
    return true;
  }
  return OAUTH_MCP_ENDPOINTS.some(
    (endpoint) => normResource === `${normOrigin}${endpoint}`,
  );
}

const CONSENT_TOKEN_TTL_MS = 10 * 60 * 1000;
const globalConsentKey = globalThis as unknown as {
  __vibekitConsentSecret?: string;
};

function getConsentHmacSecret(): Buffer {
  const configured =
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.API_TOKEN_ENCRYPTION_KEY?.trim() ||
    "";
  if (configured) {
    return createHash("sha256")
      .update(`${configured}|vibekit-oauth-consent-v1`, "utf8")
      .digest();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "BETTER_AUTH_SECRET atau API_TOKEN_ENCRYPTION_KEY wajib disetel di produksi untuk menandatangani consent_token OAuth.",
    );
  }
  if (!globalConsentKey.__vibekitConsentSecret) {
    globalConsentKey.__vibekitConsentSecret = randomBytes(32).toString("hex");
  }
  return createHash("sha256")
    .update(
      `${globalConsentKey.__vibekitConsentSecret}|vibekit-oauth-consent-v1`,
      "utf8",
    )
    .digest();
}

export interface OAuthConsentBinding {
  userId: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: OAuthScope[];
  resource?: string | null;
  state?: string | null;
}

function canonicalConsentPayload(
  binding: OAuthConsentBinding,
  exp: number,
  jti: string,
): string {
  return JSON.stringify({
    u: binding.userId,
    c: binding.clientId,
    r: binding.redirectUri,
    cc: binding.codeChallenge,
    s: [...new Set(binding.scopes)].sort(),
    res: normalizeOAuthResourceUri(binding.resource) ?? null,
    stHash:
      binding.state !== undefined && binding.state !== null
        ? hashOAuthValue(binding.state)
        : null,
    exp,
    j: jti,
  });
}

export function createOAuthConsentToken(
  binding: OAuthConsentBinding,
  nowMs = Date.now(),
): string {
  const jti = randomBytes(16).toString("base64url");
  const payload = canonicalConsentPayload(
    binding,
    nowMs + CONSENT_TOKEN_TTL_MS,
    jti,
  );
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = createHmac("sha256", getConsentHmacSecret())
    .update(encoded, "utf8")
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function inspectOAuthConsentToken(
  token: string,
  expected: OAuthConsentBinding,
  nowMs = Date.now(),
): { ok: true; jti: string; exp: number } | { ok: false } {
  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false };
  const [encoded, sig] = parts;
  if (!encoded || !sig) return { ok: false };

  const expectedSig = createHmac("sha256", getConsentHmacSecret())
    .update(encoded, "utf8")
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedSigBuf = Buffer.from(expectedSig, "utf8");
  if (
    sigBuf.length !== expectedSigBuf.length ||
    !timingSafeEqual(sigBuf, expectedSigBuf)
  ) {
    return { ok: false };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as { exp?: unknown; j?: unknown };
    if (typeof parsed.exp !== "number" || parsed.exp <= nowMs) {
      return { ok: false };
    }
    if (typeof parsed.j !== "string" || parsed.j.length < 8) {
      return { ok: false };
    }
    const recomputed = canonicalConsentPayload(expected, parsed.exp, parsed.j);
    const actualRaw = Buffer.from(encoded, "base64url").toString("utf8");
    if (actualRaw !== recomputed) {
      return { ok: false };
    }
    return { ok: true, jti: parsed.j, exp: parsed.exp };
  } catch {
    return { ok: false };
  }
}

export function verifyOAuthConsentToken(
  token: string,
  expected: OAuthConsentBinding,
  nowMs = Date.now(),
): boolean {
  return inspectOAuthConsentToken(token, expected, nowMs).ok;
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
  grantTypes?: readonly string[];
}): OAuthScope[] {
  const allowsRefresh =
    !params.grantTypes || params.grantTypes.includes("refresh_token");
  const parsed = (params.rawScope ?? "")
    .split(/\s+/)
    .map((s) => s.trim().toLowerCase())
    .filter(
      (s): s is OAuthScope =>
        s === "vibekit" ||
        s === "designkit" ||
        (s === "offline_access" && allowsRefresh),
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

  if (allowsRefresh && !hasAppScope) {
    unique.add("offline_access");
  }
  return [...unique];
}

export function hasHttpBasicAuthorization(
  authorizationHeader: string | null | undefined,
): boolean {
  return Boolean(
    authorizationHeader && /^Basic\b/i.test(authorizationHeader.trim()),
  );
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
