import { NextResponse } from "next/server";
import { listActiveTemplates } from "@/db/repositories/templates-repo";
import { apiError } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function GET() {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const templates = await listActiveTemplates();
  return NextResponse.json(
    { templates },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

