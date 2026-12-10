import { NextResponse } from "next/server";
import { releaseDesignPageClaimTx } from "@/db/repositories/design-pages-repo";
import { apiError } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";
import { kebabKeySchema } from "@/lib/schemas/design";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-page-release",
    limit: 30,
    prefix: "vibekit:design:page:release",
    rateLimitMessage:
      "Terlalu banyak permintaan pelepasan klaim halaman. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const { key } = await context.params;
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const result = await releaseDesignPageClaimTx({
    userId: guard.userId,
    projectId: guard.id,
    pageKey: parsedKey.data,
  });

  if (!result.ok) {
    return apiError(result.code, result.message, 404);
  }

  return NextResponse.json(
    { released: true, pageKey: parsedKey.data },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
