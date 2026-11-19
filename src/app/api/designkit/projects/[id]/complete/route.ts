import { NextResponse } from "next/server";
import { completeOrReopenDesignTx } from "@/db/repositories/design-pages-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const res = await completeOrReopenDesignTx({
    userId: session.user.id,
    projectId: id,
    action: "complete",
  });
  if (!res.ok) {
    return apiError(res.code, res.message, res.code === "CONFLICT" ? 409 : 404);
  }

  return NextResponse.json({ design: res.design });
}

