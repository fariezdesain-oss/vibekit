import { NextResponse } from "next/server";
import { z } from "zod";
import { readRequestTextWithLimit } from "@/mcp/http-body";

export const DEFAULT_JSON_BODY_MAX_BYTES = 262_144; // 256 KB

export function apiError(code: string, message: string, status: number) {
  return NextResponse.json(
    { error: { code, message } },
    {
      status,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}

export function isValidUuid(value: string): boolean {
  return z.string().uuid().safeParse(value).success;
}

export async function parseJsonBody(
  request: Request,
  maxBytes: number = DEFAULT_JSON_BODY_MAX_BYTES,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const raw = await readRequestTextWithLimit(request, maxBytes);
  if (!raw.ok) {
    return {
      ok: false,
      response: apiError(
        "PAYLOAD_TOO_LARGE",
        `Ukuran body JSON melebihi batas maksimal ${Math.round(maxBytes / 1024)} KB.`,
        413,
      ),
    };
  }
  try {
    const data = JSON.parse(raw.text);
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: apiError("VALIDATION_FAILED", "Body JSON tidak valid.", 400),
    };
  }
}
