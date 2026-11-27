import { describe, expect, it, vi } from "vitest";
import { ReadResourceRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { getVibeKitPrompt, listVibeKitPrompts } from "@/mcp/prompts";
import { listVibeKitResourceTemplates } from "@/mcp/resources";

describe("MCP resources and prompts", () => {
  it("exposes the 3 read-only project resource templates", () => {
    const templates = listVibeKitResourceTemplates();
    const uris = templates.map((t) => t.uriTemplate);
    expect(uris).toContain("vibekit://project/{project_id}/prd");
    expect(uris).toContain("vibekit://project/{project_id}/structure");
    expect(uris).toContain("vibekit://project/{project_id}/tasks");
  });

  it("exposes mulai-project prompt and renders exact user message", () => {
    const prompts = listVibeKitPrompts();
    expect(prompts.map((p) => p.name)).toContain("mulai-project");

    const prompt = getVibeKitPrompt("mulai-project", {
      idea: "Aplikasi catatan harian",
    });
    expect(prompt.messages[0]?.content.text).toContain(
      "Aplikasi catatan harian",
    );
    expect(prompt.messages[0]?.content.text).toContain("LANGKAH_BERIKUTNYA");
  });

  it("combined MCP server routes design comment-attachment URIs to readDesignKitResource", async () => {
    const readDesignKitResourceMock = vi.fn().mockResolvedValue({
      contents: [
        {
          uri: "vibekit://project/11111111-1111-4111-8111-111111111111/design/comment-attachments/22222222-2222-4222-8222-222222222222",
          mimeType: "text/plain",
          text: "Attachment ok",
        },
      ],
    });
    vi.doMock("@/mcp/designkit/resources", async () => {
      const actual = await vi.importActual<
        typeof import("@/mcp/designkit/resources")
      >("@/mcp/designkit/resources");
      return {
        ...actual,
        readDesignKitResource: readDesignKitResourceMock,
      };
    });

    try {
      const { createCombinedMcpServer } = await import("@/mcp/combined-server");
      const authCtx = {
        userId: "u-1",
        tokenId: "tok-1",
        scopedProjectId: null,
        scopes: ["vibekit", "designkit"] as ("vibekit" | "designkit")[],
      };
      const server = createCombinedMcpServer({
        auth: authCtx,
        appBaseUrl: "http://localhost:3000",
        deps: {
          authenticate: vi.fn(),
          listProjects: vi.fn().mockResolvedValue([]),
          listDesignProjects: vi.fn().mockResolvedValue([]),
        },
      });
      const handler = (
        server as unknown as {
          _requestHandlers: Map<
            string,
            (req: { method: string; params: { uri: string } }) => Promise<unknown>
          >;
        }
      )._requestHandlers.get(ReadResourceRequestSchema.shape.method.value);
      expect(handler).toBeDefined();

      const uri =
        "vibekit://project/11111111-1111-4111-8111-111111111111/design/comment-attachments/22222222-2222-4222-8222-222222222222";
      await handler!({ method: "resources/read", params: { uri } });
      expect(readDesignKitResourceMock).toHaveBeenCalledWith(uri, authCtx);
    } finally {
      vi.doUnmock("@/mcp/designkit/resources");
    }
  });
});

