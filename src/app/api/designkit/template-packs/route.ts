import { NextResponse } from "next/server";
import {
  createDesignTemplatePackForUser,
  listDesignTemplatePacksForUser,
} from "@/db/repositories/design-template-packs-repo";
import { listBuiltInTemplatePacks } from "@/design/templates/catalog";
import { parseAndSanitizeTemplatePackJson } from "@/design/templates/packs";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { guardSameOriginSession } from "@/lib/mutation-guard";
import { createDesignTemplatePackSchema } from "@/lib/schemas/design";

export async function GET() {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const savedPacks = await listDesignTemplatePacksForUser(session.user.id);
  return NextResponse.json(
    {
      builtInPacks: listBuiltInTemplatePacks(),
      savedPacks,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const guard = await guardSameOriginSession(request, {
    rateLimit: {
      keyPrefix: "designkit-tpl-pack",
      limit: 30,
      prefix: "vibekit:design:tplpack",
      rateLimitMessage: "Terlalu banyak permintaan penyimpanan Template Pack.",
    },
  });
  if (!guard.ok) return guard.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const wrapped = createDesignTemplatePackSchema.safeParse(body);
  const rawPack = wrapped.success ? wrapped.data.pack : body;
  const sanitized = parseAndSanitizeTemplatePackJson(rawPack);
  if (!sanitized.ok) {
    return apiError("VALIDATION_FAILED", sanitized.message, 400);
  }

  const saved = await createDesignTemplatePackForUser({
    userId: guard.userId,
    slug: sanitized.slug,
    payload: sanitized.payload,
  });
  if (!saved.ok) {
    if (saved.code === "NOT_FOUND") {
      return apiError("NOT_FOUND", saved.message, 404);
    }
    return apiError("CONFLICT", saved.message, 409);
  }

  return NextResponse.json(
    { pack: saved.pack },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}
