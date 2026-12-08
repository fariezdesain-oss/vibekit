import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveProjectAuthPolicyFromProject } from "@/db/repositories/auth-policy-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { renderAgentRules } from "@/lib/agent-rules";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

const formatSchema = z.enum(["agents", "claude", "gemini"]).default("agents");

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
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

  const project = await getProjectForUser(session.user.id, id);
  if (!project) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  const authPolicy = await resolveProjectAuthPolicyFromProject(project);

  const { filename, content } = renderAgentRules({
    projectId: project.id,
    projectTitle: project.title,
    format: parsedFormat.data,
    authPolicy,
  });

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

