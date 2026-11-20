import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { toJsonSchemaCompat } from "@modelcontextprotocol/sdk/server/zod-json-schema-compat.js";
import type { AnyObjectSchema } from "@modelcontextprotocol/sdk/server/zod-compat.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  listDesignKitResourceTemplates,
  readDesignKitResource,
} from "@/mcp/designkit/resources";
import { addDesignPageTool } from "@/mcp/designkit/tools/add-design-page";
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
      maybeProjectId !== ctx.auth.scopedProjectId
    ) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: "Token API ini tidak memiliki akses ke project tersebut.",
        fix: `Gunakan project_id ${ctx.auth.scopedProjectId} atau buat token user-wide baru di /designkit/connect.`,
      });
    }

    return tool.execute(parsed.data, ctx);
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    const projects = await ctx.deps.listProjects(ctx.auth.userId);
    const visible = ctx.auth.scopedProjectId
      ? projects.filter((p) => p.id === ctx.auth.scopedProjectId)
      : projects;
    return {
      resources: visible.map((p) => ({
        uri: `vibekit://project/${p.id}/design-md`,
        name: `${p.title} — DESIGN.md`,
        mimeType: "text/markdown",
      })),
    };
  });

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: listDesignKitResourceTemplates(),
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) =>
    readDesignKitResource(request.params.uri, ctx.auth),
  );

  return server;
}
