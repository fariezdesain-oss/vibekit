import { NextResponse } from "next/server";
import { OAUTH_MCP_ENDPOINTS, resolveCanonicalOrigin } from "@/core/oauth";
import type { OAuthScope } from "@/lib/schemas/oauth";

const ALLOWED_DISCOVERY_SUFFIXES = new Set<string>([
  "/api/oauth",
  ...OAUTH_MCP_ENDPOINTS,
]);

export function buildPathInsertedAuthServerMetadataResponse(
  request: Request,
  segments: readonly string[],
): Response {
  const normalizedPath = `/${segments.join("/")}`.replace(/\/+$/, "");
  if (!ALLOWED_DISCOVERY_SUFFIXES.has(normalizedPath)) {
    return oauthErrorResponse({
      error: "not_found",
      description:
        "Metadata discovery OAuth untuk path tersebut tidak ditemukan.",
      status: 404,
    });
  }
  return buildAuthorizationServerMetadataResponse(request);
}

export const OAUTH_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Retry-After",
  "Cache-Control": "no-store",
};

export function oauthOptionsResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: OAUTH_CORS_HEADERS,
  });
}

export function oauthJsonResponse(
  body: unknown,
  init?: { status?: number; headers?: Record<string, string> },
): Response {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: {
      ...OAUTH_CORS_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}

export function oauthErrorResponse(params: {
  error: string;
  description: string;
  status: number;
  headers?: Record<string, string>;
}): Response {
  return oauthJsonResponse(
    {
      error: params.error,
      error_description: params.description,
    },
    { status: params.status, headers: params.headers },
  );
}

export function buildProtectedResourceMetadataResponse(
  request: Request,
  params: {
    resourcePath?: string;
    scopesSupported: readonly OAuthScope[];
    resourceName: string;
  },
): Response {
  const origin = resolveCanonicalOrigin(request);
  const resource = params.resourcePath ? `${origin}${params.resourcePath}` : origin;

  return oauthJsonResponse({
    resource,
    authorization_servers: [origin],
    scopes_supported: params.scopesSupported,
    bearer_methods_supported: ["header"],
    resource_name: params.resourceName,
  });
}

export function buildAuthorizationServerMetadataResponse(
  request: Request,
): Response {
  const origin = resolveCanonicalOrigin(request);

  return oauthJsonResponse({
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    revocation_endpoint: `${origin}/api/oauth/revoke`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: [
      "none",
      "client_secret_post",
      "client_secret_basic",
    ],
    revocation_endpoint_auth_methods_supported: [
      "none",
      "client_secret_post",
      "client_secret_basic",
    ],
    code_challenge_methods_supported: ["S256"],
    scopes_supported: ["vibekit", "designkit", "offline_access"],
    client_id_metadata_document_supported: true,
    service_documentation: `${origin}/app/connect`,
  });
}
