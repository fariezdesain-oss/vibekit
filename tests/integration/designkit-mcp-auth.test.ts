import { describe, expect, it } from "vitest";
import { createDesignKitMcpServer } from "@/mcp/designkit/server";
import { handleScopedMcpHttpRequest } from "@/mcp/http-handler";

describe("DesignKit MCP endpoint auth & scope isolation", () => {
  it("returns 403 FORBIDDEN_SCOPE when token lacks designkit scope, 405 on GET, and 200 on tools/list with designkit scope", async () => {
    const forbiddenRes = await handleScopedMcpHttpRequest(
      new Request("http://localhost:3000/api/designkit/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer vk_only_vibekit",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
      {
        requiredScope: "designkit",
        createServer: createDesignKitMcpServer,
        authenticateScoped: async () => ({
          ok: false,
          status: 403,
          code: "FORBIDDEN_SCOPE",
        }),
      },
    );
    expect(forbiddenRes.status).toBe(403);

    const methodNotAllowedRes = await handleScopedMcpHttpRequest(
      new Request("http://localhost:3000/api/designkit/mcp", {
        method: "GET",
        headers: { Authorization: "Bearer vk_dual_scope" },
      }),
      {
        requiredScope: "designkit",
        createServer: createDesignKitMcpServer,
        authenticateScoped: async () => ({
          ok: true,
          context: {
            tokenId: "tok-1",
            userId: "user-1",
            scopedProjectId: null,
            scopes: ["vibekit", "designkit"],
          },
        }),
      },
    );
    expect(methodNotAllowedRes.status).toBe(405);

    const listRes = await handleScopedMcpHttpRequest(
      new Request("http://localhost:3000/api/designkit/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer vk_dual_scope",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
      }),
      {
        requiredScope: "designkit",
        createServer: createDesignKitMcpServer,
        authenticateScoped: async () => ({
          ok: true,
          context: {
            tokenId: "tok-1",
            userId: "user-1",
            scopedProjectId: null,
            scopes: ["vibekit", "designkit"],
          },
        }),
      },
    );
    expect(listRes.status).toBe(200);
    const json = (await listRes.json()) as {
      result?: { tools?: Array<{ name: string }> };
    };
    expect(json.result?.tools?.map((t) => t.name)).toContain("get_design_status");
  });
});

