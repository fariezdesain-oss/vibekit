"use client";

import { useEffect } from "react";
import type { CanvasTool } from "@/design/canvas-flow";

interface UseCanvasShortcutsOptions {
  enabled: boolean;
  onSelectTool: (tool: CanvasTool) => void;
  onFitAll: () => void;
  onZoomToSelected: () => void;
  onSpacePanChange: (active: boolean) => void;
  onEscape: () => void;
}

function isEditableOrInteractiveActive(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  return ["INPUT", "TEXTAREA", "SELECT", "OPTION", "BUTTON", "A"].includes(
    el.tagName,
  );
}

function isTypingElement(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  return ["INPUT", "TEXTAREA", "SELECT", "OPTION"].includes(el.tagName);
}

/**
 * Keyboard shortcuts matching Stitch/Figma canvas conventions:
 * V (Select), C (Comment/Area), P (Prototype),
 * Shift+1 (Fit all), Shift+2 (Zoom to selected), Space hold (Pan over frames), Escape (Clear).
 */
export function useCanvasShortcuts({
  enabled,
  onSelectTool,
  onFitAll,
  onZoomToSelected,
  onSpacePanChange,
  onEscape,
}: UseCanvasShortcutsOptions) {
  useEffect(() => {
    if (!enabled) {
      onSpacePanChange(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onEscape();
        return;
      }

      if (e.code === "Space" && !isEditableOrInteractiveActive()) {
        e.preventDefault();
        onSpacePanChange(true);
        return;
      }

      if (isTypingElement() || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (e.shiftKey && (e.code === "Digit1" || e.key === "!")) {
        e.preventDefault();
        onFitAll();
        return;
      }

      if (e.shiftKey && (e.code === "Digit2" || e.key === "@")) {
        e.preventDefault();
        onZoomToSelected();
        return;
      }

      if (e.shiftKey) return;

      const lower = e.key.toLowerCase();
      if (lower === "v") {
        e.preventDefault();
        onSelectTool("select");
      } else if (lower === "c") {
        e.preventDefault();
        onSelectTool("comment");
      } else if (lower === "p") {
        e.preventDefault();
        onSelectTool("prototype");
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        onSpacePanChange(false);
      }
    };

    const handleBlur = () => onSpacePanChange(false);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [
    enabled,
    onSelectTool,
    onFitAll,
    onZoomToSelected,
    onSpacePanChange,
    onEscape,
  ]);
}
