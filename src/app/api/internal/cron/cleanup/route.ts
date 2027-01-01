import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  pruneExpiredOAuthRecords,
  pruneResolvedCommentAttachments,
} from "@/db/repositories/oauth/gc";
import { apiError } from "@/lib/api-response";

export const runtime = "nodejs";
export const maxDuration = 60;

function sha256Digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function isAuthorizedCronRequest(request: Request, expectedSecret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const providedSecret = match?.[1]?.trim();
  if (!providedSecret) {
    return false;
  }
  return timingSafeEqual(
    sha256Digest(providedSecret),
    sha256Digest(expectedSecret),
  );
}

export async function GET(request: Request) {
  const expectedSecret = process.env.CRON_SECRET?.trim() ?? "";
  if (!expectedSecret) {
    return apiError(
      "INTERNAL_ERROR",
      "CRON_SECRET belum dikonfigurasi pada server.",
      503,
    );
  }

  if (!isAuthorizedCronRequest(request, expectedSecret)) {
    return apiError("UNAUTHORIZED", "Token cron tidak valid.", 401);
  }

  const now = new Date();
  const [oauth, commentAttachments] = await Promise.all([
    pruneExpiredOAuthRecords(now),
    pruneResolvedCommentAttachments(now),
  ]);

  return NextResponse.json(
    {
      ok: true,
      cleanedAt: now.toISOString(),
      oauth,
      commentAttachments,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
