import { NextResponse } from "next/server";
import { completeOrReopenDesignTx } from "@/db/repositories/design-pages-repo";
import { apiError } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-complete",
    limit: 30,
    prefix: "vibekit:design:complete",
    rateLimitMessage:
      "Terlalu banyak permintaan menyelesaikan DesignKit. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const res = await completeOrReopenDesignTx({
    userId: guard.userId,
    projectId: guard.id,
    action: "complete",
  });
  if (!res.ok) {
    return apiError(res.code, res.message, res.code === "CONFLICT" ? 409 : 404);
  }

  return NextResponse.json(
    { design: res.design },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

