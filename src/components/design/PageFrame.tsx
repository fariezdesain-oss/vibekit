"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Maximize2,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import type { DesignCommentViewItem } from "@/components/design/CommentSidebar";
import {
  DEVICE_DIMENSIONS,
  type DeviceViewportKey,
} from "@/components/design/DeviceToggle";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  computeScaledPinPosition,
  getDesignPageStatusLabel,
} from "@/design/focus-helpers";
import type { DesignPlatform } from "@/lib/schemas/design";

const vkSelectMessageSchema = z.object({
  type: z.literal("vk-select"),
  vk_id: z.string().min(1).max(60),
  tag: z.string().min(1).max(40),
  text: z.string().max(120),
  rect: z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
  }),
});

export type SelectedElementPayload = z.infer<typeof vkSelectMessageSchema>;

interface PageFrameProps {
  projectId: string;
  page: DesignPageViewItem;
  renderedSrcDoc: string | null;
  platform: DesignPlatform;
  viewport: DeviceViewportKey;
  commentMode: boolean;
  comments?: DesignCommentViewItem[];
  onSelectComment?: (commentId: string) => void;
  onSelectElement: (pageKey: string, payload: SelectedElementPayload) => void;
  onApprove: (pageKey: string) => void;
  onRequestRevision: (pageKey: string) => void;
  onFocus: (pageKey: string) => void;
}

export function PageFrame({
  projectId,
  page,
  renderedSrcDoc,
  platform,
  viewport,
  commentMode,
  comments = [],
  onSelectComment,
  onSelectElement,
  onApprove,
  onRequestRevision,
  onFocus,
}: PageFrameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [inView, setInView] = useState(true);

  const dims = DEVICE_DIMENSIONS[viewport];
  const scale = platform === "web" && viewport === "desktop" ? 0.45 : viewport === "tablet" ? 0.55 : 0.85;
  const scaledWidth = Math.round(dims.width * scale);
  const scaledHeight = Math.round(dims.height * scale);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: "vk-set-mode", enabled: commentMode },
      "*",
    );
  }, [commentMode, inView, renderedSrcDoc]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const parsed = vkSelectMessageSchema.safeParse(event.data);
      if (!parsed.success) return;
      onSelectElement(page.key, parsed.data);
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onSelectElement, page.key]);

  const warnCount = page.lint?.warnings.length ?? 0;

  return (
    <div
      ref={containerRef}
      className="flex flex-col gap-2 rounded-[14px] border border-border bg-surface p-3 shadow-sm"
      style={{ width: `${scaledWidth + 26}px` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => onFocus(page.key)}
          className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 text-left font-semibold text-foreground hover:text-accent truncate max-w-[60%]"
        >
          {page.title}{" "}
          <span className="font-mono text-[10px] text-muted">
            v{page.version}
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          <Badge
            variant={
              page.status === "approved"
                ? "success"
                : page.status === "revising"
                  ? "warning"
                  : "neutral"
            }
            className="text-foreground"
          >
            {getDesignPageStatusLabel(page.status)}
          </Badge>
          {warnCount > 0 && (
            <Badge variant="warning" className="text-foreground">
              <AlertTriangle className="h-3 w-3" /> {warnCount}
            </Badge>
          )}
          {page.openComments > 0 && (
            <Badge variant="accent" className="text-foreground">
              <MessageSquare className="h-3 w-3" aria-hidden="true" /> {page.openComments}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="xs"
            className="min-h-[44px] min-w-[44px] sm:min-h-7 sm:min-w-7"
            onClick={() => onFocus(page.key)}
            aria-label={`Perbesar ${page.title}`}
            title="Mode fokus & riwayat versi"
          >
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div
        className="relative rounded-[10px] border border-border bg-background"
        style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
      >
        <div className="h-full w-full overflow-hidden rounded-[9px]">
          {platform === "mobile" && (
            <div className="flex items-center justify-between bg-black/80 px-3 py-1 text-[10px] font-mono text-white">
              <span>09:41</span>
              <span>5G · 100%</span>
            </div>
          )}

          {!renderedSrcDoc ? (
            <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
              Menunggu agent merancang halaman &ldquo;{page.title}&rdquo;...
            </div>
          ) : !inView ? (
            <div className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
              Pratinjau dijeda di luar viewport...
            </div>
          ) : (
            <iframe
              ref={iframeRef}
              title={`Pratinjau ${page.title}`}
              width={dims.width}
              height={dims.height}
              sandbox="allow-scripts"
              srcDoc={renderedSrcDoc}
              style={{
                width: `${dims.width}px`,
                height: `${dims.height}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                border: 0,
              }}
              onLoad={() => {
                iframeRef.current?.contentWindow?.postMessage(
                  { type: "vk-set-mode", enabled: commentMode },
                  "*",
                );
              }}
            />
          )}
        </div>

        {renderedSrcDoc &&
          inView &&
          !commentMode &&
          comments
            .filter((c) => c.status === "open")
            .map((comment, idx) => {
              const pos = computeScaledPinPosition(
                comment.rect,
                scale,
                scaledWidth,
                scaledHeight,
              );
              return (
                <button
                  key={comment.id}
                  type="button"
                  onClick={() => onSelectComment?.(comment.id)}
                  aria-label={`Komentar #${idx + 1} pada ${comment.tag}`}
                  title={comment.text}
                  style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
                  className="absolute z-10 flex h-6 w-6 items-center justify-center rounded-full border border-white/60 bg-accent text-[11px] font-bold text-accent-foreground shadow hover:scale-110 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent cursor-pointer after:absolute after:-inset-2.5 after:content-['']"
                >
                  {idx + 1}
                </button>
              );
            })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <a
          href={`/api/designkit/projects/${projectId}/export/${page.key}.html`}
          className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 px-1.5 text-[11px] text-muted hover:text-foreground"
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          .html
        </a>

        <div className="flex items-center gap-1.5">
          {page.status !== "planned" && page.status !== "approved" && (
            <Button
              variant="primary"
              size="sm"
              className="min-h-[44px] sm:min-h-8"
              onClick={() => onApprove(page.key)}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Setujui
            </Button>
          )}
          {page.status === "approved" && (
            <Button
              variant="ghost"
              size="sm"
              className="min-h-[44px] sm:min-h-8"
              onClick={() => onRequestRevision(page.key)}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Minta revisi
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

