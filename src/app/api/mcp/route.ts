import { handleMcpHttpRequest } from "@/mcp/http-handler";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request) {
  return handleMcpHttpRequest(request);
}

export async function GET(request: Request) {
  return handleMcpHttpRequest(request);
}

export async function DELETE(request: Request) {
  return handleMcpHttpRequest(request);
}

