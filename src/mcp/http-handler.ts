import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse } from "next/server";
import { listProjectsForUser } from "@/db/repositories/projects-repo";
import { getTaskCountsMap } from "@/db/repositories/tasks-repo";
import { authenticateBearerToken } from "@/db/repositories/tokens-repo";
import { checkMcpRateLimit } from "@/lib/ratelimit";
import { createVibeKitMcpServer } from "@/mcp/server";
import type { McpRuntimeDeps } from "@/mcp/types";

const MAX_MCP_BODY_BYTES = 1_048_576; // 1 MB (§9.1)

function getAllowedOrigins(request: Request, appBaseUrl?: string): Set<string> {
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    // ignore invalid request.url
  }

  const envAppUrl =
    appBaseUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL;
  if (envAppUrl) {
    try {
      allowed.add(new URL(envAppUrl).origin);
    } catch {
      // ignore invalid env URL
    }
  }
  return allowed;
}

function isAllowedOrigin(request: Request, appBaseUrl?: string): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    return true;
  }
  return getAllowedOrigins(request, appBaseUrl).has(originHeader);
}

const defaultDeps: McpRuntimeDeps = {
  authenticate: authenticateBearerToken,
  async listProjects(userId: string) {
    const rows = await listProjectsForUser(userId, 20);
    const countsMap = await getTaskCountsMap(rows.map((r) => r.id));
    return rows.map((p) => ({
      id: p.id,
      title: p.title,
      stage: p.stage,
      progress: countsMap.get(p.id) ?? {
        todo: 0,
        in_progress: 0,
        done: 0,
        failed: 0,
      },
    }));
  },
};

export async function handleMcpHttpRequest(
  request: Request,
  deps: McpRuntimeDeps = defaultDeps,
): Promise<Response> {
  if (!isAllowedOrigin(request, deps.appBaseUrl)) {
    return NextResponse.json(
      {
        error: {
          code: "FORBIDDEN_ORIGIN",
          message: "Origin tidak diizinkan mengakses endpoint MCP.",
        },
      },
      { status: 403 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_MCP_BODY_BYTES) {
    return NextResponse.json(
      {
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "Ukuran body request MCP melebihi batas 1 MB.",
        },
      },
      { status: 413 },
    );
  }

  const authContext = await deps.authenticate(
    request.headers.get("authorization"),
  );
  if (!authContext) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Token Bearer tidak valid atau sudah dicabut.",
        },
      },
      {
        status: 401,
        headers: {
          "WWW-Authenticate": "Bearer",
        },
      },
    );
  }

  if (request.method !== "POST") {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message:
            "Method not allowed: server MCP stateless hanya mendukung POST.",
        },
        id: null,
      },
      {
        status: 405,
        headers: {
          Allow: "POST",
        },
      },
    );
  }

  const rateLimit = await checkMcpRateLimit(authContext.tokenId);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Batas 60 request per menit terlampaui. Tunggu sebentar lalu coba lagi.",
        },
      },
      { status: 429 },
    );
  }

  let parsedBody: unknown;
  if (request.method === "POST") {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_MCP_BODY_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "Ukuran body request MCP melebihi batas 1 MB.",
          },
        },
        { status: 413 },
      );
    }
    try {
      parsedBody = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          error: { code: -32700, message: "Parse error: JSON tidak valid." },
          id: null,
        },
        { status: 400 },
      );
    }
  }

  const appBaseUrl =
    deps.appBaseUrl ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    new URL(request.url).origin;

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: MAX_MCP_BODY_BYTES,
  });

  const server = createVibeKitMcpServer({
    auth: authContext,
    appBaseUrl,
    deps,
  });

  await server.connect(transport);

  try {
    return await transport.handleRequest(request, { parsedBody });
  } finally {
    await server.close();
  }
}
