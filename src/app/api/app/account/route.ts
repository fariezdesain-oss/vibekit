import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { getAuth, requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";

export async function DELETE() {
  const reqHeaders = await headers();
  if (!verifySameOriginMutation(reqHeaders)) {
    return apiError(
      "FORBIDDEN",
      "Permintaan penghapusan akun dari origin lain ditolak.",
      403,
    );
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." } },
      { status: 401 },
    );
  }

  try {
    await getAuth().api.signOut({ headers: reqHeaders });
  } catch {
    // Proceed with account deletion even if session cookie cleanup fails.
  }

  await getDb().delete(users).where(eq(users.id, session.user.id));

  return NextResponse.json({ deleted: true });
}

