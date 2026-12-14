"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export interface StandaloneWindowLike {
  matchMedia?: (query: string) => { matches: boolean };
  navigator?: Partial<Navigator> & { standalone?: boolean };
}

/**
 * Returns true when running as an installed standalone PWA on Android, desktop, or iOS Safari.
 */
export function isStandalonePwaMode(win: StandaloneWindowLike): boolean {
  const mediaMatch = Boolean(win.matchMedia?.("(display-mode: standalone)")?.matches);
  const iosStandalone = win.navigator?.standalone === true;
  return mediaMatch || iosStandalone;
}

/**
 * Validates the Better Auth `/api/auth/get-session` JSON payload for an active user session.
 */
export function hasAuthenticatedSessionPayload(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") {
    return false;
  }
  const user = (payload as { user?: unknown }).user;
  if (!user || typeof user !== "object") {
    return false;
  }
  const id = (user as { id?: unknown }).id;
  return typeof id === "string" && id.trim().length > 0;
}

export function PwaAuthRedirect() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined" || !isStandalonePwaMode(window)) {
      return;
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch("/api/auth/get-session", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok || controller.signal.aborted) {
          return;
        }
        const json: unknown = await res.json();
        if (!controller.signal.aborted && hasAuthenticatedSessionPayload(json)) {
          router.replace("/app");
        }
      } catch {
        // Ignore network/offline/abort errors so landing stays usable
      }
    })();

    return () => {
      controller.abort();
    };
  }, [router]);

  return null;
}
