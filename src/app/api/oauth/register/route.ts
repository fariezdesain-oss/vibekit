import {
  countRecentDcrClients,
  registerDcrClient,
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
import { dcrRegisterSchema, OAUTH_GRANT_TYPES } from "@/lib/schemas/oauth";

export const runtime = "nodejs";

export async function OPTIONS() {
  return oauthOptionsResponse();
}

const GLOBAL_DCR_HOURLY_CAP = 60;
const ONE_HOUR_MS = 3_600_000;

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const rate = await checkRateLimit(
    `oauth-dcr:${clientIp}`,
    { limit: 10, window: "1 h", prefix: "vibekit:oauth:dcr" },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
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
  const rawGrantTypes = parsed.data.grant_types ?? [...OAUTH_GRANT_TYPES];
  if (!responseTypes.includes("code")) {
    return oauthErrorResponse({
      error: "invalid_client_metadata",
      description: 'response_types wajib menyertakan "code" untuk aliran OAuth 2.1.',
      status: 400,
    });
  }
  if (!rawGrantTypes.includes("authorization_code")) {
    return oauthErrorResponse({
      error: "invalid_client_metadata",
      description:
        'grant_types wajib menyertakan "authorization_code" untuk aliran OAuth 2.1.',
      status: 400,
    });
  }

  const supportedGrantSet = new Set<string>(OAUTH_GRANT_TYPES);
  const filteredGrantTypes = [
    ...new Set(rawGrantTypes.filter((gt) => supportedGrantSet.has(gt))),
  ];

  const hasRedisConfigured =
    Boolean(process.env.UPSTASH_REDIS_REST_URL?.trim()) &&
    Boolean(process.env.UPSTASH_REDIS_REST_TOKEN?.trim());
  if (!hasRedisConfigured) {
    const recentGlobalCount = await countRecentDcrClients(
      new Date(Date.now() - ONE_HOUR_MS),
    );
    if (recentGlobalCount >= GLOBAL_DCR_HOURLY_CAP) {
      return oauthJsonResponse(
        {
          error: "temporarily_unavailable",
          error_description:
            "Batas global registrasi klien OAuth per jam tercapai. Coba lagi sebentar.",
        },
        {
          status: 429,
          headers: buildRateLimitHeaders(Date.now() + 60_000),
        },
      );
    }
  }

  const registered = await registerDcrClient({
    clientName: parsed.data.client_name,
    redirectUris: parsed.data.redirect_uris,
    grantTypes: filteredGrantTypes,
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
