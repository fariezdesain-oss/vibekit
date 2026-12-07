import { NextResponse } from "next/server";
import {
  createDesignTemplatePackForUser,
  listDesignTemplatePacksForUser,
} from "@/db/repositories/design-template-packs-repo";
import { listBuiltInTemplatePacks } from "@/design/templates/catalog";
import { parseAndSanitizeTemplatePackJson } from "@/design/templates/packs";
import { apiError } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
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
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Permintaan dari origin lain ditolak.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rate = await checkRateLimit(`designkit-tpl-pack:${session.user.id}`, {
    limit: 30,
    window: "1 m",
    prefix: "vibekit:design:tplpack",
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak permintaan penyimpanan Template Pack.",
        },
      },
      { status: 429, headers: buildRateLimitHeaders(rate.resetAt) },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_FAILED", "Body JSON tidak valid.", 400);
  }

  const wrapped = createDesignTemplatePackSchema.safeParse(body);
  const rawPack = wrapped.success ? wrapped.data.pack : body;
  const sanitized = parseAndSanitizeTemplatePackJson(rawPack);
  if (!sanitized.ok) {
    return apiError("VALIDATION_FAILED", sanitized.message, 400);
  }

  const saved = await createDesignTemplatePackForUser({
    userId: session.user.id,
    slug: sanitized.slug,
    payload: sanitized.payload,
  });
  if (!saved.ok) {
    return apiError("CONFLICT", saved.message, 409);
  }

  return NextResponse.json(
    { pack: saved.pack },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}
