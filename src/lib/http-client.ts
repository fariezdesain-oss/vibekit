/**
 * Reads a Response body as JSON without throwing when an upstream proxy or server returns non-JSON (e.g. HTML 502).
 */
export async function readJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/**
 * Extracts `{ error: { message } }` from an API error response with a deterministic fallback string.
 */
export async function readApiErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  const body = await readJsonSafe<{ error?: { message?: unknown } }>(res);
  const msg = body?.error?.message;
  if (typeof msg === "string" && msg.trim().length > 0) {
    return msg.trim();
  }
  return fallback;
}
