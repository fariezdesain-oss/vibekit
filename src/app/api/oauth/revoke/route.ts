import {
  hasHttpBasicAuthorization,
  parseHttpBasicCredentials,
} from "@/core/oauth";
import {
  revokeOAuthTokenByValue,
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
import { oauthRevokeSchema } from "@/lib/schemas/oauth";

export const runtime = "nodejs";

export async function OPTIONS() {
  return oauthOptionsResponse();
}

export async function POST(request: Request) {
  const rate = await checkRateLimit(
    `oauth-revoke:${extractClientIp(request)}`,
    { limit: 30, window: "1 m", prefix: "vibekit:oauth:revoke" },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return oauthJsonResponse(
      {
        error: "temporarily_unavailable",
        error_description: rate.unavailable
          ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
          : "Terlalu banyak permintaan pencabutan token. Coba lagi sebentar.",
      },
      {
        status: rate.unavailable ? 503 : 429,
        headers: buildRateLimitHeaders(rate.resetAt),
      },
    );
  }
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  let tokenValue = "";
  let bodyClientId: string | null = null;
  let bodyClientSecret: string | null = null;

  const bodyRead = await readRequestTextWithLimit(request, 65_536);
  if (!bodyRead.ok) {
    return oauthErrorResponse({
      error: "invalid_request",
      description: "Ukuran body pencabutan token melebihi batas 64 KB.",
      status: 413,
    });
  }

  try {
    if (contentType.includes("application/json")) {
      const body = JSON.parse(bodyRead.text) as {
        token?: unknown;
        client_id?: unknown;
        client_secret?: unknown;
      };
      if (typeof body.token === "string") tokenValue = body.token;
      if (typeof body.client_id === "string") bodyClientId = body.client_id.trim() || null;
      if (typeof body.client_secret === "string") bodyClientSecret = body.client_secret || null;
    } else {
      const form = new URLSearchParams(bodyRead.text);
      tokenValue = form.get("token") ?? "";
      bodyClientId = form.get("client_id")?.trim() || null;
      bodyClientSecret = form.get("client_secret") || null;
    }
  } catch {
    return oauthErrorResponse({
      error: "invalid_request",
      description: "Body pencabutan token tidak valid.",
      status: 400,
    });
  }

  const authHeader = request.headers.get("authorization");
  const basic = parseHttpBasicCredentials(authHeader);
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
        "Autentikasi ganda tidak diizinkan (gunakan Basic header atau body, bukan keduanya).",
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

  const parsed = oauthRevokeSchema.safeParse({ token: tokenValue });
  if (!parsed.success) {
    return oauthErrorResponse({
      error: "invalid_request",
      description: "Parameter token wajib diisi.",
      status: 400,
    });
  }

  const clientId = basic?.clientId ?? bodyClientId;
  const clientSecret = basic?.clientSecret ?? bodyClientSecret;
  const authMethodUsed: ClientAuthMethodUsed = basic
    ? "basic"
    : bodyClientSecret
      ? "post"
      : "none";

  const revoked = await revokeOAuthTokenByValue({
    token: parsed.data.token,
    clientId,
    clientSecret,
    authMethodUsed,
  });

  if (!revoked.ok) {
    return oauthErrorResponse({
      error: "invalid_client",
      description: "Kredensial klien OAuth tidak valid untuk mencabut token ini.",
      status: 401,
      headers: invalidClientHeaders,
    });
  }

  return oauthJsonResponse({ revoked: true }, { status: 200 });
}
