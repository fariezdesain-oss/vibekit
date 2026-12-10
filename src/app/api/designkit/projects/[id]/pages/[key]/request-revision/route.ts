import { NextResponse } from "next/server";
import { setDesignPageApprovalTx } from "@/db/repositories/design-pages-repo";
import { apiError } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";
import { kebabKeySchema } from "@/lib/schemas/design";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-page-revision",
    limit: 60,
    prefix: "vibekit:design:page:revision",
    rateLimitMessage:
      "Terlalu banyak permintaan revisi halaman. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const { key } = await context.params;
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const result = await setDesignPageApprovalTx({
    userId: guard.userId,
    projectId: guard.id,
    pageKey: parsedKey.data,
    action: "request_revision",
  });
  if (!result.ok) {
    return apiError(
      result.code,
      result.message,
      result.code === "CONFLICT" ? 409 : 404,
    );
  }

  return NextResponse.json(
    { page: result.page },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

