import {
  buildProtectedResourceMetadataResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return buildProtectedResourceMetadataResponse(request, {
    resourcePath: "/api/oauth/all/mcp",
    scopesSupported: ["vibekit", "designkit", "offline_access"],
    resourceName: "VibeKit + DesignKit All-in-One MCP",
  });
}

export async function OPTIONS() {
  return oauthOptionsResponse();
}
