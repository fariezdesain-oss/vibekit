import { NextResponse } from "next/server";
import { z } from "zod";

export function apiError(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function isValidUuid(value: string): boolean {
  return z.string().uuid().safeParse(value).success;
}

export async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: apiError("VALIDATION_FAILED", "Body JSON tidak valid.", 400),
    };
  }
}
