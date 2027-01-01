import { NextResponse } from "next/server";
import {
  deleteDesignProjectTx,
  getDesignProjectSummaryForUser,
  startDesignProjectTx,
  updateDesignSetupTx,
} from "@/db/repositories/design-projects-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { guardUuidMutation } from "@/lib/mutation-guard";
import {
  startDesignProjectSchema,
  updateDesignSetupSchema,
} from "@/lib/schemas/design";

export async function GET(
  _request: Request,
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

  const summary = await getDesignProjectSummaryForUser(session.user.id, id, {
    includeHtml: false,
  });
  if (!summary) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json(summary, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-start",
    limit: 30,
    prefix: "vibekit:design:start",
    rateLimitMessage:
      "Terlalu banyak permintaan memulai DesignKit. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = startDesignProjectSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data setup desain tidak valid.",
      400,
    );
  }

  const created = await startDesignProjectTx({
    userId: guard.userId,
    projectId: guard.id,
    platform: parsed.data.platform,
    foundationSlug: parsed.data.foundation_slug,
    uiStyle: parsed.data.ui_style,
    tokensOverride: parsed.data.tokens_override ?? null,
    userBrief: parsed.data.user_brief ?? null,
  });

  if (!created.ok) {
    const statusMap = {
      VALIDATION_FAILED: 400,
      DESIGN_NOT_READY: 409,
      CONFLICT: 409,
      NOT_FOUND: 404,
    } as const;
    return apiError(created.code, created.message, statusMap[created.code]);
  }

  return NextResponse.json(
    { design: created.design },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-setup",
    limit: 60,
    prefix: "vibekit:design:setup",
    rateLimitMessage:
      "Terlalu banyak pembaruan setup DesignKit. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = updateDesignSetupSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Perubahan setup desain tidak valid.",
      400,
    );
  }

  const updated = await updateDesignSetupTx({
    userId: guard.userId,
    projectId: guard.id,
    platform: parsed.data.platform,
    foundationSlug: parsed.data.foundation_slug,
    uiStyle: parsed.data.ui_style,
    tokensOverride: parsed.data.tokens_override,
    pageBackgroundPatternPatch: parsed.data.page_background_pattern_patch,
    userBrief: parsed.data.user_brief,
    clearTokens: parsed.data.clear_tokens,
  });

  if (!updated.ok) {
    const statusMap = {
      VALIDATION_FAILED: 400,
      FORBIDDEN_STAGE: 409,
      CONFLICT: 409,
      NOT_FOUND: 404,
    } as const;
    return apiError(updated.code, updated.message, statusMap[updated.code]);
  }

  return NextResponse.json(
    { design: updated.design },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-delete",
    limit: 30,
    prefix: "vibekit:design:delete",
    rateLimitMessage:
      "Terlalu banyak permintaan penghapusan DesignKit. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const deleted = await deleteDesignProjectTx(guard.userId, guard.id);
  if (!deleted) {
    return apiError("NOT_FOUND", "Desain tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { deleted: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

