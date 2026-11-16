import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { requireSession } from "@/lib/auth";

export async function DELETE() {
  const session = await requireSession();
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." } },
      { status: 401 },
    );
  }

  await getDb().delete(users).where(eq(users.id, session.user.id));

  return NextResponse.json({ deleted: true });
}

