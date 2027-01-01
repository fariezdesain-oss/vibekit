import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse } from "next/server";
import {
  buildOAuthWwwAuthenticateHeader,
  type OAuthMcpEndpointPath,
  resolveCanonicalOrigin,
} from "@/core/oauth";
import {
  authenticateOAuthAccessTokenForScope,
  type OAuthScopedAuthResult,
} from "@/db/repositories/oauth-repo";
import { listDesignProjectsForMcp } from "@/db/repositories/design-projects-repo";
import { listProjectsForUser } from "@/db/repositories/projects-repo";
import { getTaskCountsMap } from "@/db/repositories/tasks-repo";
import {
  buildRateLimitHeaders,
  checkMcpRateLimit,
  checkRateLimit,
  extractClientIp,
} from "@/lib/ratelimit";
import { OAUTH_CORS_HEADERS, oauthOptionsResponse } from "@/lib/oauth-metadata";
import type { TokenScope } from "@/lib/schemas/token";
import {
  normalizeAcceptHeaderForJsonTransport,
  readRequestTextWithLimit,
} from "@/mcp/http-body";
import type { McpRuntimeDeps, McpToolExecutionContext } from "@/mcp/types";

const MAX_MCP_BODY_BYTES = 2_097_152;

const defaultOAuthDeps: McpRuntimeDeps = {
  authenticate: async () => null,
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

export interface OAuthMcpHandlerOptions {
  endpointPath: OAuthMcpEndpointPath;
  requiredScopes: readonly TokenScope[];
  createServer: (ctx: McpToolExecutionContext) => Server;
  authenticateOAuth?: (params: {
    authorizationHeader: string | null | undefined;
    requiredScopes: readonly TokenScope[];
    expectedResourceUrl: string;
  }) => Promise<OAuthScopedAuthResult>;
}

function withCorsHeaders(response: Response): Response {
  const nextHeaders = new Headers(response.headers);
  for (const [key, val] of Object.entries(OAUTH_CORS_HEADERS)) {
    if (!nextHeaders.has(key)) {
      nextHeaders.set(key, val);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  });
}

export async function handleOAuthMcpHttpRequest(
  request: Request,
  options: OAuthMcpHandlerOptions,
  deps: McpRuntimeDeps = defaultOAuthDeps,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return oauthOptionsResponse();
  }

  const origin = deps.appBaseUrl?.replace(/\/+$/, "") || resolveCanonicalOrigin(request);
  const expectedResourceUrl = `${origin}${options.endpointPath}`;
  const resourceMetadataUrl = `${origin}/.well-known/oauth-protected-resource${options.endpointPath}`;

  const preAuthRate = await checkRateLimit(
    `oauth-mcp-ip:${extractClientIp(request)}`,
    { limit: 120, window: "1 m", prefix: "vibekit:oauth:mcp-ip" },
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
          ...OAUTH_CORS_HEADERS,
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
          message: "Ukuran body request MCP melebihi batas 2 MB.",
        },
      },
      { status: 413, headers: OAUTH_CORS_HEADERS },
    );
  }

  const authResult = await (
    options.authenticateOAuth ?? authenticateOAuthAccessTokenForScope
  )({
    authorizationHeader: request.headers.get("authorization"),
    requiredScopes: options.requiredScopes,
    expectedResourceUrl,
  });

  if (!authResult.ok) {
    if (authResult.status === 403) {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN_SCOPE",
            message: `Token OAuth tidak memiliki scope yang diperlukan (${options.requiredScopes.join(" ")}).`,
          },
        },
        {
          status: 403,
          headers: {
            ...OAUTH_CORS_HEADERS,
            "WWW-Authenticate": buildOAuthWwwAuthenticateHeader({
              resourceMetadataUrl,
              error: "insufficient_scope",
              scope: options.requiredScopes.join(" "),
            }),
          },
        },
      );
    }

    const hasAuthHeader = Boolean(request.headers.get("authorization")?.trim());
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Token OAuth Bearer tidak ditemukan, tidak valid, atau kedaluwarsa.",
        },
      },
      {
        status: 401,
        headers: {
          ...OAUTH_CORS_HEADERS,
          "WWW-Authenticate": buildOAuthWwwAuthenticateHeader({
            resourceMetadataUrl,
            ...(hasAuthHeader ? { error: "invalid_token" as const } : {}),
          }),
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
          message: "Method not allowed: server MCP OAuth stateless hanya mendukung POST.",
        },
        id: null,
      },
      {
        status: 405,
        headers: {
          ...OAUTH_CORS_HEADERS,
          Allow: "POST, OPTIONS",
        },
      },
    );
  }

  const rateLimit = await checkMcpRateLimit(`user:${authResult.context.userId}`, {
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
          ...OAUTH_CORS_HEADERS,
          ...buildRateLimitHeaders(rateLimit.resetAt),
        },
      },
    );
  }

  let parsedBody: unknown;
  const bodyRead = await readRequestTextWithLimit(request, MAX_MCP_BODY_BYTES);
  if (!bodyRead.ok) {
    return NextResponse.json(
      {
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "Ukuran body request MCP melebihi batas 2 MB.",
        },
      },
      { status: 413, headers: OAUTH_CORS_HEADERS },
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
      { status: 400, headers: OAUTH_CORS_HEADERS },
    );
  }

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: MAX_MCP_BODY_BYTES,
  });

  const server = options.createServer({
    auth: authResult.context,
    appBaseUrl: origin,
    deps,
  });

  await server.connect(transport);

  try {
    const normalizedRequest = normalizeAcceptHeaderForJsonTransport(request);
    const response = await transport.handleRequest(normalizedRequest, {
      parsedBody,
    });
    return withCorsHeaders(response);
  } finally {
    await server.close();
  }
}
