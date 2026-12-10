import { NextResponse } from "next/server";
import { listActiveDesignFoundations } from "@/db/repositories/design-foundations-repo";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import { apiError } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function GET() {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const foundations = await listActiveDesignFoundations();
  return NextResponse.json(
    { foundations, styles: DESIGN_UI_STYLES },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
