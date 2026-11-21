import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { toJsonSchemaCompat } from "@modelcontextprotocol/sdk/server/zod-json-schema-compat.js";
import type { AnyObjectSchema } from "@modelcontextprotocol/sdk/server/zod-compat.js";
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

const REGISTERED_TOOLS: McpToolDefinition[] = [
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
];

export function createVibeKitMcpServer(ctx: McpToolExecutionContext): Server {
  const server = new Server(
    { name: "vibekit", version: "0.1.0" },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    },
  );

  const toolMap = new Map<string, McpToolDefinition>(
    REGISTERED_TOOLS.map((tool) => [tool.name, tool]),
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: REGISTERED_TOOLS.map((tool) => ({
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
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = toolMap.get(request.params.name);
    if (!tool) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Tool "${request.params.name}" tidak ditemukan di VibeKit.`,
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
    const projects = await ctx.deps.listProjects(
      ctx.auth.userId,
      ctx.auth.scopedProjectId,
    );
    const scopedId = ctx.auth.scopedProjectId?.toLowerCase() ?? null;
    const visibleProjects = scopedId
      ? projects.filter((p) => p.id.toLowerCase() === scopedId)
      : projects;
    const resources = visibleProjects.flatMap((p) => [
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
    ]);
    return { resources };
  });

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: listVibeKitResourceTemplates(),
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    try {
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
