"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { OrbitalSpinner } from "@/components/navigation/OrbitalSpinner";
import {
  getNavigationLabel,
  shouldTrackLinkClick,
  subscribeNavigation,
} from "@/lib/navigation-progress";

type ProgressPhase = "idle" | "loading" | "completing";

const PILL_DELAY_MS = 180;
const TRICKLE_INTERVAL_MS = 260;
const COMPLETE_HOLD_MS = 240;
const SAFETY_TIMEOUT_MS = 15_000;

function NavigationCompletionWatcher({
  onRouteCommit,
}: {
  onRouteCommit: (committedRouteKey: string, isInitial: boolean) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const prevKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const isInitial = prevKeyRef.current === null;
    if (isInitial || prevKeyRef.current !== routeKey) {
      onRouteCommit(routeKey, isInitial);
    }
    prevKeyRef.current = routeKey;
  }, [routeKey, onRouteCommit]);

  return null;
}

export function NavigationProgressProvider() {
  const [phase, setPhase] = useState<ProgressPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [showPill, setShowPill] = useState(false);
  const [label, setLabel] = useState("Memuat halaman...");

  const phaseRef = useRef<ProgressPhase>("idle");
  const currentRouteKeyRef = useRef<string>("");
  const trickleTimerRef = useRef<number | null>(null);
  const pillTimerRef = useRef<number | null>(null);
  const completeTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const clearAllTimers = useCallback(() => {
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (pillTimerRef.current !== null) {
      window.clearTimeout(pillTimerRef.current);
      pillTimerRef.current = null;
    }
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const resetProgress = useCallback(() => {
    clearAllTimers();
    phaseRef.current = "idle";
    setPhase("idle");
    setProgress(0);
    setShowPill(false);
  }, [clearAllTimers]);

  const completeNavigation = useCallback(() => {
    if (phaseRef.current !== "loading") {
      return;
    }
    clearAllTimers();
    phaseRef.current = "completing";
    setPhase("completing");
    setProgress(100);

    completeTimerRef.current = window.setTimeout(() => {
      phaseRef.current = "idle";
      setPhase("idle");
      setProgress(0);
      setShowPill(false);
    }, COMPLETE_HOLD_MS);
  }, [clearAllTimers]);

  const beginNavigation = useCallback(
    (href?: string | null) => {
      clearAllTimers();
      phaseRef.current = "loading";
      setPhase("loading");
      setLabel(getNavigationLabel(href));
      setProgress(22);
      setShowPill(false);

      pillTimerRef.current = window.setTimeout(() => {
        if (phaseRef.current === "loading") {
          setShowPill(true);
        }
      }, PILL_DELAY_MS);

      trickleTimerRef.current = window.setInterval(() => {
        setProgress((prev) => {
          if (prev >= 91) {
            return 91;
          }
          const step = Math.max(1.2, (91 - prev) * 0.14);
          return Math.min(91, prev + step);
        });
      }, TRICKLE_INTERVAL_MS);

      const redirectGraceMs = (() => {
        if (!href) return null;
        try {
          const cur = new URL(window.location.href);
          const next = new URL(href, cur);
          const normalizedNext = next.pathname.replace(/\/+$/, "");
          if (
            /^\/app\/p\/[0-9a-f-]+$/i.test(normalizedNext) &&
            cur.pathname.startsWith(`${normalizedNext}/`)
          ) {
            return 1500;
          }
        } catch {
          // ignore malformed href
        }
        return null;
      })();

      safetyTimerRef.current = window.setTimeout(() => {
        if (redirectGraceMs !== null) {
          completeNavigation();
        } else {
          resetProgress();
        }
      }, redirectGraceMs ?? SAFETY_TIMEOUT_MS);
    },
    [clearAllTimers, completeNavigation, resetProgress],
  );

  const handleRouteCommit = useCallback(
    (committedRouteKey: string, isInitial: boolean) => {
      currentRouteKeyRef.current = committedRouteKey;
      if (isInitial || phaseRef.current !== "loading") {
        return;
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        completeNavigation();
      });
    },
    [completeNavigation],
  );

  useEffect(() => {
    currentRouteKeyRef.current = `${window.location.pathname}${window.location.search}`;

    function handleDocumentClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }

      const rawHref = anchor.getAttribute("href");
      const shouldTrack = shouldTrackLinkClick({
        href: rawHref,
        currentUrl: window.location.href,
        defaultPrevented: event.defaultPrevented,
        button: event.button,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        target: anchor.getAttribute("target"),
        hasDownload: anchor.hasAttribute("download"),
      });

      if (shouldTrack) {
        beginNavigation(rawHref);
      }
    }

    function handlePopState() {
      const nextRouteKey = `${window.location.pathname}${window.location.search}`;
      const normalizedCurrent = currentRouteKeyRef.current.endsWith("?")
        ? currentRouteKeyRef.current.slice(0, -1)
        : currentRouteKeyRef.current;
      if (nextRouteKey === normalizedCurrent) {
        return;
      }
      currentRouteKeyRef.current = nextRouteKey;
      beginNavigation(nextRouteKey);
    }

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        resetProgress();
      }
    }

    document.addEventListener("click", handleDocumentClick);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("pageshow", handlePageShow);

    const unsubscribe = subscribeNavigation((navEvent) => {
      if (navEvent.type === "start") {
        beginNavigation(navEvent.href);
      } else {
        resetProgress();
      }
    });

    return () => {
      document.removeEventListener("click", handleDocumentClick);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("pageshow", handlePageShow);
      unsubscribe();
      clearAllTimers();
    };
  }, [beginNavigation, clearAllTimers, resetProgress]);

  const isVisible = phase !== "idle";

  return (
    <MotionConfig reducedMotion="user">
      <Suspense fallback={null}>
        <NavigationCompletionWatcher onRouteCommit={handleRouteCommit} />
      </Suspense>

      <AnimatePresence>
        {isVisible && (
          <motion.div
            key="vk-top-progress-rail"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: phase === "completing" ? 0 : 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-transparent"
          >
            <motion.div
              className="relative h-full bg-gradient-to-r from-accent via-accent to-emerald-300 dark:to-teal-200 shadow-[0_0_10px_rgba(6,95,75,0.45)] dark:shadow-[0_0_10px_rgba(34,211,166,0.5)]"
              initial={{ width: "0%" }}
              animate={{ width: `${progress}%` }}
              transition={{
                duration: phase === "completing" ? 0.18 : 0.28,
                ease: "easeOut",
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === "loading" && showPill && (
          <motion.div
            key="vk-nav-status-pill"
            role="status"
            aria-live="polite"
            aria-busy="true"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 28,
              mass: 0.75,
            }}
            className="pointer-events-none fixed inset-x-4 bottom-[calc(7.25rem+env(safe-area-inset-bottom))] z-50 flex justify-center md:inset-x-auto md:bottom-5 md:right-5"
          >
            <div className="flex items-center gap-2.5 rounded-full border border-accent/35 bg-surface/95 px-3.5 py-2 text-xs font-medium text-foreground shadow-[0_12px_32px_-12px_rgba(15,23,42,0.22)] backdrop-blur-md dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.55)]">
              <OrbitalSpinner />
              <span>{label}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
