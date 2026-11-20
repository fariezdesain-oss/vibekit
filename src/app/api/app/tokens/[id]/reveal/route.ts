import { NextResponse } from "next/server";
import { z } from "zod";
import { revealUserToken } from "@/db/repositories/tokens-repo";
import { apiError } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("VALIDATION_FAILED", "ID token tidak valid.", 400);
  }

  const result = await revealUserToken(session.user.id, id);
  if (!result.ok) {
    if (result.code === "NOT_FOUND") {
      return apiError("NOT_FOUND", "Token tidak ditemukan.", 404);
    }
    return apiError("CONFLICT", result.message, 409);
  }

  return NextResponse.json(
    { plaintext: result.plaintext },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
