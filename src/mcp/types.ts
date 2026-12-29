import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { z } from "zod";
import type { AuthenticatedTokenContext } from "@/db/repositories/tokens-repo";

export interface McpProjectSummary {
  id: string;
  title: string;
  stage: string;
  progress: {
    todo: number;
    in_progress: number;
    done: number;
    failed: number;
  };
}

export interface McpRuntimeDeps {
  authenticate: (
    authorizationHeader: string | null | undefined,
  ) => Promise<AuthenticatedTokenContext | null>;
  listProjects: (
    userId: string,
    scopedProjectId?: string | null,
  ) => Promise<McpProjectSummary[]>;
  listDesignProjects?: (
    userId: string,
    scopedProjectId?: string | null,
  ) => Promise<Array<{ id: string; title: string }>>;
  appBaseUrl?: string;
}

export interface McpToolExecutionContext {
  auth: AuthenticatedTokenContext;
  appBaseUrl: string;
  deps: McpRuntimeDeps;
  serverName?: string;
}

export interface McpToolDefinition<
  TSchema extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
> {
  name: string;
  description: string;
  inputSchema: TSchema;
  fixHint: string;
  example: Record<string, unknown>;
  execute: (
    input: z.infer<TSchema>,
    ctx: McpToolExecutionContext,
  ) => Promise<CallToolResult>;
}

