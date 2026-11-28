import { createDesignKitMcpServer } from "@/mcp/designkit/server";
import { handleScopedMcpHttpRequest } from "@/mcp/http-handler";

export const runtime = "nodejs";
export const maxDuration = 300;

async function handle(request: Request) {
  return handleScopedMcpHttpRequest(request, {
    requiredScope: "designkit",
    createServer: createDesignKitMcpServer,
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

