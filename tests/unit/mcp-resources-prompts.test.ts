import { describe, expect, it, vi } from "vitest";
import {
  ListResourceTemplatesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { getVibeKitPrompt, listVibeKitPrompts } from "@/mcp/prompts";
import {
  listVibeKitResourceTemplates,
  readVibeKitResource,
} from "@/mcp/resources";

describe("MCP resources and prompts", () => {
  it("exposes read-only project resource templates plus craft-guides and design kit-css", () => {
    const templates = listVibeKitResourceTemplates();
    const uris = templates.map((t) => t.uriTemplate);
    expect(uris).toContain("vibekit://project/{project_id}/prd");
    expect(uris).toContain("vibekit://project/{project_id}/structure");
    expect(uris).toContain("vibekit://project/{project_id}/tasks");
    expect(uris).toContain("vibekit://project/{project_id}/attachments");
    expect(uris).toContain("vibekit://project/{project_id}/design/kit-css");
    expect(uris).toContain("vibekit://designkit/craft-guides/{topic}");
    expect(uris).toContain("vibekit://guides/better-auth");
  });

  it("allows reading craft-guides and enforces scopedProjectId isolation on design/kit-css in readVibeKitResource", async () => {
    const authScoped = {
      userId: "u-1",
      tokenId: "tok-1",
      scopedProjectId: "11111111-1111-4111-8111-111111111111",
      scopes: ["vibekit" as const],
    };

    const guide = await readVibeKitResource(
      "vibekit://designkit/craft-guides/layout",
      authScoped,
    );
    expect(guide.contents[0]?.mimeType).toBe("text/markdown");
    expect((guide.contents[0]?.text ?? "").length).toBeGreaterThan(80);

    await expect(
      readVibeKitResource(
        "vibekit://project/22222222-2222-4222-8222-222222222222/design/kit-css",
        authScoped,
      ),
    ).rejects.toThrow(/akses/i);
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

      const kitCssUri =
        "vibekit://project/11111111-1111-4111-8111-111111111111/design/kit-css";
      await handler!({ method: "resources/read", params: { uri: kitCssUri } });
      expect(readDesignKitResourceMock).toHaveBeenCalledWith(
        kitCssUri,
        authCtx,
      );

      const tplHandler = (
        server as unknown as {
          _requestHandlers: Map<
            string,
            (req: { method: string }) => Promise<{
              resourceTemplates: Array<{ uriTemplate: string }>;
            }>
          >;
        }
      )._requestHandlers.get(
        ListResourceTemplatesRequestSchema.shape.method.value,
      );
      expect(tplHandler).toBeDefined();
      const tpls = await tplHandler!({
        method: ListResourceTemplatesRequestSchema.shape.method.value,
      });
      const uriTemplates = tpls.resourceTemplates.map((t) => t.uriTemplate);
      expect(
        uriTemplates.filter(
          (u) => u === "vibekit://project/{project_id}/design/kit-css",
        ),
      ).toHaveLength(1);
      expect(
        uriTemplates.filter(
          (u) => u === "vibekit://designkit/craft-guides/{topic}",
        ),
      ).toHaveLength(1);
    } finally {
      vi.doUnmock("@/mcp/designkit/resources");
      vi.resetModules();
    }
  });

  it("reads design/kit-css CSS for official Style Kit and informational CSS for Mode Bebas via readDesignKitResource", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    const getSummaryMock = vi
      .fn()
      .mockResolvedValueOnce({
        project: { id: projectId, title: "Toko", language: "id" },
        design: {
          platform: "web",
          foundationSlug: null,
          uiStyle: "neo-brutalism",
          tokensOverride: null,
        },
        pages: [],
      })
      .mockResolvedValueOnce({
        project: { id: projectId, title: "Toko", language: "id" },
        design: {
          platform: "web",
          foundationSlug: null,
          uiStyle: "custom",
          tokensOverride: null,
        },
        pages: [],
      });

    vi.resetModules();
    vi.doMock("@/db/repositories/design-projects-repo", () => ({
      getDesignProjectSummaryForUser: getSummaryMock,
    }));

    try {
      const { readDesignKitResource } = await import(
        "@/mcp/designkit/resources"
      );
      const auth = {
        userId: "u-1",
        tokenId: "tok-1",
        scopedProjectId: null,
        scopes: ["designkit" as const],
      };
      const uri = `vibekit://project/${projectId}/design/kit-css`;

      const neoCss = await readDesignKitResource(uri, auth);
      expect(neoCss.contents[0]?.mimeType).toBe("text/css");
      expect(neoCss.contents[0]?.text).toContain(".nb-card");

      const customCss = await readDesignKitResource(uri, auth);
      expect(customCss.contents[0]?.mimeType).toBe("text/css");
      expect(customCss.contents[0]?.text).toContain("Mode Bebas");
    } finally {
      vi.doUnmock("@/db/repositories/design-projects-repo");
      vi.resetModules();
    }
  });
});

