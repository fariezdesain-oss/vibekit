import {
  buildAuthorizationServerMetadataResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return buildAuthorizationServerMetadataResponse(request);
}

export async function OPTIONS() {
  return oauthOptionsResponse();
}
