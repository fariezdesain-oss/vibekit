import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse } from "next/server";
import {
  resolveCanonicalOrigin,
  resolveConfiguredProductionOrigin,
} from "@/core/oauth";
import { listDesignProjectsForMcp } from "@/db/repositories/design-projects-repo";
import { listProjectsForUser } from "@/db/repositories/projects-repo";
import { getTaskCountsMap } from "@/db/repositories/tasks-repo";
import {
  authenticateBearerToken,
  authenticateBearerTokenForScope,
  type ScopedTokenAuthResult,
} from "@/db/repositories/tokens-repo";
import {
  buildRateLimitHeaders,
  checkMcpRateLimit,
  checkRateLimit,
  extractClientIp,
} from "@/lib/ratelimit";
import type { TokenScope } from "@/lib/schemas/token";
import {
  normalizeAcceptHeaderForJsonTransport,
  readRequestTextWithLimit,
} from "@/mcp/http-body";
import { createVibeKitMcpServer } from "@/mcp/server";
import type { McpRuntimeDeps, McpToolExecutionContext } from "@/mcp/types";

const MAX_MCP_BODY_BYTES = 2_097_152; // 2 MB

function getAllowedOrigins(request: Request, appBaseUrl?: string): Set<string> {
  const allowed = new Set<string>();
  allowed.add(resolveCanonicalOrigin(request, appBaseUrl));

  if (!resolveConfiguredProductionOrigin()) {
    try {
      allowed.add(new URL(request.url).origin);
    } catch {
      // ignore invalid request.url
    }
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
  async listProjects(userId: string, scopedProjectId?: string | null) {
    const rows = await listProjectsForUser(userId, 20, scopedProjectId);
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
  listDesignProjects: listDesignProjectsForMcp,
};

export interface ScopedMcpHandlerOptions {
  requiredScope: TokenScope;
  createServer: (ctx: McpToolExecutionContext) => Server;
  authenticateScoped?: (
    authorizationHeader: string | null | undefined,
    requiredScope: TokenScope,
  ) => Promise<ScopedTokenAuthResult>;
}

export async function handleScopedMcpHttpRequest(
  request: Request,
  options: ScopedMcpHandlerOptions,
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
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const preAuthRate = await checkRateLimit(
    `mcp-ip:${extractClientIp(request)}`,
    { limit: 120, window: "1 m", prefix: "vibekit:mcp-ip" },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
  );
  if (!preAuthRate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: preAuthRate.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
          message: preAuthRate.unavailable
            ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
            : "Terlalu banyak permintaan ke endpoint MCP. Tunggu sebentar lalu coba lagi.",
        },
      },
      {
        status: preAuthRate.unavailable ? 503 : 429,
        headers: {
          "Cache-Control": "no-store",
          ...buildRateLimitHeaders(preAuthRate.resetAt),
        },
      },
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
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  let authContext = null;
  if (deps !== defaultDeps && !options.authenticateScoped) {
    const legacyAuth = await deps.authenticate(
      request.headers.get("authorization"),
    );
    if (!legacyAuth) {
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
            "Cache-Control": "no-store",
          },
        },
      );
    }
    if (
      legacyAuth.scopes &&
      !legacyAuth.scopes.includes(options.requiredScope)
    ) {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN_SCOPE",
            message: `Token ini tidak memiliki scope "${options.requiredScope}". Tambahkan scope di halaman Koneksi Agent.`,
          },
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    authContext = legacyAuth;
  } else {
    const authResult = await (
      options.authenticateScoped ?? authenticateBearerTokenForScope
    )(request.headers.get("authorization"), options.requiredScope);

    if (!authResult.ok) {
      if (authResult.status === 403) {
        return NextResponse.json(
          {
            error: {
              code: "FORBIDDEN_SCOPE",
              message: `Token ini tidak memiliki scope "${options.requiredScope}". Tambahkan scope di halaman Koneksi Agent.`,
            },
          },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        );
      }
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
            "Cache-Control": "no-store",
          },
        },
      );
    }
    authContext = authResult.context;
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
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const rateLimit = await checkMcpRateLimit(`user:${authContext.userId}`, {
    failClosedWhenConfigured: true,
    fallbackInMemory: true,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: rateLimit.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
          message: rateLimit.unavailable
            ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
            : "Batas 60 request per menit terlampaui. Tunggu sebentar lalu coba lagi.",
        },
      },
      {
        status: rateLimit.unavailable ? 503 : 429,
        headers: {
          "Cache-Control": "no-store",
          ...buildRateLimitHeaders(rateLimit.resetAt),
        },
      },
    );
  }

  let parsedBody: unknown;
  if (request.method === "POST") {
    const bodyRead = await readRequestTextWithLimit(request, MAX_MCP_BODY_BYTES);
    if (!bodyRead.ok) {
      return NextResponse.json(
        {
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "Ukuran body request MCP melebihi batas 2 MB.",
          },
        },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }
    try {
      parsedBody = JSON.parse(bodyRead.text);
    } catch {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          error: { code: -32700, message: "Parse error: JSON tidak valid." },
          id: null,
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const appBaseUrl = (
    deps.appBaseUrl ?? resolveCanonicalOrigin(request)
  ).replace(/\/+$/, "");

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: MAX_MCP_BODY_BYTES,
  });

  const server = options.createServer({
    auth: authContext,
    appBaseUrl,
    deps,
  });

  await server.connect(transport);

  try {
    const normalizedRequest = normalizeAcceptHeaderForJsonTransport(request);
    const response = await transport.handleRequest(normalizedRequest, {
      parsedBody,
    });
    const headers = new Headers(response.headers);
    if (!headers.has("Cache-Control")) {
      headers.set("Cache-Control", "no-store");
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } finally {
    await server.close();
  }
}

export async function handleMcpHttpRequest(
  request: Request,
  deps: McpRuntimeDeps = defaultDeps,
): Promise<Response> {
  return handleScopedMcpHttpRequest(
    request,
    {
      requiredScope: "vibekit",
      createServer: createVibeKitMcpServer,
    },
    deps,
  );
}
