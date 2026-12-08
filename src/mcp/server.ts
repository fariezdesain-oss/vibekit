import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { BETTER_AUTH_GUIDE_URI } from "@/core/auth-blueprint";
import { getVibeKitPrompt, listVibeKitPrompts } from "@/mcp/prompts";
import {
  listVibeKitResourceTemplates,
  readVibeKitResource,
} from "@/mcp/resources";
import { createMcpServerFromRegistry } from "@/mcp/server-factory";
import { completeTaskTool } from "@/mcp/tools/complete-task";
import { createTasksTool } from "@/mcp/tools/create-tasks";
import { failTaskTool } from "@/mcp/tools/fail-task";
import { getAnswersTool } from "@/mcp/tools/get-answers";
import { getNextTaskTool } from "@/mcp/tools/get-next-task";
import { getPrdTool } from "@/mcp/tools/get-prd";
import { getProjectAttachmentsTool } from "@/mcp/tools/get-project-attachments";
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

export const VIBEKIT_TOOLS: McpToolDefinition[] = [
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
  getProjectAttachmentsTool as unknown as McpToolDefinition,
];

export function createVibeKitMcpServer(ctx: McpToolExecutionContext): Server {
  return createMcpServerFromRegistry(
    {
      serverName: "vibekit",
      productLabel: "VibeKit",
      connectPath: "/app/connect",
      tools: VIBEKIT_TOOLS,
      async listResources(execCtx) {
        const projects = await execCtx.deps.listProjects(
          execCtx.auth.userId,
          execCtx.auth.scopedProjectId,
        );
        const scopedId = execCtx.auth.scopedProjectId?.toLowerCase() ?? null;
        const visibleProjects = scopedId
          ? projects.filter((p) => p.id.toLowerCase() === scopedId)
          : projects;
        return [
          ...visibleProjects.flatMap((p) => [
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
              uri: `vibekit://project/${p.id}/attachments`,
              name: `${p.title} - Lampiran Ide`,
              mimeType: "application/json",
            },
          ]),
          {
            uri: BETTER_AUTH_GUIDE_URI,
            name: "Better Auth Official Blueprint",
            mimeType: "text/markdown",
          },
        ];
      },
      listResourceTemplates: listVibeKitResourceTemplates,
      readResource: readVibeKitResource,
      prompts: {
        list: listVibeKitPrompts,
        get: getVibeKitPrompt,
      },
    },
    ctx,
  );
}
