"use client";

import { Info } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

interface TooltipPosition {
  top: number;
  left: number;
  placement: "top" | "bottom";
  arrowLeft: number;
}

export interface OptionChipWithTooltipProps {
  label: string;
  description?: string;
  isSelected: boolean;
  disabled: boolean;
  tooltipDisabled?: boolean;
  onSelect: () => void;
  isTooltipOpen: boolean;
  isTooltipPinned: boolean;
  onHoverOpen: () => void;
  onHoverClose: () => void;
  onTogglePin: () => void;
  onDismiss: () => void;
}

const VIEWPORT_PADDING = 12;
const TOOLTIP_GAP = 8;

export function OptionChipWithTooltip({
  label,
  description,
  isSelected,
  disabled,
  tooltipDisabled = false,
  onSelect,
  isTooltipOpen,
  isTooltipPinned,
  onHoverOpen,
  onHoverClose,
  onTogglePin,
  onDismiss,
}: OptionChipWithTooltipProps) {
  const tooltipId = useId();
  const chipRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [position, setPosition] = useState<TooltipPosition | null>(null);

  const cancelCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleHoverClose = useCallback(() => {
    cancelCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      onHoverClose();
    }, 120);
  }, [cancelCloseTimer, onHoverClose]);

  useEffect(() => {
    return () => {
      cancelCloseTimer();
    };
  }, [cancelCloseTimer]);

  const updatePosition = useCallback(() => {
    const chipEl = chipRef.current;
    const tipEl = tooltipRef.current;
    if (!chipEl || !tipEl) return;

    const rect = chipEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (
      rect.bottom < 0 ||
      rect.top > vh ||
      rect.right < 0 ||
      rect.left > vw
    ) {
      onDismiss();
      return;
    }

    const tipRect = tipEl.getBoundingClientRect();
    const maxLeft = Math.max(
      VIEWPORT_PADDING,
      vw - tipRect.width - VIEWPORT_PADDING,
    );
    const chipCenter = rect.left + rect.width / 2;
    const left = Math.min(
      Math.max(VIEWPORT_PADDING, chipCenter - tipRect.width / 2),
      maxLeft,
    );

    let placement: "top" | "bottom" = "top";
    let top = rect.top - tipRect.height - TOOLTIP_GAP;
    if (top < VIEWPORT_PADDING) {
      placement = "bottom";
      top = rect.bottom + TOOLTIP_GAP;
    }
    const maxTop = Math.max(
      VIEWPORT_PADDING,
      vh - tipRect.height - VIEWPORT_PADDING,
    );
    top = Math.min(Math.max(VIEWPORT_PADDING, top), maxTop);

    const arrowLeft = Math.min(
      Math.max(16, chipCenter - left),
      Math.max(16, tipRect.width - 16),
    );

    setPosition({ top, left, placement, arrowLeft });
  }, [onDismiss]);

  useLayoutEffect(() => {
    if (!isTooltipOpen || !description) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      updatePosition();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [isTooltipOpen, description, label, updatePosition]);

  useEffect(() => {
    if (!isTooltipOpen || !description) return;

    const handleViewportChange = () => updatePosition();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onDismiss();
      }
    };
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        chipRef.current?.contains(target) ||
        tooltipRef.current?.contains(target)
      ) {
        return;
      }
      onDismiss();
    };

    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isTooltipOpen, description, updatePosition, onDismiss]);

  if (!description) {
    return (
      <button
        type="button"
        disabled={disabled}
        aria-pressed={isSelected}
        onClick={onSelect}
        className={cn(
          "rounded-full border px-2.5 py-1.5 text-[11px] sm:px-3.5 sm:py-1.5 sm:text-sm transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          isSelected
            ? "border-accent bg-accent/15 text-foreground font-medium"
            : "border-border bg-surface text-muted hover:text-foreground hover:border-accent/40",
        )}
      >
        {label}
      </button>
    );
  }

  return (
    <div
      ref={chipRef}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse" || tooltipDisabled) return;
        cancelCloseTimer();
        onHoverOpen();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        scheduleHoverClose();
      }}
      onBlur={(e) => {
        const nextFocus = e.relatedTarget as Node | null;
        if (
          nextFocus &&
          (chipRef.current?.contains(nextFocus) ||
            tooltipRef.current?.contains(nextFocus))
        ) {
          return;
        }
        onHoverClose();
      }}
      className={cn(
        "inline-flex max-w-full items-center rounded-full border transition-colors",
        tooltipDisabled && "opacity-40",
        isSelected
          ? "border-accent bg-accent/15 text-foreground"
          : "border-border bg-surface text-muted hover:border-accent/40",
      )}
    >
      <button
        type="button"
        disabled={disabled}
        aria-pressed={isSelected}
        aria-describedby={isTooltipOpen ? tooltipId : undefined}
        onClick={onSelect}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible") && !tooltipDisabled) {
            onHoverOpen();
          }
        }}
        className={cn(
          "rounded-l-full py-1.5 pl-2.5 pr-1.5 text-left text-[11px] sm:py-1.5 sm:pl-3.5 sm:pr-2 sm:text-sm leading-snug transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          disabled && !tooltipDisabled && "opacity-50",
          isSelected
            ? "font-medium text-foreground"
            : "text-muted hover:text-foreground",
        )}
      >
        {label}
      </button>

      <button
        type="button"
        disabled={tooltipDisabled}
        aria-label={`Keterangan fitur: ${label}`}
        aria-expanded={isTooltipPinned}
        aria-controls={isTooltipOpen ? tooltipId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          onTogglePin();
        }}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible") && !tooltipDisabled) {
            onHoverOpen();
          }
        }}
        className={cn(
          "relative mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-l border-border/50 transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent before:absolute before:-inset-y-2 before:-inset-x-1 sm:before:inset-0",
          isTooltipPinned
            ? "bg-accent/20 text-foreground"
            : "text-muted hover:bg-surface-elevated hover:text-foreground",
        )}
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>

      {isTooltipOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse") return;
              cancelCloseTimer();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== "mouse") return;
              scheduleHoverClose();
            }}
            style={
              position
                ? { top: `${position.top}px`, left: `${position.left}px` }
                : { top: "-9999px", left: "-9999px", visibility: "hidden" }
            }
            className="fixed z-50 w-max max-w-[min(300px,calc(100vw-24px))] rounded-lg border border-[#1e293b] bg-[#0f172a] px-3 py-2 text-xs leading-relaxed text-[#f8fafc] shadow-md dark:border-border dark:bg-surface-elevated dark:text-foreground"
          >
            {position && (
              <span
                aria-hidden="true"
                style={{ left: `${position.arrowLeft}px` }}
                className={cn(
                  "pointer-events-none absolute h-2 w-2 -translate-x-1/2 rotate-45 border-[#1e293b] bg-[#0f172a] dark:border-border dark:bg-surface-elevated",
                  position.placement === "top"
                    ? "-bottom-[5px] border-r border-b"
                    : "-top-[5px] border-l border-t",
                )}
              />
            )}
            <p className="font-semibold">{label}</p>
            <p className="mt-0.5 text-[#cbd5e1] dark:text-muted">
              {description}
            </p>
          </div>,
          document.body,
        )}
    </div>
  );
}
