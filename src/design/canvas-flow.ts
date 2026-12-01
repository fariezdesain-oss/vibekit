import { resolveDesignPagePlatform } from "@/core/design-state";
import {
  DEVICE_DIMENSIONS,
  type DesignPageViewItem,
  type DeviceViewportKey,
} from "@/design/types";
import type {
  DesignPagePlatform,
  DesignPlatform,
  DesignProjectStatus,
} from "@/lib/schemas/design";

export type CanvasTool = "select" | "comment" | "prototype";

export interface FrameBoxMetrics {
  dims: { width: number; height: number; label: string };
  scale: number;
  scaledWidth: number;
  scaledHeight: number;
  outerWidth: number;
  outerHeight: number;
  headerHeightPx: number;
}

export interface FrameLayoutBox {
  pageKey: string;
  x: number;
  y: number;
  width: number;
  height: number;
  previewTopY: number;
  previewHeight: number;
}

export interface FlowEdge {
  id: string;
  fromPageKey: string;
  toPageKey: string | null;
  targetRoute: string | null;
  label: string;
  kind: "submit" | "link" | "button";
  vkId: string;
}

const FRAME_HEADER_OFFSET_PX = 34;
const FRAME_MOBILE_STATUSBAR_PX = 22;
const FRAME_CHROME_PADDING_PX = 10;

/**
 * Single source of truth for scaled frame dimensions used by both PageFrame
 * and SVG flow connector layout calculations.
 */
export function getFrameBoxMetrics(
  platform: DesignPlatform,
  viewport: DeviceViewportKey,
): FrameBoxMetrics {
  const dims = DEVICE_DIMENSIONS[viewport];
  const scale =
    platform === "web" && viewport === "desktop"
      ? 0.45
      : viewport === "tablet"
        ? 0.55
        : 0.85;
  const scaledWidth = Math.round(dims.width * scale);
  const scaledHeight = Math.round(dims.height * scale);
  const statusBarOffset = platform === "mobile" ? FRAME_MOBILE_STATUSBAR_PX : 0;
  return {
    dims,
    scale,
    scaledWidth,
    scaledHeight,
    outerWidth: scaledWidth + FRAME_CHROME_PADDING_PX,
    outerHeight:
      FRAME_HEADER_OFFSET_PX +
      statusBarOffset +
      scaledHeight +
      FRAME_CHROME_PADDING_PX,
    headerHeightPx: FRAME_HEADER_OFFSET_PX + statusBarOffset,
  };
}

/**
 * Resolves the concrete preview viewport for a page when mixed Web and Mobile
 * pages coexist on a `"both"` workspace canvas.
 */
export function resolveFrameViewportForPage(
  pagePlatform: DesignPagePlatform,
  selectedViewport: DeviceViewportKey,
): DeviceViewportKey {
  if (pagePlatform === "mobile") {
    return selectedViewport === "mobile_360" ? "mobile_360" : "mobile_390";
  }
  if (selectedViewport === "mobile_390" || selectedViewport === "mobile_360") {
    return "desktop";
  }
  return selectedViewport;
}

/**
 * Computes deterministic left-to-right horizontal layout boxes matching the
 * Stitch canvas strip, supporting mixed Web & Mobile frame widths on `"both"`.
 */
export function computeFrameLayout(
  pages: ReadonlyArray<{ key: string; platform?: DesignPagePlatform | null }>,
  platform: DesignPlatform,
  viewport: DeviceViewportKey,
  gapPx: number = 56,
  paddingX: number = 40,
  paddingY: number = 64,
): FrameLayoutBox[] {
  let cursorX = paddingX;
  return pages.map((page) => {
    const pagePlatform = resolveDesignPagePlatform(page.platform, platform);
    const pageViewport = resolveFrameViewportForPage(pagePlatform, viewport);
    const metrics = getFrameBoxMetrics(pagePlatform, pageViewport);
    const x = cursorX;
    cursorX += metrics.outerWidth + gapPx;
    return {
      pageKey: page.key,
      x,
      y: paddingY,
      width: metrics.outerWidth,
      height: metrics.outerHeight,
      previewTopY: paddingY + metrics.headerHeightPx,
      previewHeight: metrics.scaledHeight,
    };
  });
}

/**
 * Formats a ready-to-paste external MCP agent prompt for targeted UI revisions
 * or generating missing destination screens.
 */
export function buildStitchAgentPrompt(params: {
  projectId: string;
  pageKey: string;
  pageTitle: string;
  areaLabel?: string;
  areaLabels?: readonly string[];
  instruction: string;
  targetRouteToCreate?: string | null;
  attachmentNames?: readonly string[];
}): string {
  const trimmed = params.instruction.trim();
  const attachmentSuffix =
    params.attachmentNames && params.attachmentNames.length > 0
      ? ` Lampiran referensi: ${params.attachmentNames.join(", ")}.`
      : "";
  if (params.targetRouteToCreate) {
    return `Buat halaman desain baru pada project VibeKit ${params.projectId} untuk rute ${params.targetRouteToCreate} (terhubung dari "${params.pageTitle}" / ${params.pageKey}): ${trimmed || "sesuaikan gaya visual dengan DESIGN.md"}.${attachmentSuffix} Panggil get_design_status lalu add_design_page dan save_design_page via MCP designkit.`;
  }

  const normalizedLabels = (params.areaLabels ?? [])
    .map((l) => l.trim())
    .filter(Boolean);
  const scopeText =
    normalizedLabels.length > 1
      ? `pada ${normalizedLabels.length} area (${normalizedLabels.join(", ")})`
      : normalizedLabels.length === 1
        ? `pada bagian ${normalizedLabels[0]}`
        : params.areaLabel
          ? `pada bagian ${params.areaLabel}`
          : "secara menyeluruh";
  return `Revisi desain project VibeKit ${params.projectId} halaman "${params.pageTitle}" (${params.pageKey}) ${scopeText}: "${trimmed || "sesuaikan tampilan"}".${attachmentSuffix} Panggil get_next_design_work (atau save_design_page) di MCP designkit.`;
}

/**
 * Formats a concise batch prompt for an external MCP agent to execute all
 * queued revisions and remaining planned pages in DesignKit.
 */
export function buildStitchQueuePrompt(params: {
  projectId: string;
  openCommentCount: number;
  revisingCount?: number;
  plannedCount?: number;
}): string {
  const parts: string[] = [];
  if (params.openCommentCount > 0) {
    parts.push(`${params.openCommentCount} komentar revisi terbuka`);
  } else if ((params.revisingCount ?? 0) > 0) {
    parts.push(`${params.revisingCount} halaman revisi`);
  }
  if ((params.plannedCount ?? 0) > 0) {
    parts.push(`${params.plannedCount} halaman baru`);
  }
  const scope = parts.length > 0 ? parts.join(" dan ") : "antrean desain";
  return `Kerjakan ${scope} pada project VibeKit ${params.projectId} memakai MCP \`designkit\`: panggil get_next_design_work lalu ikuti LANGKAH_BERIKUTNYA (save_design_page & resolve_design_comment) sampai seluruh pekerjaan selesai.`;
}

export interface DesignWorkspaceTurnState {
  actor: "agent" | "user" | "done";
  bannerStatus: "loading" | "blocked" | "completed";
  statusLabel: string;
  title: string;
  showPrompt: boolean;
  promptText: string;
}

/**
 * Computes whether the DesignKit workflow is currently waiting on the AI agent
 * or on the human reviewer, so banners and prompts remain honest under pull-only MCP.
 */
export function getDesignWorkspaceTurnState(params: {
  projectId: string;
  status: "planning" | "plan_ready" | "building" | "done";
  pages: ReadonlyArray<Pick<DesignPageViewItem, "status">>;
  openCommentCount: number;
}): DesignWorkspaceTurnState {
  const starterPrompt = `Lanjutkan desain project VibeKit ${params.projectId} memakai MCP \`designkit\`: panggil get_design_status dan ikuti LANGKAH_BERIKUTNYA di setiap balasan.`;

  if (params.status === "done") {
    return {
      actor: "done",
      bannerStatus: "completed",
      statusLabel: "DesignKit · Selesai",
      title: "Desain selesai, siap dipakai implementasi di VibeKit",
      showPrompt: false,
      promptText: starterPrompt,
    };
  }

  if (params.status === "planning") {
    return {
      actor: "agent",
      bannerStatus: "loading",
      statusLabel: "Giliran Agent · Menyusun rencana",
      title: "Menunggu agent menyusun rencana halaman",
      showPrompt: true,
      promptText: starterPrompt,
    };
  }

  if (params.status === "plan_ready") {
    return {
      actor: "user",
      bannerStatus: "blocked",
      statusLabel: "Giliran Anda · Setujui rencana",
      title: "Rencana halaman siap ditinjau dan disetujui di tab Rencana",
      showPrompt: false,
      promptText: starterPrompt,
    };
  }

  const plannedCount = params.pages.filter((p) => p.status === "planned").length;
  const revisingCount = params.pages.filter((p) => p.status === "revising").length;
  const approvedCount = params.pages.filter((p) => p.status === "approved").length;
  const needsAgent =
    plannedCount > 0 || revisingCount > 0 || params.openCommentCount > 0;

  if (needsAgent) {
    const queueParts: string[] = [];
    if (params.openCommentCount > 0) {
      queueParts.push(`${params.openCommentCount} komentar revisi`);
    } else if (revisingCount > 0) {
      queueParts.push(`${revisingCount} halaman revisi`);
    }
    if (plannedCount > 0) {
      queueParts.push(`${plannedCount} halaman terencana`);
    }

    return {
      actor: "agent",
      bannerStatus: "loading",
      statusLabel: "Giliran Agent · Antrean aktif",
      title: `Antrean agent: ${queueParts.join(" + ")} menunggu dikerjakan`,
      showPrompt: true,
      promptText: buildStitchQueuePrompt({
        projectId: params.projectId,
        openCommentCount: params.openCommentCount,
        revisingCount,
        plannedCount,
      }),
    };
  }

  return {
    actor: "user",
    bannerStatus: "blocked",
    statusLabel: "Giliran Anda · Tinjau canvas",
    title: `Giliran Anda meninjau canvas (${approvedCount}/${params.pages.length} halaman disetujui)`,
    showPrompt: false,
    promptText: starterPrompt,
  };
}

export type RevisionPopoverPlacement = "right" | "left" | "inside" | "bottom";

export interface RevisionPopoverPosition {
  placement: RevisionPopoverPlacement;
  left: number;
  top: number;
}

export const REVISION_POPOVER_WIDTH = 352;
export const REVISION_POPOVER_HEIGHT = 276;
const POPOVER_GAP_PX = 14;
const POPOVER_SAFE_MARGIN_PX = 12;
const POPOVER_TOP_SAFE_PX = 64;

/**
 * Computes viewport-relative coordinates for the contextual revision popover
 * so it stays directly adjacent to the selected frame/element without covering
 * the active UI or clipping outside the canvas viewport.
 */
export function computeRevisionPopoverPosition(params: {
  viewportWidth: number;
  viewportHeight: number;
  frameRect: { left: number; top: number; width: number; height: number };
  targetBand?: { top: number; height: number } | null;
  popoverWidth?: number;
  popoverHeight?: number;
}): RevisionPopoverPosition {
  const popoverWidth = params.popoverWidth ?? REVISION_POPOVER_WIDTH;
  const popoverHeight = params.popoverHeight ?? REVISION_POPOVER_HEIGHT;

  if (params.viewportWidth < 640) {
    return {
      placement: "bottom",
      left: POPOVER_SAFE_MARGIN_PX,
      top: Math.max(
        POPOVER_TOP_SAFE_PX,
        params.viewportHeight - popoverHeight - POPOVER_SAFE_MARGIN_PX,
      ),
    };
  }

  const frameRight = params.frameRect.left + params.frameRect.width;
  const rightCandidate = frameRight + POPOVER_GAP_PX;
  const leftCandidate = params.frameRect.left - popoverWidth - POPOVER_GAP_PX;

  const fitsRight =
    rightCandidate + popoverWidth <=
    params.viewportWidth - POPOVER_SAFE_MARGIN_PX;
  const fitsLeft = leftCandidate >= POPOVER_SAFE_MARGIN_PX;

  let placement: RevisionPopoverPlacement;
  let left: number;

  if (fitsRight) {
    placement = "right";
    left = rightCandidate;
  } else if (fitsLeft) {
    placement = "left";
    left = leftCandidate;
  } else {
    placement = "inside";
    const clampedRight = Math.min(
      rightCandidate,
      params.viewportWidth - popoverWidth - POPOVER_SAFE_MARGIN_PX,
    );
    left = Math.max(POPOVER_SAFE_MARGIN_PX, clampedRight);
  }

  const desiredTop = params.targetBand
    ? params.targetBand.top +
      Math.min(24, Math.max(0, Math.round(params.targetBand.height / 2 - 48)))
    : params.frameRect.top + 16;

  const maxTop = Math.max(
    POPOVER_TOP_SAFE_PX,
    params.viewportHeight - popoverHeight - POPOVER_SAFE_MARGIN_PX,
  );
  const top = Math.round(
    Math.min(maxTop, Math.max(POPOVER_TOP_SAFE_PX, desiredTop)),
  );

  return { placement, left: Math.round(left), top };
}

export type DesignWorkspaceTab = "plan" | "canvas" | "designmd";

export interface DesignWorkspaceTabItem {
  id: DesignWorkspaceTab;
  label: string;
}

/**
 * Selects the initial DesignWorkspace tab: opens on Rencana while the plan is
 * being authored or awaiting approval, then defaults to Canvas during build/done.
 */
export function resolveDefaultDesignWorkspaceTab(
  status: DesignProjectStatus,
): DesignWorkspaceTab {
  return status === "planning" || status === "plan_ready" ? "plan" : "canvas";
}

/**
 * Returns DesignWorkspace navigation tabs in canonical workflow order:
 * Rencana -> Canvas -> DESIGN.md.
 */
export function buildDesignWorkspaceTabs(
  pageCount: number,
): DesignWorkspaceTabItem[] {
  return [
    { id: "plan", label: `Rencana (${pageCount})` },
    { id: "canvas", label: "Canvas" },
    { id: "designmd", label: "DESIGN.md" },
  ];
}

export const DESIGN_PROGRESS_SLOW_MS = 2 * 60 * 1000;
export const DESIGN_PROGRESS_STALLED_MS = 4 * 60 * 1000;

export type DesignProgressHealthLevel = "idle" | "active" | "slow" | "stalled";

export interface DesignProgressHealth {
  level: DesignProgressHealthLevel;
  activePageKey: string | null;
  activePageTitle: string | null;
  elapsedMs: number;
  message: string | null;
  canReleaseClaim: boolean;
}

export function formatElapsedDuration(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1_000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function computeDesignProgressHealth(params: {
  status: DesignProjectStatus;
  pages: ReadonlyArray<
    Pick<DesignPageViewItem, "key" | "title" | "status" | "claimedAt" | "updatedAt">
  >;
  openCommentCount: number;
  nowMs: number;
  lastActivityMs: number;
}): DesignProgressHealth {
  const isBuildingWork =
    params.status === "building" &&
    (params.openCommentCount > 0 ||
      params.pages.some((p) => p.status === "planned" || p.status === "revising"));

  if (params.status !== "planning" && !isBuildingWork) {
    return {
      level: "idle",
      activePageKey: null,
      activePageTitle: null,
      elapsedMs: 0,
      message: null,
      canReleaseClaim: false,
    };
  }

  let activeClaimedPage:
    | (Pick<DesignPageViewItem, "key" | "title" | "status" | "claimedAt" | "updatedAt"> & {
        claimedAtMs: number;
      })
    | null = null;

  for (const page of params.pages) {
    if (page.status !== "planned" && page.status !== "revising") continue;
    if (!page.claimedAt) continue;
    const claimedAtMs = Date.parse(page.claimedAt);
    if (!Number.isFinite(claimedAtMs)) continue;
    if (!activeClaimedPage || claimedAtMs > activeClaimedPage.claimedAtMs) {
      activeClaimedPage = { ...page, claimedAtMs };
    }
  }

  const referenceMs = activeClaimedPage
    ? activeClaimedPage.claimedAtMs
    : params.lastActivityMs;
  const elapsedMs = Math.max(0, params.nowMs - referenceMs);
  const canReleaseClaim = Boolean(
    activeClaimedPage && elapsedMs >= DESIGN_PROGRESS_SLOW_MS,
  );

  if (elapsedMs >= DESIGN_PROGRESS_STALLED_MS) {
    const minutes = Math.max(1, Math.floor(elapsedMs / 60_000));
    return {
      level: "stalled",
      activePageKey: activeClaimedPage?.key ?? null,
      activePageTitle: activeClaimedPage?.title ?? null,
      elapsedMs,
      message: activeClaimedPage
        ? `Halaman "${activeClaimedPage.title}" belum selesai selama ${minutes} menit. Sesi agent di chat Anda mungkin berhenti atau mengalami timeout.`
        : `Belum ada progres baru selama ${minutes} menit. Sesi agent di chat Anda mungkin berhenti atau belum dijalankan.`,
      canReleaseClaim,
    };
  }

  if (elapsedMs >= DESIGN_PROGRESS_SLOW_MS) {
    return {
      level: "slow",
      activePageKey: activeClaimedPage?.key ?? null,
      activePageTitle: activeClaimedPage?.title ?? null,
      elapsedMs,
      message: activeClaimedPage
        ? `Halaman "${activeClaimedPage.title}" sedang dikerjakan lebih lama dari biasanya (${formatElapsedDuration(elapsedMs)}).`
        : `Menunggu respons dari agent (${formatElapsedDuration(elapsedMs)}).`,
      canReleaseClaim,
    };
  }

  return {
    level: "active",
    activePageKey: activeClaimedPage?.key ?? null,
    activePageTitle: activeClaimedPage?.title ?? null,
    elapsedMs,
    message: activeClaimedPage
      ? `Agent sedang merancang "${activeClaimedPage.title}" (${formatElapsedDuration(elapsedMs)}).`
      : null,
    canReleaseClaim: false,
  };
}

