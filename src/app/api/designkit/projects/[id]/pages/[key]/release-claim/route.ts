import { NextResponse } from "next/server";
import { releaseDesignPageClaimTx } from "@/db/repositories/design-pages-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { kebabKeySchema } from "@/lib/schemas/design";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Permintaan dari origin lain ditolak.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id, key } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const result = await releaseDesignPageClaimTx({
    userId: session.user.id,
    projectId: id,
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
