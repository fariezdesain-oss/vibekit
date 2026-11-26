"use client";

import { X } from "lucide-react";
import {
  describeSemanticAreaLabel,
  MAX_MULTI_SELECT_AREAS,
  type PendingAreaTargets,
  type SelectedElementPayload,
} from "@/design/inspector-helpers";
import { cn } from "@/lib/utils";

interface SelectedAreasStripProps {
  pendingTargets: PendingAreaTargets;
  selectionLimitNotice?: boolean;
  onSelectActiveIndex?: (index: number) => void;
  onRemoveVkId?: (vkId: string) => void;
  onUpdateTargetElement?: (element: SelectedElementPayload) => void;
  variant?: "popover" | "sidebar";
}

export function getAreaElementDisplayLabel(
  el: SelectedElementPayload,
): string {
  return el.area_label ?? describeSemanticAreaLabel(el.tag);
}

export function SelectedAreasStrip({
  pendingTargets,
  selectionLimitNotice = false,
  onSelectActiveIndex,
  onRemoveVkId,
  onUpdateTargetElement,
  variant = "popover",
}: SelectedAreasStripProps) {
  const { elements, activeIndex } = pendingTargets;
  const safeIndex = Math.max(0, Math.min(activeIndex, elements.length - 1));
  const activeElement = elements[safeIndex];
  if (!activeElement) return null;

  const isMulti = elements.length > 1;
  const ancestors = activeElement.ancestors ?? [];

  return (
    <div className="space-y-1.5">
      {isMulti ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-accent">
              {elements.length} Area Dipilih (maks. {MAX_MULTI_SELECT_AREAS})
            </span>
          </div>
          <div className="flex max-h-24 flex-wrap items-center gap-1 overflow-y-auto pr-0.5">
            {elements.map((el, idx) => {
              const isActive = idx === safeIndex;
              const chipLabel = getAreaElementDisplayLabel(el);
              return (
                <div
                  key={el.vk_id}
                  className={cn(
                    "inline-flex max-w-full items-center rounded-full border text-[10px] transition-colors",
                    isActive
                      ? "border-accent bg-accent/20 text-foreground font-semibold"
                      : "border-border bg-background text-foreground/85 hover:border-accent/60",
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectActiveIndex?.(idx)}
                    className="inline-flex min-h-[32px] sm:min-h-0 items-center gap-1 px-2 py-0.5 text-left truncate max-w-[11rem] cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded-l-full"
                    title={`Fokus ke #${idx + 1} ${chipLabel} (${el.vk_id})`}
                  >
                    <span className="font-mono text-[9.5px] text-accent shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="truncate">{chipLabel}</span>
                  </button>
                  {onRemoveVkId && (
                    <button
                      type="button"
                      onClick={() => onRemoveVkId(el.vk_id)}
                      aria-label={`Hapus area #${idx + 1} ${chipLabel}`}
                      className="inline-flex min-h-[32px] min-w-[26px] sm:min-h-0 sm:min-w-0 sm:px-1.5 sm:py-0.5 items-center justify-center rounded-r-full text-muted hover:text-danger cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <X className="h-2.5 w-2.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="text-[10px] text-muted">
          Tip: <kbd className="font-mono text-[9.5px] text-foreground">Ctrl/⌘+Klik</kbd>{" "}
          atau tekan lama di mobile untuk menambah area lain.
        </p>
      )}

      {selectionLimitNotice && (
        <p role="status" className="text-[10.5px] font-medium text-warning">
          Maksimal {MAX_MULTI_SELECT_AREAS} area dapat dipilih dalam satu antrean.
        </p>
      )}

      {ancestors.length > 1 && onUpdateTargetElement && (
        <div className="space-y-1">
          <span className="block text-[10px] font-medium uppercase tracking-wide text-muted">
            {isMulti
              ? `Cakupan Area #${safeIndex + 1}`
              : variant === "sidebar"
                ? "Pilih Cakupan Area"
                : "Cakupan Area"}
          </span>
          <div className="flex max-h-20 flex-wrap items-center gap-1 overflow-y-auto pr-0.5">
            {ancestors.map((anc) => {
              const active = anc.vk_id === activeElement.vk_id;
              return (
                <button
                  key={anc.vk_id}
                  type="button"
                  onClick={() =>
                    onUpdateTargetElement({
                      ...activeElement,
                      vk_id: anc.vk_id,
                      tag: anc.tag,
                      area_label: anc.area_label,
                      text: anc.text,
                      rect: anc.rect,
                    })
                  }
                  className={cn(
                    "min-h-[28px] sm:min-h-0 rounded-full border px-2 py-0.5 text-[10px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                    active
                      ? "border-accent bg-accent text-accent-foreground font-semibold"
                      : variant === "sidebar"
                        ? "border-border bg-surface text-foreground hover:border-accent/60"
                        : "border-border bg-background text-muted hover:text-foreground",
                  )}
                >
                  {anc.area_label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
