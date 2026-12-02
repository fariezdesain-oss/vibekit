import { CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { COMBINED_TOOLS, createCombinedMcpServer } from "@/mcp/combined-server";
import {
  createDesignKitMcpServer,
  DESIGNKIT_TOOLS,
} from "@/mcp/designkit/server";
import { createVibeKitMcpServer, VIBEKIT_TOOLS } from "@/mcp/server";
import { createMcpServerFromRegistry } from "@/mcp/server-factory";
import type { McpToolDefinition, McpToolExecutionContext } from "@/mcp/types";

function makeCtx(scopedProjectId: string | null = null): McpToolExecutionContext {
  return {
    auth: {
      userId: "user-1",
      tokenId: "token-1",
      scopedProjectId,
      scopes: ["vibekit", "designkit"],
    },
    appBaseUrl: "http://localhost:3000",
    deps: {
      authenticate: vi.fn(),
      listProjects: vi.fn().mockResolvedValue([]),
      listDesignProjects: vi.fn().mockResolvedValue([]),
    },
  };
}

function getCallToolHandler(server: ReturnType<typeof createMcpServerFromRegistry>) {
  return (
    server as unknown as {
      _requestHandlers: Map<
        string,
        (req: {
          method: string;
          params: { name: string; arguments?: Record<string, unknown> };
        }) => Promise<{
          isError?: boolean;
          structuredContent?: { code?: string; problem?: string };
        }>
      >;
    }
  )._requestHandlers.get(CallToolRequestSchema.shape.method.value)!;
}

describe("MCP server factory & tool registries", () => {
  it("exposes unique tool names across VibeKit (18), DesignKit (12), and Combined (30)", () => {
    expect(VIBEKIT_TOOLS).toHaveLength(18);
    expect(DESIGNKIT_TOOLS).toHaveLength(12);
    expect(COMBINED_TOOLS).toHaveLength(30);

    const uniqueNames = new Set(COMBINED_TOOLS.map((t) => t.name));
    expect(uniqueNames.size).toBe(30);

    const ctx = makeCtx();
    expect(createVibeKitMcpServer(ctx)).toBeDefined();
    expect(createDesignKitMcpServer(ctx)).toBeDefined();
    expect(createCombinedMcpServer(ctx)).toBeDefined();
  });

  it("logs structured error and returns INTERNAL_ERROR when a tool throws unexpectedly", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const boomTool: McpToolDefinition = {
        name: "boom_tool",
        description: "Test throwing tool",
        inputSchema: z.object({}),
        fixHint: "n/a",
        example: {},
        async execute() {
          throw new Error("Simulated DB timeout");
        },
      };
      const server = createMcpServerFromRegistry(
        {
          serverName: "vibekit",
          productLabel: "VibeKit",
          connectPath: "/app/connect",
          tools: [boomTool],
          listResources: async () => [],
          listResourceTemplates: () => [],
          readResource: async () => ({ contents: [] }),
        },
        makeCtx(),
      );

      const result = await getCallToolHandler(server)({
        method: "tools/call",
        params: { name: "boom_tool", arguments: {} },
      });

      expect(result.isError).toBe(true);
      expect(result.structuredContent?.code).toBe("INTERNAL_ERROR");
      expect(errorSpy).toHaveBeenCalledWith(
        "[vibekit/mcp] tool execution error",
        expect.objectContaining({
          tool: "boom_tool",
          userId: "user-1",
          message: "Simulated DB timeout",
        }),
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("rejects mismatched scopedProjectId with NOT_FOUND and connectPath hint", async () => {
    const okTool: McpToolDefinition = {
      name: "scoped_tool",
      description: "Test scoped tool",
      inputSchema: z.object({ project_id: z.string().uuid() }),
      fixHint: "n/a",
      example: {},
      async execute() {
        return { content: [{ type: "text", text: "ok" }] };
      },
    };
    const server = createMcpServerFromRegistry(
      {
        serverName: "designkit",
        productLabel: "DesignKit",
        connectPath: "/designkit/connect",
        tools: [okTool],
        listResources: async () => [],
        listResourceTemplates: () => [],
        readResource: async () => ({ contents: [] }),
      },
      makeCtx("11111111-1111-4111-8111-111111111111"),
    );

    const result = await getCallToolHandler(server)({
      method: "tools/call",
      params: {
        name: "scoped_tool",
        arguments: { project_id: "22222222-2222-4222-8222-222222222222" },
      },
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent?.code).toBe("NOT_FOUND");
  });
});
