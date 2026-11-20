import { NextResponse } from "next/server";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import {
  createTokenForUser,
  listUserTokens,
} from "@/db/repositories/tokens-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { createTokenSchema } from "@/lib/schemas/token";

export async function GET() {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const tokens = await listUserTokens(session.user.id);
  return NextResponse.json({ tokens });
}

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = createTokenSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data token tidak valid.",
      400,
    );
  }

  if (parsed.data.projectId) {
    const ownedProject = await getProjectForUser(
      session.user.id,
      parsed.data.projectId,
    );
    if (!ownedProject) {
      return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
    }
  }

  const result = await createTokenForUser(
    session.user.id,
    parsed.data.name,
    parsed.data.projectId,
    parsed.data.scopes,
  );

  return NextResponse.json(result, {
    status: 201,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

