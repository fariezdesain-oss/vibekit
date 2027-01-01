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
  type GetPromptResult,
  type Prompt,
  type ReadResourceResult,
  type Resource,
  type ResourceTemplate,
} from "@modelcontextprotocol/sdk/types.js";
import type { AuthenticatedTokenContext } from "@/db/repositories/tokens-repo";
import {
  formatMcpError,
  formatZodMcpError,
  McpResourceUserError,
} from "@/mcp/format";
import type {
  McpToolAnnotations,
  McpToolDefinition,
  McpToolExecutionContext,
} from "@/mcp/types";

export interface McpServerRegistryConfig {
  serverName: "vibekit" | "designkit" | "vibekit-all";
  version?: string;
  productLabel: string;
  connectPath: "/app/connect" | "/designkit/connect";
  tools: readonly McpToolDefinition[];
  listResources: (ctx: McpToolExecutionContext) => Promise<Resource[]>;
  listResourceTemplates: () => ResourceTemplate[];
  readResource: (
    uri: string,
    auth: AuthenticatedTokenContext,
  ) => Promise<ReadResourceResult>;
  prompts?: {
    list: () => Prompt[];
    get: (name: string, args?: Record<string, string>) => GetPromptResult;
  };
}

function isNullSchemaBranch(node: unknown): boolean {
  return (
    Boolean(node) &&
    typeof node === "object" &&
    !Array.isArray(node) &&
    (node as Record<string, unknown>).type === "null"
  );
}

function sanitizeSchemaNode(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map((item) => sanitizeSchemaNode(item));
  }
  if (!node || typeof node !== "object") {
    return node;
  }
  const record = node as Record<string, unknown>;
  if (Array.isArray(record.anyOf) && record.anyOf.length === 2) {
    const nonNull = record.anyOf.filter((branch) => !isNullSchemaBranch(branch));
    if (nonNull.length === 1) {
      const unwrapped = sanitizeSchemaNode(nonNull[0]);
      if (unwrapped && typeof unwrapped === "object" && !Array.isArray(unwrapped)) {
        const merged: Record<string, unknown> = {
          ...(unwrapped as Record<string, unknown>),
        };
        if (
          typeof record.description === "string" &&
          typeof merged.description !== "string"
        ) {
          merged.description = record.description;
        }
        return merged;
      }
      return unwrapped;
    }
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (
      key === "$schema" ||
      key === "propertyNames" ||
      key === "additionalProperties"
    ) {
      continue;
    }
    if (key === "default" && value === null) {
      continue;
    }
    out[key] = sanitizeSchemaNode(value);
  }
  if (out.format === "uuid") {
    delete out.format;
    if (
      typeof out.pattern === "string" &&
      out.pattern.includes("[0-9a-fA-F]{8}")
    ) {
      delete out.pattern;
    }
    if (typeof out.description !== "string") {
      out.description = "UUID";
    }
  }
  if (out.type === "integer" && typeof out.exclusiveMinimum === "number") {
    out.minimum = out.exclusiveMinimum + 1;
    delete out.exclusiveMinimum;
  }
  if (out.maximum === 9007199254740991) {
    delete out.maximum;
  }
  return out;
}

function resolveToolAnnotations(tool: McpToolDefinition): McpToolAnnotations {
  if (tool.annotations) {
    return tool.annotations;
  }
  const isReadOnly =
    tool.name === "ping" ||
    tool.name.startsWith("get_") ||
    tool.name.startsWith("list_");
  if (isReadOnly) {
    return {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    };
  }
  return {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  };
}

function sanitizeToolInputSchemaForClients(raw: unknown): {
  type: "object";
  properties?: Record<string, object>;
  required?: string[];
} {
  const sanitized = sanitizeSchemaNode(raw);
  const obj =
    sanitized && typeof sanitized === "object" && !Array.isArray(sanitized)
      ? ({ ...(sanitized as Record<string, unknown>) } as Record<string, unknown>)
      : {};
  obj.type = "object";
  if (!obj.properties || typeof obj.properties !== "object") {
    obj.properties = {};
  }
  return obj as {
    type: "object";
    properties?: Record<string, object>;
    required?: string[];
  };
}

/**
 * Shared factory that wires MCP tools, resources, prompts, input validation,
 * project-scope enforcement, and structured internal error handling uniformly.
 */
export function createMcpServerFromRegistry(
  config: McpServerRegistryConfig,
  ctx: McpToolExecutionContext,
): Server {
  const server = new Server(
    { name: config.serverName, version: config.version ?? "1.0.1" },
    {
      capabilities: {
        tools: {},
        resources: {},
        ...(config.prompts ? { prompts: {} } : {}),
      },
    },
  );

  const toolMap = new Map<string, McpToolDefinition>(
    config.tools.map((tool) => [tool.name, tool]),
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: config.tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      annotations: resolveToolAnnotations(tool),
      inputSchema: sanitizeToolInputSchemaForClients(
        toJsonSchemaCompat(tool.inputSchema as unknown as AnyObjectSchema, {
          strictUnions: true,
          pipeStrategy: "input",
        }),
      ),
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = toolMap.get(request.params.name);
    if (!tool) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Tool "${request.params.name}" tidak ditemukan di ${config.productLabel}.`,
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
        fix: `Gunakan project_id ${ctx.auth.scopedProjectId} atau buat token user-wide baru di ${config.connectPath}.`,
      });
    }

    try {
      return await tool.execute(parsed.data, {
        ...ctx,
        serverName: ctx.serverName ?? config.serverName,
      });
    } catch (err) {
      console.error(`[${config.serverName}/mcp] tool execution error`, {
        tool: request.params.name,
        userId: ctx.auth.userId,
        message: err instanceof Error ? err.message : String(err),
      });
      return formatMcpError({
        code: "INTERNAL_ERROR",
        problem: `Terjadi kesalahan internal saat menjalankan tool "${request.params.name}".`,
        fix: "Ini kesalahan internal sementara di server. Ulangi pemanggilan tool sekali lagi; jika tetap gagal, beri tahu pengguna untuk memeriksa log server.",
      });
    }
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    try {
      return {
        resources: await config.listResources(ctx),
      };
    } catch (err) {
      console.error(`[${config.serverName}/mcp] resource list error`, {
        userId: ctx.auth.userId,
        message: err instanceof Error ? err.message : String(err),
      });
      throw new McpError(
        ErrorCode.InternalError,
        "Terjadi kesalahan internal saat mengambil daftar resource MCP.",
      );
    }
  });

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: config.listResourceTemplates(),
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    try {
      return await config.readResource(request.params.uri, ctx.auth);
    } catch (err) {
      if (err instanceof McpError) throw err;
      if (err instanceof McpResourceUserError) {
        throw new McpError(ErrorCode.InvalidParams, err.message);
      }
      console.error(`[${config.serverName}/mcp] resource read error`, {
        uri: request.params.uri,
        userId: ctx.auth.userId,
        message: err instanceof Error ? err.message : String(err),
      });
      throw new McpError(
        ErrorCode.InternalError,
        "Terjadi kesalahan internal saat membaca resource MCP.",
      );
    }
  });

  if (config.prompts) {
    const prompts = config.prompts;
    server.setRequestHandler(ListPromptsRequestSchema, async () => ({
      prompts: prompts.list(),
    }));

    server.setRequestHandler(GetPromptRequestSchema, async (request) => {
      try {
        return prompts.get(request.params.name, request.params.arguments);
      } catch (err) {
        if (err instanceof McpError) throw err;
        throw new McpError(
          ErrorCode.InvalidParams,
          err instanceof Error ? err.message : "Prompt tidak ditemukan.",
        );
      }
    });
  }

  return server;
}
