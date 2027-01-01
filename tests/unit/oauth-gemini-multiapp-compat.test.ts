import { ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createOAuthConsentToken,
  inspectOAuthConsentToken,
} from "@/core/oauth";
import { createCombinedMcpServer } from "@/mcp/combined-server";
import { handleOAuthMcpHttpRequest } from "@/mcp/oauth-http-handler";
import {
  dcrRegisterSchema,
  oauthAuthorizeDecisionSchema,
} from "@/lib/schemas/oauth";
import { designSandboxDepsSchema } from "@/lib/schemas/design";
import { normalizeAcceptHeaderForJsonTransport } from "@/mcp/http-body";

const mockState = vi.hoisted(() => ({
  createdClients: [] as Array<Record<string, unknown>>,
}));

const mockDb = vi.hoisted(() => ({
  execute: vi.fn(async () => ({ rows: [{ count: 0 }] })),
  insert: () => ({
    values: (vals: Record<string, unknown>) => ({
      returning: async () => {
        const row = {
          id: `client-${mockState.createdClients.length + 1}`,
          createdAt: new Date(),
          ...vals,
        };
        mockState.createdClients.push(row);
        return [row];
      },
    }),
  }),
  select: () => ({
    from: () => ({
      where: () => ({
        limit: async () => [],
      }),
    }),
  }),
}));

vi.mock("@/db/client", () => ({
  getDb: () => mockDb,
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(mockDb),
}));

const VALID_CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

function hasForbiddenKey(node: unknown, keyName: string): boolean {
  if (Array.isArray(node)) {
    return node.some((item) => hasForbiddenKey(item, keyName));
  }
  if (!node || typeof node !== "object") {
    return false;
  }
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === keyName) return true;
    if (hasForbiddenKey(v, keyName)) return true;
  }
  return false;
}

function hasObjectAdditionalProperties(node: unknown): boolean {
  if (Array.isArray(node)) {
    return node.some((item) => hasObjectAdditionalProperties(item));
  }
  if (!node || typeof node !== "object") {
    return false;
  }
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === "additionalProperties" && v !== null && typeof v === "object") {
      return true;
    }
    if (hasObjectAdditionalProperties(v)) return true;
  }
  return false;
}

function hasEmptyObjectWithoutProperties(node: unknown): boolean {
  if (Array.isArray(node)) {
    return node.some((item) => hasEmptyObjectWithoutProperties(item));
  }
  if (!node || typeof node !== "object") {
    return false;
  }
  const rec = node as Record<string, unknown>;
  if (
    rec.type === "object" &&
    (!rec.properties ||
      typeof rec.properties !== "object" ||
      Object.keys(rec.properties as Record<string, unknown>).length === 0)
  ) {
    return true;
  }
  return Object.values(rec).some((v) => hasEmptyObjectWithoutProperties(v));
}

function hasNullTypeOrDefault(node: unknown): boolean {
  if (Array.isArray(node)) {
    return node.some((item) => hasNullTypeOrDefault(item));
  }
  if (!node || typeof node !== "object") {
    return false;
  }
  const rec = node as Record<string, unknown>;
  if (rec.type === "null") return true;
  if (Array.isArray(rec.type) && rec.type.includes("null")) return true;
  if ("default" in rec && rec.default === null) return true;
  return Object.values(rec).some((v) => hasNullTypeOrDefault(v));
}

describe("Gemini & multi-app MCP OAuth 2.1 compatibility", () => {
  beforeEach(() => {
    mockState.createdClients = [];
    mockDb.execute.mockClear();
  });

  it("accepts long Google/Gemini OAuth state up to 8192 chars and rejects 8193 chars", () => {
    const basePayload = {
      decision: "approve" as const,
      consent_token: "token-placeholder-123456",
      client_id: "vkcl_example",
      redirect_uri: "https://oauth-redirect.googleusercontent.com/r/vibekit",
      code_challenge: VALID_CHALLENGE,
      code_challenge_method: "S256" as const,
      resource: "https://vibekit-mu-ten.vercel.app/api/oauth/all/mcp",
      scopes: ["vibekit", "designkit", "offline_access"] as const,
    };

    expect(
      oauthAuthorizeDecisionSchema.safeParse({
        ...basePayload,
        state: "s".repeat(2_500),
      }).success,
    ).toBe(true);

    expect(
      oauthAuthorizeDecisionSchema.safeParse({
        ...basePayload,
        state: "s".repeat(8_193),
      }).success,
    ).toBe(false);
  });

  it("keeps consent_token compact via stHash even with 3000-char state and binds exact state", () => {
    const longState = "g".repeat(3_000);
    const binding = {
      userId: "user-1",
      clientId: "vkcl_google",
      redirectUri: "https://oauth-redirect.googleusercontent.com/r/test",
      codeChallenge: VALID_CHALLENGE,
      scopes: ["vibekit", "designkit", "offline_access"] as Array<
        "vibekit" | "designkit" | "offline_access"
      >,
      resource: "https://vibekit-mu-ten.vercel.app/api/oauth/all/mcp",
      state: longState,
    };

    const token = createOAuthConsentToken(binding);
    expect(token.length).toBeLessThan(600);
    expect(inspectOAuthConsentToken(token, binding).ok).toBe(true);

    const tamperedState = `${longState.slice(0, -1)}x`;
    expect(
      inspectOAuthConsentToken(token, { ...binding, state: tamperedState }).ok,
    ).toBe(false);

    const emptyToken = createOAuthConsentToken({ ...binding, state: "" });
    expect(
      inspectOAuthConsentToken(emptyToken, { ...binding, state: "" }).ok,
    ).toBe(true);
    expect(
      inspectOAuthConsentToken(emptyToken, { ...binding, state: null }).ok,
    ).toBe(false);
  });

  it("normalizes empty DCR arrays and accepts extra response_types containing code", async () => {
    const parsedEmpty = dcrRegisterSchema.safeParse({
      redirect_uris: ["https://oauth-redirect.googleusercontent.com/r/app"],
      grant_types: [],
      response_types: [],
    });
    expect(parsedEmpty.success).toBe(true);
    if (parsedEmpty.success) {
      expect(parsedEmpty.data.grant_types).toBeUndefined();
      expect(parsedEmpty.data.response_types).toBeUndefined();
    }

    const { POST } = await import("@/app/api/oauth/register/route");
    const okRes = await POST(
      new Request("https://vibekit.example.com/api/oauth/register", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "198.51.100.77",
        },
        body: JSON.stringify({
          redirect_uris: [
            "https://oauth-redirect.googleusercontent.com/r/vibekit",
          ],
          response_types: ["code", "id_token"],
        }),
      }),
    );
    expect(okRes.status).toBe(201);
    const okJson = (await okRes.json()) as {
      client_name: string;
      response_types: string[];
    };
    expect(okJson.response_types).toEqual(["code"]);
    expect(okJson.client_name).toBe("Google Gemini");

    const badRes = await POST(
      new Request("https://vibekit.example.com/api/oauth/register", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "198.51.100.78",
        },
        body: JSON.stringify({
          redirect_uris: [
            "https://oauth-redirect.googleusercontent.com/r/vibekit",
          ],
          response_types: ["token"],
        }),
      }),
    );
    expect(badRes.status).toBe(400);
  });

  it("strips $schema and propertyNames from all 30 combined MCP tool schemas", async () => {
    const server = createCombinedMcpServer({
      auth: {
        userId: "user-1",
        tokenId: "token-1",
        scopedProjectId: null,
        scopes: ["vibekit", "designkit"],
      },
      appBaseUrl: "https://vibekit.example.com",
      deps: {
        authenticate: vi.fn(),
        listProjects: vi.fn().mockResolvedValue([]),
        listDesignProjects: vi.fn().mockResolvedValue([]),
      },
    });

    const listToolsHandler = (
      server as unknown as {
        _requestHandlers: Map<
          string,
          (req: { method: string; params: Record<string, never> }) => Promise<{
            tools: Array<{
              name: string;
              inputSchema: { type?: string; properties?: Record<string, unknown> };
            }>;
          }>
        >;
      }
    )._requestHandlers.get(ListToolsRequestSchema.shape.method.value)!;

    const result = await listToolsHandler({
      method: "tools/list",
      params: {},
    });
    expect(result.tools).toHaveLength(30);
    for (const tool of result.tools) {
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.inputSchema.properties).toBeDefined();
      expect(hasForbiddenKey(tool.inputSchema, "$schema")).toBe(false);
      expect(hasForbiddenKey(tool.inputSchema, "propertyNames")).toBe(false);
      expect(hasForbiddenKey(tool.inputSchema, "additionalProperties")).toBe(false);
      expect(hasForbiddenKey(tool.inputSchema, "exclusiveMinimum")).toBe(false);
      expect(hasObjectAdditionalProperties(tool.inputSchema)).toBe(false);
      expect(hasNullTypeOrDefault(tool.inputSchema)).toBe(false);
      const props = tool.inputSchema.properties ?? {};
      for (const propVal of Object.values(props)) {
        if (
          propVal &&
          typeof propVal === "object" &&
          (propVal as Record<string, unknown>).format === "uuid"
        ) {
          throw new Error(`Tool ${tool.name} still emits format: "uuid"`);
        }
        expect(hasEmptyObjectWithoutProperties(propVal)).toBe(false);
      }
      const toolWithAnn = tool as {
        annotations?: { readOnlyHint?: boolean };
      };
      expect(toolWithAnn.annotations).toBeDefined();
      if (
        tool.name === "ping" ||
        tool.name.startsWith("get_") ||
        tool.name.startsWith("list_")
      ) {
        expect(toolWithAnn.annotations?.readOnlyHint).toBe(true);
      }
    }

    expect(
      designSandboxDepsSchema.safeParse({ three: "0.170.0" }).success,
    ).toBe(true);
    const arrParsed = designSandboxDepsSchema.safeParse([
      { name: "three", version: "0.170.0" },
    ]);
    expect(arrParsed.success).toBe(true);
    if (arrParsed.success) {
      expect(arrParsed.data.three).toBe("0.170.0");
    }

    const upperReq = normalizeAcceptHeaderForJsonTransport(
      new Request("https://vibekit.example.com/api/oauth/all/mcp", {
        method: "POST",
        headers: { accept: "APPLICATION/JSON, TEXT/EVENT-STREAM" },
      }),
    );
    expect(upperReq.headers.get("accept")).toBe(
      "application/json, text/event-stream",
    );

    const appWildcardReq = normalizeAcceptHeaderForJsonTransport(
      new Request("https://vibekit.example.com/api/oauth/all/mcp", {
        method: "POST",
        headers: { accept: "application/*" },
      }),
    );
    expect(appWildcardReq.headers.get("accept")).toBe(
      "application/json, text/event-stream",
    );

    const qZeroReq = normalizeAcceptHeaderForJsonTransport(
      new Request("https://vibekit.example.com/api/oauth/all/mcp", {
        method: "POST",
        headers: { accept: "application/json;q=0" },
      }),
    );
    expect(qZeroReq.headers.get("accept")).toBe("application/json;q=0");
  });

  it("accepts Accept: application/json and */* on JSON MCP transport while rejecting text/plain with 406", async () => {
    const initPayload = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "gemini-test", version: "1.0.0" },
      },
    });

    const sendWithAccept = (accept: string) =>
      handleOAuthMcpHttpRequest(
        new Request("https://vibekit.example.com/api/oauth/all/mcp", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept,
            authorization: "Bearer vko_valid_token",
            "x-forwarded-for": "203.0.113.50",
          },
          body: initPayload,
        }),
        {
          endpointPath: "/api/oauth/all/mcp",
          requiredScopes: ["vibekit", "designkit"],
          createServer: createCombinedMcpServer,
          authenticateOAuth: async () => ({
            ok: true,
            context: {
              userId: "user-1",
              tokenId: "token-1",
              scopedProjectId: null,
              scopes: ["vibekit", "designkit"],
            },
          }),
        },
        {
          authenticate: vi.fn(),
          listProjects: vi.fn().mockResolvedValue([]),
          listDesignProjects: vi.fn().mockResolvedValue([]),
          appBaseUrl: "https://vibekit.example.com",
        },
      );

    const jsonRes = await sendWithAccept("application/json");
    expect(jsonRes.status).toBe(200);
    const jsonBody = (await jsonRes.json()) as {
      result?: { serverInfo?: { name?: string } };
    };
    expect(jsonBody.result?.serverInfo?.name).toBe("vibekit-all");

    const anyRes = await sendWithAccept("*/*");
    expect(anyRes.status).toBe(200);

    const plainRes = await sendWithAccept("text/plain");
    expect(plainRes.status).toBe(406);
  });
});
