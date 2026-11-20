import { registerDcrClient } from "@/db/repositories/oauth-repo";
import {
  oauthErrorResponse,
  oauthJsonResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";
import { checkMcpRateLimit } from "@/lib/ratelimit";
import { dcrRegisterSchema } from "@/lib/schemas/oauth";

export const runtime = "nodejs";

export async function OPTIONS() {
  return oauthOptionsResponse();
}

export async function POST(request: Request) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const rate = await checkMcpRateLimit(`oauth-dcr:${clientIp}`);
  if (!rate.allowed) {
    return oauthErrorResponse({
      error: "temporarily_unavailable",
      description: "Terlalu banyak permintaan registrasi. Coba lagi sebentar.",
      status: 429,
    });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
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
