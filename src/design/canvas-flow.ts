import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import {
  DEVICE_DIMENSIONS,
  type DeviceViewportKey,
} from "@/components/design/DeviceToggle";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import { resolveDummyTargetPage } from "@/design/inspector-helpers";
import type { DesignPlatform } from "@/lib/schemas/design";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
type TextNode = DefaultTreeAdapterTypes.TextNode;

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
 * Computes deterministic left-to-right horizontal layout boxes matching the
 * Stitch canvas strip.
 */
export function computeFrameLayout(
  pages: readonly Pick<DesignPageViewItem, "key">[],
  platform: DesignPlatform,
  viewport: DeviceViewportKey,
  gapPx: number = 56,
  paddingX: number = 40,
  paddingY: number = 64,
): FrameLayoutBox[] {
  const metrics = getFrameBoxMetrics(platform, viewport);
  return pages.map((page, index) => {
    const x = paddingX + index * (metrics.outerWidth + gapPx);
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

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function getAttr(el: Element, name: string): string | null {
  const found = el.attrs?.find((a) => a.name.toLowerCase() === name);
  return found ? found.value : null;
}

function collectNodeText(node: Node): string {
  if (node.nodeName === "#text") {
    return (node as TextNode).value;
  }
  if (!("childNodes" in node) || !Array.isArray(node.childNodes)) {
    return "";
  }
  return node.childNodes.map(collectNodeText).join(" ");
}

function extractCompactText(el: Element): string {
  const aria = getAttr(el, "aria-label");
  if (aria?.trim()) return aria.trim().slice(0, 60);
  const text = collectNodeText(el).replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 60);
  const val = getAttr(el, "value");
  return val ? val.trim().slice(0, 60) : "";
}

/**
 * Extracts navigation edges from a single page's sanitized HTML by reading
 * preserved `data-vk-target` attributes and button/link intent against project pages.
 */
export function extractFlowEdgesFromPage(
  fromPage: DesignPageViewItem,
  allPages: readonly DesignPageViewItem[],
): FlowEdge[] {
  if (!fromPage.html) return [];

  const fragment = parseFragment(fromPage.html);
  const edges: FlowEdge[] = [];
  const dedupe = new Set<string>();

  const visit = (node: Node, activeFormTarget: string | null, insideForm: boolean) => {
    if (!isElement(node)) {
      if ("childNodes" in node && Array.isArray(node.childNodes)) {
        for (const child of node.childNodes) visit(child, activeFormTarget, insideForm);
      }
      return;
    }

    const tag = node.tagName.toLowerCase();
    const ownTarget = getAttr(node, "data-vk-target") ?? getAttr(node, "data-link");
    const nextFormTarget = tag === "form" ? ownTarget : activeFormTarget;
    const nextInsideForm = insideForm || tag === "form";

    const isSubmitControl =
      (tag === "button" && (getAttr(node, "type") ?? "submit").toLowerCase() === "submit") ||
      (tag === "input" && (getAttr(node, "type") ?? "").toLowerCase() === "submit");

    const isTrigger =
      tag === "a" ||
      tag === "button" ||
      isSubmitControl ||
      (getAttr(node, "role") ?? "").toLowerCase() === "button";

    if (isTrigger) {
      const target = ownTarget ?? (isSubmitControl ? activeFormTarget : null);
      const label = extractCompactText(node) || (tag === "a" ? "Tautan" : "Tombol");
      const kind: FlowEdge["kind"] =
        tag === "a" ? "link" : isSubmitControl && insideForm ? "submit" : "button";
      const resolved = resolveDummyTargetPage(
        { target, label, kind },
        allPages,
        fromPage.key,
      );

      // Ignore internal hash anchors and prevent accidental self-loop connectors.
      const isHashOnly = Boolean(target && target.startsWith("#"));
      const toPageKey =
        resolved.targetPage && resolved.targetPage.key !== fromPage.key
          ? resolved.targetPage.key
          : null;

      if (!isHashOnly && (target || toPageKey)) {
        const sig = `${fromPage.key}->${toPageKey ?? target ?? ""}:${label.toLowerCase()}`;
        if (!dedupe.has(sig)) {
          dedupe.add(sig);
          edges.push({
            id: `${fromPage.key}-${edges.length + 1}`,
            fromPageKey: fromPage.key,
            toPageKey,
            targetRoute: target ?? resolved.targetPage?.route ?? null,
            label,
            kind,
            vkId: getAttr(node, "data-vk-id") ?? `v${edges.length + 1}`,
          });
        }
      }
    }

    if (Array.isArray(node.childNodes)) {
      for (const child of node.childNodes) {
        visit(child, nextFormTarget, nextInsideForm);
      }
    }
  };

  visit(fragment, null, false);
  return edges;
}

/**
 * Extracts all inter-screen flow edges across every page in the DesignKit workspace.
 */
export function extractFlowEdges(
  pages: readonly DesignPageViewItem[],
): FlowEdge[] {
  return pages.flatMap((page) => extractFlowEdgesFromPage(page, pages));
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
  instruction: string;
  targetRouteToCreate?: string | null;
}): string {
  const trimmed = params.instruction.trim();
  if (params.targetRouteToCreate) {
    return `Buat halaman desain baru pada project VibeKit ${params.projectId} untuk rute ${params.targetRouteToCreate} (terhubung dari "${params.pageTitle}" / ${params.pageKey}): ${trimmed || "sesuaikan gaya visual dengan DESIGN.md"}. Panggil get_design_status lalu add_design_page dan save_design_page via MCP designkit.`;
  }

  const scopeText = params.areaLabel
    ? `pada bagian ${params.areaLabel}`
    : "secara menyeluruh";
  return `Revisi desain project VibeKit ${params.projectId} halaman "${params.pageTitle}" (${params.pageKey}) ${scopeText}: "${trimmed || "sesuaikan tampilan"}". Panggil get_next_design_work (atau save_design_page) di MCP designkit.`;
}

/**
 * Formats a concise batch prompt for an external MCP agent to execute all
 * queued revisions and remaining planned pages in DesignKit.
 */
export function buildStitchQueuePrompt(params: {
  projectId: string;
  openCommentCount: number;
  plannedCount?: number;
}): string {
  const parts: string[] = [];
  if (params.openCommentCount > 0) {
    parts.push(`${params.openCommentCount} komentar revisi terbuka`);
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
