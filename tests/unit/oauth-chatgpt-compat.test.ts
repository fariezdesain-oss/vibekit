import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockState = vi.hoisted(() => ({
  recentDcrCount: 0,
  createdClients: [] as Array<Record<string, unknown>>,
}));

const mockDb = vi.hoisted(() => ({
  execute: vi.fn(async () => ({
    rows: [{ count: mockState.recentDcrCount }],
  })),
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

describe("Task 1: DCR rate limiter resilience without Upstash Redis", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevRedisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  beforeEach(() => {
    mockState.recentDcrCount = 0;
    mockState.createdClients = [];
    mockDb.execute.mockClear();
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    if (prevNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
    if (prevRedisUrl !== undefined) {
      process.env.UPSTASH_REDIS_REST_URL = prevRedisUrl;
    } else {
      delete process.env.UPSTASH_REDIS_REST_URL;
    }
    if (prevRedisToken !== undefined) {
      process.env.UPSTASH_REDIS_REST_TOKEN = prevRedisToken;
    } else {
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
    }
    vi.restoreAllMocks();
  });

  it("allows valid DCR in production without Upstash Redis and enforces per-IP limit of 10/hour via in-memory fallback", async () => {
    const { POST: postRegister } = await import("@/app/api/oauth/register/route");
    const ip = "198.51.100.201";

    for (let i = 0; i < 10; i++) {
      const res = await postRegister(
        new Request("https://vibekit.app/api/oauth/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify({
            client_name: `ChatGPT ${i}`,
            redirect_uris: ["https://chatgpt.com/connector/oauth/cb_123"],
            token_endpoint_auth_method: "none",
          }),
        }),
      );
      expect(res.status).toBe(201);
    }

    const eleventh = await postRegister(
      new Request("https://vibekit.app/api/oauth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({
          client_name: "ChatGPT 11",
          redirect_uris: ["https://chatgpt.com/connector/oauth/cb_123"],
          token_endpoint_auth_method: "none",
        }),
      }),
    );
    expect(eleventh.status).toBe(429);
    expect(Number(eleventh.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
  });

  it("enforces global DB cap of 60 DCR clients/hour when Upstash Redis is not configured", async () => {
    mockState.recentDcrCount = 60;
    const { POST: postRegister } = await import("@/app/api/oauth/register/route");

    const res = await postRegister(
      new Request("https://vibekit.app/api/oauth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.202",
        },
        body: JSON.stringify({
          client_name: "ChatGPT",
          redirect_uris: ["https://chatgpt.com/connector/oauth/cb_123"],
          token_endpoint_auth_method: "none",
        }),
      }),
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBeTruthy();
  });

  it("fails closed with 503 when Upstash Redis IS configured but errors", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
    process.env.UPSTASH_REDIS_REST_TOKEN = "fake-token";
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.resetModules();
    vi.doMock("@/lib/ratelimit", async () => {
      const actual = await vi.importActual<typeof import("@/lib/ratelimit")>(
        "@/lib/ratelimit",
      );
      return {
        ...actual,
        checkRateLimit: vi.fn(async () => ({
          allowed: false,
          unavailable: true,
        })),
      };
    });

    try {
      const { POST: postRegister } = await import("@/app/api/oauth/register/route");
      const res = await postRegister(
        new Request("https://vibekit.app/api/oauth/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "198.51.100.203",
          },
          body: JSON.stringify({
            client_name: "ChatGPT",
            redirect_uris: ["https://chatgpt.com/connector/oauth/cb_123"],
            token_endpoint_auth_method: "none",
          }),
        }),
      );
      expect(res.status).toBe(503);
    } finally {
      vi.doUnmock("@/lib/ratelimit");
      vi.resetModules();
      errSpy.mockRestore();
    }
  });
});

describe("Task 2: RFC 7591 DCR & CIMD compatibility for ChatGPT, Gemini, and Meta Muse", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevRedisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  beforeEach(() => {
    mockState.recentDcrCount = 0;
    mockState.createdClients = [];
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    if (prevNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
    if (prevRedisUrl !== undefined) {
      process.env.UPSTASH_REDIS_REST_URL = prevRedisUrl;
    } else {
      delete process.env.UPSTASH_REDIS_REST_URL;
    }
    if (prevRedisToken !== undefined) {
      process.env.UPSTASH_REDIS_REST_TOKEN = prevRedisToken;
    } else {
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
    }
  });

  it("accepts real-world ChatGPT DCR payloads with empty/null optional fields, extra RFC 7591 metadata, and extra grant_types", async () => {
    const { POST: postRegister } = await import("@/app/api/oauth/register/route");

    const res = await postRegister(
      new Request("https://vibekit.app/api/oauth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.210",
        },
        body: JSON.stringify({
          client_name: "",
          scope: null,
          token_endpoint_auth_method: null,
          client_uri: "https://chatgpt.com",
          software_id: "openai-chatgpt",
          redirect_uris: ["https://chatgpt.com/connector/oauth/cb_123"],
          grant_types: [
            "authorization_code",
            "refresh_token",
            "client_credentials",
          ],
          response_types: ["code"],
        }),
      }),
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      client_name: string;
      grant_types: string[];
      token_endpoint_auth_method: string;
    };
    expect(body.client_name).toBe("ChatGPT");
    expect(body.grant_types).toEqual(["authorization_code", "refresh_token"]);
    expect(body.token_endpoint_auth_method).toBe("none");
  });

  it("still rejects invalid grant_types and response_types with 400", async () => {
    const { POST: postRegister } = await import("@/app/api/oauth/register/route");
    const ip = "198.51.100.211";

    for (const payload of [
      {
        redirect_uris: ["https://chatgpt.com/connector/oauth/cb_123"],
        grant_types: ["refresh_token"],
      },
      {
        redirect_uris: ["https://chatgpt.com/connector/oauth/cb_123"],
        response_types: [],
      },
      {
        redirect_uris: ["https://chatgpt.com/connector/oauth/cb_123"],
        response_types: ["token"],
      },
    ]) {
      const res = await postRegister(
        new Request("https://vibekit.app/api/oauth/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify(payload),
        }),
      );
      expect(res.status).toBe(400);
    }
  });

  it("infers friendly client names for Gemini and Meta Muse and accepts null fields in cimdMetadataSchema", async () => {
    const { POST: postRegister } = await import("@/app/api/oauth/register/route");
    const { cimdMetadataSchema } = await import("@/lib/schemas/oauth");
    const { CIMD_FETCH_TIMEOUT_MS } = await import(
      "@/db/repositories/oauth/types"
    );

    expect(CIMD_FETCH_TIMEOUT_MS).toBe(5_000);

    const parsedCimd = cimdMetadataSchema.safeParse({
      client_id: "https://chatgpt.com/oauth/client.json",
      client_name: "",
      redirect_uris: ["https://chatgpt.com/connector/oauth/cb_1"],
      token_endpoint_auth_method: null,
    });
    expect(parsedCimd.success).toBe(true);

    const geminiRes = await postRegister(
      new Request("https://vibekit.app/api/oauth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.212",
        },
        body: JSON.stringify({
          redirect_uris: ["https://gemini.google.com/oauth/callback"],
        }),
      }),
    );
    expect(geminiRes.status).toBe(201);
    expect(((await geminiRes.json()) as { client_name: string }).client_name).toBe(
      "Gemini",
    );

    const museRes = await postRegister(
      new Request("https://vibekit.app/api/oauth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.213",
        },
        body: JSON.stringify({
          redirect_uris: ["https://muse.ai/oauth/callback"],
        }),
      }),
    );
    expect(museRes.status).toBe(201);
    expect(((await museRes.json()) as { client_name: string }).client_name).toBe(
      "Meta Muse",
    );
  });
});

describe("Task 3: Path-inserted .well-known discovery aliases", () => {
  const ORIGIN = "https://vibekit.app";

  it("returns 200 AS metadata JSON with CORS for allowed OAuth MCP suffixes and 204 for OPTIONS", async () => {
    const authServerModPath =
      "@/app/.well-known/oauth-authorization-server/[...path]/route";
    const openIdModPath =
      "@/app/.well-known/openid-configuration/[...path]/route";
    const authServerMod = (await import(authServerModPath)) as {
      GET: (
        req: Request,
        ctx: { params: Promise<{ path: string[] }> },
      ) => Promise<Response>;
      OPTIONS: () => Promise<Response>;
    };
    const openIdMod = (await import(openIdModPath)) as {
      GET: (
        req: Request,
        ctx: { params: Promise<{ path: string[] }> },
      ) => Promise<Response>;
      OPTIONS: () => Promise<Response>;
    };

    const allowedPaths = [
      ["api", "oauth", "all", "mcp"],
      ["api", "oauth", "mcp"],
      ["api", "oauth", "designkit", "mcp"],
      ["api", "oauth"],
    ];

    for (const segments of allowedPaths) {
      const suffix = segments.join("/");
      const asRes = await authServerMod.GET(
        new Request(`${ORIGIN}/.well-known/oauth-authorization-server/${suffix}`),
        { params: Promise.resolve({ path: segments }) },
      );
      expect(asRes.status).toBe(200);
      expect(asRes.headers.get("Access-Control-Allow-Origin")).toBe("*");
      const asJson = (await asRes.json()) as Record<string, unknown>;
      expect(asJson.issuer).toBe(ORIGIN);
      expect(asJson.registration_endpoint).toBe(`${ORIGIN}/api/oauth/register`);

      const oidcRes = await openIdMod.GET(
        new Request(`${ORIGIN}/.well-known/openid-configuration/${suffix}`),
        { params: Promise.resolve({ path: segments }) },
      );
      expect(oidcRes.status).toBe(200);
      expect(oidcRes.headers.get("Access-Control-Allow-Origin")).toBe("*");
      const oidcJson = (await oidcRes.json()) as Record<string, unknown>;
      expect(oidcJson.issuer).toBe(ORIGIN);
      expect(oidcJson.registration_endpoint).toBe(`${ORIGIN}/api/oauth/register`);
    }

    const asOpt = await authServerMod.OPTIONS();
    expect(asOpt.status).toBe(204);
    expect(asOpt.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const oidcOpt = await openIdMod.OPTIONS();
    expect(oidcOpt.status).toBe(204);
    expect(oidcOpt.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("returns 404 JSON (not HTML) for unknown sub-paths", async () => {
    const authServerModPath =
      "@/app/.well-known/oauth-authorization-server/[...path]/route";
    const openIdModPath =
      "@/app/.well-known/openid-configuration/[...path]/route";
    const authServerMod = (await import(authServerModPath)) as {
      GET: (
        req: Request,
        ctx: { params: Promise<{ path: string[] }> },
      ) => Promise<Response>;
    };
    const openIdMod = (await import(openIdModPath)) as {
      GET: (
        req: Request,
        ctx: { params: Promise<{ path: string[] }> },
      ) => Promise<Response>;
    };

    const asNotFound = await authServerMod.GET(
      new Request(`${ORIGIN}/.well-known/oauth-authorization-server/random/path`),
      { params: Promise.resolve({ path: ["random", "path"] }) },
    );
    expect(asNotFound.status).toBe(404);
    expect((await asNotFound.json()) as { error?: string }).toMatchObject({
      error: "not_found",
    });

    const oidcNotFound = await openIdMod.GET(
      new Request(`${ORIGIN}/.well-known/openid-configuration/random/path`),
      { params: Promise.resolve({ path: ["random", "path"] }) },
    );
    expect(oidcNotFound.status).toBe(404);
    expect((await oidcNotFound.json()) as { error?: string }).toMatchObject({
      error: "not_found",
    });
  });
});
