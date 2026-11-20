import {
  buildProtectedResourceMetadataResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return buildProtectedResourceMetadataResponse(request, {
    resourcePath: "/api/oauth/mcp",
    scopesSupported: ["vibekit", "offline_access"],
    resourceName: "VibeKit MCP",
  });
}

export async function OPTIONS() {
  return oauthOptionsResponse();
}
