export type ReadFormDataResult =
  | { ok: true; formData: FormData }
  | { ok: false; reason: "too_large" | "invalid" };

class PayloadTooLargeError extends Error {
  constructor() {
    super("Multipart payload exceeds max byte limit");
  }
}

/**
 * Reads multipart/form-data from an incoming Request while enforcing a strict
 * byte ceiling on the body stream (guards chunked requests without Content-Length).
 */
export async function readFormDataWithLimit(
  request: Request,
  maxBytes: number,
): Promise<ReadFormDataResult> {
  const contentLengthRaw = request.headers.get("content-length");
  if (contentLengthRaw) {
    const contentLength = Number(contentLengthRaw);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return { ok: false, reason: "too_large" };
    }
  }

  if (!request.body) {
    try {
      const formData = await request.formData();
      return { ok: true, formData };
    } catch {
      return { ok: false, reason: "invalid" };
    }
  }

  let totalBytes = 0;
  let exceeded = false;

  const limiter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      totalBytes += chunk.byteLength;
      if (totalBytes > maxBytes) {
        exceeded = true;
        controller.error(new PayloadTooLargeError());
        return;
      }
      controller.enqueue(chunk);
    },
  });

  const limitedStream = request.body.pipeThrough(limiter);
  try {
    const formData = await new Response(limitedStream, {
      headers: request.headers,
    }).formData();
    return { ok: true, formData };
  } catch (err) {
    if (exceeded || err instanceof PayloadTooLargeError) {
      return { ok: false, reason: "too_large" };
    }
    return { ok: false, reason: "invalid" };
  }
}
