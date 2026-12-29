import {
  hasHttpBasicAuthorization,
  parseHttpBasicCredentials,
  resolveCanonicalOrigin,
} from "@/core/oauth";
import {
  exchangeAuthorizationCodeTx,
  refreshOAuthTokenTx,
  type ClientAuthMethodUsed,
} from "@/db/repositories/oauth-repo";
import { readRequestTextWithLimit } from "@/mcp/http-body";
import {
  oauthErrorResponse,
  oauthJsonResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";
import {
  buildRateLimitHeaders,
  checkRateLimit,
  extractClientIp,
} from "@/lib/ratelimit";

export const runtime = "nodejs";

export async function OPTIONS() {
  return oauthOptionsResponse();
}

async function parseTokenBody(
  request: Request,
): Promise<
  | { ok: true; params: Record<string, string> }
  | { ok: false; tooLarge: boolean }
> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  const bodyRead = await readRequestTextWithLimit(request, 65_536);
  if (!bodyRead.ok) {
    return { ok: false, tooLarge: true };
  }
  try {
    if (contentType.includes("application/json")) {
      const json = JSON.parse(bodyRead.text) as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(json)) {
        if (typeof v === "string") out[k] = v;
      }
      return { ok: true, params: out };
    }

    const params = new URLSearchParams(bodyRead.text);
    const out: Record<string, string> = {};
    for (const [k, v] of params.entries()) {
      out[k] = v;
    }
    return { ok: true, params: out };
  } catch {
    return { ok: false, tooLarge: false };
  }
}

export async function POST(request: Request) {
  const rate = await checkRateLimit(
    `oauth-token:${extractClientIp(request)}`,
    { limit: 30, window: "1 m", prefix: "vibekit:oauth:token" },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return oauthJsonResponse(
      {
        error: "temporarily_unavailable",
        error_description: rate.unavailable
          ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
          : "Terlalu banyak permintaan token. Coba lagi sebentar.",
      },
      {
        status: rate.unavailable ? 503 : 429,
        headers: buildRateLimitHeaders(rate.resetAt),
      },
    );
  }

  const parsedBody = await parseTokenBody(request);
  if (!parsedBody.ok) {
    return oauthErrorResponse({
      error: "invalid_request",
      description: parsedBody.tooLarge
        ? "Ukuran body permintaan token melebihi batas 64 KB."
        : "Body permintaan token tidak dapat dibaca.",
      status: parsedBody.tooLarge ? 413 : 400,
    });
  }
  const params = parsedBody.params;

  const authHeader = request.headers.get("authorization");
  const basic = parseHttpBasicCredentials(authHeader);
  const bodyClientId = params.client_id?.trim() || null;
  const bodyClientSecret = params.client_secret || null;
  const invalidClientHeaders = {
    "WWW-Authenticate": 'Basic realm="vibekit-oauth"',
  };

  if (hasHttpBasicAuthorization(authHeader) && !basic) {
    return oauthErrorResponse({
      error: "invalid_client",
      description: "Format header Authorization Basic tidak valid.",
      status: 401,
      headers: invalidClientHeaders,
    });
  }

  if (basic && bodyClientSecret) {
    return oauthErrorResponse({
      error: "invalid_client",
      description:
        "Autentikasi ganda tidak diizinkan (gunakan Basic header atau form body, bukan keduanya).",
      status: 401,
      headers: invalidClientHeaders,
    });
  }

  if (basic && bodyClientId && basic.clientId !== bodyClientId) {
    return oauthErrorResponse({
      error: "invalid_client",
      description: "client_id pada header Basic dan body tidak cocok.",
      status: 401,
      headers: invalidClientHeaders,
    });
  }

  const clientId = basic?.clientId ?? bodyClientId;
  const clientSecret = basic?.clientSecret ?? bodyClientSecret;
  const authMethodUsed: ClientAuthMethodUsed = basic
    ? "basic"
    : bodyClientSecret
      ? "post"
      : "none";
  const expectedOrigin = resolveCanonicalOrigin(request);
  const grantType = params.grant_type?.trim();

  if (grantType === "authorization_code") {
    const code = params.code?.trim();
    const redirectUri = params.redirect_uri?.trim();
    const codeVerifier = params.code_verifier?.trim();
    const resource = params.resource?.trim();

    if (!code || !redirectUri || !codeVerifier || !clientId) {
      return oauthErrorResponse({
        error: "invalid_request",
        description:
          "Parameter wajib (client_id, code, redirect_uri, code_verifier) belum lengkap.",
        status: 400,
      });
    }

    const exchanged = await exchangeAuthorizationCodeTx({
      code,
      clientId,
      clientSecret,
      authMethodUsed,
      redirectUri,
      codeVerifier,
      resource,
      expectedOrigin,
    });

    if (!exchanged.ok) {
      return oauthErrorResponse({
        error: exchanged.error,
        description: exchanged.description,
        status: exchanged.error === "invalid_client" ? 401 : 400,
        ...(exchanged.error === "invalid_client"
          ? { headers: invalidClientHeaders }
          : {}),
      });
    }

    return oauthJsonResponse({
      access_token: exchanged.accessToken,
      token_type: "Bearer",
      expires_in: exchanged.expiresIn,
      ...(exchanged.refreshToken ? { refresh_token: exchanged.refreshToken } : {}),
      scope: exchanged.scopes.join(" "),
    });
  }

  if (grantType === "refresh_token") {
    const refreshToken = params.refresh_token?.trim();
    const resource = params.resource?.trim();
    const scope = params.scope?.trim() || null;

    if (!refreshToken || !clientId) {
      return oauthErrorResponse({
        error: "invalid_request",
        description: "Parameter client_id dan refresh_token wajib diisi.",
        status: 400,
      });
    }

    const refreshed = await refreshOAuthTokenTx({
      refreshToken,
      clientId,
      clientSecret,
      authMethodUsed,
      resource,
      scope,
      expectedOrigin,
    });

    if (!refreshed.ok) {
      return oauthErrorResponse({
        error: refreshed.error,
        description: refreshed.description,
        status: refreshed.error === "invalid_client" ? 401 : 400,
        ...(refreshed.error === "invalid_client"
          ? { headers: invalidClientHeaders }
          : {}),
      });
    }

    return oauthJsonResponse({
      access_token: refreshed.accessToken,
      token_type: "Bearer",
      expires_in: refreshed.expiresIn,
      ...(refreshed.refreshToken ? { refresh_token: refreshed.refreshToken } : {}),
      scope: refreshed.scopes.join(" "),
    });
  }

  return oauthErrorResponse({
    error: "unsupported_grant_type",
    description:
      'Hanya grant_type "authorization_code" dan "refresh_token" yang didukung.',
    status: 400,
  });
}
