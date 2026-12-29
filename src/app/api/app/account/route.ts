import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { getAuth, requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";

export async function DELETE(request?: Request) {
  const reqHeaders = await headers();
  if (!verifySameOriginMutation(reqHeaders, request)) {
    return apiError(
      "FORBIDDEN",
      "Permintaan penghapusan akun dari origin lain ditolak.",
      403,
    );
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rate = await checkRateLimit(
    `account-delete:${session.user.id}`,
    { limit: 5, window: "1 h", prefix: "vibekit:account:delete" },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: rate.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
          message: rate.unavailable
            ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
            : "Terlalu banyak permintaan penghapusan akun. Tunggu sebentar lalu coba lagi.",
        },
      },
      {
        status: rate.unavailable ? 503 : 429,
        headers: {
          "Cache-Control": "private, no-store",
          ...buildRateLimitHeaders(rate.resetAt),
        },
      },
    );
  }

  try {
    await getAuth().api.signOut({ headers: reqHeaders });
  } catch {
    // Proceed with account deletion even if session cookie cleanup fails.
  }

  await getDb().delete(users).where(eq(users.id, session.user.id));

  return NextResponse.json(
    { deleted: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

