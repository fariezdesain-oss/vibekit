import { describe, expect, it, vi } from "vitest";
import {
  AppFetchError,
  classifyHttpError,
  fetchAppApi,
  fetchWithTimeout,
  notifySessionExpired,
  notifySessionRecovered,
  parseRetryAfterMs,
  readApiErrorMessage,
  readJsonSafe,
  subscribeSessionExpired,
  subscribeSessionRecovered,
} from "@/lib/http-client";

describe("Safe client JSON parsing helpers", () => {
  it("parses valid JSON responses without throwing", async () => {
    const res = new Response(JSON.stringify({ ok: true, count: 3 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

    await expect(
      readJsonSafe<{ ok: boolean; count: number }>(res),
    ).resolves.toEqual({ ok: true, count: 3 });
  });

  it("returns null and fallback message on HTML/non-JSON error responses", async () => {
    const htmlRes = new Response("<html><body>502 Bad Gateway</body></html>", {
      status: 502,
      headers: { "Content-Type": "text/html" },
    });
    const htmlResForMsg = htmlRes.clone();

    await expect(readJsonSafe(htmlRes)).resolves.toBeNull();
    await expect(
      readApiErrorMessage(htmlResForMsg, "Gagal terhubung ke server."),
    ).resolves.toBe("Gagal terhubung ke server.");
  });

  it("extracts server error message when present and falls back when empty", async () => {
    const errRes = new Response(
      JSON.stringify({ error: { message: "  Data desain tidak valid.  " } }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      },
    );
    const blankRes = new Response(
      JSON.stringify({ error: { message: "   " } }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      },
    );

    await expect(readApiErrorMessage(errRes, "Fallback")).resolves.toBe(
      "Data desain tidak valid.",
    );
    await expect(readApiErrorMessage(blankRes, "Fallback")).resolves.toBe(
      "Fallback",
    );
  });

  it("classifies 401, 403, 429 (with Retry-After / X-RateLimit-Reset), 504, and 500 HTTP responses", () => {
    const unauth = new Response(null, { status: 401 });
    expect(classifyHttpError(unauth)).toEqual({
      kind: "unauthorized",
      status: 401,
    });

    const forbidden = new Response(null, { status: 403 });
    expect(classifyHttpError(forbidden)).toEqual({
      kind: "forbidden",
      status: 403,
    });

    const rateLimited = new Response(null, {
      status: 429,
      headers: { "Retry-After": "15" },
    });
    expect(classifyHttpError(rateLimited)).toEqual({
      kind: "rate_limited",
      status: 429,
      retryAfterMs: 15_000,
    });

    const nowMs = 1_700_000_000_000;
    const rateReset = new Response(null, {
      status: 429,
      headers: { "X-RateLimit-Reset": String(Math.floor(nowMs / 1_000) + 25) },
    });
    expect(classifyHttpError(rateReset, nowMs)).toEqual({
      kind: "rate_limited",
      status: 429,
      retryAfterMs: 25_000,
    });

    const gatewayTimeout = new Response(null, { status: 504 });
    expect(classifyHttpError(gatewayTimeout)).toEqual({
      kind: "timeout",
      status: 504,
    });

    const serverErr = new Response(null, { status: 500 });
    expect(classifyHttpError(serverErr)).toEqual({
      kind: "server",
      status: 500,
    });

    expect(parseRetryAfterMs("0")).toBe(1_000);
    expect(parseRetryAfterMs("999")).toBe(120_000);
  });

  it("throws AppFetchError('timeout') when fetch exceeds timeoutMs and notifies session-expired listeners", async () => {
    vi.useFakeTimers();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    ) as typeof fetch;

    try {
      const pending = fetchWithTimeout("/api/test", {}, 500);
      const assertion = expect(pending).rejects.toMatchObject({
        name: "AppFetchError",
        kind: "timeout",
      });
      await vi.advanceTimersByTimeAsync(500);
      await assertion;
    } finally {
      globalThis.fetch = originalFetch;
      vi.useRealTimers();
    }

    const listener = vi.fn();
    const unsub = subscribeSessionExpired(listener);
    notifySessionExpired();
    expect(listener).toHaveBeenCalledTimes(1);
    unsub();
    notifySessionExpired();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(new AppFetchError("network", "err").kind).toBe("network");
  });

  it("fetchAppApi notifies session-expired on 401 only, and notifySessionRecovered triggers recovery subscribers", async () => {
    const expiredListener = vi.fn();
    const recoveredListener = vi.fn();
    const unsubExpired = subscribeSessionExpired(expiredListener);
    const unsubRecovered = subscribeSessionRecovered(recoveredListener);
    const originalFetch = globalThis.fetch;

    try {
      globalThis.fetch = vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 200 }))
        .mockResolvedValueOnce(new Response(null, { status: 500 }))
        .mockResolvedValueOnce(new Response(null, { status: 401 })) as typeof fetch;

      await fetchAppApi("/api/app/projects");
      await fetchAppApi("/api/app/projects");
      expect(expiredListener).not.toHaveBeenCalled();

      await fetchAppApi("/api/app/projects");
      expect(expiredListener).toHaveBeenCalledTimes(1);

      notifySessionRecovered();
      expect(recoveredListener).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.fetch = originalFetch;
      unsubExpired();
      unsubRecovered();
    }
  });
});
