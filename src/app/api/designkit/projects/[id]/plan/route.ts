import { NextResponse } from "next/server";
import { saveDesignPlanTx } from "@/db/repositories/design-pages-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";
import { dashboardSaveDesignPlanSchema } from "@/lib/schemas/design";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-plan",
    limit: 60,
    prefix: "vibekit:design:plan",
    rateLimitMessage:
      "Terlalu banyak pembaruan rencana desain. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const bodyResult = await parseJsonBody(request, 524_288);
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
    userId: guard.userId,
    projectId: guard.id,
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

