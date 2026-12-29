import { z } from "zod";
import { formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

const pingSchema = z.object({});

export const pingTool: McpToolDefinition<typeof pingSchema> = {
  name: "ping",
  description: "Memeriksa apakah koneksi ke server MCP VibeKit aktif dan terautentikasi.",
  inputSchema: pingSchema,
  fixHint: "Panggil ping tanpa argumen: {}",
  example: {},
  async execute(_input, ctx) {
    return formatMcpSuccess({
      summary: "Koneksi MCP VibeKit aktif dan terautentikasi.",
      data: {
        ok: true,
        user_id: ctx.auth.userId,
        server: ctx.serverName ?? "vibekit",
      },
      nextSteps: [
        "Panggil list_projects untuk melihat project yang ada, atau start_project untuk memulai ide baru.",
      ],
    });
  },
};

