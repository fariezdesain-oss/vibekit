import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { ZodError } from "zod";

export type McpErrorCode =
  | "VALIDATION_FAILED"
  | "NOT_FOUND"
  | "FORBIDDEN_STAGE"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "UNAUTHORIZED"
  | "DESIGN_NOT_READY"
  | "INTERNAL_ERROR";

export interface McpSuccessInput<T = unknown> {
  summary: string;
  data: T;
  nextSteps: string[];
  extraContent?: CallToolResult["content"];
}

export interface McpErrorInput {
  code: McpErrorCode;
  problem: string;
  fix: string;
  example?: unknown;
}

export function formatMcpSuccess<T = unknown>({
  summary,
  data,
  nextSteps,
  extraContent,
}: McpSuccessInput<T>): CallToolResult {
  const numberedSteps = nextSteps
    .map((step, index) => `${index + 1}. ${step}`)
    .join("\n");

  const text = [
    "STATUS: ok",
    `RINGKASAN: ${summary}`,
    "DATA:",
    JSON.stringify(data),
    "LANGKAH_BERIKUTNYA:",
    numberedSteps,
  ].join("\n");

  const structuredContent: Record<string, unknown> = {
    status: "ok",
    summary,
    data,
    next_steps: nextSteps,
  };

  return {
    content: [
      { type: "text", text },
      ...(extraContent ?? []),
    ],
    structuredContent,
  };
}

export function formatMcpError({
  code,
  problem,
  fix,
  example,
}: McpErrorInput): CallToolResult {
  const lines = [
    "STATUS: error",
    `KODE: ${code}`,
    `MASALAH: ${problem}`,
    `PERBAIKI: ${fix}`,
  ];

  if (example !== undefined) {
    lines.push("CONTOH_BENAR:", JSON.stringify(example));
  }

  return {
    isError: true,
    content: [{ type: "text", text: lines.join("\n") }],
    structuredContent: {
      status: "error",
      code,
      problem,
      fix,
      ...(example !== undefined ? { example } : {}),
    },
  };
}

function formatZodPath(path: PropertyKey[]): string {
  if (path.length === 0) return "(root)";
  return path.reduce<string>((acc, segment) => {
    if (typeof segment === "number") {
      return `${acc}[${segment}]`;
    }
    const key = String(segment);
    return acc ? `${acc}.${key}` : key;
  }, "");
}

export function formatZodMcpError(
  error: ZodError,
  fix: string,
  example?: unknown,
): CallToolResult {
  const problemLines = error.issues.map(
    (issue) => `- ${formatZodPath(issue.path)}: ${issue.message}`,
  );
  return formatMcpError({
    code: "VALIDATION_FAILED",
    problem: `\n${problemLines.join("\n")}`,
    fix,
    example,
  });
}

