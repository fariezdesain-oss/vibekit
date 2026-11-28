export type ApiFailureKind =
  | "unauthorized"
  | "forbidden"
  | "timeout"
  | "rate_limited"
  | "server"
  | "network";

export const DEFAULT_POLL_TIMEOUT_MS = 12_000;
export const DEFAULT_MUTATION_TIMEOUT_MS = 25_000;

export class AppFetchError extends Error {
  readonly kind: ApiFailureKind;
  readonly status?: number;
  readonly retryAfterMs?: number;

  constructor(
    kind: ApiFailureKind,
    message: string,
    options?: { status?: number; retryAfterMs?: number },
  ) {
    super(message);
    this.name = "AppFetchError";
    this.kind = kind;
    this.status = options?.status;
    this.retryAfterMs = options?.retryAfterMs;
  }
}

export function parseRetryAfterMs(
  headerValue: string | null,
  nowMs: number = Date.now(),
): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed) return undefined;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (!Number.isFinite(seconds)) return undefined;
    return Math.min(120_000, Math.max(1_000, Math.round(seconds * 1_000)));
  }

  const targetMs = Date.parse(trimmed);
  if (Number.isFinite(targetMs)) {
    return Math.min(120_000, Math.max(1_000, targetMs - nowMs));
  }
  return undefined;
}

function parseRateLimitResetMs(
  headerValue: string | null,
  nowMs: number = Date.now(),
): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return undefined;
  const rawNum = Number(trimmed);
  if (!Number.isFinite(rawNum) || rawNum <= 0) return undefined;
  // Treat values < 10_000_000_000 as epoch seconds, otherwise epoch milliseconds
  const targetMs = rawNum < 10_000_000_000 ? rawNum * 1_000 : rawNum;
  return Math.min(120_000, Math.max(1_000, targetMs - nowMs));
}

export function classifyHttpError(
  res: Response,
  nowMs: number = Date.now(),
): { kind: ApiFailureKind; status: number; retryAfterMs?: number } {
  const status = res.status;
  if (status === 401) {
    return { kind: "unauthorized", status };
  }
  if (status === 403) {
    return { kind: "forbidden", status };
  }
  if (status === 429) {
    const retryAfterMs =
      parseRetryAfterMs(res.headers.get("retry-after"), nowMs) ??
      parseRateLimitResetMs(res.headers.get("x-ratelimit-reset"), nowMs);
    return { kind: "rate_limited", status, retryAfterMs };
  }
  if (status === 408 || status === 504) {
    return { kind: "timeout", status };
  }
  return { kind: "server", status };
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_MUTATION_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;

  const externalSignal = init.signal;
  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, Math.max(1, timeoutMs));

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new AppFetchError(
        "timeout",
        "Permintaan ke server melebihi batas waktu.",
      );
    }
    if (externalSignal?.aborted) {
      throw err;
    }
    throw new AppFetchError("network", "Gagal terhubung ke server.");
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

const sessionExpiredListeners = new Set<() => void>();
const sessionRecoveredListeners = new Set<() => void>();

export function notifySessionExpired(): void {
  for (const listener of sessionExpiredListeners) {
    try {
      listener();
    } catch {
      // Ignore individual listener errors so remaining subscribers still run
    }
  }
}

export function subscribeSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

export function notifySessionRecovered(): void {
  for (const listener of sessionRecoveredListeners) {
    try {
      listener();
    } catch {
      // Ignore individual listener errors so remaining subscribers still run
    }
  }
}

export function subscribeSessionRecovered(listener: () => void): () => void {
  sessionRecoveredListeners.add(listener);
  return () => {
    sessionRecoveredListeners.delete(listener);
  };
}

export async function fetchAppApi(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_MUTATION_TIMEOUT_MS,
): Promise<Response> {
  const res = await fetchWithTimeout(input, init, timeoutMs);
  if (res.status === 401) {
    notifySessionExpired();
  }
  return res;
}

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
