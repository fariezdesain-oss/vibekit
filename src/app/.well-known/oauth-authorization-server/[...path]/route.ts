import {
  buildPathInsertedAuthServerMetadataResponse,
  oauthOptionsResponse,
} from "@/lib/oauth-metadata";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  return buildPathInsertedAuthServerMetadataResponse(request, path);
}

export async function OPTIONS() {
  return oauthOptionsResponse();
}
