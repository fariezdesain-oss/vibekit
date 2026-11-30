import { NextResponse } from "next/server";
import { saveDesignPlanTx } from "@/db/repositories/design-pages-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { dashboardSaveDesignPlanSchema } from "@/lib/schemas/design";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Permintaan dari origin lain ditolak.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = dashboardSaveDesignPlanSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Rencana halaman tidak valid.",
      400,
    );
  }

  const saved = await saveDesignPlanTx({
    userId: session.user.id,
    projectId: id,
    pages: parsed.data.pages,
    source: "user",
  });
  if (!saved.ok) {
    const status = saved.code === "NOT_FOUND" ? 404 : saved.code === "VALIDATION_FAILED" ? 400 : 409;
    return apiError(saved.code, saved.errors.join(" "), status);
  }

  return NextResponse.json(
    { pages: saved.pages, status: saved.status },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

