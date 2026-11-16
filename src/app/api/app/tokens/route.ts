import { NextResponse } from "next/server";
import {
  createTokenForUser,
  listUserTokens,
} from "@/db/repositories/tokens-repo";
import { apiError } from "@/lib/api-response";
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_FAILED", "Body JSON tidak valid.", 400);
  }

  const parsed = createTokenSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data token tidak valid.",
      400,
    );
  }

  const result = await createTokenForUser(
    session.user.id,
    parsed.data.name,
    parsed.data.projectId,
  );

  return NextResponse.json(result, { status: 201 });
}

