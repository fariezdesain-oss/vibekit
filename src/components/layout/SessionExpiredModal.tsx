"use client";

import { AlertTriangle, ExternalLink, LogIn, RefreshCw, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";
import {
  fetchWithTimeout,
  notifySessionRecovered,
  subscribeSessionExpired,
} from "@/lib/http-client";

interface SessionExpiredModalProps {
  open?: boolean;
  currentPath?: string;
  onRecovered?: () => void;
}

export function SessionExpiredModal({
  open = false,
  currentPath,
  onRecovered,
}: SessionExpiredModalProps) {
  const pathname = usePathname();
  const [eventTriggered, setEventTriggered] = useState(false);
  const [dismissedToBar, setDismissedToBar] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return subscribeSessionExpired(() => {
      setEventTriggered(true);
      setDismissedToBar(false);
      setCheckError(null);
    });
  }, []);

  const isOpen = open || eventTriggered;

  useEffect(() => {
    if (!isOpen || dismissedToBar) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const rafId = window.requestAnimationFrame(() => {
      const el = dialogRef.current;
      if (!el) return;
      const focusables = getDialogFocusableElements(el);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        el.focus();
      }
    });

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape") {
        setDismissedToBar(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      prevFocus?.focus();
    };
  }, [isOpen, dismissedToBar]);

  if (!isOpen) {
    return null;
  }

  const resolvedPath = currentPath ?? (pathname || "/app");
  const loginHref = buildSessionExpiredLoginPath(resolvedPath);

  async function handleVerifySession() {
    if (checkingSession) return;
    setCheckingSession(true);
    setCheckError(null);
    try {
      const res = await fetchWithTimeout(
        "/api/auth/get-session?disableCookieCache=true",
        { cache: "no-store" },
        10_000,
      );
      if (res.ok) {
        const body = (await res.json().catch(() => null)) as {
          user?: { id?: string } | null;
        } | null;
        if (body?.user?.id) {
          setEventTriggered(false);
          setDismissedToBar(false);
          setCheckError(null);
          notifySessionRecovered();
          onRecovered?.();
          return;
        }
      }
      setCheckError(
        "Sesi masih belum aktif. Silakan masuk terlebih dahulu pada halaman login.",
      );
    } catch {
      setCheckError("Gagal memeriksa sesi ke server. Coba lagi sesaat.");
    } finally {
      setCheckingSession(false);
    }
  }

  if (dismissedToBar) {
    return (
      <div
        role="status"
        className="sticky top-2 z-[60] mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 rounded-[10px] border border-warning/50 bg-surface px-3 py-2 text-xs shadow-lg"
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <span className="font-medium text-foreground">
            Sesi login Anda telah berakhir. Pembaruan otomatis dijeda.
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={loginHref}
            className={buttonVariants({
              variant: "primary",
              size: "sm",
              className: "min-h-[44px] sm:min-h-8",
            })}
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            Masuk Kembali
          </a>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="min-h-[44px] sm:min-h-8"
            onClick={() => setDismissedToBar(false)}
          >
            Buka Opsi
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vk-session-expired-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 focus:outline-none"
    >
      <Card className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain space-y-4 border-warning/50 bg-surface p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-warning/40 bg-warning/10 text-warning">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2
                id="vk-session-expired-title"
                className="text-base font-bold text-foreground"
              >
                Sesi login Anda telah berakhir
              </h2>
              <p className="text-xs leading-relaxed text-muted">
                Pembaruan otomatis dihentikan agar Anda tidak menunggu proses
                yang terputus. Masuk kembali untuk melanjutkan langsung di
                halaman ini.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDismissedToBar(true)}
            aria-label="Sembunyikan sementara"
            title="Sembunyikan sementara"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-8 sm:min-w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {checkError && (
          <p
            role="alert"
            className="rounded-[8px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {checkError}
          </p>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <a
            href={loginHref}
            className={buttonVariants({
              variant: "primary",
              className: "min-h-[44px] w-full justify-center",
            })}
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Masuk Kembali
          </a>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <a
              href={loginHref}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "min-h-[44px] sm:min-h-9 w-full justify-center",
              })}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Login di Tab Baru
            </a>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={checkingSession}
              onClick={() => void handleVerifySession()}
              className="min-h-[44px] sm:min-h-9 w-full justify-center border border-border"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${checkingSession ? "motion-safe:animate-spin" : ""}`}
                aria-hidden="true"
              />
              {checkingSession ? "Memeriksa..." : "Saya Sudah Login"}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
