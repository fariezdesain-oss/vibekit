"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  History,
  Info,
  RotateCcw,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  DEVICE_DIMENSIONS,
  type DeviceViewportKey,
} from "@/components/design/DeviceToggle";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { summarizeLintIssues } from "@/design/focus-helpers";
import type { DesignPlatform } from "@/lib/schemas/design";

interface VersionItem {
  id: string;
  version: number;
  summary: string;
  createdAt: string;
  lint: DesignPageViewItem["lint"];
}

interface PageVersionResponse {
  html: string;
  renderedHtml: string | null;
  version: number;
  lint: DesignPageViewItem["lint"];
  versions: VersionItem[];
}

interface PageFocusModalProps {
  projectId: string;
  page: DesignPageViewItem;
  initialRenderedHtml: string | null;
  platform: DesignPlatform;
  viewport: DeviceViewportKey;
  actionError: string | null;
  onApprove: (pageKey: string) => Promise<boolean>;
  onRequestRevision: (pageKey: string) => Promise<boolean>;
  onClose: () => void;
}

export function PageFocusModal({
  projectId,
  page,
  initialRenderedHtml,
  platform,
  viewport,
  actionError,
  onApprove,
  onRequestRevision,
  onClose,
}: PageFocusModalProps) {
  const [selectedVersion, setSelectedVersion] = useState<number>(page.version);
  const [actionBusy, setActionBusy] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const versionQuery = useQuery<PageVersionResponse>({
    queryKey: ["designkit-page-version", projectId, page.key, selectedVersion],
    queryFn: async () => {
      const query = selectedVersion > 0 ? `?version=${selectedVersion}` : "";
      const res = await fetch(
        `/api/designkit/projects/${projectId}/pages/${page.key}${query}`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        throw new Error("Gagal memuat riwayat versi halaman desain.");
      }
      return (await res.json()) as PageVersionResponse;
    },
  });

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    function handleKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  const versions = versionQuery.data?.versions ?? [];
  const activeVersion = versionQuery.data?.version ?? selectedVersion;
  const activeLint = versionQuery.data?.lint ?? page.lint;
  const activeRenderedHtml =
    versionQuery.data?.renderedHtml ??
    (selectedVersion === page.version ? initialRenderedHtml : null);

  const dims = DEVICE_DIMENSIONS[viewport];
  const lintSummary = summarizeLintIssues(activeLint);

  async function runAction(kind: "approve" | "request-revision") {
    setActionBusy(true);
    try {
      const ok =
        kind === "approve"
          ? await onApprove(page.key)
          : await onRequestRevision(page.key);
      if (ok) {
        onClose();
      }
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-modal-title"
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-[14px] border border-border bg-surface shadow-2xl"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="focus-modal-title"
                className="text-base font-bold text-foreground truncate"
              >
                {page.title}
              </h2>
              <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-xs text-accent">
                {page.route}
              </code>
              <Badge
                variant={
                  page.status === "approved"
                    ? "success"
                    : page.status === "revising"
                      ? "warning"
                      : "neutral"
                }
              >
                {page.status}
              </Badge>
              <Badge variant="neutral">v{activeVersion}</Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted">{page.purpose}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/designkit/projects/${projectId}/export/${page.key}.html`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-border bg-surface-elevated px-3 text-xs font-medium text-foreground hover:border-accent/50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh HTML
            </a>

            {page.status !== "planned" && page.status !== "approved" && (
              <Button
                variant="primary"
                size="sm"
                disabled={actionBusy}
                onClick={() => void runAction("approve")}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Setujui
              </Button>
            )}
            {page.status === "approved" && (
              <Button
                variant="secondary"
                size="sm"
                disabled={actionBusy}
                onClick={() => void runAction("request-revision")}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Minta revisi
              </Button>
            )}

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup mode fokus"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-muted hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {actionError && (
          <div
            role="alert"
            className="border-b border-danger/30 bg-danger/10 px-5 py-2 text-xs text-danger"
          >
            {actionError}
          </div>
        )}

        <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
          <div className="flex-1 overflow-auto bg-background p-4 sm:p-6">
            {!activeRenderedHtml ? (
              <div className="flex h-72 items-center justify-center rounded-[12px] border border-dashed border-border p-6 text-center text-sm text-muted">
                {versionQuery.isLoading
                  ? "Memuat pratinjau versi halaman..."
                  : "Halaman ini masih berstatus planned dan belum memiliki HTML dari agent."}
              </div>
            ) : (
              <div className="mx-auto w-fit max-w-full overflow-auto rounded-[12px] border border-border bg-surface shadow">
                {platform === "mobile" && (
                  <div className="flex items-center justify-between bg-black/80 px-3 py-1 text-[10px] font-mono text-white">
                    <span>09:41</span>
                    <span>5G · 100%</span>
                  </div>
                )}
                <iframe
                  title={`Mode fokus ${page.title}`}
                  sandbox="allow-scripts"
                  srcDoc={activeRenderedHtml}
                  width={dims.width}
                  height={dims.height}
                  style={{
                    width: `${dims.width}px`,
                    height: `${dims.height}px`,
                    maxWidth: "100%",
                    border: 0,
                  }}
                />
              </div>
            )}
          </div>

          <aside className="w-full shrink-0 overflow-y-auto border-t border-border bg-surface p-4 space-y-5 lg:w-80 lg:border-l lg:border-t-0">
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                Pemeriksaan Lint ({lintSummary.totalIssues})
              </h3>
              {lintSummary.errors.length === 0 &&
              lintSummary.warnings.length === 0 &&
              lintSummary.info.length === 0 ? (
                <p className="rounded-[10px] border border-border bg-background p-3 text-xs text-muted">
                  Tidak ada catatan lint untuk versi ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {lintSummary.warnings.map((w, idx) => (
                    <div
                      key={`${w.rule}-${idx}`}
                      className="rounded-[10px] border border-warning/35 bg-warning/10 p-2.5 text-xs space-y-1"
                    >
                      <p className="font-semibold text-warning">
                        {w.rule}: {w.message}
                      </p>
                      <p className="text-muted">{w.hint}</p>
                    </div>
                  ))}
                  {lintSummary.info.map((item, idx) => (
                    <div
                      key={`${item.rule}-${idx}`}
                      className="rounded-[10px] border border-border bg-background p-2.5 text-xs space-y-1"
                    >
                      <p className="flex items-center gap-1 font-medium text-foreground">
                        <Info className="h-3 w-3 text-accent shrink-0" aria-hidden="true" />
                        {item.rule}: {item.message}
                      </p>
                      <p className="text-muted">{item.hint}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                <History className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Riwayat Versi
              </h3>

              {versionQuery.isLoading && (
                <p className="rounded-[10px] border border-border bg-background p-3 text-xs text-muted">
                  Memuat daftar versi halaman...
                </p>
              )}

              {versionQuery.isError && (
                <div className="rounded-[10px] border border-danger/35 bg-danger/10 p-3 space-y-2 text-xs text-danger">
                  <p>Gagal memuat riwayat versi halaman desain.</p>
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => void versionQuery.refetch()}
                  >
                    Coba lagi
                  </Button>
                </div>
              )}

              {!versionQuery.isLoading &&
                !versionQuery.isError &&
                versions.length === 0 && (
                  <p className="rounded-[10px] border border-border bg-background p-3 text-xs text-muted">
                    Belum ada versi tersimpan untuk halaman ini.
                  </p>
                )}

              {!versionQuery.isError && versions.length > 0 && (
                <div className="space-y-1.5">
                  {versions.map((v) => {
                    const isActive = v.version === activeVersion;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVersion(v.version)}
                        className={`w-full rounded-[10px] border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                          isActive
                            ? "border-accent bg-accent/10"
                            : "border-border bg-background hover:border-accent/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-foreground">
                            Versi {v.version}
                          </span>
                          <span className="text-[11px] text-muted">
                            {new Date(v.createdAt).toLocaleString("id-ID")}
                          </span>
                        </div>
                        <p className="mt-1 text-muted leading-snug">{v.summary}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </aside>
        </div>
      </section>
    </div>
  );
}
