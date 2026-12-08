import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { BETTER_AUTH_GUIDE_URI } from "@/core/auth-blueprint";
import {
  listDesignKitResourceTemplates,
  readDesignKitResource,
} from "@/mcp/designkit/resources";
import { DESIGNKIT_TOOLS } from "@/mcp/designkit/server";
import { getVibeKitPrompt, listVibeKitPrompts } from "@/mcp/prompts";
import {
  listVibeKitResourceTemplates,
  readVibeKitResource,
} from "@/mcp/resources";
import { VIBEKIT_TOOLS } from "@/mcp/server";
import { createMcpServerFromRegistry } from "@/mcp/server-factory";
import type { McpToolDefinition, McpToolExecutionContext } from "@/mcp/types";

export const COMBINED_TOOLS: McpToolDefinition[] = [
  ...VIBEKIT_TOOLS,
  ...DESIGNKIT_TOOLS,
];

const DESIGN_RESOURCE_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(design-md|design\/style-reference|design\/kit-css|design\/pages\/[a-z0-9-]+|design\/comment-attachments\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const CRAFT_GUIDE_RESOURCE_RE = /^vibekit:\/\/designkit\/craft-guides\/[a-z0-9-]+$/i;

/**
 * Creates a combined VibeKit + DesignKit MCP server instance intended for single-connector
 * clients (such as Claude Free via OAuth 2.1).
 */
export function createCombinedMcpServer(ctx: McpToolExecutionContext): Server {
  return createMcpServerFromRegistry(
    {
      serverName: "vibekit-all",
      productLabel: "VibeKit + DesignKit",
      connectPath: "/app/connect",
      tools: COMBINED_TOOLS,
      async listResources(execCtx) {
        const scopedId = execCtx.auth.scopedProjectId?.toLowerCase() ?? null;
        const [projects, designProjects] = await Promise.all([
          execCtx.deps.listProjects(
            execCtx.auth.userId,
            execCtx.auth.scopedProjectId,
          ),
          execCtx.deps.listDesignProjects
            ? execCtx.deps.listDesignProjects(
                execCtx.auth.userId,
                execCtx.auth.scopedProjectId,
              )
            : Promise.resolve(null),
        ]);
        const designProjectIds = designProjects
          ? new Set(designProjects.map((d) => d.id.toLowerCase()))
          : null;
        const visibleProjects = scopedId
          ? projects.filter((p) => p.id.toLowerCase() === scopedId)
          : projects;
        return [
          ...visibleProjects.flatMap((p) => {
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
              {
                uri: `vibekit://project/${p.id}/attachments`,
                name: `${p.title} - Lampiran Ide`,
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
          }),
          {
            uri: BETTER_AUTH_GUIDE_URI,
            name: "Better Auth Official Blueprint",
            mimeType: "text/markdown",
          },
        ];
      },
      listResourceTemplates: () => {
        const merged = [
          ...listVibeKitResourceTemplates(),
          ...listDesignKitResourceTemplates(),
        ];
        const byUri = new Map<string, (typeof merged)[number]>();
        for (const tpl of merged) {
          byUri.set(tpl.uriTemplate, tpl);
        }
        return Array.from(byUri.values());
      },
      async readResource(uri, auth) {
        const trimmed = uri.trim();
        if (
          DESIGN_RESOURCE_RE.test(trimmed) ||
          CRAFT_GUIDE_RESOURCE_RE.test(trimmed)
        ) {
          return readDesignKitResource(uri, auth);
        }
        return readVibeKitResource(uri, auth);
      },
      prompts: {
        list: listVibeKitPrompts,
        get: getVibeKitPrompt,
      },
    },
    ctx,
  );
}
