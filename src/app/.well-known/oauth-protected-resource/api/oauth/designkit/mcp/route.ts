import {
  buildProtectedResourceMetadataResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return buildProtectedResourceMetadataResponse(request, {
    resourcePath: "/api/oauth/designkit/mcp",
    scopesSupported: ["designkit", "offline_access"],
    resourceName: "DesignKit MCP",
  });
}

export async function OPTIONS() {
  return oauthOptionsResponse();
}
