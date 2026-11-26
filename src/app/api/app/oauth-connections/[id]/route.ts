import { NextResponse } from "next/server";
import { revokeUserOAuthConnection } from "@/db/repositories/oauth-repo";
import { apiError } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";

export const runtime = "nodejs";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "app-oauth-revoke",
    prefix: "vibekit:oauth:revoke",
    rateLimitMessage:
      "Terlalu banyak pencabutan koneksi OAuth. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID koneksi OAuth tidak valid.",
  });
  if (!guard.ok) {
    return guard.response;
  }

  const revoked = await revokeUserOAuthConnection(guard.userId, guard.id);
  if (!revoked) {
    return apiError("NOT_FOUND", "Koneksi OAuth tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { revoked: true, id: revoked.id },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
