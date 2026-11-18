import { describe, expect, it, vi } from "vitest";
import { handleMcpHttpRequest } from "@/mcp/http-handler";

function makeMcpRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost:3000/api/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("MCP HTTP authentication and transport", () => {
  it("returns 401 with WWW-Authenticate when Authorization header is missing or invalid", async () => {
    const authToken = vi.fn().mockResolvedValue(null);

    const resMissing = await handleMcpHttpRequest(
      makeMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      { authenticate: authToken, listProjects: async () => [] },
    );
    expect(resMissing.status).toBe(401);
    expect(resMissing.headers.get("WWW-Authenticate")).toBe("Bearer");

    const resInvalid = await handleMcpHttpRequest(
      makeMcpRequest(
        { jsonrpc: "2.0", id: 1, method: "initialize" },
        { Authorization: "Bearer vk_invalid" },
      ),
      { authenticate: authToken, listProjects: async () => [] },
    );
    expect(resInvalid.status).toBe(401);
    expect(resInvalid.headers.get("WWW-Authenticate")).toBe("Bearer");
  });

  it("rejects unknown Origin headers with 403", async () => {
    const res = await handleMcpHttpRequest(
      makeMcpRequest(
        { jsonrpc: "2.0", id: 1, method: "initialize" },
        {
          Authorization: "Bearer vk_valid",
          Origin: "https://evil.example.com",
        },
      ),
      {
        authenticate: async () => ({
          tokenId: "tok-1",
          userId: "user-1",
          scopedProjectId: null,
        }),
        listProjects: async () => [],
      },
    );
    expect(res.status).toBe(403);
  });

  it("handles initialize, tools/list, and ping tool call for valid bearer token", async () => {
    const deps = {
      authenticate: async () => ({
        tokenId: "tok-1",
        userId: "user-1",
        scopedProjectId: null,
      }),
      listProjects: async () => [],
    };

    const initRes = await handleMcpHttpRequest(
      makeMcpRequest(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-03-26",
            capabilities: {},
            clientInfo: { name: "vitest-client", version: "1.0.0" },
          },
        },
        { Authorization: "Bearer vk_valid" },
      ),
      deps,
    );
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as {
      result?: { serverInfo?: { name: string } };
    };
    expect(initJson.result?.serverInfo?.name).toBe("vibekit");

    const listRes = await handleMcpHttpRequest(
      makeMcpRequest(
        { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
        { Authorization: "Bearer vk_valid" },
      ),
      deps,
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      result?: { tools?: Array<{ name: string }> };
    };
    const toolNames = listJson.result?.tools?.map((t) => t.name) ?? [];
    expect(toolNames).toContain("ping");
    expect(toolNames).toContain("list_projects");

    const pingRes = await handleMcpHttpRequest(
      makeMcpRequest(
        {
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "ping", arguments: {} },
        },
        { Authorization: "Bearer vk_valid" },
      ),
      deps,
    );
    expect(pingRes.status).toBe(200);
    const pingJson = (await pingRes.json()) as {
      result?: { content?: Array<{ text?: string }> };
    };
    expect(pingJson.result?.content?.[0]?.text).toContain("STATUS: ok");
  });

  it("returns 405 Method Not Allowed with Allow: POST for stateless GET and DELETE requests", async () => {
    const authToken = vi.fn().mockResolvedValue({
      tokenId: "tok-1",
      userId: "user-1",
      scopedProjectId: null,
    });
    const deps = { authenticate: authToken, listProjects: async () => [] };

    const getUnauth = await handleMcpHttpRequest(
      new Request("http://localhost:3000/api/mcp", {
        method: "GET",
        headers: { Accept: "text/event-stream" },
      }),
      { authenticate: vi.fn().mockResolvedValue(null), listProjects: async () => [] },
    );
    expect(getUnauth.status).toBe(401);

    const getRes = await handleMcpHttpRequest(
      new Request("http://localhost:3000/api/mcp", {
        method: "GET",
        headers: {
          Accept: "text/event-stream",
          Authorization: "Bearer vk_valid",
        },
      }),
      deps,
    );
    expect(getRes.status).toBe(405);
    expect(getRes.headers.get("Allow")).toBe("POST");

    const delRes = await handleMcpHttpRequest(
      new Request("http://localhost:3000/api/mcp", {
        method: "DELETE",
        headers: {
          Authorization: "Bearer vk_valid",
        },
      }),
      deps,
    );
    expect(delRes.status).toBe(405);
    expect(delRes.headers.get("Allow")).toBe("POST");
  });
});

