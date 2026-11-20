import {
  buildProtectedResourceMetadataResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return buildProtectedResourceMetadataResponse(request, {
    scopesSupported: ["vibekit", "designkit", "offline_access"],
    resourceName: "VibeKit & DesignKit MCP",
  });
}

export async function OPTIONS() {
  return oauthOptionsResponse();
}
