import { NextResponse } from "next/server";
import { getDesignPageWithVersions } from "@/db/repositories/design-pages-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const versionParam = new URL(request.url).searchParams.get("version");
  const version = versionParam ? Number(versionParam) : undefined;
  const data = await getDesignPageWithVersions(
    session.user.id,
    id,
    key,
    Number.isInteger(version) && (version ?? 0) > 0 ? version : undefined,
  );
  if (!data) return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);

  return NextResponse.json(data);
}

