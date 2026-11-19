import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { getAuth, requireSession } from "@/lib/auth";

export async function DELETE() {
  const session = await requireSession();
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." } },
      { status: 401 },
    );
  }

  try {
    const reqHeaders = await headers();
    await getAuth().api.signOut({ headers: reqHeaders });
  } catch {
    // Proceed with account deletion even if session cookie cleanup fails.
  }

  await getDb().delete(users).where(eq(users.id, session.user.id));

  return NextResponse.json({ deleted: true });
}

