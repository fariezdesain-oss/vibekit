import { createCombinedMcpServer } from "@/mcp/combined-server";
import { handleOAuthMcpHttpRequest } from "@/mcp/oauth-http-handler";

export const runtime = "nodejs";
export const maxDuration = 300;

async function handle(request: Request) {
  return handleOAuthMcpHttpRequest(request, {
    endpointPath: "/api/oauth/all/mcp",
    requiredScopes: ["vibekit", "designkit"],
    createServer: createCombinedMcpServer,
  });
}

export async function POST(request: Request) {
  return handle(request);
}

export async function GET(request: Request) {
  return handle(request);
}

export async function DELETE(request: Request) {
  return handle(request);
}

export async function OPTIONS(request: Request) {
  return handle(request);
}
