import { registerDcrClient } from "@/db/repositories/oauth-repo";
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
import { dcrRegisterSchema } from "@/lib/schemas/oauth";

export const runtime = "nodejs";

export async function OPTIONS() {
  return oauthOptionsResponse();
}

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const rate = await checkRateLimit(
    `oauth-dcr:${clientIp}`,
    { limit: 10, window: "1 h", prefix: "vibekit:oauth:dcr" },
    { failClosed: true },
  );
  if (!rate.allowed) {
    return oauthJsonResponse(
      {
        error: "temporarily_unavailable",
        error_description: rate.unavailable
          ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
          : "Terlalu banyak permintaan registrasi. Coba lagi sebentar.",
      },
      {
        status: rate.unavailable ? 503 : 429,
        headers: buildRateLimitHeaders(rate.resetAt),
      },
    );
  }

  const bodyRead = await readRequestTextWithLimit(request, 65_536);
  if (!bodyRead.ok) {
    return oauthErrorResponse({
      error: "invalid_request",
      description: "Ukuran body registrasi klien melebihi batas 64 KB.",
      status: 413,
    });
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(bodyRead.text);
  } catch {
    return oauthErrorResponse({
      error: "invalid_client_metadata",
      description: "Body JSON registrasi klien tidak valid.",
      status: 400,
    });
  }

  const parsed = dcrRegisterSchema.safeParse(rawBody);
  if (!parsed.success) {
    return oauthErrorResponse({
      error: "invalid_client_metadata",
      description:
        parsed.error.issues[0]?.message ?? "Metadata klien OAuth tidak valid.",
      status: 400,
    });
  }

  const responseTypes = parsed.data.response_types ?? ["code"];
  const grantTypes = parsed.data.grant_types ?? [
    "authorization_code",
    "refresh_token",
  ];
  if (responseTypes.some((rt) => rt !== "code")) {
    return oauthErrorResponse({
      error: "invalid_client_metadata",
      description: 'Hanya response_types ["code"] yang didukung.',
      status: 400,
    });
  }
  if (
    responseTypes.includes("code") &&
    !grantTypes.includes("authorization_code")
  ) {
    return oauthErrorResponse({
      error: "invalid_client_metadata",
      description:
        'grant_types wajib menyertakan "authorization_code" saat menggunakan response_type "code".',
      status: 400,
    });
  }

  const registered = await registerDcrClient({
    clientName: parsed.data.client_name,
    redirectUris: parsed.data.redirect_uris,
    grantTypes: parsed.data.grant_types,
    tokenEndpointAuthMethod: parsed.data.token_endpoint_auth_method,
  });

  if (!registered.ok) {
    return oauthErrorResponse({
      error: "invalid_redirect_uri",
      description: registered.message,
      status: 400,
    });
  }

  const { client, clientSecretPlaintext } = registered;
  return oauthJsonResponse(
    {
      client_id: client.clientId,
      ...(clientSecretPlaintext
        ? {
            client_secret: clientSecretPlaintext,
            client_secret_expires_at: 0,
          }
        : {}),
      client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
      client_name: client.clientName,
      redirect_uris: client.redirectUris,
      grant_types: client.grantTypes,
      response_types: ["code"],
      token_endpoint_auth_method: client.tokenEndpointAuthMethod,
    },
    { status: 201 },
  );
}
