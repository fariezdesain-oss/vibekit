import { NextResponse } from "next/server";
import { rotateUserToken } from "@/db/repositories/tokens-repo";
import { apiError } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "app-tokens-rotate",
    limit: 30,
    prefix: "vibekit:tokens:rotate",
    rateLimitMessage:
      "Terlalu banyak rotasi token. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID token tidak valid.",
    failClosedWhenConfigured: true,
  });
  if (!guard.ok) return guard.response;

  const rotated = await rotateUserToken(guard.userId, guard.id);
  if (!rotated) {
    return apiError("NOT_FOUND", "Token tidak ditemukan.", 404);
  }

  return NextResponse.json(rotated, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
