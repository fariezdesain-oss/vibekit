"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Copy,
  Palette,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ProjectStage } from "@/core/state-machine";
import { EMPTY_SYNC_STATE, type ProjectSyncState } from "@/core/sync-state";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import {
  buildProjectSyncPrompt,
  buildUnlinkedDesignPagesPrompt,
  deriveKanbanDesignBanner,
  deriveTasksBannerState,
} from "@/lib/agent-progress";
import {
  reconcileSelectedKeys,
  reconcileTasksOnRefresh,
} from "@/lib/live-sync";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import type {
  DesignPageStatus,
  DesignProjectStatus,
} from "@/lib/schemas/design";
import {
  SYSTEM_FOUNDATION_FEATURE_KEY,
  SYSTEM_FOUNDATION_FEATURE_LABEL,
  type ManualTaskPatchInput,
  type TaskStatus,
} from "@/lib/schemas/task";
import { KanbanColumn } from "./KanbanColumn";
import type { KanbanDesignPageOption, KanbanTaskItem } from "./TaskCard";
import { TaskCreateModal } from "./TaskCreateModal";
import { TaskDetailDrawer } from "./TaskDetailDrawer";

interface KanbanBoardProps {
  projectId: string;
  initialStage?: ProjectStage;
  initialExecutionApproved?: boolean;
  syncState?: ProjectSyncState;
  designSummary?: {
    status: DesignProjectStatus;
    approvedPages: number;
    totalPages: number;
  } | null;
  designPages?: KanbanDesignPageOption[];
  initialTasks: KanbanTaskItem[];
  features: Array<{
    key: string;
    title: string;
    constraints?: string[];
    non_goals?: string[];
  }>;
  initialLatestEventId?: number;
}

const COLUMNS: Array<{
  status: TaskStatus;
  label: string;
  dotColorClass: string;
}> = [
    { status: "todo", label: "Belum mulai", dotColorClass: "bg-muted" },
    { status: "in_progress", label: "Dikerjakan", dotColorClass: "bg-warning" },
    { status: "done", label: "Selesai", dotColorClass: "bg-success" },
    { status: "failed", label: "Gagal", dotColorClass: "bg-danger" },
  ];

const KANBAN_RELEVANT_DESIGN_EVENTS = new Set([
  "design.page_status_changed",
  "design.status_changed",
  "design.page_saved",
  "design.plan_saved",
  "design.pages_reopened",
  "design.page_added",
  "design.pages_added",
]);

function markKeysLater(
  timersRef: React.MutableRefObject<Set<number>>,
  fn: () => void,
) {
  const id = window.setTimeout(() => {
    timersRef.current.delete(id);
    fn();
  }, 1500);
  timersRef.current.add(id);
}

export function KanbanBoard({
  projectId,
  initialStage,
  initialExecutionApproved = false,
  syncState = EMPTY_SYNC_STATE,
  designSummary = null,
  designPages = [],
  initialTasks,
  features,
  initialLatestEventId,
}: KanbanBoardProps) {
  const router = useRouter();
  const [prevInitialTasks, setPrevInitialTasks] = useState(initialTasks);
  const [tasks, setTasks] = useState<KanbanTaskItem[]>(initialTasks);
  const [featureFilter, setFeatureFilter] = useState<string>("all");
  const [phaseFilter, setPhaseFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [detailTask, setDetailTask] = useState<KanbanTaskItem | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [executionApprovedLocal, setExecutionApprovedLocal] = useState(false);
  const [approvingExecution, setApprovingExecution] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedUnlinkedPrompt, setCopiedUnlinkedPrompt] = useState(false);
  const unlinkedCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (unlinkedCopyTimerRef.current !== null) {
        window.clearTimeout(unlinkedCopyTimerRef.current);
      }
    };
  }, []);

  const [pendingMutatingCounts, setPendingMutatingCounts] = useState<
    Map<string, number>
  >(() => new Map());
  const [pendingDeletedKeys, setPendingDeletedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const unmarkTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = unmarkTimersRef.current;
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, []);

  function markMutatingKeys(keys: readonly string[]) {
    setPendingMutatingCounts((prev) => {
      const next = new Map(prev);
      for (const k of keys) {
        next.set(k, (next.get(k) ?? 0) + 1);
      }
      return next;
    });
  }

  function unmarkMutatingKeys(keys: readonly string[]) {
    setPendingMutatingCounts((prev) => {
      const next = new Map(prev);
      for (const k of keys) {
        const count = next.get(k) ?? 0;
        if (count <= 1) next.delete(k);
        else next.set(k, count - 1);
      }
      return next;
    });
  }

  function markDeletedKeys(keys: readonly string[]) {
    setPendingDeletedKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.add(k);
      return next;
    });
  }

  function unmarkDeletedKeys(keys: readonly string[]) {
    setPendingDeletedKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) next.delete(k);
      return next;
    });
  }

  if (initialTasks !== prevInitialTasks) {
    setPrevInitialTasks(initialTasks);
    const reconciled = reconcileTasksOnRefresh(
      tasks,
      initialTasks,
      detailTask?.key ?? null,
      {
        mutatingKeys: new Set(pendingMutatingCounts.keys()),
        deletedKeys: pendingDeletedKeys,
      },
    );
    setTasks(reconciled.tasks);
    setDetailTask(reconciled.detailTask);
    setSelectedKeys(reconcileSelectedKeys(selectedKeys, reconciled.tasks));
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const { isDisconnected, connectionState, retryNow } = useProjectEvents(projectId, {
    initialStage,
    initialLatestEventId,
    onNewEvents: (data) => {
      const hasRelevantEvent =
        data.stageChanged ||
        data.events.some(
          (ev) =>
            !ev.type.startsWith("design.") ||
            KANBAN_RELEVANT_DESIGN_EVENTS.has(ev.type),
        );
      if (hasRelevantEvent) {
        router.refresh();
      }
    },
  });

  const executionApproved = executionApprovedLocal || initialExecutionApproved;
  const tasksNeedsSync =
    tasks.length > 0 &&
    (syncState.tasksNeedsUpdate || syncState.uncoveredFeatures.length > 0);
  const designPageStatuses = useMemo(
    () =>
      Object.fromEntries(designPages.map((p) => [p.key, p.status])) as Record<
        string,
        DesignPageStatus
      >,
    [designPages],
  );
  const featureBoundariesMap = useMemo(
    () =>
      new Map(
        features.map((f) => [
          f.key,
          {
            constraints: f.constraints ?? [],
            non_goals: f.non_goals ?? [],
          },
        ]),
      ),
    [features],
  );
  const bannerState = deriveTasksBannerState({
    tasks,
    executionApproved,
    syncState,
    designPageStatuses,
  });
  const designBanner = useMemo(
    () => deriveKanbanDesignBanner({ designSummary, designPages, tasks }),
    [designSummary, designPages, tasks],
  );

  async function handleApproveExecution() {
    setActionError(null);
    setApprovingExecution(true);
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ gate: "execution" }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setActionError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(
                res,
                "Gagal mengonfirmasi pengerjaan task oleh agent.",
              ),
        );
        return;
      }
      setExecutionApprovedLocal(true);
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setApprovingExecution(false);
    }
  }

  const featureTitleMap = useMemo(() => {
    const map = new Map(features.map((f) => [f.key, f.title]));
    map.set(SYSTEM_FOUNDATION_FEATURE_KEY, SYSTEM_FOUNDATION_FEATURE_LABEL);
    return map;
  }, [features]);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (featureFilter !== "all" && t.featureKey !== featureFilter) {
        return false;
      }
      if (phaseFilter !== "all" && t.phase !== Number(phaseFilter)) {
        return false;
      }
      if (query) {
        const featureTitle = (
          featureTitleMap.get(t.featureKey) ?? t.featureKey
        ).toLowerCase();
        const matches =
          t.key.toLowerCase().includes(query) ||
          t.title.toLowerCase().includes(query) ||
          featureTitle.includes(query);
        if (!matches) return false;
      }
      return true;
    });
  }, [tasks, featureFilter, phaseFilter, searchQuery, featureTitleMap]);

  const doneCount = useMemo(
    () => tasks.filter((t) => t.status === "done").length,
    [tasks],
  );

  const progressPct =
    tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  function matchesTaskFilters(
    task: KanbanTaskItem,
    nextFeature: string,
    nextPhase: string,
    nextSearch: string,
  ): boolean {
    if (nextFeature !== "all" && task.featureKey !== nextFeature) {
      return false;
    }
    if (nextPhase !== "all" && task.phase !== Number(nextPhase)) {
      return false;
    }
    const query = nextSearch.trim().toLowerCase();
    if (query) {
      const featureTitle = (
        featureTitleMap.get(task.featureKey) ?? task.featureKey
      ).toLowerCase();
      return (
        task.key.toLowerCase().includes(query) ||
        task.title.toLowerCase().includes(query) ||
        featureTitle.includes(query)
      );
    }
    return true;
  }

  function pruneSelectionForFilters(
    nextFeature: string,
    nextPhase: string,
    nextSearch: string,
  ) {
    if (nextFeature === "all" && nextPhase === "all" && !nextSearch.trim()) {
      return;
    }
    const visibleKeys = new Set(
      tasks
        .filter((t) => matchesTaskFilters(t, nextFeature, nextPhase, nextSearch))
        .map((t) => t.key),
    );
    setSelectedKeys((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set<string>();
      for (const key of prev) {
        if (visibleKeys.has(key)) next.add(key);
      }
      return next.size === prev.size ? prev : next;
    });
  }

  function toggleSelect(key: string) {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedKeys.size === filteredTasks.length && filteredTasks.length > 0) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(filteredTasks.map((t) => t.key)));
    }
  }

  async function updateTask(
    key: string,
    patch: ManualTaskPatchInput,
  ): Promise<boolean> {
    setActionError(null);
    const prevTask = tasks.find((t) => t.key === key);
    const localPatch: Partial<KanbanTaskItem> = {
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.phase !== undefined ? { phase: patch.phase } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.depends_on !== undefined ? { dependsOn: patch.depends_on } : {}),
      ...(patch.out_of_scope !== undefined
        ? { outOfScope: patch.out_of_scope }
        : {}),
      ...(patch.design_page_key !== undefined
        ? { designPageKey: patch.design_page_key }
        : {}),
      ...(patch.design_stale !== undefined
        ? { designStale: patch.design_stale }
        : {}),
    };
    const revertTaskFields = (target: KanbanTaskItem) => {
      if (!prevTask || target.key !== key) return target;
      const reverted = { ...target };
      if (patch.title !== undefined) reverted.title = prevTask.title;
      if (patch.description !== undefined) reverted.description = prevTask.description;
      if (patch.status !== undefined) reverted.status = prevTask.status;
      if (patch.phase !== undefined) reverted.phase = prevTask.phase;
      if (patch.priority !== undefined) reverted.priority = prevTask.priority;
      if (patch.depends_on !== undefined) reverted.dependsOn = prevTask.dependsOn;
      if (patch.out_of_scope !== undefined) reverted.outOfScope = prevTask.outOfScope;
      if (patch.design_page_key !== undefined) reverted.designPageKey = prevTask.designPageKey;
      if (patch.design_stale !== undefined) reverted.designStale = prevTask.designStale;
      return reverted;
    };

    markMutatingKeys([key]);
    setTasks((prev) =>
      prev.map((t) => (t.key === key ? { ...t, ...localPatch } : t)),
    );
    let succeeded = false;
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/tasks/${key}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        if (prevTask) {
          setTasks((prev) => prev.map(revertTaskFields));
        }
        setActionError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal memperbarui task."),
        );
        return false;
      }
      const json = await readJsonSafe<{ task?: Partial<KanbanTaskItem> }>(res);
      const serverTask = json?.task;
      const mergedPatch: Partial<KanbanTaskItem> = {
        ...localPatch,
        ...(serverTask?.title !== undefined ? { title: serverTask.title } : {}),
        ...(serverTask?.description !== undefined
          ? { description: serverTask.description }
          : {}),
        ...(serverTask?.status !== undefined
          ? { status: serverTask.status }
          : {}),
        ...(serverTask?.phase !== undefined ? { phase: serverTask.phase } : {}),
        ...(serverTask?.priority !== undefined
          ? { priority: serverTask.priority }
          : {}),
        ...(serverTask?.dependsOn !== undefined
          ? { dependsOn: serverTask.dependsOn }
          : {}),
        ...(serverTask?.outOfScope !== undefined
          ? { outOfScope: serverTask.outOfScope }
          : {}),
        ...(serverTask?.designStale !== undefined
          ? { designStale: serverTask.designStale }
          : {}),
        ...(serverTask?.designVersion !== undefined
          ? { designVersion: serverTask.designVersion }
          : {}),
        ...(serverTask?.designPageKey !== undefined
          ? { designPageKey: serverTask.designPageKey }
          : {}),
        ...(serverTask?.claimedAt !== undefined
          ? { claimedAt: serverTask.claimedAt }
          : {}),
        ...(serverTask?.completedAt !== undefined
          ? { completedAt: serverTask.completedAt }
          : {}),
        ...(serverTask?.attempts !== undefined
          ? { attempts: serverTask.attempts }
          : {}),
        ...(serverTask?.retryable !== undefined
          ? { retryable: serverTask.retryable }
          : {}),
      };
      setTasks((prev) =>
        prev.map((t) => (t.key === key ? { ...t, ...mergedPatch } : t)),
      );
      setDetailTask((prev) =>
        prev && prev.key === key ? { ...prev, ...mergedPatch } : prev,
      );
      succeeded = true;
      router.refresh();
      return true;
    } catch (err) {
      if (prevTask) {
        setTasks((prev) => prev.map(revertTaskFields));
      }
      setActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat memperbarui task."
          : "Gagal terhubung ke server saat memperbarui task.",
      );
      return false;
    } finally {
      if (succeeded) {
        markKeysLater(unmarkTimersRef, () => unmarkMutatingKeys([key]));
      } else {
        unmarkMutatingKeys([key]);
      }
    }
  }

  async function handleBulkStatus(status: TaskStatus) {
    const keys = Array.from(selectedKeys);
    if (keys.length === 0) return;

    setActionError(null);
    const keySet = new Set(keys);
    const prevStatusByKey = new Map(
      tasks.filter((t) => keySet.has(t.key)).map((t) => [t.key, t.status]),
    );
    markMutatingKeys(keys);
    setTasks((prev) =>
      prev.map((t) => (keySet.has(t.key) ? { ...t, status } : t)),
    );
    setSelectedKeys(new Set());

    let succeeded = false;
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/tasks`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keys, status }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setTasks((prev) =>
          prev.map((t) => {
            const oldStatus = prevStatusByKey.get(t.key);
            return oldStatus !== undefined ? { ...t, status: oldStatus } : t;
          }),
        );
        setActionError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal memperbarui status task massal."),
        );
        return;
      }
      succeeded = true;
      router.refresh();
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => {
          const oldStatus = prevStatusByKey.get(t.key);
          return oldStatus !== undefined ? { ...t, status: oldStatus } : t;
        }),
      );
      setActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat memperbarui task."
          : "Gagal terhubung ke server saat memperbarui task.",
      );
    } finally {
      if (succeeded) {
        markKeysLater(unmarkTimersRef, () => unmarkMutatingKeys(keys));
      } else {
        unmarkMutatingKeys(keys);
      }
    }
  }

  async function handleDeleteTask(key: string) {
    setActionError(null);
    markDeletedKeys([key]);
    let succeeded = false;
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/tasks/${key}`,
        {
          method: "DELETE",
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setActionError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menghapus task."),
        );
        return;
      }
      setTasks((prev) => prev.filter((t) => t.key !== key));
      setSelectedKeys((prev) => {
        if (!prev.has(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      setDetailTask(null);
      succeeded = true;
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat menghapus task."
          : "Gagal terhubung ke server saat menghapus task.",
      );
    } finally {
      if (succeeded) {
        markKeysLater(unmarkTimersRef, () => unmarkDeletedKeys([key]));
      } else {
        unmarkDeletedKeys([key]);
      }
    }
  }

  async function handleBulkDelete() {
    const keys = Array.from(selectedKeys);
    if (keys.length === 0) return;

    const confirmed = window.confirm(
      `Hapus permanen ${keys.length} task terpilih dari database beserta log riwayatnya?`,
    );
    if (!confirmed) return;

    setActionError(null);
    const removedSet = new Set(keys);
    const removedTasks = tasks.filter((t) => removedSet.has(t.key));
    markDeletedKeys(keys);
    setTasks((prev) => prev.filter((t) => !removedSet.has(t.key)));
    setSelectedKeys(new Set());
    if (detailTask && removedSet.has(detailTask.key)) {
      setDetailTask(null);
    }

    let succeeded = false;
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/tasks`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keys }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setTasks((prev) => {
          const existing = new Set(prev.map((t) => t.key));
          const toRestore = removedTasks.filter((t) => !existing.has(t.key));
          return [...prev, ...toRestore];
        });
        setActionError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menghapus task terpilih."),
        );
        return;
      }
      succeeded = true;
      router.refresh();
    } catch (err) {
      setTasks((prev) => {
        const existing = new Set(prev.map((t) => t.key));
        const toRestore = removedTasks.filter((t) => !existing.has(t.key));
        return [...prev, ...toRestore];
      });
      setActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat menghapus task terpilih."
          : "Gagal terhubung ke server saat menghapus task terpilih.",
      );
    } finally {
      if (succeeded) {
        markKeysLater(unmarkTimersRef, () => unmarkDeletedKeys(keys));
      } else {
        unmarkDeletedKeys(keys);
      }
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const targetStatus = over.id as TaskStatus;
    const taskKey = String(active.id);
    const currentTask = tasks.find((t) => t.key === taskKey);
    if (!currentTask || currentTask.status === targetStatus) return;

    if (COLUMNS.some((c) => c.status === targetStatus)) {
      void updateTask(taskKey, { status: targetStatus });
    }
  }

  async function handleCopyUnlinkedPrompt(unlinkedPages: readonly string[]) {
    const promptText = buildUnlinkedDesignPagesPrompt(projectId, unlinkedPages);
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedUnlinkedPrompt(true);
      if (unlinkedCopyTimerRef.current !== null) {
        window.clearTimeout(unlinkedCopyTimerRef.current);
      }
      unlinkedCopyTimerRef.current = window.setTimeout(
        () => setCopiedUnlinkedPrompt(false),
        1800,
      );
    } catch {
      setActionError("Clipboard diblokir browser. Buka DesignKit atau salin nama halaman secara manual.");
    }
  }

  const designBannerNode = designBanner ? (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 sm:gap-3 rounded-[10px] sm:rounded-[12px] border px-2.5 py-2 sm:px-4 sm:py-3 text-[11px] sm:text-xs ${
        designBanner.kind === "stale" || designBanner.kind === "unlinked"
          ? "border-warning/40 bg-warning/10"
          : "border-border bg-surface"
      }`}
    >
      <div className="flex items-start gap-2 sm:gap-2.5">
        {designBanner.kind === "stale" || designBanner.kind === "unlinked" ? (
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-warning"
            aria-hidden="true"
          />
        ) : (
          <Palette
            className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-accent"
            aria-hidden="true"
          />
        )}
        <div className="space-y-0.5">
          <p className="font-semibold text-foreground">{designBanner.title}</p>
          <p className="text-muted">{designBanner.description}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {designBanner.kind === "unlinked" &&
          designBanner.unlinkedPages &&
          designBanner.unlinkedPages.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="compact"
              className="sm:h-8 sm:px-3 sm:text-xs"
              onClick={() =>
                void handleCopyUnlinkedPrompt(designBanner.unlinkedPages ?? [])
              }
            >
              {copiedUnlinkedPrompt ? (
                <>
                  <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-success" aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  Salin prompt tautkan
                </>
              )}
            </Button>
          )}
        <Link
          href={`/designkit/p/${projectId}`}
          className={buttonVariants({
            variant: "secondary",
            size: "compact",
            className: "sm:h-8 sm:px-3 sm:text-xs",
          })}
        >
          <Palette className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          Buka DesignKit
        </Link>
      </div>
    </div>
  ) : null;

  if (tasks.length === 0) {
    return (
      <div className="mx-auto w-full max-w-4xl px-3 py-5 sm:px-4 sm:py-10 space-y-3 sm:space-y-4">
        <WaitingAgentBanner
          projectId={projectId}
          status={bannerState.status}
          statusLabel={bannerState.statusLabel}
          title={bannerState.title}
          description={bannerState.description}
          isDisconnected={isDisconnected}
          connectionState={connectionState}
          onRetryNow={retryNow}
        />
        {designBannerNode}
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            Tambah Task Manual
          </Button>
        </div>
        {showCreateModal && (
          <TaskCreateModal
            projectId={projectId}
            features={features}
            designPages={designPages}
            onCreated={() => router.refresh()}
            onClose={() => setShowCreateModal(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-3 py-3 gap-3 sm:px-4 sm:py-6 sm:gap-4">
      <WaitingAgentBanner
        projectId={projectId}
        status={bannerState.status}
        statusLabel={bannerState.statusLabel}
        title={bannerState.title}
        description={bannerState.description}
        compact={!tasksNeedsSync && (!executionApproved || doneCount === tasks.length)}
        showPrompt={
          tasksNeedsSync ||
          (executionApproved &&
            doneCount < tasks.length &&
            bannerState.status === "loading")
        }
        promptText={
          tasksNeedsSync
            ? buildProjectSyncPrompt({
                projectId,
                uncoveredFeatures: syncState.uncoveredFeatures,
                answersUpdated: syncState.answersUpdated,
              })
            : executionApproved && doneCount < tasks.length
              ? `lanjut kerjakan seluruh task project ${projectId} sampai selesai`
              : undefined
        }
        action={
          !tasksNeedsSync &&
          !executionApproved &&
          doneCount < tasks.length &&
          bannerState.status !== "blocked" ? (
            <Button
              variant="primary"
              size="compact"
              className="h-6 sm:h-6 rounded-[6px] px-2 text-[10.5px]"
              disabled={approvingExecution}
              onClick={handleApproveExecution}
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              {approvingExecution ? "Memproses..." : "Kerjakan Agent"}
            </Button>
          ) : undefined
        }
        isDisconnected={isDisconnected}
        connectionState={connectionState}
        onRetryNow={retryNow}
      />

      {designBannerNode}

      <div className="flex flex-col gap-2 sm:gap-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-muted">
          <span>
            Seret kartu antar kolom atau klik task untuk melihat detail.
            Perubahan dari agent tampil otomatis.
          </span>
          <span className="font-mono font-semibold text-foreground">
            {doneCount}/{tasks.length} selesai ({progressPct}%)
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <select
            aria-label="Filter berdasarkan fitur"
            value={featureFilter}
            onChange={(e) => {
              const nextFilter = e.target.value;
              setFeatureFilter(nextFilter);
              pruneSelectionForFilters(nextFilter, phaseFilter, searchQuery);
            }}
            className="h-8 sm:h-9 rounded-[8px] sm:rounded-[10px] border border-border bg-surface px-2.5 sm:px-3 text-[11px] sm:text-xs text-foreground"
          >
            <option value="all">Semua fitur</option>
            <option value={SYSTEM_FOUNDATION_FEATURE_KEY}>
              {SYSTEM_FOUNDATION_FEATURE_LABEL}
            </option>
            {features.map((f) => (
              <option key={f.key} value={f.key}>
                {f.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter berdasarkan fase"
            value={phaseFilter}
            onChange={(e) => {
              const nextPhase = e.target.value;
              setPhaseFilter(nextPhase);
              pruneSelectionForFilters(featureFilter, nextPhase, searchQuery);
            }}
            className="h-8 sm:h-9 rounded-[8px] sm:rounded-[10px] border border-border bg-surface px-2.5 text-[11px] sm:text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            <option value="all">Semua fase</option>
            <option value="1">Fase 1</option>
            <option value="2">Fase 2</option>
            <option value="3">Fase 3</option>
            <option value="4">Fase 4</option>
            <option value="5">Fase 5</option>
            <option value="6">Fase 6</option>
          </select>

          <input
            type="search"
            aria-label="Cari task berdasarkan judul atau kode"
            value={searchQuery}
            onChange={(e) => {
              const nextSearch = e.target.value;
              setSearchQuery(nextSearch);
              pruneSelectionForFilters(featureFilter, phaseFilter, nextSearch);
            }}
            placeholder="Cari task atau T-001..."
            className="h-8 sm:h-9 w-40 sm:w-48 rounded-[8px] sm:rounded-[10px] border border-border bg-surface px-2.5 text-[11px] sm:text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
          />

          <Button variant="secondary" size="sm" onClick={toggleSelectAll}>
            <CheckSquare className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            {selectedKeys.size === filteredTasks.length &&
              filteredTasks.length > 0
              ? "Batal pilih"
              : "Pilih semua"}
          </Button>

          {selectedKeys.size > 0 && (
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 rounded-[8px] sm:rounded-[10px] border border-accent/40 bg-accent/10 px-2 py-1">
              <span className="text-[11px] sm:text-xs font-medium text-accent">
                {selectedKeys.size} dipilih:
              </span>
              {COLUMNS.map((col) => (
                <button
                  key={col.status}
                  type="button"
                  onClick={() => handleBulkStatus(col.status)}
                  className="inline-flex h-7 sm:h-auto items-center rounded px-2 py-0.5 text-[11px] sm:text-xs bg-surface hover:bg-surface-elevated text-foreground cursor-pointer"
                >
                  {col.label}
                </button>
              ))}
              <Button
                variant="danger"
                size="xs"
                onClick={() => void handleBulkDelete()}
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Hapus ({selectedKeys.size})
              </Button>
            </div>
          )}
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowCreateModal(true)}
        >
          <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          Tambah Task
        </Button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-[8px] sm:rounded-[10px] border border-danger/40 bg-danger/10 px-3 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs text-danger"
        >
          {actionError}
        </div>
      )}

      <DndContext
        id={`kanban-dnd-${projectId}`}
        sensors={sensors}
        onDragEnd={handleDragEnd}
      >
        <div className="grid gap-2.5 sm:gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.status}
              status={col.status}
              label={col.label}
              dotColorClass={col.dotColorClass}
              tasks={filteredTasks.filter((t) => t.status === col.status)}
              initialVisibleLimit={col.status === "done" ? 25 : 40}
              featureTitleMap={featureTitleMap}
              selectedKeys={selectedKeys}
              onToggleSelect={toggleSelect}
              onOpenDetail={(task) => {
                setActionError(null);
                setDetailTask(task);
              }}
            />
          ))}
        </div>
      </DndContext>

      {detailTask && (
        <TaskDetailDrawer
          key={detailTask.key}
          projectId={projectId}
          task={detailTask}
          featureTitle={
            featureTitleMap.get(detailTask.featureKey) ?? detailTask.featureKey
          }
          featureBoundaries={featureBoundariesMap.get(detailTask.featureKey)}
          designPages={designPages}
          availableTasks={tasks.map((t) => ({ key: t.key, title: t.title }))}
          actionError={actionError}
          onUpdate={updateTask}
          onDelete={handleDeleteTask}
          onClose={() => {
            setActionError(null);
            setDetailTask(null);
          }}
        />
      )}

      {showCreateModal && (
        <TaskCreateModal
          projectId={projectId}
          features={features}
          designPages={designPages}
          onCreated={() => router.refresh()}
          onClose={() => setShowCreateModal(false)}
        />
      )}
    </div>
  );
}

