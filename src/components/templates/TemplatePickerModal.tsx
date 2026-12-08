"use client";

import { Box, Check, Filter, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  filterAndSortTemplates,
  formatTemplateScopeLabel,
  getPlatformLabel,
  getStorageLabel,
  type StorageMode,
  type TargetPlatform,
} from "@/core/templates";
import type { StarterTemplateItem } from "@/db/repositories/templates-repo";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import { cn } from "@/lib/utils";

interface TemplatePickerModalProps {
  templates: StarterTemplateItem[];
  selectedSlug: string | null;
  platforms: TargetPlatform[];
  storageMode: StorageMode | null;
  onSelect: (template: StarterTemplateItem) => void;
  onClose: () => void;
}

function TemplateOptionCard({
  tpl,
  isSelected,
  onSelect,
}: {
  tpl: StarterTemplateItem;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-[12px] border bg-background p-4 space-y-3 transition-colors",
        isSelected
          ? "border-accent ring-1 ring-accent/40"
          : "border-border hover:border-accent/40",
      )}
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">{tpl.name}</h3>
          <span className="shrink-0 font-mono text-[11px] text-muted">
            v{tpl.version}
          </span>
        </div>

        <p className="inline-flex items-center rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-foreground">
          {formatTemplateScopeLabel(tpl)}
        </p>

        <p className="text-xs text-muted leading-relaxed">{tpl.description}</p>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {tpl.stack.items.map((tech) => (
            <span
              key={tech}
              className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] text-foreground"
            >
              {tech}
            </span>
          ))}
        </div>
      </div>

      <Button
        size="sm"
        variant={isSelected ? "secondary" : "primary"}
        className="w-full"
        onClick={onSelect}
      >
        {isSelected ? (
          <>
            <Check className="h-3.5 w-3.5 text-accent" />
            Template Terpilih
          </>
        ) : (
          "Pakai template"
        )}
      </Button>
    </div>
  );
}

export function TemplatePickerModal({
  templates,
  selectedSlug,
  platforms,
  storageMode,
  onSelect,
  onClose,
}: TemplatePickerModalProps) {
  const [showAll, setShowAll] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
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

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      prevFocus?.focus();
    };
  }, [onClose]);

  const { recommended, perPlatform, others, isFiltered } =
    filterAndSortTemplates(templates, { platforms, storageMode });

  const filterSummaryParts: string[] = [];
  if (platforms.length > 0) {
    filterSummaryParts.push(
      platforms.map((p) => getPlatformLabel(p)).join(" + "),
    );
  }
  if (storageMode) {
    filterSummaryParts.push(`Penyimpanan ${getStorageLabel(storageMode)}`);
  }

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Pilih template starter"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
    >
      <Card className="w-full max-w-3xl max-h-[85vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Box className="h-5 w-5 text-accent" />
              Template Siap Pakai
            </h2>
            <p className="mt-1 text-xs text-muted">
              Mulai dari codebase yang sudah terstruktur agar AI agent bekerja
              lebih cepat dan hemat token.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal template"
            className="rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isFiltered && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-surface-elevated px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <Filter className="h-3.5 w-3.5 text-accent" />
              Menyesuaikan pilihan: {filterSummaryParts.join(" · ")}
            </span>
            {others.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="font-medium text-accent hover:underline cursor-pointer"
              >
                {showAll
                  ? "Sembunyikan template lain"
                  : `Tampilkan semua (${templates.length})`}
              </button>
            )}
          </div>
        )}

        {recommended.length === 0 && perPlatform.length === 0 ? (
          <div className="rounded-[12px] border border-border bg-background p-5 text-center space-y-2">
            <p className="text-sm font-medium text-foreground">
              Belum ada template gabungan langsung untuk filter tersebut.
            </p>
            <p className="text-xs text-muted">
              Kamu tetap bisa menulis ide tanpa template, atau lihat seluruh
              template yang tersedia.
            </p>
            {!showAll && others.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAll(true)}
              >
                Lihat semua {templates.length} template
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {recommended.length > 0 && (
              <div className="space-y-2.5">
                {isFiltered && (
                  <p className="text-xs font-medium text-muted">
                    Cocok dengan pilihanmu ({recommended.length})
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  {recommended.map((tpl) => (
                    <TemplateOptionCard
                      key={tpl.slug}
                      tpl={tpl}
                      isSelected={tpl.slug === selectedSlug}
                      onSelect={() => {
                        onSelect(tpl);
                        onClose();
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {perPlatform.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-muted">
                  Starter per platform terpisah ({perPlatform.length})
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {perPlatform.map((tpl) => (
                    <TemplateOptionCard
                      key={tpl.slug}
                      tpl={tpl}
                      isSelected={tpl.slug === selectedSlug}
                      onSelect={() => {
                        onSelect(tpl);
                        onClose();
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {showAll && others.length > 0 && (
          <div className="space-y-2.5 border-t border-border pt-4">
            <p className="text-xs font-medium text-muted">
              Template lainnya ({others.length})
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {others.map((tpl) => (
                <TemplateOptionCard
                  key={tpl.slug}
                  tpl={tpl}
                  isSelected={tpl.slug === selectedSlug}
                  onSelect={() => {
                    onSelect(tpl);
                    onClose();
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
