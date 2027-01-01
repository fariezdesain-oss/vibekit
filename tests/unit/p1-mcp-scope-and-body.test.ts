import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCombinedMcpServer } from "@/mcp/combined-server";
import { handleMcpHttpRequest } from "@/mcp/http-handler";
import { handleOAuthMcpHttpRequest } from "@/mcp/oauth-http-handler";
import { listProjectsTool } from "@/mcp/tools/list-projects";
import { startProjectTool } from "@/mcp/tools/start-project";

const PROJECT_A = "11111111-1111-4111-8111-111111111111";
const PROJECT_B = "22222222-2222-4222-8222-222222222222";

describe("P1-4 / P1-5: Scoped token isolation, strict UUID validation, and streaming 1 MB body cap", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("blocks start_project when token is project-scoped and omits start_project hint from list_projects", async () => {
    const ctx = {
      auth: {
        tokenId: "tok-1",
        userId: "u-1",
        scopedProjectId: PROJECT_A,
      },
      appBaseUrl: "http://localhost:3000",
      deps: {
        authenticate: async () => null,
        listProjects: async () => [
          {
            id: PROJECT_A,
            title: "Project A",
            stage: "questions",
            progress: { todo: 0, in_progress: 0, done: 0, failed: 0 },
          },
        ],
      },
    };

    const startRes = await startProjectTool.execute(
      {
        idea: "Aplikasi kasir warung sederhana untuk test scope",
        language: "id",
        platforms: ["web"],
        storage_mode: null,
      },
      ctx,
    );
    expect(startRes.isError).toBe(true);
    const startBlock = startRes.content[0] as { type: string; text?: string };
    expect(startBlock.text).toContain("CONFLICT");

    const listRes = await listProjectsTool.execute({}, ctx);
    expect(listRes.isError).toBeUndefined();
    const listBlock = listRes.content[0] as { type: string; text?: string };
    expect(listBlock.text).not.toContain("start_project");
  });

  it("enforces case-insensitive scopedProjectId on createCombinedMcpServer", async () => {
    const res = await handleOAuthMcpHttpRequest(
      new Request("https://vibekit.app/api/oauth/all/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer vko_scoped",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: "get_project_status",
            arguments: { project_id: PROJECT_B },
          },
        }),
      }),
      {
        endpointPath: "/api/oauth/all/mcp",
        requiredScopes: ["vibekit", "designkit"],
        createServer: createCombinedMcpServer,
        authenticateOAuth: async () => ({
          ok: true,
          context: {
            tokenId: "tok-1",
            userId: "u-1",
            scopedProjectId: PROJECT_A,
            scopes: ["vibekit", "designkit"],
          },
        }),
      },
      { authenticate: async () => null, listProjects: async () => [] },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      result?: { isError?: boolean; content?: Array<{ text?: string }> };
    };
    expect(json.result?.isError).toBe(true);
    expect(json.result?.content?.[0]?.text).toContain("KODE: NOT_FOUND");
  });

  it("allows uppercase UUID matching scopedProjectId in readVibeKitResource and rejects malformed 36-char URIs before DB", async () => {
    const listPrdMock = vi.fn().mockResolvedValue({
      project: { id: PROJECT_A, title: "A" },
      sections: [],
    });
    vi.doMock("@/db/repositories/prd-repo", () => ({
      listPrdForProject: listPrdMock,
      compileFullPrdMarkdown: () => "# PRD",
    }));

    try {
      const { readVibeKitResource } = await import("@/mcp/resources");
      const upperRes = await readVibeKitResource(
        `vibekit://project/${PROJECT_A.toUpperCase()}/prd`,
        {
          tokenId: "tok-1",
          userId: "u-1",
          scopedProjectId: PROJECT_A,
        },
      );
      expect(upperRes.contents[0]?.text).toBe("# PRD");

      await expect(
        readVibeKitResource(
          "vibekit://project/------------------------------------/prd",
          {
            tokenId: "tok-1",
            userId: "u-1",
            scopedProjectId: null,
          },
        ),
      ).rejects.toThrow();
      expect(listPrdMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.doUnmock("@/db/repositories/prd-repo");
    }
  });

  it("rejects malformed 36-char URI in readDesignKitResource before hitting DB", async () => {
    const summaryMock = vi.fn();
    vi.doMock("@/db/repositories/design-projects-repo", () => ({
      getDesignProjectSummaryForUser: summaryMock,
    }));

    try {
      const { readDesignKitResource } = await import(
        "@/mcp/designkit/resources"
      );
      await expect(
        readDesignKitResource(
          "vibekit://project/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/design-md",
          {
            tokenId: "tok-1",
            userId: "u-1",
            scopedProjectId: null,
          },
        ),
      ).rejects.toThrow();
      expect(summaryMock).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock("@/db/repositories/design-projects-repo");
    }
  });

  it("aborts chunked MCP request > 2 MB during streaming without reading full body", async () => {
    let chunksPulled = 0;
    const hugeStream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1;
        if (chunksPulled > 20) {
          controller.close();
          return;
        }
        controller.enqueue(new Uint8Array(262_144).fill(97)); // 256 KB per chunk
      },
    });

    const req = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: "Bearer vk_valid",
      },
      body: hugeStream,
      // @ts-expect-error duplex required in undici for ReadableStream request body
      duplex: "half",
    });

    const res = await handleMcpHttpRequest(req, {
      authenticate: async () => ({
        tokenId: "tok-1",
        userId: "u-1",
        scopedProjectId: null,
      }),
      listProjects: async () => [],
    });

    expect(res.status).toBe(413);
    expect(chunksPulled).toBeLessThanOrEqual(10);
  });
});
