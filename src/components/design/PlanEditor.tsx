"use client";

import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { resolveDesignPagePlatform } from "@/core/design-state";
import {
  findUncoveredDesignFeatures,
  type DesignFeatureSummary,
} from "@/core/sync-state";
import type { DesignPageViewItem } from "@/design/types";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchWithTimeout,
  notifySessionExpired,
  readApiErrorMessage,
} from "@/lib/http-client";
import type {
  DesignPlatform,
} from "@/lib/schemas/design";

export type { DesignPageViewItem };

interface PlanEditorProps {
  projectId: string;
  projectPlatform?: DesignPlatform;
  pages: DesignPageViewItem[];
  structureFeatures?: DesignFeatureSummary[];
  canApprove: boolean;
  canEdit: boolean;
  onApproved?: () => void;
}

export function PlanEditor({
  projectId,
  projectPlatform = "web",
  pages: initialPages,
  structureFeatures = [],
  canApprove,
  canEdit,
  onApproved,
}: PlanEditorProps) {
  const router = useRouter();
  const [prevInitialPages, setPrevInitialPages] = useState(initialPages);
  const [pages, setPages] = useState(initialPages);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [platformFilter, setPlatformFilter] = useState<"all" | "web" | "mobile">("all");

  if (initialPages !== prevInitialPages) {
    setPrevInitialPages(initialPages);
    if (!dirty) {
      setPages(initialPages);
    }
  }

  const isMultiPlatform = projectPlatform === "both";
  const effectivePlatformFilter = isMultiPlatform ? platformFilter : "all";
  const isFiltered = effectivePlatformFilter !== "all";

  const coverageSummary = useMemo(() => {
    if (structureFeatures.length === 0) return null;
    const { uncoveredPhase1, uncoveredLaterPhase } =
      findUncoveredDesignFeatures(structureFeatures, pages);
    const phase1Total = structureFeatures.filter((f) => f.phase === 1).length;
    const laterTotal = structureFeatures.filter((f) => f.phase > 1).length;
    return {
      phase1Total,
      phase1Covered: Math.max(0, phase1Total - uncoveredPhase1.length),
      laterTotal,
      laterCovered: Math.max(0, laterTotal - uncoveredLaterPhase.length),
      uncoveredPhase1,
      uncoveredLaterPhase,
    };
  }, [pages, structureFeatures]);

  const platformCounts = useMemo(() => {
    let web = 0;
    let mobile = 0;
    for (const p of pages) {
      if (resolveDesignPagePlatform(p.platform, projectPlatform) === "mobile") {
        mobile += 1;
      } else {
        web += 1;
      }
    }
    return { all: pages.length, web, mobile };
  }, [pages, projectPlatform]);

  const visibleEntries = useMemo(() => {
    return pages
      .map((page, index) => ({
        page,
        index,
        resolvedPlatform: resolveDesignPagePlatform(page.platform, projectPlatform),
      }))
      .filter(({ resolvedPlatform }) => {
        if (
          effectivePlatformFilter !== "all" &&
          resolvedPlatform !== effectivePlatformFilter
        ) {
          return false;
        }
        return true;
      });
  }, [pages, projectPlatform, effectivePlatformFilter]);

  function movePage(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    setPages(next);
    setDirty(true);
  }

  function removePage(index: number) {
    if (busy) return;
    if (pages.length <= 1) {
      setError("Minimal 1 halaman dalam rencana desain.");
      return;
    }
    const confirmed = window.confirm(
      `Hapus halaman "${pages[index]?.title ?? ""}" secara permanen dari rencana dan database?`,
    );
    if (!confirmed) return;

    const previousPages = pages;
    const previousDirty = dirty;
    const nextPages = pages.filter((_, idx) => idx !== index);
    setPages(nextPages);
    setDirty(true);
    void persistPlan(nextPages, previousPages, previousDirty);
  }

  async function persistPlan(
    nextPages: DesignPageViewItem[],
    rollbackPages?: DesignPageViewItem[],
    rollbackDirty?: boolean,
  ): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetchWithTimeout(
        `/api/designkit/projects/${projectId}/plan`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pages: nextPages.map((p) => ({
              key: p.key,
              title: p.title,
              purpose: p.purpose,
              route: p.route,
              platform: p.platform ?? undefined,
              feature_keys: p.featureKeys,
              sections: p.sections,
              states: p.states,
              notes: p.notes ?? undefined,
            })),
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (res.status === 401) {
        notifySessionExpired();
      }
      if (!res.ok) {
        if (rollbackPages) {
          setPages(rollbackPages);
          if (typeof rollbackDirty === "boolean") {
            setDirty(rollbackDirty);
          }
        }
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menyimpan perubahan rencana."),
        );
        return false;
      }
      setDirty(false);
      router.refresh();
      return true;
    } catch (err) {
      if (rollbackPages) {
        setPages(rollbackPages);
        if (typeof rollbackDirty === "boolean") {
          setDirty(rollbackDirty);
        }
      }
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleAction(endpoint: "approve" | "reject") {
    if (endpoint === "approve" && dirty) {
      const savedOk = await persistPlan(pages);
      if (!savedOk) return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetchWithTimeout(
        `/api/designkit/projects/${projectId}/plan/${endpoint}`,
        { method: "POST" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (res.status === 401) {
        notifySessionExpired();
      }
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal memproses rencana."),
        );
        return;
      }
      setDirty(false);
      if (endpoint === "approve") {
        onApproved?.();
      }
      router.refresh();
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-foreground">
            Rencana Halaman ({pages.length})
          </h2>
          <p className="text-[11px] sm:text-xs text-muted">
            {canEdit
              ? "Tinjau urutan dan cakupan fitur tiap halaman sebelum agent mulai merancang HTML."
              : "Rencana terkunci karena pembuatan halaman sudah berjalan atau ada halaman yang telah dibuat."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {canEdit && (
            <Button
              variant="secondary"
              size="compact"
              disabled={busy}
              onClick={() => void persistPlan(pages)}
            >
              Simpan Perubahan Rencana
            </Button>
          )}
          {canApprove && (
            <>
              <Button
                variant="ghost"
                size="compact"
                disabled={busy}
                onClick={() => handleAction("reject")}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Minta rencana ulang
              </Button>
              <Button
                variant="primary"
                size="compact"
                disabled={busy}
                onClick={() => handleAction("approve")}
              >
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Setujui rencana
              </Button>
            </>
          )}
        </div>
      </div>

      {coverageSummary && (
        <div className="rounded-[10px] border border-border bg-surface px-3 py-2.5 text-[11px] sm:text-xs space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-foreground">
              Cakupan Struktur:
            </span>
            <span className="font-mono text-muted">
              Fase 1: {coverageSummary.phase1Covered}/
              {coverageSummary.phase1Total}
            </span>
            {coverageSummary.laterTotal > 0 && (
              <span className="font-mono text-muted">
                · Fase 2–4: {coverageSummary.laterCovered}/
                {coverageSummary.laterTotal}
              </span>
            )}
          </div>
          {coverageSummary.uncoveredPhase1.length > 0 && (
            <p className="text-[11px] text-warning">
              Fitur Fase 1 wajib tercakup belum memiliki halaman:{" "}
              {coverageSummary.uncoveredPhase1.map((f) => f.title).join(", ")}.
            </p>
          )}
          {coverageSummary.uncoveredLaterPhase.length > 0 && (
            <p className="text-[11px] text-muted">
              Fitur Fase 2–4 belum dipetakan:{" "}
              {coverageSummary.uncoveredLaterPhase
                .map((f) => `${f.title} (Fase ${f.phase})`)
                .join(", ")}
              . Opsional untuk fase lanjutan atau tambah lewat agent.
            </p>
          )}
        </div>
      )}

      {isMultiPlatform && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-surface px-3 py-2">
          <div
            role="group"
            aria-label="Filter platform halaman rencana"
            className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-background p-0.5"
          >
            {(
              [
                ["all", `Semua (${platformCounts.all})`],
                ["web", `Web (${platformCounts.web})`],
                ["mobile", `Mobile (${platformCounts.mobile})`],
              ] as const
            ).map(([filterKey, label]) => {
              const active = effectivePlatformFilter === filterKey;
              return (
                <button
                  key={filterKey}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPlatformFilter(filterKey)}
                  className={`min-h-[44px] sm:min-h-[28px] rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
                    active
                      ? "bg-accent/15 text-foreground font-semibold border border-accent/40"
                      : "text-muted hover:text-foreground border border-transparent"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      {visibleEntries.length === 0 ? (
        <Card className="p-6 text-center space-y-2">
          <p className="text-xs text-muted">
            {pages.length === 0
              ? "Belum ada rencana halaman. Menunggu AI agent menyusun rencana halaman lewat MCP DesignKit."
              : "Tidak ada halaman yang cocok dengan filter platform saat ini."}
          </p>
          {isFiltered && pages.length > 0 && (
            <Button
              variant="secondary"
              size="compact"
              onClick={() => {
                setPlatformFilter("all");
              }}
            >
              Reset filter
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-2 sm:space-y-2.5">
          {visibleEntries.map(({ page, index: actualIdx, resolvedPlatform }) => (
            <Card key={page.key} className="p-3 sm:p-4 space-y-1.5 sm:space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="font-mono text-[11px] sm:text-xs text-muted">
                      #{actualIdx + 1}
                    </span>
                    <h3 className="text-xs sm:text-sm font-semibold text-foreground">
                      {page.title}
                    </h3>
                    {isMultiPlatform && (
                      <Badge variant="neutral">
                        {resolvedPlatform === "mobile" ? "Mobile" : "Web"}
                      </Badge>
                    )}
                    <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] text-accent">
                      {page.route}
                    </code>
                  </div>
                  <p className="mt-1 text-[11px] sm:text-xs text-muted">{page.purpose}</p>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      disabled={busy || isFiltered || actualIdx === 0}
                      onClick={() => movePage(actualIdx, -1)}
                      aria-label="Naikkan urutan"
                      title={
                        isFiltered
                          ? "Reset filter untuk mengubah urutan halaman"
                          : "Naikkan urutan"
                      }
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      disabled={busy || isFiltered || actualIdx === pages.length - 1}
                      onClick={() => movePage(actualIdx, 1)}
                      aria-label="Turunkan urutan"
                      title={
                        isFiltered
                          ? "Reset filter untuk mengubah urutan halaman"
                          : "Turunkan urutan"
                      }
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      disabled={busy}
                      onClick={() => removePage(actualIdx)}
                      aria-label="Hapus halaman"
                      className="text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {page.featureKeys.length === 0 && (
                  <Badge variant="warning">
                    Belum ada fitur terkait — kaitkan fitur sebelum menyimpan
                  </Badge>
                )}
                {page.featureKeys.map((fk) => (
                  <Badge key={fk} variant="accent">
                    {fk}
                  </Badge>
                ))}
                {page.sections.map((sec) => (
                  <Badge key={sec} variant="neutral">
                    {sec}
                  </Badge>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
