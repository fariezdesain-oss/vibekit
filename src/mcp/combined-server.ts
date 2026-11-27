import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import type { AnyObjectSchema } from "@modelcontextprotocol/sdk/server/zod-compat.js";
import { toJsonSchemaCompat } from "@modelcontextprotocol/sdk/server/zod-json-schema-compat.js";
import {
  CallToolRequestSchema,
  ErrorCode,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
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
import { getVibeKitPrompt, listVibeKitPrompts } from "@/mcp/prompts";
import {
  listVibeKitResourceTemplates,
  readVibeKitResource,
} from "@/mcp/resources";
import { completeTaskTool } from "@/mcp/tools/complete-task";
import { createTasksTool } from "@/mcp/tools/create-tasks";
import { failTaskTool } from "@/mcp/tools/fail-task";
import { getAnswersTool } from "@/mcp/tools/get-answers";
import { getNextTaskTool } from "@/mcp/tools/get-next-task";
import { getPrdTool } from "@/mcp/tools/get-prd";
import { getProjectStatusTool } from "@/mcp/tools/get-project-status";
import { getStructureTool } from "@/mcp/tools/get-structure";
import { getTaskDesignTool } from "@/mcp/tools/get-task-design";
import { linkTasksToDesignTool } from "@/mcp/tools/link-tasks-to-design";
import { listProjectsTool } from "@/mcp/tools/list-projects";
import { listTasksTool } from "@/mcp/tools/list-tasks";
import { pingTool } from "@/mcp/tools/ping";
import { savePrdSectionTool } from "@/mcp/tools/save-prd-section";
import { saveQuestionsTool } from "@/mcp/tools/save-questions";
import { saveStructureTool } from "@/mcp/tools/save-structure";
import { startProjectTool } from "@/mcp/tools/start-project";
import type { McpToolDefinition, McpToolExecutionContext } from "@/mcp/types";

const COMBINED_TOOLS: McpToolDefinition[] = [
  pingTool as unknown as McpToolDefinition,
  listProjectsTool as unknown as McpToolDefinition,
  startProjectTool as unknown as McpToolDefinition,
  getProjectStatusTool as unknown as McpToolDefinition,
  saveQuestionsTool as unknown as McpToolDefinition,
  getAnswersTool as unknown as McpToolDefinition,
  saveStructureTool as unknown as McpToolDefinition,
  getStructureTool as unknown as McpToolDefinition,
  savePrdSectionTool as unknown as McpToolDefinition,
  getPrdTool as unknown as McpToolDefinition,
  createTasksTool as unknown as McpToolDefinition,
  listTasksTool as unknown as McpToolDefinition,
  getNextTaskTool as unknown as McpToolDefinition,
  completeTaskTool as unknown as McpToolDefinition,
  failTaskTool as unknown as McpToolDefinition,
  getTaskDesignTool as unknown as McpToolDefinition,
  linkTasksToDesignTool as unknown as McpToolDefinition,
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

const DESIGN_RESOURCE_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(design-md|design\/style-reference|design\/pages\/[a-z0-9-]+|design\/comment-attachments\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/**
 * Creates a combined VibeKit + DesignKit MCP server instance intended for single-connector
 * clients (such as Claude Free via OAuth 2.1).
 */
export function createCombinedMcpServer(ctx: McpToolExecutionContext): Server {
  const server = new Server(
    { name: "vibekit-all", version: "0.1.0" },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    },
  );

  const toolMap = new Map<string, McpToolDefinition>(
    COMBINED_TOOLS.map((tool) => [tool.name, tool]),
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: COMBINED_TOOLS.map((tool) => ({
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
        problem: `Tool "${request.params.name}" tidak ditemukan di VibeKit + DesignKit.`,
        fix: "Panggil tools/list untuk melihat daftar tool yang tersedia.",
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
        fix: `Gunakan project_id ${ctx.auth.scopedProjectId} atau buat token user-wide baru di /app/connect.`,
      });
    }

    try {
      return await tool.execute(parsed.data, ctx);
    } catch {
      return formatMcpError({
        code: "CONFLICT",
        problem: `Terjadi kesalahan internal saat menjalankan tool "${request.params.name}".`,
        fix: "Periksa input lalu ulangi pemanggilan tool.",
      });
    }
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    const scopedId = ctx.auth.scopedProjectId?.toLowerCase() ?? null;
    const [projects, designProjects] = await Promise.all([
      ctx.deps.listProjects(ctx.auth.userId, ctx.auth.scopedProjectId),
      ctx.deps.listDesignProjects
        ? ctx.deps.listDesignProjects(ctx.auth.userId, ctx.auth.scopedProjectId)
        : Promise.resolve(null),
    ]);
    const designProjectIds = designProjects
      ? new Set(designProjects.map((d) => d.id.toLowerCase()))
      : null;
    const visibleProjects = scopedId
      ? projects.filter((p) => p.id.toLowerCase() === scopedId)
      : projects;
    const resources = visibleProjects.flatMap((p) => {
      const entries = [
        {
          uri: `vibekit://project/${p.id}/prd`,
          name: `${p.title} - PRD`,
          mimeType: "text/markdown",
        },
        {
          uri: `vibekit://project/${p.id}/structure`,
          name: `${p.title} - Struktur Fitur`,
          mimeType: "application/json",
        },
        {
          uri: `vibekit://project/${p.id}/tasks`,
          name: `${p.title} - Daftar Task`,
          mimeType: "application/json",
        },
      ];
      if (!designProjectIds || designProjectIds.has(p.id.toLowerCase())) {
        entries.push({
          uri: `vibekit://project/${p.id}/design-md`,
          name: `${p.title} - DESIGN.md`,
          mimeType: "text/markdown",
        });
      }
      return entries;
    });
    return { resources };
  });

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: [
      ...listVibeKitResourceTemplates(),
      ...listDesignKitResourceTemplates(),
    ],
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    try {
      if (DESIGN_RESOURCE_RE.test(request.params.uri.trim())) {
        return await readDesignKitResource(request.params.uri, ctx.auth);
      }
      return await readVibeKitResource(request.params.uri, ctx.auth);
    } catch (err) {
      if (err instanceof McpError) throw err;
      throw new McpError(
        ErrorCode.InvalidParams,
        err instanceof Error ? err.message : "Resource tidak dapat dibaca.",
      );
    }
  });

  server.setRequestHandler(ListPromptsRequestSchema, async () => ({
    prompts: listVibeKitPrompts(),
  }));

  server.setRequestHandler(GetPromptRequestSchema, async (request) => {
    try {
      return getVibeKitPrompt(request.params.name, request.params.arguments);
    } catch (err) {
      if (err instanceof McpError) throw err;
      throw new McpError(
        ErrorCode.InvalidParams,
        err instanceof Error ? err.message : "Prompt tidak ditemukan.",
      );
    }
  });

  return server;
}
