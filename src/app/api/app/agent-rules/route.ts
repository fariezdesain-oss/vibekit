import { NextResponse } from "next/server";
import { z } from "zod";
import { renderStarterAgentRules } from "@/lib/agent-rules";
import { apiError } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

const formatSchema = z.enum(["agents", "claude", "gemini"]).default("agents");

export async function GET(request: Request) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const url = new URL(request.url);
  const parsedFormat = formatSchema.safeParse(
    url.searchParams.get("format") ?? "agents",
  );
  if (!parsedFormat.success) {
    return apiError(
      "VALIDATION_FAILED",
      "Format harus agents, claude, atau gemini.",
      400,
    );
  }

  const { filename, content } = renderStarterAgentRules(parsedFormat.data);
  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
