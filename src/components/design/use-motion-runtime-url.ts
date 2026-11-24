"use client";

import { useEffect, useState } from "react";

let cachedRuntimeCode: string | null = null;
let inflightPromise: Promise<string | null> | null = null;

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
export function useMotionRuntimeCode(): string | null {
  const [code, setCode] = useState<string | null>(cachedRuntimeCode);

  useEffect(() => {
    if (cachedRuntimeCode) {
      return;
    }
    let active = true;
    void loadMotionRuntimeCode().then((resolved) => {
      if (active && resolved) {
        setCode(resolved);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return code;
}
