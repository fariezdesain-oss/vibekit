export const CANVAS_MIN_SCALE = 0.25;
export const CANVAS_MAX_SCALE = 2.5;
export const CANVAS_PAN_MIN_VISIBLE_PX = 120;
export const CANVAS_ZOOM_SENSITIVITY = 0.0016;

export type WheelGestureKind = "zoom" | "pan";

export interface CanvasTransformState {
  scale: number;
  positionX: number;
  positionY: number;
}

export interface WheelDeltaInput {
  deltaX: number;
  deltaY: number;
  deltaMode?: number;
  shiftKey?: boolean;
}

export interface CanvasRectOrigin {
  left: number;
  top: number;
}

export interface CanvasPanBoundsInput {
  wrapperWidth: number;
  wrapperHeight: number;
  contentWidth: number;
  contentHeight: number;
  minVisiblePx?: number;
}

function clampNumber(value: number, min: number, max: number): number {
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  return Math.min(high, Math.max(low, value));
}

/**
 * Classifies a wheel event on the canvas: Shift/Ctrl/Meta + wheel zooms,
 * while an unmodified wheel pans vertically (and horizontally if deltaX exists).
 */
export function classifyWheelGesture(modifiers: {
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}): WheelGestureKind {
  return modifiers.shiftKey || modifiers.ctrlKey || modifiers.metaKey
    ? "zoom"
    : "pan";
}

/**
 * Converts WheelEvent delta values from line/page units into CSS pixel equivalents.
 */
export function normalizeWheelDeltaValue(
  delta: number,
  deltaMode: number = 0,
): number {
  if (!Number.isFinite(delta)) return 0;
  if (deltaMode === 1) return delta * 16;
  if (deltaMode === 2) return delta * 400;
  return delta;
}

/**
 * Extracts signed zoom delta for Shift+Scroll and pinch wheel events.
 * Handles OS/browser mappings that convert Shift + vertical scroll into deltaX.
 */
export function extractWheelZoomDelta(input: WheelDeltaInput): number {
  const normY = normalizeWheelDeltaValue(input.deltaY, input.deltaMode);
  const normX = normalizeWheelDeltaValue(input.deltaX, input.deltaMode);
  if (input.shiftKey && normY === 0 && normX !== 0) {
    return normX;
  }
  return normY;
}

/**
 * Computes a proportional exponential scale change bounded to [minScale, maxScale].
 */
export function computeExponentialZoomScale(
  currentScale: number,
  zoomDelta: number,
  minScale: number = CANVAS_MIN_SCALE,
  maxScale: number = CANVAS_MAX_SCALE,
  sensitivity: number = CANVAS_ZOOM_SENSITIVITY,
): number {
  const clampedDelta = clampNumber(zoomDelta, -240, 240);
  const next = currentScale * Math.exp(-clampedDelta * sensitivity);
  return clampNumber(next, minScale, maxScale);
}

/**
 * Adjusts translation so the content point under (clientX, clientY) stays
 * stationary when scaling around transformOrigin "0 0".
 */
export function computeZoomAroundClientPoint(
  state: CanvasTransformState,
  nextScale: number,
  clientX: number,
  clientY: number,
  wrapperOrigin: CanvasRectOrigin,
): CanvasTransformState {
  const safeScale = state.scale > 0 ? state.scale : 1;
  const localX = clientX - wrapperOrigin.left;
  const localY = clientY - wrapperOrigin.top;
  const contentX = (localX - state.positionX) / safeScale;
  const contentY = (localY - state.positionY) / safeScale;

  return {
    scale: nextScale,
    positionX: localX - contentX * nextScale,
    positionY: localY - contentY * nextScale,
  };
}

/**
 * Soft-clamps pan coordinates so users can freely scroll vertically even with
 * a single frame while preventing the canvas from disappearing off-screen.
 */
export function clampCanvasPanPosition(
  positionX: number,
  positionY: number,
  scale: number,
  dims: CanvasPanBoundsInput,
): { x: number; y: number } {
  const scaledWidth = dims.contentWidth * scale;
  const scaledHeight = dims.contentHeight * scale;
  const targetKeep = dims.minVisiblePx ?? CANVAS_PAN_MIN_VISIBLE_PX;
  const keepX = Math.max(40, Math.min(targetKeep, dims.wrapperWidth * 0.45));
  const keepY = Math.max(40, Math.min(targetKeep, dims.wrapperHeight * 0.45));

  const minX = keepX - scaledWidth;
  const maxX = dims.wrapperWidth - keepX;
  const minY = keepY - scaledHeight;
  const maxY = dims.wrapperHeight - keepY;

  return {
    x: clampNumber(positionX, minX, maxX),
    y: clampNumber(positionY, minY, maxY),
  };
}

export interface LibraryAnimationInstance {
  animation?: unknown | null;
  animationFrame?: number | null;
  animationResolve?: (() => void) | null;
}

/**
 * Cancels an in-flight react-zoom-pan-pinch transition (e.g. zoomToElement)
 * so user wheel scrolling never fights a lingering library animation.
 */
export function cancelLibraryAnimation(
  instance: LibraryAnimationInstance | null | undefined,
): void {
  if (!instance) return;
  if (
    typeof instance.animationFrame === "number" &&
    typeof cancelAnimationFrame === "function"
  ) {
    cancelAnimationFrame(instance.animationFrame);
  }
  instance.animationFrame = null;
  instance.animation = null;
  const resolve = instance.animationResolve;
  instance.animationResolve = null;
  if (typeof resolve === "function") {
    resolve();
  }
}
