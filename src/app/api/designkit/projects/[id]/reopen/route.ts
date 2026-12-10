import { NextResponse } from "next/server";
import { completeOrReopenDesignTx } from "@/db/repositories/design-pages-repo";
import {
  apiError,
  DEFAULT_JSON_BODY_MAX_BYTES,
} from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";
import { reopenDesignSchema, type ReopenDesignInput } from "@/lib/schemas/design";
import { readRequestTextWithLimit } from "@/mcp/http-body";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-reopen",
    limit: 30,
    prefix: "vibekit:design:reopen",
    rateLimitMessage:
      "Terlalu banyak permintaan membuka ulang DesignKit. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const rawBody = await readRequestTextWithLimit(
    request,
    DEFAULT_JSON_BODY_MAX_BYTES,
  );
  if (!rawBody.ok) {
    return apiError(
      "PAYLOAD_TOO_LARGE",
      `Ukuran body JSON melebihi batas maksimal ${Math.round(DEFAULT_JSON_BODY_MAX_BYTES / 1024)} KB.`,
      413,
    );
  }

  let parsedBody: ReopenDesignInput | undefined;
  if (rawBody.text.trim().length > 0) {
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawBody.text);
    } catch {
      return apiError("VALIDATION_FAILED", "Body JSON tidak valid.", 400);
    }
    const validated = reopenDesignSchema.safeParse(rawJson);
    if (!validated.success) {
      return apiError(
        "VALIDATION_FAILED",
        validated.error.issues[0]?.message ?? "Data revisi tidak valid.",
        400,
      );
    }
    parsedBody = validated.data;
  }

  const res = await completeOrReopenDesignTx({
    userId: guard.userId,
    projectId: guard.id,
    action: "reopen",
    ...(parsedBody?.page_keys ? { pageKeys: parsedBody.page_keys } : {}),
    ...(parsedBody?.note ? { note: parsedBody.note } : {}),
  });
  if (!res.ok) {
    const status =
      res.code === "VALIDATION_FAILED"
        ? 400
        : res.code === "CONFLICT"
          ? 409
          : 404;
    return apiError(res.code, res.message, status);
  }

  return NextResponse.json(
    { design: res.design, revisedPages: res.revisedPages },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

