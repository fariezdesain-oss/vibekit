"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { StyleShowcaseStage } from "@/components/design/StyleShowcaseStage";
import { Card } from "@/components/ui/card";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  isCustomDesignUiStyle,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { extractPrimaryFontName } from "@/design/typography";
import type {
  DesignPlatform,
  DesignTokensOverride,
} from "@/lib/schemas/design";

interface DesignStyleReferenceModalProps {
  open: boolean;
  uiStyle: DesignUiStyleSelection;
  uiStyleName?: string;
  foundationName: string;
  isCustomStyle: boolean;
  activeProjectFoundation: DesignFoundationSeed | null;
  activeProjectTokens: DesignTokens;
  activeProjectPatternId: string;
  platform: DesignPlatform;
  tokensOverride: DesignTokensOverride | null;
  returnFocusTo?: HTMLElement | null;
  onClose: () => void;
}

export function DesignStyleReferenceModal({
  open,
  uiStyle,
  uiStyleName,
  foundationName,
  isCustomStyle,
  activeProjectFoundation,
  activeProjectTokens,
  activeProjectPatternId,
  platform,
  tokensOverride,
  returnFocusTo,
  onClose,
}: DesignStyleReferenceModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const handleClose = useCallback(() => {
    onCloseRef.current();
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    window.requestAnimationFrame(() => target?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    returnFocusRef.current =
      returnFocusTo ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    window.requestAnimationFrame(() => {
      const dialogEl = dialogRef.current;
      if (!dialogEl) return;
      const focusables = getDialogFocusableElements(dialogEl);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        dialogEl.focus();
      }
    });
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape") {
        handleClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [handleClose, open, returnFocusTo]);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="style-ref-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5 focus:outline-none"
    >
      <Card className="flex w-full max-w-5xl max-h-[90dvh] flex-col overflow-hidden p-3.5 sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <div className="min-w-0">
            <h2
              id="style-ref-modal-title"
              className="text-sm sm:text-base font-bold text-foreground truncate"
            >
              Acuan Gaya Desain: {uiStyleName ?? uiStyle} · {foundationName}
            </h2>
            <p className="text-[11px] text-muted">
              Lembar spesimen acuan komponen, ikon, grafik, dan gerak untuk proyek ini.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup modal acuan gaya"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-3 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          {isCustomStyle || isCustomDesignUiStyle(uiStyle) ? (
            <div className="space-y-4 rounded-[12px] border border-border bg-background p-4 sm:p-5">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground">
                  Mode Bebas (Sesuai Arahan &amp; Referensi)
                </h3>
                <p className="text-xs leading-relaxed text-muted">
                  Proyek ini tidak terkunci pada Style Kit bawaan. Agent menggunakan arahan teks, contoh template, dan gambar palet yang Anda lampirkan serta variabel token berikut:
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {(
                  [
                    ["Background", activeProjectTokens.color.bg],
                    ["Surface", activeProjectTokens.color.surface],
                    ["Text", activeProjectTokens.color.text],
                    ["Primary", activeProjectTokens.color.primary],
                    ["Accent", activeProjectTokens.color.accent],
                  ] as const
                ).map(([label, hex]) => (
                  <div
                    key={label}
                    className="flex items-center gap-2 rounded-[10px] border border-border bg-surface p-2"
                  >
                    <span
                      className="h-6 w-6 shrink-0 rounded-md border border-black/15"
                      style={{ backgroundColor: hex }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-foreground">
                        {label}
                      </p>
                      <p className="truncate font-mono text-[10px] text-muted">
                        {hex}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    [
                      "Display",
                      extractPrimaryFontName(
                        activeProjectTokens.font.display,
                        "Plus Jakarta Sans",
                      ),
                    ],
                    [
                      "Body",
                      extractPrimaryFontName(
                        activeProjectTokens.font.body,
                        "Inter",
                      ),
                    ],
                    [
                      "Mono",
                      extractPrimaryFontName(
                        activeProjectTokens.font.mono,
                        "JetBrains Mono",
                      ),
                    ],
                  ] as const
                ).map(([role, fontName]) => (
                  <div
                    key={role}
                    className="rounded-[10px] border border-border bg-surface px-3 py-2"
                  >
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                      Font {role}
                    </p>
                    <p className="truncate text-xs font-semibold text-foreground">
                      {fontName}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <StyleShowcaseStage
              slug={uiStyle}
              foundation={activeProjectFoundation}
              tokens={activeProjectTokens}
              platform={platform}
              effectLevel={tokensOverride?.effectLevel}
              radiusPreset={tokensOverride?.radiusPreset}
              backgroundPattern={activeProjectPatternId}
              backgroundPatternTone={
                tokensOverride?.backgroundPatternTone ?? "neutral"
              }
              hasPrimaryOverride={Boolean(tokensOverride?.primary)}
            />
          )}
        </div>
      </Card>
    </div>
  );
}
