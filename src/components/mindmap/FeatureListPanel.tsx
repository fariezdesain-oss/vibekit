"use client";

import { AlertCircle, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { canDeleteFeature } from "@/core/structure-validator";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import { cn } from "@/lib/utils";

interface FeatureListPanelProps {
  features: FeatureTreeNode[];
  selectedKey: string | null;
  recentlyAddedKeys: Set<string>;
  uncoveredKeySet: Set<string>;
  taskCountByFeature: Map<string, number>;
  desktopOpen: boolean;
  mobileOpen: boolean;
  busy: boolean;
  onSelect: (featureKey: string) => void;
  onDelete: (index: number) => Promise<string | null>;
  onCloseMobile: () => void;
}

export function FeatureListPanel({
  features,
  selectedKey,
  recentlyAddedKeys,
  uncoveredKeySet,
  taskCountByFeature,
  desktopOpen,
  mobileOpen,
  busy,
  onSelect,
  onDelete,
  onCloseMobile,
}: FeatureListPanelProps) {
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const rafId = window.requestAnimationFrame(() => {
      const el = panelRef.current;
      if (!el) return;
      const focusables = getDialogFocusableElements(el);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        el.focus();
      }
    });

    function handleMobileTrap(e: KeyboardEvent) {
      if (e.key === "Tab" && window.innerWidth < 768) {
        trapDialogTabKey(panelRef.current, e);
      }
    }
    window.addEventListener("keydown", handleMobileTrap);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleMobileTrap);
      prevFocus?.focus();
    };
  }, [mobileOpen]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (confirmDeleteKey) {
          setConfirmDeleteKey(null);
          return;
        }
        if (window.innerWidth < 768) {
          onCloseMobile();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmDeleteKey, onCloseMobile]);

  async function executeDelete(index: number, featureKey: string) {
    setLocalError(null);
    setDeletingKey(featureKey);
    try {
      const err = await onDelete(index);
      if (err) {
        setLocalError(err);
      } else {
        setConfirmDeleteKey(null);
      }
    } finally {
      setDeletingKey(null);
    }
  }

  function handleDeleteClick(index: number, feature: FeatureTreeNode) {
    setLocalError(null);
    const guard = canDeleteFeature(features, index);
    if (!guard.allowed) {
      setLocalError(guard.reason);
      return;
    }

    const taskCount = taskCountByFeature.get(feature.key) ?? 0;
    if (taskCount > 0) {
      setConfirmDeleteKey(feature.key);
      return;
    }

    void executeDelete(index, feature.key);
  }

  const addedOrUncoveredCount = features.filter(
    (f) => recentlyAddedKeys.has(f.key) || uncoveredKeySet.has(f.key),
  ).length;

  if (!desktopOpen && !mobileOpen) {
    return null;
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[49] bg-black/40 md:hidden"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}
      <aside
        ref={panelRef}
        tabIndex={-1}
        aria-label="Daftar fitur struktur proyek"
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[85vw] max-w-xs flex-col border-r border-border bg-surface shadow-xl md:static md:inset-auto md:z-auto md:w-72 md:shrink-0 md:shadow-none",
          mobileOpen ? "flex" : "hidden",
          desktopOpen ? "md:flex" : "md:hidden",
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-3 py-2 sm:px-3.5 sm:py-2.5">
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-foreground">
              Daftar Fitur ({features.length})
            </h2>
            {addedOrUncoveredCount > 0 && (
              <p className="text-[10.5px] sm:text-[11px] text-accent truncate">
                {addedOrUncoveredCount} fitur baru ditambahkan
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup daftar fitur"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-elevated md:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {localError && (
          <div
            role="alert"
            className="mx-3 mt-2.5 flex items-start gap-2 rounded-[8px] border border-danger/40 bg-danger/10 px-2.5 py-2 text-[11px] text-danger"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{localError}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] space-y-1.5">
          {features.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted">
              Belum ada fitur. Klik Tambah Fitur untuk mulai menyusun struktur.
            </p>
          ) : (
            features.map((feature, index) => {
              const isSelected = selectedKey === feature.key;
              const isNew =
                recentlyAddedKeys.has(feature.key) ||
                uncoveredKeySet.has(feature.key);
              const taskCount = taskCountByFeature.get(feature.key) ?? 0;
              const isConfirming = confirmDeleteKey === feature.key;
              const isDeleting = deletingKey === feature.key;

              return (
                <div
                  key={feature.key}
                  className={cn(
                    "rounded-[10px] border transition-colors",
                    isSelected
                      ? "border-accent bg-accent/10"
                      : isNew
                        ? "border-accent/40 bg-background"
                        : "border-border bg-background hover:border-accent/40",
                  )}
                >
                  <div className="flex items-center gap-1.5 p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLocalError(null);
                        onSelect(feature.key);
                      }}
                      className="min-w-0 flex-1 text-left rounded-[6px] px-1 py-1 focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {feature.title}
                        </span>
                        {isNew && (
                          <Badge
                            variant="accent"
                            className="shrink-0 px-1.5 py-0 text-[10px]"
                          >
                            Baru
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                        <span>Fase {feature.phase}</span>
                        <span>•</span>
                        <span>{feature.sub_features.length} sub-fitur</span>
                        {((feature.constraints?.length ?? 0) > 0 ||
                          (feature.non_goals?.length ?? 0) > 0) && (
                          <>
                            <span>•</span>
                            <span>
                              {feature.constraints?.length ?? 0} batasan ·{" "}
                              {feature.non_goals?.length ?? 0} non-goal
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={busy || isDeleting}
                      aria-label={`Hapus fitur ${feature.title}`}
                      title={`Hapus ${feature.title}`}
                      onClick={() => handleDeleteClick(index, feature)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-danger hover:bg-danger/15 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {isConfirming && (
                    <div className="border-t border-border px-2.5 py-2 space-y-1.5 bg-surface/80 rounded-b-[10px]">
                      <p className="text-[11px] text-foreground">
                        Fitur ini sudah terkait dengan {taskCount} task. Yakin hapus
                        permanen?
                      </p>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteKey(null)}
                        >
                          Batal
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="xs"
                          disabled={isDeleting}
                          onClick={() => executeDelete(index, feature.key)}
                        >
                          {isDeleting ? "Menghapus..." : "Hapus"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
}
