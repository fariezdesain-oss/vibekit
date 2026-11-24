"use client";

import { useEffect, useState } from "react";

let cachedRuntimeCode: string | null = null;
let inflightPromise: Promise<string | null> | null = null;

export interface MotionRuntimeState {
  code: string | null;
  ready: boolean;
}

export async function loadMotionRuntimeCode(): Promise<string | null> {
  if (cachedRuntimeCode) return cachedRuntimeCode;
  if (typeof window === "undefined" || typeof fetch !== "function") return null;

  if (!inflightPromise) {
    inflightPromise = fetch("/vk-motion-runtime.js")
      .then((res) => (res.ok ? res.text() : null))
      .then((code) => {
        if (!code) return null;
        cachedRuntimeCode = code;
        return cachedRuntimeCode;
      })
      .catch(() => null)
      .finally(() => {
        inflightPromise = null;
      });
  }

  return inflightPromise;
}

export function resetMotionRuntimeCacheForTest(): void {
  cachedRuntimeCode = null;
  inflightPromise = null;
}

/**
 * Loads the locally bundled GSAP + ScrollTrigger, Motion, and Lenis browser
 * runtime once per session as JS source text so opaque `sandbox="allow-scripts"`
 * `srcdoc` iframes can execute it via inline `<script nonce="...">` under strict
 * CSP without cross-origin `blob:` load blocks.
 */
export function useMotionRuntimeState(): MotionRuntimeState {
  const [state, setState] = useState<MotionRuntimeState>(() => ({
    code: cachedRuntimeCode,
    ready: cachedRuntimeCode !== null,
  }));

  useEffect(() => {
    let active = true;
    if (cachedRuntimeCode !== null) {
      const resolved = cachedRuntimeCode;
      void Promise.resolve().then(() => {
        if (!active) return;
        setState((prev) =>
          prev.code === resolved && prev.ready
            ? prev
            : { code: resolved, ready: true },
        );
      });
      return () => {
        active = false;
      };
    }

    let fellBackWithoutRuntime = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!active) return;
      fellBackWithoutRuntime = true;
      setState((prev) => (prev.ready ? prev : { code: prev.code, ready: true }));
    }, 2500);

    void loadMotionRuntimeCode().then((resolved) => {
      if (!active) return;
      window.clearTimeout(fallbackTimer);
      if (fellBackWithoutRuntime) return;
      setState({ code: resolved, ready: true });
    });

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  return state;
}

export function useMotionRuntimeCode(): string | null {
  return useMotionRuntimeState().code;
}
