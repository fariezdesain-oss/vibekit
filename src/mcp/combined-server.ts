import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import type { AnyObjectSchema } from "@modelcontextprotocol/sdk/server/zod-compat.js";
import { toJsonSchemaCompat } from "@modelcontextprotocol/sdk/server/zod-json-schema-compat.js";
import {
  CallToolRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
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
  getNextDesignWorkTool as unknown as McpToolDefinition,
  saveDesignPageTool as unknown as McpToolDefinition,
  getDesignPageTool as unknown as McpToolDefinition,
  listDesignCommentsTool as unknown as McpToolDefinition,
  resolveDesignCommentTool as unknown as McpToolDefinition,
  saveDesignNotesTool as unknown as McpToolDefinition,
];

const DESIGN_RESOURCE_RE =
  /^vibekit:\/\/project\/[0-9a-f-]{36}\/(design-md|design\/pages\/[a-z0-9-]+)$/i;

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

    return tool.execute(parsed.data, ctx);
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    const projects = await ctx.deps.listProjects(ctx.auth.userId);
    const resources = projects.flatMap((p) => [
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
      {
        uri: `vibekit://project/${p.id}/design-md`,
        name: `${p.title} - DESIGN.md`,
        mimeType: "text/markdown",
      },
    ]);
    return { resources };
  });

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: [
      ...listVibeKitResourceTemplates(),
      ...listDesignKitResourceTemplates(),
    ],
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    if (DESIGN_RESOURCE_RE.test(request.params.uri.trim())) {
      return readDesignKitResource(request.params.uri, ctx.auth);
    }
    return readVibeKitResource(request.params.uri, ctx.auth);
  });

  server.setRequestHandler(ListPromptsRequestSchema, async () => ({
    prompts: listVibeKitPrompts(),
  }));

  server.setRequestHandler(GetPromptRequestSchema, async (request) =>
    getVibeKitPrompt(request.params.name, request.params.arguments),
  );

  return server;
}
