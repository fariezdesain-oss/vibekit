"use client";

import { useEffect } from "react";
import type { CanvasTool } from "@/design/canvas-flow";

interface UseCanvasShortcutsOptions {
  enabled: boolean;
  onSelectTool: (tool: CanvasTool) => void;
  onFitAll: () => void;
  onZoomToSelected: () => void;
  onToggleFullscreen?: () => void;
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

export interface CanvasShortcutKeyEvent {
  key: string;
  code: string;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

/**
 * Matches keyboard shortcut payloads from either the parent window or
 * forwarded iframe `vk-keydown` messages against canvas actions.
 */
export function matchCanvasShortcutAction(
  e: CanvasShortcutKeyEvent,
  handlers: {
    onSelectTool: (tool: CanvasTool) => void;
    onFitAll: () => void;
    onZoomToSelected: () => void;
    onToggleFullscreen?: () => void;
    onEscape: () => void;
  },
): boolean {
  if (e.key === "Escape") {
    handlers.onEscape();
    return true;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) {
    return false;
  }
  if (e.shiftKey && (e.code === "Digit1" || e.key === "!")) {
    handlers.onFitAll();
    return true;
  }
  if (e.shiftKey && (e.code === "Digit2" || e.key === "@")) {
    handlers.onZoomToSelected();
    return true;
  }
  if (e.shiftKey) return false;

  const lower = e.key.toLowerCase();
  if (lower === "v") {
    handlers.onSelectTool("select");
    return true;
  }
  if (lower === "c") {
    handlers.onSelectTool("comment");
    return true;
  }
  if (lower === "p") {
    handlers.onSelectTool("prototype");
    return true;
  }
  if (lower === "f" && handlers.onToggleFullscreen) {
    handlers.onToggleFullscreen();
    return true;
  }
  return false;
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
  onToggleFullscreen,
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

      if (isTypingElement()) {
        return;
      }

      if (
        matchCanvasShortcutAction(e, {
          onSelectTool,
          onFitAll,
          onZoomToSelected,
          onToggleFullscreen,
          onEscape,
        })
      ) {
        e.preventDefault();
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
    onToggleFullscreen,
    onSpacePanChange,
    onEscape,
  ]);
}
