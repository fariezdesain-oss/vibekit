import { NextResponse } from "next/server";
import { setDesignPageApprovalTx } from "@/db/repositories/design-pages-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const updated = await setDesignPageApprovalTx({
    userId: session.user.id,
    projectId: id,
    pageKey: key,
    action: "request_revision",
  });
  if (!updated) return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);

  return NextResponse.json({ page: updated });
}

