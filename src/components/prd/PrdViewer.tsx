"use client";

import {
  AlertTriangle,
  ArrowRight,
  Download,
  Edit3,
  History,
  Palette,
  Save,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  inspectPrdAuthCompliance,
  type ProjectAuthPolicy,
} from "@/core/auth-policy";
import type { ProjectStage } from "@/core/state-machine";
import { inspectPrdBoundaries } from "@/core/prd-boundaries";
import { EMPTY_SYNC_STATE, type ProjectSyncState } from "@/core/sync-state";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import {
  buildProjectSyncPrompt,
  derivePrdBannerState,
} from "@/lib/agent-progress";
import { formatDateTimeId } from "@/lib/format-date";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import { startNavigation } from "@/lib/navigation-progress";
import { reconcilePrdOnRefresh } from "@/lib/live-sync";
import {
  PRD_SECTION_LABELS,
  PRD_SECTION_ORDER,
  type PrdSectionName,
} from "@/lib/schemas/prd";
import {
  PrdRevisionDrawer,
  type PrdRevisionItem,
} from "./PrdRevisionDrawer";
import { PrdToc } from "./PrdToc";

export interface PrdSectionViewItem {
  id: string;
  section: string;
  content: string;
  version: number;
  updatedBy: "agent" | "user";
  updatedAt: string;
}

interface PrdViewerProps {
  projectId: string;
  stage: ProjectStage;
  tasksCount?: number;
  initialPrdApproved?: boolean;
  syncState?: ProjectSyncState;
  authPolicy?: ProjectAuthPolicy | null;
  initialSections: PrdSectionViewItem[];
  initialRevisions: PrdRevisionItem[];
  initialLatestEventId?: number;
}

export function PrdViewer({
  projectId,
  stage,
  tasksCount = 0,
  initialPrdApproved = false,
  syncState = EMPTY_SYNC_STATE,
  authPolicy = null,
  initialSections,
  initialRevisions,
  initialLatestEventId,
}: PrdViewerProps) {
  const router = useRouter();
  const [prevInitialSections, setPrevInitialSections] = useState(initialSections);
  const [sections, setSections] = useState(initialSections);
  const [prevInitialRevisions, setPrevInitialRevisions] =
    useState(initialRevisions);
  const [revisions, setRevisions] = useState(initialRevisions);
  const [activeSection, setActiveSection] =
    useState<PrdSectionName>("overview");
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [approvingTasks, setApprovingTasks] = useState(false);
  const [prdApprovedLocal, setPrdApprovedLocal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const prdApproved = prdApprovedLocal || initialPrdApproved;

  if (initialSections !== prevInitialSections) {
    setPrevInitialSections(initialSections);
    setSections(
      reconcilePrdOnRefresh(
        sections,
        initialSections,
        isEditing ? activeSection : null,
      ),
    );
  }

  if (initialRevisions !== prevInitialRevisions) {
    setPrevInitialRevisions(initialRevisions);
    setRevisions(initialRevisions);
  }

  const { isDisconnected, connectionState, retryNow } = useProjectEvents(projectId, {
    initialStage: stage,
    initialLatestEventId,
    onNewEvents: (data) => {
      if (
        data.stageChanged ||
        data.events.some(
          (ev) =>
            ev.type === "answers.submitted" ||
            ev.type === "structure.saved" ||
            ev.type === "prd.updated" ||
            ev.type === "prd.approved" ||
            ev.type === "tasks.created",
        )
      ) {
        router.refresh();
      }
    },
  });

  const sectionMap = useMemo(
    () => new Map(sections.map((s) => [s.section, s])),
    [sections],
  );
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentCardRef = useRef<HTMLDivElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);
  const doneSet = useMemo(
    () => new Set(sections.map((s) => s.section)),
    [sections],
  );

  const currentRecord = sectionMap.get(activeSection);
  const activeRevisions = useMemo(
    () => revisions.filter((r) => r.section === activeSection),
    [revisions, activeSection],
  );

  async function handleDeleteRevision(revisionId: string): Promise<string | null> {
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/prd/${activeSection}?revisionId=${revisionId}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        return res.status === 401
          ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
          : await readApiErrorMessage(res, "Gagal menghapus revisi PRD.");
      }
      setRevisions((prev) => prev.filter((r) => r.id !== revisionId));
      router.refresh();
      return null;
    } catch (err) {
      return err instanceof AppFetchError && err.kind === "timeout"
        ? "Permintaan ke server melebihi batas waktu saat menghapus revisi PRD."
        : "Gagal terhubung ke server saat menghapus revisi PRD.";
    }
  }

  async function handleClearSectionRevisions(): Promise<string | null> {
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/prd/${activeSection}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        return res.status === 401
          ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
          : await readApiErrorMessage(
              res,
              "Gagal membersihkan riwayat revisi PRD.",
            );
      }
      setRevisions((prev) => prev.filter((r) => r.section !== activeSection));
      router.refresh();
      return null;
    } catch (err) {
      return err instanceof AppFetchError && err.kind === "timeout"
        ? "Permintaan ke server melebihi batas waktu saat membersihkan riwayat revisi."
        : "Gagal terhubung ke server saat membersihkan riwayat revisi.";
    }
  }

  function hasUnsavedEdit(): boolean {
    return isEditing && draftContent !== (currentRecord?.content ?? "");
  }

  function scrollToSectionTop() {
    if (scrollRafRef.current !== null) {
      window.cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      if (window.innerWidth < 768 && contentCardRef.current) {
        contentCardRef.current.scrollIntoView({
          behavior: "auto",
          block: "start",
        });
        return;
      }
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    });
  }

  function handleSelectSection(section: PrdSectionName) {
    if (
      section !== activeSection &&
      hasUnsavedEdit() &&
      !window.confirm(
        "Perubahan yang sedang Anda tulis belum disimpan. Yakin ingin pindah bagian?",
      )
    ) {
      return;
    }
    setActiveSection(section);
    setIsEditing(false);
    setError(null);
    scrollToSectionTop();
  }

  function startEditing(prefill?: string) {
    setDraftContent(prefill ?? currentRecord?.content ?? "");
    setIsEditing(true);
    setError(null);
  }

  async function saveEdit() {
    if (draftContent.trim().length < 10) {
      setError("Konten minimal 10 karakter.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/prd/${activeSection}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content_markdown: draftContent }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menyimpan perubahan PRD."),
        );
        return;
      }
      const json = await readJsonSafe<{ version?: number }>(res);

      const nowIso = new Date().toISOString();
      setSections((prev) => {
        const others = prev.filter((s) => s.section !== activeSection);
        return [
          ...others,
          {
            id: currentRecord?.id ?? activeSection,
            section: activeSection,
            content: draftContent,
            version: json?.version ?? (currentRecord?.version ?? 0) + 1,
            updatedBy: "user",
            updatedAt: nowIso,
          },
        ];
      });
      setIsEditing(false);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setSaving(false);
    }
  }

  const allDone = doneSet.size === PRD_SECTION_ORDER.length;
  const tasksReady =
    tasksCount > 0 ||
    stage === "tasks" ||
    stage === "implementation" ||
    stage === "done";
  const prdNeedsSync =
    doneSet.size > 0 &&
    (syncState.prdNeedsUpdate ||
      syncState.answersUpdated ||
      syncState.structureUpdated ||
      syncState.uncoveredFeatures.length > 0);
  const bannerState = derivePrdBannerState({
    doneCount: doneSet.size,
    totalSections: PRD_SECTION_ORDER.length,
    tasksCount: tasksReady ? Math.max(tasksCount, 1) : 0,
    prdApproved,
    syncState,
  });

  async function handleGoToTasks() {
    setError(null);
    const targetPath = `/app/p/${projectId}/tasks`;
    if (!prdApproved) {
      setApprovingTasks(true);
      let navigating = false;
      try {
        const res = await fetchAppApi(
          `/api/app/projects/${projectId}/approve`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ gate: "prd" }),
          },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );
        if (!res.ok) {
          setError(
            res.status === 401
              ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
              : await readApiErrorMessage(
                  res,
                  "Gagal mengonfirmasi lanjut ke Kanban Task.",
                ),
          );
          return;
        }
        setPrdApprovedLocal(true);
        navigating = true;
        if (navTimerRef.current) clearTimeout(navTimerRef.current);
        navTimerRef.current = setTimeout(() => {
          navTimerRef.current = null;
          setApprovingTasks(false);
        }, 10_000);
        startNavigation(targetPath);
        router.push(targetPath);
      } catch (err) {
        setError(
          err instanceof AppFetchError && err.kind === "timeout"
            ? "Permintaan ke server melebihi batas waktu. Coba lagi."
            : "Gagal terhubung ke server.",
        );
        return;
      } finally {
        if (!navigating) {
          setApprovingTasks(false);
        }
      }
      return;
    }
    setApprovingTasks(true);
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    navTimerRef.current = setTimeout(() => {
      navTimerRef.current = null;
      setApprovingTasks(false);
    }, 10_000);
    startNavigation(targetPath);
    router.push(targetPath);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 py-3 gap-3 sm:px-4 sm:py-6 sm:gap-6">
      <WaitingAgentBanner
        projectId={projectId}
        status={bannerState.status}
        statusLabel={bannerState.statusLabel}
        title={bannerState.title}
        description={bannerState.description}
        compact={!prdNeedsSync && allDone && !prdApproved}
        showPrompt={prdNeedsSync || !allDone || (prdApproved && !tasksReady)}
        promptText={
          prdNeedsSync
            ? buildProjectSyncPrompt({
                projectId,
                uncoveredFeatures: syncState.uncoveredFeatures,
                answersUpdated: syncState.answersUpdated,
              })
            : prdApproved && !tasksReady
              ? `lanjut (project ${projectId})`
              : undefined
        }
        isDisconnected={isDisconnected}
        connectionState={connectionState}
        onRetryNow={retryNow}
      />

      <div className="flex flex-col gap-3 sm:gap-6 md:grid md:grid-cols-[260px_1fr]">
        <aside className="rounded-[10px] sm:rounded-[12px] border border-border bg-surface p-2.5 sm:p-3 h-fit md:sticky md:top-20 space-y-2.5 sm:space-y-4">
          <PrdToc
            activeSection={activeSection}
            doneSections={doneSet}
            onSelect={handleSelectSection}
          />

          <div className="grid grid-cols-2 gap-1.5 border-t border-border pt-2.5 md:flex md:flex-col md:space-y-2 md:pt-3">
            <a
              href={`/api/app/projects/${projectId}/prd.md`}
              download="prd.md"
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "w-full h-8 text-[11px] sm:text-xs px-2",
              })}
            >
              <Download className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
              <span className="truncate">Unduh prd.md</span>
            </a>

            {allDone ? (
              <Link
                href={`/designkit/p/${projectId}`}
                className={buttonVariants({
                  variant: "secondary",
                  size: "sm",
                  className: "w-full h-8 text-[11px] sm:text-xs px-2 border-accent/40 text-accent hover:bg-accent/10",
                })}
              >
                <Palette className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span className="truncate">
                  <span className="hidden md:inline">Rancang desain di </span>DesignKit
                </span>
              </Link>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                className="w-full h-8 text-[11px] sm:text-xs px-2"
                disabled
                title="Selesaikan seluruh 7 bagian PRD terlebih dahulu"
              >
                <Palette className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span className="truncate">
                  DesignKit<span className="hidden md:inline"> (PRD belum lengkap)</span>
                </span>
              </Button>
            )}

            {(allDone || tasksReady) && (
              <Button
                variant="primary"
                size="sm"
                className="col-span-2 w-full h-8 text-[11px] sm:text-xs"
                disabled={approvingTasks}
                onClick={handleGoToTasks}
              >
                {approvingTasks ? "Memproses..." : "Buka Kanban Task"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </aside>

        <div
          ref={contentCardRef}
          className="min-w-0 scroll-mt-16 sm:scroll-mt-20"
        >
        <Card className="min-h-[320px] sm:min-h-[480px] p-3.5 sm:p-6">
          <div className="mb-3.5 sm:mb-5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-border pb-3 sm:pb-4">
            <div>
              <h1 className="text-base sm:text-xl font-bold">
                {PRD_SECTION_LABELS[activeSection]}
              </h1>
              {currentRecord && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-muted">
                  <span className="font-mono">v{currentRecord.version}</span>
                  <Badge
                    variant={
                      currentRecord.updatedBy === "user" ? "accent" : "neutral"
                    }
                  >
                    Oleh {currentRecord.updatedBy === "user" ? "User" : "Agent"}
                  </Badge>
                  <span>Diubah {formatDateTimeId(currentRecord.updatedAt)}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowHistory(true)}
              >
                <History className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                Riwayat ({activeRevisions.length})
              </Button>
              {!isEditing ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => startEditing()}
                >
                  <Edit3 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  Edit
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (
                      hasUnsavedEdit() &&
                      !window.confirm(
                        "Buang perubahan yang belum disimpan pada bagian PRD ini?",
                      )
                    ) {
                      return;
                    }
                    setIsEditing(false);
                  }}
                >
                  <X className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  Batal
                </Button>
              )}
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="mb-3 rounded-[8px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs sm:text-sm text-danger"
            >
              {error}
            </p>
          )}

          {currentRecord &&
            !isEditing &&
            (() => {
              const boundaryInspection = inspectPrdBoundaries(
                activeSection,
                currentRecord.content,
              );
              const authInspection = authPolicy
                ? inspectPrdAuthCompliance(
                    activeSection,
                    currentRecord.content,
                    authPolicy,
                  )
                : { checked: false, compliant: true, warnings: [] };
              const allWarnings = [
                ...boundaryInspection.warnings,
                ...authInspection.warnings,
              ];
              if (allWarnings.length === 0) return null;
              const heading =
                boundaryInspection.warnings.length > 0 &&
                authInspection.warnings.length > 0
                  ? "Kelengkapan Batasan & Kebijakan Better Auth Perlu Dilengkapi"
                  : authInspection.warnings.length > 0
                    ? "Kesesuaian Kebijakan Better Auth Perlu Dilengkapi"
                    : "Kelengkapan Batasan & Non-Goals Perlu Dilengkapi";
              return (
                <div
                  role="status"
                  className="mb-4 rounded-[10px] border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs text-foreground flex items-start gap-2"
                >
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 mt-0.5 text-warning"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-semibold">{heading}</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-muted">
                      {allWarnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })()}

          {isEditing ? (
            <div className="space-y-3">
              <Textarea
                aria-label="Edit konten Markdown PRD"
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                rows={16}
                className="font-mono text-xs sm:text-sm min-h-[260px] sm:min-h-[340px]"
              />
              <div className="flex justify-end">
                <Button onClick={saveEdit} disabled={saving}>
                  <Save className="h-4 w-4" />
                  {saving ? "Menyimpan..." : "Simpan Revisi"}
                </Button>
              </div>
            </div>
          ) : currentRecord ? (
            <article className="space-y-3 sm:space-y-4 text-[13px] sm:text-sm leading-relaxed text-foreground [&_h1]:text-base sm:[&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-sm sm:[&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 sm:[&_h2]:mt-5 [&_h3]:text-[13px] sm:[&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-4 sm:[&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-4 sm:[&_ol]:pl-5 [&_li]:my-0.5 sm:[&_li]:my-1 [&_code]:rounded [&_code]:bg-surface-elevated [&_code]:px-1 sm:[&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11px] sm:[&_code]:text-xs [&_pre]:overflow-x-auto [&_pre]:rounded-[8px] sm:[&_pre]:rounded-[10px] [&_pre]:bg-background [&_pre]:p-2.5 sm:[&_pre]:p-3 [&_table]:block [&_table]:overflow-x-auto sm:[&_table]:table [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-border [&_th]:bg-surface-elevated [&_th]:px-2 sm:[&_th]:px-3 [&_th]:py-1 sm:[&_th]:py-1.5 [&_th]:text-left [&_td]:border [&_td]:border-border [&_td]:px-2 sm:[&_td]:px-3 [&_td]:py-1 sm:[&_td]:py-1.5">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {currentRecord.content}
              </ReactMarkdown>
            </article>
          ) : (
            <div className="py-10 sm:py-16 text-center text-xs sm:text-sm text-muted">
              Bagian ini belum ditulis oleh agent. Kamu bisa menunggu agent atau
              klik <strong>Edit</strong> untuk menulisnya secara manual.
            </div>
          )}
        </Card>
        </div>
      </div>

      {showHistory && (
        <PrdRevisionDrawer
          sectionLabel={PRD_SECTION_LABELS[activeSection]}
          revisions={activeRevisions}
          onRestore={(content) => {
            setShowHistory(false);
            startEditing(content);
          }}
          onDeleteRevision={handleDeleteRevision}
          onClearAll={handleClearSectionRevisions}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  );
}

