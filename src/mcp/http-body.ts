/**
 * Reads a Request body up to `maxBytes` incrementally so chunked payloads cannot
 * buffer unbounded memory before size enforcement.
 */
export async function readRequestTextWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; status: 413 }> {
  if (!request.body) {
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      return { ok: false, status: 413 };
    }
    return { ok: true, text };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return {
    ok: true,
    text: Buffer.concat(chunks, totalBytes).toString("utf8"),
  };
}

/**
 * Normalizes Accept headers for stateless JSON-only Streamable HTTP transports
 * (`enableJsonResponse: true`) so clients sending `application/json`, wildcard,
 * or no Accept header are not rejected with 406 by the MCP SDK. Incompatible
 * types (e.g. `text/plain`) remain untouched and return 406.
 */
export function normalizeAcceptHeaderForJsonTransport(
  request: Request,
): Request {
  const accept = request.headers.get("accept")?.toLowerCase().trim() ?? "";
  const alreadyValid =
    accept.includes("application/json") && accept.includes("text/event-stream");
  if (alreadyValid) {
    return request;
  }
  const compatibleWithJson =
    accept.length === 0 ||
    accept.includes("application/json") ||
    accept.includes("*/*");
  if (!compatibleWithJson) {
    return request;
  }
  const headers = new Headers(request.headers);
  headers.set("accept", "application/json, text/event-stream");
  return new Request(request.url, {
    method: request.method,
    headers,
  });
}

