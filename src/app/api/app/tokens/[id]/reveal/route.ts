import { NextResponse } from "next/server";
import { revealUserToken } from "@/db/repositories/tokens-repo";
import { apiError } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "app-tokens-reveal",
    prefix: "vibekit:tokens:reveal",
    failClosedWhenConfigured: true,
    rateLimitMessage:
      "Terlalu banyak permintaan melihat token. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID token tidak valid.",
  });
  if (!guard.ok) {
    return guard.response;
  }

  const result = await revealUserToken(guard.userId, guard.id);
  if (!result.ok) {
    if (result.code === "NOT_FOUND") {
      return apiError("NOT_FOUND", "Token tidak ditemukan.", 404);
    }
    return NextResponse.json(
      { error: { code: result.code, message: result.message } },
      {
        status: 409,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }

  return NextResponse.json(
    { plaintext: result.plaintext },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
