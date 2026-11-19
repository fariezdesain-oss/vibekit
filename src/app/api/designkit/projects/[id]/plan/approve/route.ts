import { NextResponse } from "next/server";
import { approveOrRejectPlanTx } from "@/db/repositories/design-pages-repo";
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

  const updated = await approveOrRejectPlanTx({
    userId: session.user.id,
    projectId: id,
    action: "approve",
  });
  if (!updated) return apiError("NOT_FOUND", "Desain tidak ditemukan.", 404);

  return NextResponse.json({ design: updated });
}

