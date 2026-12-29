import { NextResponse } from "next/server";
import {
  inspectOAuthConsentToken,
  isValidOAuthRedirectUri,
  isValidVibeKitResourceForOrigin,
  matchesRegisteredOAuthRedirectUri,
  resolveCanonicalOrigin,
} from "@/core/oauth";
import {
  createAuthorizationCode,
  resolveOAuthClient,
} from "@/db/repositories/oauth-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { consumeOAuthConsentJti } from "@/lib/oauth-consent";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
import { oauthAuthorizeDecisionSchema } from "@/lib/schemas/oauth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return apiError(
      "VALIDATION_FAILED",
      "Content-Type application/json wajib digunakan.",
      400,
    );
  }

  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError(
      "FORBIDDEN",
      "Permintaan lintas situs atau Origin tidak diizinkan untuk otorisasi OAuth.",
      403,
    );
  }
  const canonicalOrigin = resolveCanonicalOrigin(request);

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError(
      "UNAUTHORIZED",
      "Silakan masuk terlebih dahulu sebelum menyetujui akses.",
      401,
    );
  }

  const rate = await checkRateLimit(
    `oauth-decision:${session.user.id}`,
    { limit: 30, window: "1 m", prefix: "vibekit:oauth:decision" },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: rate.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
          message: rate.unavailable
            ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
            : "Terlalu banyak permintaan otorisasi. Tunggu sebentar lalu coba lagi.",
        },
      },
      {
        status: rate.unavailable ? 503 : 429,
        headers: {
          "Cache-Control": "private, no-store",
          ...buildRateLimitHeaders(rate.resetAt),
        },
      },
    );
  }

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = oauthAuthorizeDecisionSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Permintaan otorisasi OAuth tidak valid.",
      400,
    );
  }

  const data = parsed.data;
  if (!isValidOAuthRedirectUri(data.redirect_uri)) {
    return apiError("VALIDATION_FAILED", "redirect_uri tidak valid.", 400);
  }

  if (
    data.resource &&
    !isValidVibeKitResourceForOrigin(data.resource, canonicalOrigin)
  ) {
    return apiError(
      "VALIDATION_FAILED",
      "Parameter resource tidak valid untuk endpoint VibeKit.",
      400,
    );
  }

  const consentCheck = inspectOAuthConsentToken(data.consent_token, {
    userId: session.user.id,
    clientId: data.client_id,
    redirectUri: data.redirect_uri,
    codeChallenge: data.code_challenge,
    scopes: data.scopes,
    resource: data.resource ?? null,
    state: data.state ?? null,
  });
  if (!consentCheck.ok) {
    return apiError(
      "FORBIDDEN",
      "Token persetujuan OAuth tidak valid atau sudah kedaluwarsa. Muat ulang halaman otorisasi.",
      403,
    );
  }

  const client = await resolveOAuthClient(data.client_id);
  if (
    !client ||
    !client.grantTypes.includes("authorization_code") ||
    !matchesRegisteredOAuthRedirectUri(data.redirect_uri, client.redirectUris)
  ) {
    return apiError(
      "VALIDATION_FAILED",
      "Klien OAuth tidak dikenali atau redirect_uri tidak terdaftar.",
      400,
    );
  }

  const remainingTtlSeconds = Math.ceil((consentCheck.exp - Date.now()) / 1000);
  let consumedOnce = false;
  try {
    consumedOnce = await consumeOAuthConsentJti(
      consentCheck.jti,
      remainingTtlSeconds,
    );
  } catch {
    return apiError(
      "INTERNAL_ERROR",
      "Layanan verifikasi otorisasi sedang tidak tersedia. Coba lagi sebentar.",
      503,
    );
  }
  if (!consumedOnce) {
    return apiError(
      "FORBIDDEN",
      "Token persetujuan OAuth sudah digunakan atau kedaluwarsa. Muat ulang halaman otorisasi.",
      403,
    );
  }

  const redirectTarget = new URL(data.redirect_uri);
  if (data.decision === "deny") {
    redirectTarget.searchParams.set("error", "access_denied");
    redirectTarget.searchParams.set(
      "error_description",
      "Pengguna menolak permintaan akses MCP.",
    );
    if (data.state !== undefined) {
      redirectTarget.searchParams.set("state", data.state);
    }
    return NextResponse.json(
      { redirectTo: redirectTarget.toString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const { code } = await createAuthorizationCode({
    clientId: client.clientId,
    userId: session.user.id,
    redirectUri: data.redirect_uri,
    scopes: data.scopes,
    resource: data.resource,
    codeChallenge: data.code_challenge,
    codeChallengeMethod: data.code_challenge_method,
  });

  redirectTarget.searchParams.set("code", code);
  if (data.state !== undefined) {
    redirectTarget.searchParams.set("state", data.state);
  }

  return NextResponse.json(
    { redirectTo: redirectTarget.toString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
