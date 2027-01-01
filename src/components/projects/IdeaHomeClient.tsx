"use client";

import {
  ArrowUp,
  Box,
  Clock,
  Cloud,
  FolderKanban,
  Globe,
  HardDrive,
  Layers,
  Monitor,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { startNavigation } from "@/lib/navigation-progress";
import {
  ProjectAttachmentList,
  ProjectAttachmentTrigger,
  stageProjectAttachmentFiles,
  type StagedProjectAttachment,
} from "@/components/projects/ProjectAttachmentPicker";
import { TemplatePickerModal } from "@/components/templates/TemplatePickerModal";
import { TemplateSelectedCard } from "@/components/templates/TemplateSelectedCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  buildPendingIdeaSuggestions,
  type IdeaSuggestionAction,
} from "@/core/idea-suggestions";
import type { ProjectStage } from "@/core/state-machine";
import {
  filterAndSortTemplates,
  getPlatformLabel,
  getStorageLabel,
  isTemplateCompatibleWithCriteria,
  normalizePlatforms,
  type StorageMode,
  type TargetPlatform,
} from "@/core/templates";
import type { StarterTemplateItem } from "@/db/repositories/templates-repo";
import { formatDateId } from "@/lib/format-date";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import { reconcileProjectsOnRefresh } from "@/lib/live-sync";
import { syncMobileNavProjects } from "@/lib/mobile-nav-memory";
import { IDEA_MIN_LENGTH } from "@/lib/schemas/project";
import { cn } from "@/lib/utils";

export interface DashboardProjectItem {
  id: string;
  title: string;
  idea: string;
  language: string;
  stage: ProjectStage;
  platforms?: TargetPlatform[];
  storageMode?: StorageMode | null;
  templateSlug: string | null;
  updatedAt: string;
  taskProgress?: {
    done: number;
    total: number;
  };
}

const PLATFORM_OPTIONS: {
  id: TargetPlatform;
  label: string;
  icon: typeof Globe;
}[] = [
  { id: "web", label: "Website", icon: Globe },
  { id: "desktop", label: "Desktop App", icon: Monitor },
  { id: "mobile", label: "Mobile", icon: Smartphone },
];

const STORAGE_OPTIONS: {
  id: StorageMode;
  label: string;
  hint: string;
  icon: typeof HardDrive;
}[] = [
  {
    id: "local",
    label: "Lokal",
    hint: "Data tersimpan di perangkat (SQLite / IndexedDB)",
    icon: HardDrive,
  },
  {
    id: "non_local",
    label: "Non-Lokal",
    hint: "Data terpusat di cloud / server (PostgreSQL / Supabase)",
    icon: Cloud,
  },
];

const STAGE_LABEL: Record<ProjectStage, string> = {
  idea: "Ide",
  questions: "Pertanyaan",
  structure: "Struktur",
  prd: "PRD",
  tasks: "Task",
  implementation: "Implementasi",
  done: "Selesai",
};

export function IdeaHomeClient({
  initialProjects,
  templates,
}: {
  initialProjects: DashboardProjectItem[];
  templates: StarterTemplateItem[];
}) {
  const router = useRouter();
  const [prevInitialProjects, setPrevInitialProjects] =
    useState(initialProjects);
  const [projects, setProjects] = useState(initialProjects);
  if (initialProjects !== prevInitialProjects) {
    setPrevInitialProjects(initialProjects);
    setProjects(reconcileProjectsOnRefresh(projects, initialProjects));
  }
  useEffect(() => {
    syncMobileNavProjects(projects.map((p) => p.id));
  }, [projects]);
  const [idea, setIdea] = useState("");
  const [debouncedIdea, setDebouncedIdea] = useState("");
  const [dismissedSuggestionKeys, setDismissedSuggestionKeys] = useState<
    Set<string>
  >(() => new Set());
  const [language, setLanguage] = useState<"id" | "en">("id");
  const [platforms, setPlatforms] = useState<TargetPlatform[]>([]);
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  const [selectedTemplate, setSelectedTemplate] =
    useState<StarterTemplateItem | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stagedAttachments, setStagedAttachments] = useState<
    StagedProjectAttachment[]
  >([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [uploadingAttachments, setUploadingAttachments] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [pendingProjectId, setPendingProjectId] = useState<string | null>(null);
  const createdProjectIdRef = useRef<string | null>(null);
  const stagedAttachmentsRef = useRef<StagedProjectAttachment[]>([]);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  useEffect(() => {
    stagedAttachmentsRef.current = stagedAttachments;
  }, [stagedAttachments]);

  useEffect(() => {
    return () => {
      for (const item of stagedAttachmentsRef.current) {
        if (item.previewUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    };
  }, []);

  useEffect(() => {
    const delay = idea.trim().length < 4 ? 0 : 250;
    const timer = window.setTimeout(() => {
      setDebouncedIdea(idea);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [idea]);

  const trimmedIdea = idea.trim();
  const hasEnoughIdeaText = trimmedIdea.length >= 4;
  const wordCount = trimmedIdea ? trimmedIdea.split(/\s+/).length : 0;

  const templateBySlug = useMemo(
    () => new Map(templates.map((tpl) => [tpl.slug, tpl])),
    [templates],
  );

  const pendingSuggestions = useMemo(() => {
    if (!hasEnoughIdeaText || debouncedIdea.trim().length < 4) {
      return [];
    }
    return buildPendingIdeaSuggestions({
      idea: debouncedIdea,
      templates,
      selectedPlatforms: platforms,
      selectedStorageMode: storageMode,
      selectedTemplateSlug: selectedTemplate?.slug ?? null,
      dismissedKeys: dismissedSuggestionKeys,
      language,
    });
  }, [
    hasEnoughIdeaText,
    debouncedIdea,
    templates,
    platforms,
    storageMode,
    selectedTemplate?.slug,
    dismissedSuggestionKeys,
    language,
  ]);

  function applySuggestion(action: IdeaSuggestionAction) {
    if (action.kind === "platform") {
      setPlatforms((prev) => normalizePlatforms([...prev, action.value]));
      return;
    }
    if (action.kind === "storage") {
      setStorageMode(action.value);
      return;
    }
    const tpl = templateBySlug.get(action.value);
    if (tpl) {
      setSelectedTemplate(tpl);
    }
  }

  function applyAllSuggestions() {
    const suggestedPlatforms = pendingSuggestions
      .filter(
        (item): item is Extract<IdeaSuggestionAction, { kind: "platform" }> =>
          item.kind === "platform",
      )
      .map((item) => item.value);
    if (suggestedPlatforms.length > 0) {
      setPlatforms((prev) =>
        normalizePlatforms([...prev, ...suggestedPlatforms]),
      );
    }

    const storageAction = pendingSuggestions.find(
      (item): item is Extract<IdeaSuggestionAction, { kind: "storage" }> =>
        item.kind === "storage",
    );
    if (storageAction && storageMode === null) {
      setStorageMode(storageAction.value);
    }

    const templateAction = pendingSuggestions.find(
      (item): item is Extract<IdeaSuggestionAction, { kind: "template" }> =>
        item.kind === "template",
    );
    if (templateAction && selectedTemplate === null) {
      const tpl = templateBySlug.get(templateAction.value);
      if (tpl) setSelectedTemplate(tpl);
    }
  }

  function dismissCurrentSuggestions() {
    setDismissedSuggestionKeys((prev) => {
      const next = new Set(prev);
      for (const item of pendingSuggestions) {
        next.add(item.key);
      }
      return next;
    });
  }

  function togglePlatform(target: TargetPlatform) {
    setPlatforms((prev) =>
      prev.includes(target)
        ? prev.filter((item) => item !== target)
        : normalizePlatforms([...prev, target]),
    );
  }

  function toggleStorage(mode: StorageMode) {
    setStorageMode((prev) => (prev === mode ? null : mode));
  }

  const filteredTemplates = filterAndSortTemplates(templates, {
    platforms,
    storageMode,
  });
  const matchingTemplateCount =
    filteredTemplates.recommended.length + filteredTemplates.perPlatform.length;
  const isSelectedTemplateCompatible = selectedTemplate
    ? isTemplateCompatibleWithCriteria(selectedTemplate, {
        platforms,
        storageMode,
      })
    : true;

  function handleStageFiles(incomingFiles: File[]) {
    const result = stageProjectAttachmentFiles(
      stagedAttachments.length,
      incomingFiles,
    );
    if (result.errorMessage) {
      setAttachmentError(result.errorMessage);
    } else {
      setAttachmentError(null);
    }
    if (result.staged.length > 0) {
      setStagedAttachments((prev) => [...prev, ...result.staged]);
    }
  }

  function handleRemoveStagedAttachment(id: string) {
    setAttachmentError(null);
    setStagedAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setAttachmentError(null);
    const trimmed = idea.trim();
    if (trimmed.length < 10) {
      setError("Ceritakan ide aplikasimu minimal 10 karakter.");
      return;
    }

    setSubmitting(true);
    let navigating = false;
    try {
      let projectId = createdProjectIdRef.current;

      if (!projectId) {
        const res = await fetchAppApi(
          "/api/app/projects",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              idea: trimmed,
              language,
              platforms,
              storage_mode: storageMode,
              ...(selectedTemplate
                ? { template_slug: selectedTemplate.slug }
                : {}),
            }),
          },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );

        const json = await readJsonSafe<{
          project?: DashboardProjectItem;
          error?: { message?: string };
        }>(res);

        if (!res.ok || !json?.project) {
          setError(
            res.status === 401
              ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
              : (json?.error?.message ?? "Gagal membuat project."),
          );
          return;
        }

        projectId = json.project.id;
        createdProjectIdRef.current = projectId;
        setPendingProjectId(projectId);
      }

      if (stagedAttachments.length > 0) {
        setUploadingAttachments(true);
        const remaining = [...stagedAttachments];
        while (remaining.length > 0) {
          const item = remaining[0]!;
          const formData = new FormData();
          formData.append("files", item.file);

          const uploadRes = await fetchAppApi(
            `/api/app/projects/${projectId}/attachments`,
            { method: "POST", body: formData },
            DEFAULT_MUTATION_TIMEOUT_MS,
          );
          const uploadJson = await readJsonSafe<{
            error?: { message?: string };
          }>(uploadRes);

          if (!uploadRes.ok) {
            if (remaining.length < stagedAttachments.length) {
              setStagedAttachments(remaining);
            }
            const uploadErrMsg =
              uploadRes.status === 401
                ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
                : (uploadJson?.error?.message ??
                  `Gagal mengunggah "${item.file.name}".`);
            setAttachmentError(uploadErrMsg);
            setError(
              "Project berhasil dibuat, namun unggahan lampiran gagal. Hapus atau perbaiki file bermasalah lalu coba lagi, atau lanjutkan ke halaman pertanyaan.",
            );
            return;
          }

          if (item.previewUrl?.startsWith("blob:")) {
            URL.revokeObjectURL(item.previewUrl);
          }
          remaining.shift();
        }
        setStagedAttachments([]);
      }

      const targetPath = `/app/p/${projectId}/questions`;
      navigating = true;
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      navTimerRef.current = setTimeout(() => {
        navTimerRef.current = null;
        setSubmitting(false);
      }, 10_000);
      startNavigation(targetPath);
      router.push(targetPath);
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setUploadingAttachments(false);
      if (!navigating) {
        setSubmitting(false);
      }
    }
  }

  async function handleRename(id: string) {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    setError(null);
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmed }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal mengubah nama project."),
        );
        return;
      }
      setProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, title: trimmed } : p)),
      );
      setEditingId(null);
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat mengubah nama project."
          : "Gagal terhubung ke server saat mengubah nama project.",
      );
    }
  }

  async function handleDelete(id: string, title: string) {
    const confirmed = window.confirm(
      `Hapus project "${title}" beserta seluruh pertanyaan, struktur, PRD, dan task-nya?`,
    );
    if (!confirmed) return;

    setError(null);
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${id}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menghapus project."),
        );
        return;
      }
      setProjects((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat menghapus project."
          : "Gagal terhubung ke server saat menghapus project.",
      );
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-3 py-5 sm:px-4 sm:py-16">
      <div className="w-full max-w-3xl text-center">
        <div className="inline-flex items-center justify-center gap-2 sm:gap-3">
          <h1 className="text-xl sm:text-4xl font-bold tracking-tight">
            Mau bikin apa?
          </h1>
          <span className="inline-flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-[8px] sm:rounded-[10px] border border-accent/40 bg-accent/15 text-accent">
            <Layers className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
        </div>
        <p className="mt-1.5 sm:mt-2.5 text-xs sm:text-base text-muted">
          Ubah ide kamu menjadi rencana yang bisa langsung dipahami AI agent
          pilihanmu lewat MCP.
        </p>

        <form onSubmit={handleCreate} className="mt-4 sm:mt-7 text-left">
          <div
            onDragOver={(e) => {
              if (!submitting && e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                setIsDraggingFiles(true);
              }
            }}
            onDragLeave={() => setIsDraggingFiles(false)}
            onDrop={(e) => {
              setIsDraggingFiles(false);
              if (submitting) return;
              const dropped = Array.from(e.dataTransfer.files ?? []);
              if (dropped.length > 0) {
                e.preventDefault();
                handleStageFiles(dropped);
              }
            }}
            className={cn(
              "rounded-[10px] sm:rounded-[12px] border bg-surface p-3 sm:p-4 shadow-lg focus-within:border-accent/60 transition-colors",
              isDraggingFiles ? "border-accent bg-accent/5" : "border-border",
            )}
          >
            <Textarea
              aria-label="Ide aplikasi"
              placeholder="Contoh: Aku mau bikin program kasir sederhana untuk warung kelontong..."
              value={idea}
              onChange={(e) => {
                const nextValue = e.target.value;
                setIdea(nextValue);
                if (nextValue.trim().length === 0 && dismissedSuggestionKeys.size > 0) {
                  setDismissedSuggestionKeys(new Set());
                }
              }}
              onPaste={(e) => {
                if (submitting) return;
                const pastedFiles = Array.from(e.clipboardData?.files ?? []);
                if (pastedFiles.length > 0) {
                  e.preventDefault();
                  handleStageFiles(pastedFiles);
                }
              }}
              rows={4}
              className="border-0 bg-transparent px-1 py-1 text-[13px] sm:text-base leading-relaxed focus-visible:outline-none resize-none min-h-[96px] sm:min-h-[140px] max-h-[320px] overflow-y-auto"
            />

            {(stagedAttachments.length > 0 ||
              uploadingAttachments ||
              Boolean(attachmentError)) && (
              <div className="mt-2 border-t border-border/50 pt-2">
                <ProjectAttachmentList
                  items={stagedAttachments}
                  variant="inline"
                  renderTriggerInSlot={false}
                  uploading={uploadingAttachments}
                  disabled={submitting}
                  isDragging={isDraggingFiles}
                  errorMessage={attachmentError}
                  onClearError={() => setAttachmentError(null)}
                  onSelectFiles={handleStageFiles}
                  onRemoveItem={handleRemoveStagedAttachment}
                />
              </div>
            )}

            <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center justify-between gap-2 sm:gap-2.5 border-t border-border/60 pt-2 sm:pt-2.5">
              <div className="flex w-full sm:w-auto flex-nowrap items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
                <span className="mr-0.5 shrink-0 whitespace-nowrap text-[10.5px] sm:text-[11px] font-medium text-muted">
                  Database:
                </span>
                {STORAGE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = storageMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      title={opt.hint}
                      onClick={() => toggleStorage(opt.id)}
                      className={cn(
                        "inline-flex shrink-0 whitespace-nowrap items-center gap-1 sm:gap-1.5 rounded-full border px-2 py-1 text-[11px] sm:px-2.5 sm:py-1 sm:text-xs transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                        active
                          ? "border-accent bg-accent/15 text-foreground font-medium"
                          : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
                      )}
                    >
                      <Icon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div
                className="flex w-full sm:w-auto flex-nowrap items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar"
                title="Bisa pilih satu atau mix beberapa platform"
              >
                <span className="mr-0.5 shrink-0 whitespace-nowrap text-[10.5px] sm:text-[11px] font-medium text-muted">
                  Platform:
                </span>
                {PLATFORM_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = platforms.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => togglePlatform(opt.id)}
                      className={cn(
                        "inline-flex shrink-0 whitespace-nowrap items-center gap-1 sm:gap-1.5 rounded-full border px-2 py-1 text-[11px] sm:px-2.5 sm:py-1 sm:text-xs transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                        active
                          ? "border-accent bg-accent/15 text-foreground font-medium"
                          : "border-border bg-surface-elevated text-muted hover:text-foreground hover:border-accent/40",
                      )}
                    >
                      <Icon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {pendingSuggestions.length > 0 && (
              <div
                role="region"
                aria-label="Saran pengaturan dari ide"
                className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-accent/25 bg-surface-elevated px-2.5 py-2 text-[11px] sm:text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-muted">
                    Saran dari ide:
                  </span>
                  {pendingSuggestions.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => applySuggestion(item)}
                      className="inline-flex min-h-[28px] sm:min-h-[30px] items-center gap-1 rounded-full border border-accent/40 bg-surface px-2.5 py-1 text-[11px] sm:text-xs font-medium text-foreground transition-colors hover:border-accent hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    >
                      <Plus
                        className="h-3 w-3 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {pendingSuggestions.length >= 2 && (
                    <button
                      type="button"
                      onClick={applyAllSuggestions}
                      className="min-h-[28px] rounded-md px-2 py-1 text-[11px] sm:text-xs font-medium text-accent transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    >
                      Terapkan semua
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Tutup saran dari ide"
                    title="Tutup saran"
                    onClick={dismissCurrentSuggestions}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-2 sm:mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 sm:pt-2.5">
              <div className="flex w-full sm:w-auto flex-nowrap items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
                <label className="inline-flex h-8 shrink-0 whitespace-nowrap items-center gap-1 sm:gap-1.5 rounded-[8px] sm:rounded-[10px] border border-border bg-surface-elevated px-2 sm:px-2.5 text-[11px] sm:text-xs text-foreground">
                  <Globe className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-muted" aria-hidden="true" />
                  <select
                    aria-label="Bahasa project"
                    value={language}
                    onChange={(e) =>
                      setLanguage(e.target.value === "en" ? "en" : "id")
                    }
                    className="bg-transparent text-[11px] sm:text-xs focus:outline-none"
                  >
                    <option value="id" className="bg-surface text-foreground">
                      Indonesia
                    </option>
                    <option value="en" className="bg-surface text-foreground">
                      English
                    </option>
                  </select>
                </label>

                <ProjectAttachmentTrigger
                  count={stagedAttachments.length}
                  uploading={uploadingAttachments}
                  disabled={submitting}
                  onSelectFiles={handleStageFiles}
                  className="shrink-0 whitespace-nowrap"
                />

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowTemplateModal(true)}
                  className="h-8 shrink-0 whitespace-nowrap max-w-[160px] sm:max-w-none text-[11px] sm:text-xs px-2 sm:px-3"
                >
                  <Box className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  <span className="truncate">
                    {selectedTemplate
                      ? selectedTemplate.name
                      : filteredTemplates.isFiltered
                        ? `Template (${matchingTemplateCount} cocok)`
                        : `Template (${templates.length})`}
                  </span>
                </Button>
              </div>

              <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-1.5 sm:gap-2">
                <span className="text-[11px] sm:text-xs text-muted tabular-nums">
                  {wordCount.toLocaleString("id-ID")} kata ·{" "}
                  {trimmedIdea.length.toLocaleString("id-ID")} karakter
                </span>
                <Button
                  type="submit"
                  size="icon"
                  disabled={submitting || trimmedIdea.length < IDEA_MIN_LENGTH}
                  aria-label="Buat project dari ide"
                  title="Mulai project"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {selectedTemplate && (
            <TemplateSelectedCard
              template={selectedTemplate}
              isCompatible={isSelectedTemplateCompatible}
              onChangeTemplate={() => setShowTemplateModal(true)}
              onClear={() => setSelectedTemplate(null)}
            />
          )}

          {error && (
            <div role="alert" className="mt-2 space-y-1.5 text-xs sm:text-sm text-danger">
              <p>{error}</p>
              {pendingProjectId && (
                <Link
                  href={`/app/p/${pendingProjectId}/questions`}
                  className="inline-flex items-center font-medium text-accent underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Lanjutkan ke halaman pertanyaan tanpa lampiran gagal
                </Link>
              )}
            </div>
          )}
        </form>
      </div>

      <section className="mt-7 sm:mt-12 w-full max-w-3xl">
        <div className="mb-3 sm:mb-4 flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium text-muted">
            <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            Project Kamu ({projects.length})
          </h2>
          <Link
            href="/app/connect"
            className="text-[11px] sm:text-xs font-medium text-accent hover:underline"
          >
            Atur koneksi MCP agent →
          </Link>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="Belum ada project"
            description="Tulis idemu di atas atau mulai langsung dari AI agent via MCP."
          />
        ) : (
          <div className="grid gap-2.5 sm:gap-3 sm:grid-cols-2">
            {projects.map((proj) => (
              <Card
                key={proj.id}
                className="flex flex-col justify-between gap-2.5 sm:gap-3 hover:border-accent/40 transition-colors"
              >
                <div className="space-y-1.5 sm:space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    {editingId === proj.id ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <Input
                          value={editingTitle}
                          maxLength={120}
                          autoFocus
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleRename(proj.id);
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              setEditingId(null);
                              setEditingTitle("");
                            }
                          }}
                          className="h-8 text-xs sm:text-sm"
                          aria-label="Nama project baru"
                        />
                        <Button
                          size="sm"
                          onClick={() => void handleRename(proj.id)}
                        >
                          Simpan
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingId(null);
                            setEditingTitle("");
                          }}
                        >
                          Batal
                        </Button>
                      </div>
                    ) : (
                      <Link
                        href={`/app/p/${proj.id}`}
                        className="font-semibold text-xs sm:text-sm text-foreground hover:text-accent line-clamp-1"
                      >
                        {proj.title}
                      </Link>
                    )}

                    <Badge variant={proj.stage === "done" ? "success" : "accent"}>
                      {STAGE_LABEL[proj.stage] ?? proj.stage}
                    </Badge>
                  </div>

                  <p className="text-[11px] sm:text-xs text-muted line-clamp-2">{proj.idea}</p>

                  {((proj.platforms && proj.platforms.length > 0) ||
                    proj.storageMode) && (
                    <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                      {proj.platforms?.map((plat) => (
                        <span
                          key={plat}
                          className="rounded-md border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] sm:px-2 sm:text-[11px] text-foreground"
                        >
                          {getPlatformLabel(plat)}
                        </span>
                      ))}
                      {proj.storageMode && (
                        <span className="rounded-md border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] sm:px-2 sm:text-[11px] text-muted">
                          DB {getStorageLabel(proj.storageMode)}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 text-[10.5px] sm:text-[11px] text-muted">
                    {proj.taskProgress && proj.taskProgress.total > 0 && (
                      <span className="font-mono text-foreground/90">
                        {proj.taskProgress.done}/{proj.taskProgress.total} task selesai
                      </span>
                    )}
                    <span>Diubah {formatDateId(proj.updatedAt)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/60 pt-2 sm:pt-2.5">
                  <Link
                    href={`/app/p/${proj.id}`}
                    className="text-[11px] sm:text-xs font-medium text-accent hover:underline"
                  >
                    Buka project →
                  </Link>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={`Ubah nama ${proj.title}`}
                      onClick={() => {
                        setEditingId(proj.id);
                        setEditingTitle(proj.title);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-danger hover:text-danger"
                      aria-label={`Hapus ${proj.title}`}
                      onClick={() => handleDelete(proj.id, proj.title)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {showTemplateModal && (
        <TemplatePickerModal
          templates={templates}
          selectedSlug={selectedTemplate?.slug ?? null}
          platforms={platforms}
          storageMode={storageMode}
          onSelect={(tpl) => setSelectedTemplate(tpl)}
          onClose={() => setShowTemplateModal(false)}
        />
      )}
    </div>
  );
}
