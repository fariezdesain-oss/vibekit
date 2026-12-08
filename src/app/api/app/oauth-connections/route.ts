import { NextResponse } from "next/server";
import { listUserOAuthConnections } from "@/db/repositories/oauth-repo";
import { apiError } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rows = await listUserOAuthConnections(session.user.id);
  return NextResponse.json(
    {
      connections: rows.map((r) => ({
        id: r.id,
        clientId: r.clientId,
        clientName: r.clientName,
        scopes: r.scopes,
        resource: r.resource,
        lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
