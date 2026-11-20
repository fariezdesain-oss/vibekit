"use client";

import {
  CheckCircle2,
  FileArchive,
  Maximize2,
  MessageSquare,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import {
  CommentSidebar,
  type DesignCommentViewItem,
} from "@/components/design/CommentSidebar";
import { DesignMdView } from "@/components/design/DesignMdView";
import {
  DeviceToggle,
  type DeviceViewportKey,
} from "@/components/design/DeviceToggle";
import {
  PageFrame,
  type SelectedElementPayload,
} from "@/components/design/PageFrame";
import { PageFocusModal } from "@/components/design/PageFocusModal";
import {
  PlanEditor,
  type DesignPageViewItem,
} from "@/components/design/PlanEditor";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button, buttonVariants } from "@/components/ui/button";
import { getDesignProjectStatusLabel } from "@/design/focus-helpers";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import { readApiErrorMessage } from "@/lib/http-client";
import type {
  DesignPlatform,
  DesignProjectStatus,
} from "@/lib/schemas/design";

interface DesignWorkspaceProps {
  projectId: string;
  platform: DesignPlatform;
  foundationName: string;
  status: DesignProjectStatus;
  pages: DesignPageViewItem[];
  renderedFrames: Record<string, string>;
  comments: DesignCommentViewItem[];
  designMd: string;
}

export function DesignWorkspace({
  projectId,
  platform,
  foundationName,
  status,
  pages,
  renderedFrames,
  comments,
  designMd,
}: DesignWorkspaceProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"canvas" | "plan" | "designmd">(
    status === "plan_ready" ? "plan" : "canvas",
  );
  const [viewport, setViewport] = useState<DeviceViewportKey>(
    platform === "mobile" ? "mobile_390" : "desktop",
  );
  const [commentMode, setCommentMode] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<{
    pageKey: string;
    element: SelectedElementPayload;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [focusedPageKey, setFocusedPageKey] = useState<string | null>(null);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [commentFilter, setCommentFilter] = useState<"open" | "resolved">(
    "open",
  );

  const { isDisconnected } = useProjectEvents(projectId, {
    onNewEvents: (data) => {
      if (data.events.some((ev) => ev.type.startsWith("design."))) {
        router.refresh();
      }
    },
  });

  const handleCloseFocus = useCallback(() => {
    setActionError(null);
    setFocusedPageKey(null);
  }, []);

  const handleSelectElement = useCallback(
    (pageKey: string, element: SelectedElementPayload) => {
      setPendingTarget({ pageKey, element });
    },
    [],
  );

  async function handlePageAction(
    pageKey: string,
    action: "approve" | "request-revision",
  ): Promise<boolean> {
    setActionError(null);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/pages/${pageKey}/${action}`,
        { method: "POST" },
      );
      if (!res.ok) {
        setActionError(
          await readApiErrorMessage(
            res,
            "Gagal memperbarui status halaman desain.",
          ),
        );
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setActionError("Gagal terhubung ke server.");
      return false;
    }
  }

  async function handleDesignStatusAction(action: "complete" | "reopen") {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/${action}`,
        { method: "POST" },
      );
      if (!res.ok) {
        setActionError(
          await readApiErrorMessage(res, "Gagal memperbarui status desain."),
        );
        return;
      }
      router.refresh();
    } catch {
      setActionError("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDesign() {
    const confirmed = window.confirm(
      "Hapus seluruh rencana, halaman, versi HTML, dan komentar desain project ini secara permanen dari database?",
    );
    if (!confirmed) return;

    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/designkit/projects/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setActionError(
          await readApiErrorMessage(res, "Gagal menghapus desain project."),
        );
        return;
      }
      setFocusedPageKey(null);
      setPendingTarget(null);
      router.refresh();
    } catch {
      setActionError("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  const openCommentCount = comments.filter((c) => c.status === "open").length;
  const focusedPage = focusedPageKey
    ? (pages.find((p) => p.key === focusedPageKey) ?? null)
    : null;
  const canComplete =
    status === "building" &&
    pages.length > 0 &&
    pages.every((p) => p.status !== "planned") &&
    openCommentCount === 0;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-5">
      <WaitingAgentBanner
        projectId={projectId}
        status={status === "done" ? "completed" : "loading"}
        statusLabel={`DesignKit · ${getDesignProjectStatusLabel(status)}`}
        title={
          status === "planning"
            ? "Menunggu agent menyusun rencana halaman"
            : status === "plan_ready"
              ? "Rencana halaman siap ditinjau dan disetujui"
              : status === "building"
                ? `Canvas aktif (${pages.filter((p) => p.status === "approved").length}/${pages.length} halaman disetujui)`
                : "Desain selesai, siap dipakai implementasi di VibeKit"
        }
        description={`Platform: ${platform.toUpperCase()} · Fondasi: ${foundationName}`}
        showPrompt={status !== "done"}
        promptText={`Lanjutkan desain project VibeKit ${projectId} memakai MCP \`designkit\`: panggil get_design_status dan ikuti LANGKAH_BERIKUTNYA di setiap balasan.`}
        isDisconnected={isDisconnected}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              ["canvas", "Canvas"],
              ["plan", `Rencana (${pages.length})`],
              ["designmd", "DESIGN.md"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex min-h-[44px] sm:min-h-0 items-center rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                tab === id
                  ? "bg-accent/15 text-accent border border-accent/40"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === "canvas" && (
            <>
              <DeviceToggle
                platform={platform}
                value={viewport}
                onChange={setViewport}
              />
              <Button
                variant={commentMode ? "primary" : "secondary"}
                size="sm"
                onClick={() => setCommentMode((v) => !v)}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                {commentMode ? "Mode Komentar: Aktif" : "Komentar"}
              </Button>
            </>
          )}

          <a
            href={`/api/designkit/projects/${projectId}/export.zip`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <FileArchive className="h-3.5 w-3.5" />
            Export ZIP
          </a>

          {status === "building" && (
            <Button
              variant="primary"
              size="sm"
              disabled={!canComplete || busy}
              onClick={() => handleDesignStatusAction("complete")}
              title={
                canComplete
                  ? "Selesaikan desain"
                  : "Semua halaman harus minimal berstatus draft dan 0 komentar terbuka"
              }
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Selesaikan desain
            </Button>
          )}

          {status === "done" && (
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[44px] sm:min-h-8"
              disabled={busy}
              onClick={() => handleDesignStatusAction("reopen")}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Lanjutkan revisi
            </Button>
          )}

          <Button
            variant="danger"
            size="sm"
            className="min-h-[44px] sm:min-h-8"
            disabled={busy}
            onClick={() => void handleDeleteDesign()}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Hapus Desain
          </Button>
        </div>
      </div>

      {actionError && <p className="text-xs text-danger">{actionError}</p>}

      {tab === "plan" && (
        <PlanEditor
          projectId={projectId}
          pages={pages}
          canApprove={status === "plan_ready"}
          canEdit={
            (status === "planning" || status === "plan_ready") &&
            pages.every((p) => p.status === "planned")
          }
        />
      )}

      {tab === "designmd" && (
        <DesignMdView projectId={projectId} markdown={designMd} />
      )}

      {tab === "canvas" && (
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="relative flex-1 overflow-hidden rounded-[12px] border border-border bg-surface-elevated/40 min-h-[540px]">
            {pages.length === 0 ? (
              <div className="flex h-[540px] items-center justify-center p-6 text-center text-sm text-muted">
                Belum ada halaman. Menunggu agent menyusun rencana desain.
              </div>
            ) : (
              <TransformWrapper
                initialScale={1}
                minScale={0.35}
                maxScale={2}
                wheel={{ step: 0.08 }}
                panning={{ disabled: commentMode }}
              >
                {({ zoomIn, zoomOut, resetTransform }) => (
                  <>
                    <div className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-[10px] border border-border bg-surface/95 p-1 shadow">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => zoomIn()}
                        aria-label="Perbesar canvas"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => zoomOut()}
                        aria-label="Perkecil canvas"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => resetTransform()}
                        aria-label="Reset zoom"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <TransformComponent
                      wrapperStyle={{ width: "100%", height: "100%", minHeight: "540px" }}
                    >
                      <div className="flex flex-wrap items-start gap-6 p-8">
                        {pages.map((page) => (
                          <PageFrame
                            key={page.key}
                            projectId={projectId}
                            page={page}
                            renderedSrcDoc={renderedFrames[page.key] ?? null}
                            platform={platform}
                            viewport={viewport}
                            commentMode={commentMode}
                            comments={comments.filter((c) => c.pageKey === page.key)}
                            onSelectComment={(cid) => {
                              setCommentFilter("open");
                              setActiveCommentId(cid);
                            }}
                            onSelectElement={handleSelectElement}
                            onApprove={(k) => handlePageAction(k, "approve")}
                            onRequestRevision={(k) =>
                              handlePageAction(k, "request-revision")
                            }
                            onFocus={(k) => {
                              setActionError(null);
                              setFocusedPageKey(k);
                            }}
                          />
                        ))}
                      </div>
                    </TransformComponent>
                  </>
                )}
              </TransformWrapper>
            )}
          </div>

          <CommentSidebar
            projectId={projectId}
            comments={comments}
            pendingTarget={pendingTarget}
            activeCommentId={activeCommentId}
            filter={commentFilter}
            onFilterChange={setCommentFilter}
            onSelectComment={(cid) => setActiveCommentId(cid)}
            onClearTarget={() => setPendingTarget(null)}
            onChanged={() => router.refresh()}
          />
        </div>
      )}

      {focusedPage && (
        <PageFocusModal
          projectId={projectId}
          page={focusedPage}
          initialRenderedHtml={renderedFrames[focusedPage.key] ?? null}
          platform={platform}
          viewport={viewport}
          actionError={actionError}
          onApprove={(k) => handlePageAction(k, "approve")}
          onRequestRevision={(k) => handlePageAction(k, "request-revision")}
          onClose={handleCloseFocus}
        />
      )}

      <p className="text-[11px] text-muted">
        Catatan sinkronisasi: Pratinjau DesignKit berupa HTML statis sebagai
        acuan struktur, teks, urutan bagian, warna, font, dan jarak (token{" "}
        <code className="font-mono">DESIGN.md</code>). Implementasi nyata di
        framework proyek{platform === "mobile" ? " (terutama Mobile native)" : ""}{" "}
        dapat memiliki penyesuaian perilaku kecil. Periksa hasil tiap halaman.
      </p>
    </main>
  );
}

