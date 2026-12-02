import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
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
import { updateDesignTokensTool } from "@/mcp/designkit/tools/update-design-tokens";
import { createMcpServerFromRegistry } from "@/mcp/server-factory";
import type { McpToolDefinition, McpToolExecutionContext } from "@/mcp/types";

export const DESIGNKIT_TOOLS: McpToolDefinition[] = [
  getDesignStatusTool as unknown as McpToolDefinition,
  getDesignContextTool as unknown as McpToolDefinition,
  saveDesignPlanTool as unknown as McpToolDefinition,
  addDesignPageTool as unknown as McpToolDefinition,
  addDesignPagesTool as unknown as McpToolDefinition,
  updateDesignTokensTool as unknown as McpToolDefinition,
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
  return createMcpServerFromRegistry(
    {
      serverName: "designkit",
      productLabel: "DesignKit",
      connectPath: "/designkit/connect",
      tools: DESIGNKIT_TOOLS,
      async listResources(execCtx) {
        const scopedId = execCtx.auth.scopedProjectId?.toLowerCase() ?? null;
        if (execCtx.deps.listDesignProjects) {
          const designProjectsList = await execCtx.deps.listDesignProjects(
            execCtx.auth.userId,
            execCtx.auth.scopedProjectId,
          );
          return designProjectsList.map((p) => ({
            uri: `vibekit://project/${p.id}/design-md`,
            name: `${p.title} - DESIGN.md`,
            mimeType: "text/markdown",
          }));
        }

        const projects = await execCtx.deps.listProjects(
          execCtx.auth.userId,
          execCtx.auth.scopedProjectId,
        );
        const visible = scopedId
          ? projects.filter((p) => p.id.toLowerCase() === scopedId)
          : projects;
        return visible.map((p) => ({
          uri: `vibekit://project/${p.id}/design-md`,
          name: `${p.title} - DESIGN.md`,
          mimeType: "text/markdown",
        }));
      },
      listResourceTemplates: listDesignKitResourceTemplates,
      readResource: readDesignKitResource,
    },
    ctx,
  );
}
