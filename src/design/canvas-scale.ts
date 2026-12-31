export const INITIAL_SSR_PRE_RENDERED_FRAMES = 8;
export const MAX_ACTIVE_CANVAS_IFRAMES = 8;
export const CANVAS_LOD_ZOOM_THRESHOLD = 0.3;

export function shouldUseCanvasLod(scale: number): boolean {
  return Number.isFinite(scale) && scale < CANVAS_LOD_ZOOM_THRESHOLD;
}

export function shouldDisableCanvasIframePointer(params: {
  spacePanning: boolean;
  iframePanning: boolean;
  isCoarsePointer: boolean;
  commentMode: boolean;
  prototypeMode: boolean;
}): boolean {
  return (
    params.spacePanning ||
    params.iframePanning ||
    (params.isCoarsePointer && !params.commentMode && !params.prototypeMode)
  );
}

export function selectActiveIframeKeys(params: {
  visibleKeys: readonly string[];
  inViewKeys: ReadonlySet<string>;
  selectedPageKey: string | null;
  recentOrder: readonly string[];
  maxActive?: number;
}): Set<string> {
  const maxActive = Math.max(1, params.maxActive ?? MAX_ACTIVE_CANVAS_IFRAMES);
  const candidates = new Set<string>();
  for (const key of params.visibleKeys) {
    if (params.inViewKeys.has(key)) {
      candidates.add(key);
    }
  }

  if (candidates.size <= maxActive) {
    return candidates;
  }

  const active = new Set<string>();
  if (params.selectedPageKey && candidates.has(params.selectedPageKey)) {
    active.add(params.selectedPageKey);
  }

  for (let i = params.recentOrder.length - 1; i >= 0 && active.size < maxActive; i -= 1) {
    const key = params.recentOrder[i]!;
    if (candidates.has(key)) {
      active.add(key);
    }
  }

  for (const key of params.visibleKeys) {
    if (active.size >= maxActive) break;
    if (candidates.has(key)) {
      active.add(key);
    }
  }

  return active;
}
