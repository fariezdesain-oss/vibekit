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
  omittedImagesHint?: string;
}

export interface McpErrorInput {
  code: McpErrorCode;
  problem: string;
  fix: string;
  example?: unknown;
}

export const MAX_MCP_INLINE_PAYLOAD_BYTES = 3_200_000;

export class McpResourceUserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "McpResourceUserError";
  }
}

function fitExtraContentToBudget(
  extraContent: CallToolResult["content"] | undefined,
  textBytes: number,
  omittedImagesHint?: string,
): NonNullable<CallToolResult["content"]> {
  if (!extraContent || extraContent.length === 0) return [];
  // `data` appears twice across content[0].text and structuredContent.data over JSON-RPC.
  const remainingBudget = Math.max(
    0,
    MAX_MCP_INLINE_PAYLOAD_BYTES - textBytes * 2,
  );
  const kept: NonNullable<CallToolResult["content"]> = [];
  let usedBytes = 0;
  let omittedImages = 0;

  for (const item of extraContent) {
    if (item.type === "image" && typeof item.data === "string") {
      const len = Buffer.byteLength(item.data, "utf8");
      if (usedBytes + len <= remainingBudget) {
        kept.push(item);
        usedBytes += len;
      } else {
        const last = kept.at(-1);
        if (
          last &&
          last.type === "text" &&
          typeof last.text === "string" &&
          (last.text.startsWith("Lampiran ") ||
            last.text.startsWith("Referensi "))
        ) {
          usedBytes = Math.max(0, usedBytes - Buffer.byteLength(last.text, "utf8"));
          kept.pop();
        }
        omittedImages += 1;
      }
      continue;
    }
    if (item.type === "text" && typeof item.text === "string") {
      usedBytes += Buffer.byteLength(item.text, "utf8");
    }
    kept.push(item);
  }

  if (omittedImages > 0) {
    kept.push({
      type: "text",
      text:
        omittedImagesHint ??
        `[Catatan server: ${omittedImages} blok gambar inline dilewati agar respons tetap di bawah batas payload server; gunakan resource URI terkait atau URL preview jika membutuhkan gambar penuh.]`,
    });
  }
  return kept;
}

export function formatMcpSuccess<T = unknown>({
  summary,
  data,
  nextSteps,
  extraContent,
  omittedImagesHint,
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

  const boundedExtra = fitExtraContentToBudget(
    extraContent,
    Buffer.byteLength(text, "utf8"),
    omittedImagesHint,
  );

  const structuredContent: Record<string, unknown> = {
    status: "ok",
    summary,
    data,
    next_steps: nextSteps,
  };

  return {
    content: [
      { type: "text", text },
      ...boundedExtra,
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

