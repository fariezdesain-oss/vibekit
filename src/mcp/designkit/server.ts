import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { toJsonSchemaCompat } from "@modelcontextprotocol/sdk/server/zod-json-schema-compat.js";
import type { AnyObjectSchema } from "@modelcontextprotocol/sdk/server/zod-compat.js";
import {
  CallToolRequestSchema,
  ErrorCode,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  listDesignKitResourceTemplates,
  readDesignKitResource,
} from "@/mcp/designkit/resources";
import { addDesignPageTool } from "@/mcp/designkit/tools/add-design-page";
import { addDesignPagesTool } from "@/mcp/designkit/tools/add-design-pages";
import { getDesignContextTool } from "@/mcp/designkit/tools/get-design-context";
import { getDesignPageTool } from "@/mcp/designkit/tools/get-design-page";
import { getDesignStatusTool } from "@/mcp/designkit/tools/get-design-status";
import { getNextDesignWorkTool } from "@/mcp/designkit/tools/get-next-design-work";
import { listDesignCommentsTool } from "@/mcp/designkit/tools/list-design-comments";
import { resolveDesignCommentTool } from "@/mcp/designkit/tools/resolve-design-comment";
import { saveDesignNotesTool } from "@/mcp/designkit/tools/save-design-notes";
import { saveDesignPageTool } from "@/mcp/designkit/tools/save-design-page";
import { saveDesignPlanTool } from "@/mcp/designkit/tools/save-design-plan";
import { formatMcpError, formatZodMcpError } from "@/mcp/format";
import type { McpToolDefinition, McpToolExecutionContext } from "@/mcp/types";

const DESIGNKIT_TOOLS: McpToolDefinition[] = [
  getDesignStatusTool as unknown as McpToolDefinition,
  getDesignContextTool as unknown as McpToolDefinition,
  saveDesignPlanTool as unknown as McpToolDefinition,
  addDesignPageTool as unknown as McpToolDefinition,
  addDesignPagesTool as unknown as McpToolDefinition,
  getNextDesignWorkTool as unknown as McpToolDefinition,
  saveDesignPageTool as unknown as McpToolDefinition,
  getDesignPageTool as unknown as McpToolDefinition,
  listDesignCommentsTool as unknown as McpToolDefinition,
  resolveDesignCommentTool as unknown as McpToolDefinition,
  saveDesignNotesTool as unknown as McpToolDefinition,
];

export function createDesignKitMcpServer(
  ctx: McpToolExecutionContext,
): Server {
  const server = new Server(
    { name: "designkit", version: "0.1.0" },
    {
      capabilities: {
        tools: {},
        resources: {},
      },
    },
  );

  const toolMap = new Map<string, McpToolDefinition>(
    DESIGNKIT_TOOLS.map((tool) => [tool.name, tool]),
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: DESIGNKIT_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: toJsonSchemaCompat(
        tool.inputSchema as unknown as AnyObjectSchema,
        { strictUnions: true, pipeStrategy: "input" },
      ) as {
        type: "object";
        properties?: Record<string, object>;
        required?: string[];
      },
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = toolMap.get(request.params.name);
    if (!tool) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Tool "${request.params.name}" tidak ditemukan di DesignKit.`,
        fix: "Panggil tools/list untuk melihat daftar tool DesignKit yang tersedia.",
      });
    }

    const parsed = tool.inputSchema.safeParse(request.params.arguments ?? {});
    if (!parsed.success) {
      return formatZodMcpError(parsed.error, tool.fixHint, tool.example);
    }

    const maybeProjectId = (parsed.data as { project_id?: string }).project_id;
    if (
      ctx.auth.scopedProjectId &&
      maybeProjectId &&
      maybeProjectId.toLowerCase() !== ctx.auth.scopedProjectId.toLowerCase()
    ) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: "Token API ini tidak memiliki akses ke project tersebut.",
        fix: `Gunakan project_id ${ctx.auth.scopedProjectId} atau buat token user-wide baru di /designkit/connect.`,
      });
    }

    try {
      return await tool.execute(parsed.data, ctx);
    } catch (err) {
      console.error("[designkit/mcp] tool execution error", {
        tool: request.params.name,
        err,
      });
      return formatMcpError({
        code: "CONFLICT",
        problem: `Terjadi kesalahan internal saat menjalankan tool "${request.params.name}".`,
        fix: "Periksa input lalu ulangi pemanggilan tool; jika berulang, periksa log server.",
      });
    }
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    const scopedId = ctx.auth.scopedProjectId?.toLowerCase() ?? null;
    if (ctx.deps.listDesignProjects) {
      const designProjectsList = await ctx.deps.listDesignProjects(
        ctx.auth.userId,
        ctx.auth.scopedProjectId,
      );
      return {
        resources: designProjectsList.map((p) => ({
          uri: `vibekit://project/${p.id}/design-md`,
          name: `${p.title} - DESIGN.md`,
          mimeType: "text/markdown",
        })),
      };
    }

    const projects = await ctx.deps.listProjects(
      ctx.auth.userId,
      ctx.auth.scopedProjectId,
    );
    const visible = scopedId
      ? projects.filter((p) => p.id.toLowerCase() === scopedId)
      : projects;
    return {
      resources: visible.map((p) => ({
        uri: `vibekit://project/${p.id}/design-md`,
        name: `${p.title} - DESIGN.md`,
        mimeType: "text/markdown",
      })),
    };
  });

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: listDesignKitResourceTemplates(),
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    try {
      return await readDesignKitResource(request.params.uri, ctx.auth);
    } catch (err) {
      if (err instanceof McpError) throw err;
      throw new McpError(
        ErrorCode.InvalidParams,
        err instanceof Error ? err.message : "Resource tidak dapat dibaca.",
      );
    }
  });

  return server;
}
