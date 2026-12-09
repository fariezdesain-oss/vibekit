"use client";

import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowRight, CheckSquare, List, Plus, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { KanbanTaskItem } from "@/components/kanban/TaskCard";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button } from "@/components/ui/button";
import type { ProjectStage } from "@/core/state-machine";
import { canDeleteFeature } from "@/core/structure-validator";
import { findUncoveredFeatureKeys } from "@/core/sync-state";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import {
  buildProjectSyncPrompt,
  deriveMapBannerState,
} from "@/lib/agent-progress";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
} from "@/lib/http-client";
import { startNavigation } from "@/lib/navigation-progress";
import {
  reconcileFeaturesOnRefresh,
  reconcileTasksOnRefresh,
} from "@/lib/live-sync";
import { FeatureCreateModal } from "./FeatureCreateModal";
import { FeatureEditDrawer } from "./FeatureEditDrawer";
import { FeatureListPanel } from "./FeatureListPanel";
import { FeatureNode } from "./FeatureNode";
import { buildMindMapGraph } from "./layout";
import { RootNode } from "./RootNode";
import { SubFeaturePanel } from "./SubFeaturePanel";
import { TaskPanel } from "./TaskPanel";
import { TaskPreviewDrawer } from "./TaskPreviewDrawer";

const MOBILE_MEDIA_QUERY = "(max-width: 767px)";
const MOBILE_MIN_ZOOM = 0.12;

interface MindMapFlowInstance {
  fitView: (options?: { padding?: number; minZoom?: number }) => Promise<boolean>;
}

function subscribeMobileViewport(callback: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getMobileViewportSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function getMobileViewportServerSnapshot(): boolean {
  return false;
}

function useIsMobileViewport(): boolean {
  return useSyncExternalStore(
    subscribeMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportServerSnapshot,
  );
}

const NODE_TYPES: NodeTypes = {
  rootNode: RootNode,
  featureNode: FeatureNode,
  subFeaturePanel: SubFeaturePanel,
  taskPanel: TaskPanel,
};

const REFRESH_EVENT_TYPES = new Set([
  "structure.saved",
  "structure.approved",
  "prd.updated",
  "tasks.created",
  "task.claimed",
  "task.completed",
  "task.failed",
  "tasks.reset",
]);

interface MindMapCanvasProps {
  projectId: string;
  projectTitle: string;
  stage: ProjectStage;
  initialSummary: string | null;
  initialFeatures: FeatureTreeNode[];
  initialTasks?: KanbanTaskItem[];
  initialStructureApproved?: boolean;
  prdDoneCount?: number;
  initialStructureUpdated?: boolean;
  initialLatestEventId?: number;
}

export function MindMapCanvas({
  projectId,
  projectTitle,
  stage,
  initialSummary,
  initialFeatures,
  initialTasks = [],
  initialStructureApproved = false,
  prdDoneCount = 0,
  initialStructureUpdated = false,
  initialLatestEventId,
}: MindMapCanvasProps) {
  const router = useRouter();
  const [prevInitialFeatures, setPrevInitialFeatures] = useState(initialFeatures);
  const [features, setFeatures] = useState<FeatureTreeNode[]>(initialFeatures);
  const [prevInitialTasks, setPrevInitialTasks] = useState(initialTasks);
  const [tasks, setTasks] = useState<KanbanTaskItem[]>(initialTasks);
  const [structureApprovedLocal, setStructureApprovedLocal] = useState(false);
  const [approvingPrd, setApprovingPrd] = useState(false);
  const structureApproved = structureApprovedLocal || initialStructureApproved;
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedTaskKey, setSelectedTaskKey] = useState<string | null>(null);
  const [showTasks, setShowTasks] = useState(true);
  const [expandedSubKeys, setExpandedSubKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [expandedTaskKeys, setExpandedTaskKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [dirty, setDirty] = useState(false);

  const toggleSubPanel = useCallback((featureKey: string) => {
    setExpandedSubKeys((prev) => {
      const next = new Set(prev);
      if (next.has(featureKey)) next.delete(featureKey);
      else next.add(featureKey);
      return next;
    });
  }, []);

  const toggleTaskPanel = useCallback((featureKey: string) => {
    setExpandedTaskKeys((prev) => {
      const next = new Set(prev);
      if (next.has(featureKey)) next.delete(featureKey);
      else next.add(featureKey);
      return next;
    });
  }, []);

  if (initialFeatures !== prevInitialFeatures) {
    setPrevInitialFeatures(initialFeatures);
    setFeatures(reconcileFeaturesOnRefresh(features, initialFeatures, dirty));
  }
  if (initialTasks !== prevInitialTasks) {
    setPrevInitialTasks(initialTasks);
    const synced = reconcileTasksOnRefresh(
      tasks,
      initialTasks,
      selectedTaskKey,
    );
    setTasks(synced.tasks);
    if (selectedTaskKey && !synced.detailTask) {
      setSelectedTaskKey(null);
    }
  }
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);
  const [prevInitialStructureUpdated, setPrevInitialStructureUpdated] = useState(
    initialStructureUpdated,
  );
  const [structureUpdatedSync, setStructureUpdatedSync] = useState(
    initialStructureUpdated,
  );
  if (initialStructureUpdated !== prevInitialStructureUpdated) {
    setPrevInitialStructureUpdated(initialStructureUpdated);
    setStructureUpdatedSync(initialStructureUpdated);
  }
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [desktopListOpen, setDesktopListOpen] = useState(true);
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const isMobile = useIsMobileViewport();
  const rfInstanceRef = useRef<MindMapFlowInstance | null>(null);
  const canvasMinZoom = isMobile ? MOBILE_MIN_ZOOM : 0.5;
  const canvasFitViewOptions = useMemo(
    () =>
      isMobile
        ? { padding: 0.08, minZoom: MOBILE_MIN_ZOOM }
        : { padding: 0.2 },
    [isMobile],
  );

  useEffect(() => {
    if (isMobile && rfInstanceRef.current) {
      void rfInstanceRef.current.fitView({
        padding: 0.08,
        minZoom: MOBILE_MIN_ZOOM,
      });
    }
  }, [isMobile]);

  const [recentlyAddedKeys, setRecentlyAddedKeys] = useState<Set<string>>(
    () => new Set(),
  );

  const { isDisconnected, connectionState, retryNow } = useProjectEvents(projectId, {
    initialStage: stage,
    initialLatestEventId,
    onNewEvents: (data) => {
      if (
        data.events.some(
          (ev) => ev.type === "prd.updated" || ev.type === "tasks.created",
        )
      ) {
        setStructureUpdatedSync(false);
      }
      if (
        data.stageChanged ||
        data.events.some((ev) => REFRESH_EVENT_TYPES.has(ev.type))
      ) {
        router.refresh();
      }
    },
  });

  const uncoveredFeatures = useMemo(() => {
    if (tasks.length === 0) return [];
    return findUncoveredFeatureKeys(
      features.map((f) => f.key),
      tasks.map((t) => t.featureKey),
    );
  }, [features, tasks]);

  const uncoveredKeySet = useMemo(
    () => new Set(uncoveredFeatures),
    [uncoveredFeatures],
  );

  const newFeatureKeysForSync = useMemo(() => {
    if (tasks.length === 0 && prdDoneCount === 0) return [];
    const keys = new Set(uncoveredFeatures);
    for (const key of recentlyAddedKeys) {
      if (features.some((f) => f.key === key)) {
        keys.add(key);
      }
    }
    return Array.from(keys);
  }, [features, prdDoneCount, recentlyAddedKeys, tasks.length, uncoveredFeatures]);

  const taskCountByFeature = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of tasks) {
      counts.set(task.featureKey, (counts.get(task.featureKey) ?? 0) + 1);
    }
    return counts;
  }, [tasks]);

  const bannerState = deriveMapBannerState({
    featureCount: features.length,
    prdDoneCount,
    structureApproved,
    uncoveredFeatureCount: newFeatureKeysForSync.length,
    structureUpdatedAfterSync: structureUpdatedSync,
  });

  const graph = useMemo(
    () =>
      buildMindMapGraph(projectTitle, features, {
        projectId,
        selectedFeatureKey: selectedKey,
        onSelectFeature: (key) => {
          setSelectedTaskKey(null);
          setSelectedKey(key);
        },
        tasks,
        showTasks,
        selectedTaskKey,
        onSelectTask: (taskKey) => {
          setSelectedKey(null);
          setSelectedTaskKey(taskKey);
        },
        expandedSubKeys,
        onToggleSubPanel: toggleSubPanel,
        expandedTaskKeys,
        onToggleTaskPanel: toggleTaskPanel,
      }),
    [
      projectTitle,
      projectId,
      features,
      selectedKey,
      tasks,
      showTasks,
      selectedTaskKey,
      expandedSubKeys,
      toggleSubPanel,
      expandedTaskKeys,
      toggleTaskPanel,
    ],
  );

  const selectedIndex = features.findIndex((f) => f.key === selectedKey);
  const selectedFeature = selectedIndex >= 0 ? features[selectedIndex] : null;
  const selectedDeleteGuard =
    selectedIndex >= 0 ? canDeleteFeature(features, selectedIndex) : null;
  const selectedTask = selectedTaskKey
    ? (tasks.find((t) => t.key === selectedTaskKey) ?? null)
    : null;
  const selectedTaskFeatureTitle = selectedTask
    ? (features.find((f) => f.key === selectedTask.featureKey)?.title ??
      selectedTask.featureKey)
    : "";

  async function persistStructure(
    nextFeatures: FeatureTreeNode[],
    successMessage: string,
    options?: { markStructureUpdated?: boolean },
  ): Promise<{ ok: true } | { ok: false; errorMessage: string }> {
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/structure`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            summary: initialSummary ?? undefined,
            features: nextFeatures,
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        const errorMessage =
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(
                res,
                "Gagal menyimpan perubahan struktur.",
              );
        setError(errorMessage);
        return { ok: false, errorMessage };
      }
      setFeatures(nextFeatures);
      setDirty(false);
      setSaveMessage(successMessage);
      if (options?.markStructureUpdated && (prdDoneCount > 0 || tasks.length > 0)) {
        setStructureUpdatedSync(true);
      }
      router.refresh();
      return { ok: true };
    } catch (err) {
      const errorMessage =
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.";
      setError(errorMessage);
      return { ok: false, errorMessage };
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateFeature(
    newFeature: FeatureTreeNode,
  ): Promise<string | null> {
    const nextFeatures = [...features, newFeature];
    const result = await persistStructure(
      nextFeatures,
      `Fitur "${newFeature.title}" ditambahkan dan tersimpan.`,
      { markStructureUpdated: false },
    );
    if (!result.ok) {
      return result.errorMessage;
    }
    setRecentlyAddedKeys((prev) => {
      const next = new Set(prev);
      next.add(newFeature.key);
      return next;
    });
    setSelectedTaskKey(null);
    setSelectedKey(null);
    return null;
  }

  function updateFeatureAt(index: number, updated: FeatureTreeNode) {
    setFeatures((prev) => prev.map((f, i) => (i === index ? updated : f)));
    setDirty(true);
    setSaveMessage(null);
  }

  function moveFeature(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= features.length) return;
    setFeatures((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      if (item) next.splice(target, 0, item);
      return next;
    });
    setDirty(true);
    setSaveMessage(null);
  }

  async function handleDeleteFeature(index: number): Promise<string | null> {
    const guard = canDeleteFeature(features, index);
    if (!guard.allowed) {
      setError(guard.reason);
      return guard.reason;
    }
    const target = features[index];
    const nextFeatures = features.filter((_, i) => i !== index);
    const result = await persistStructure(
      nextFeatures,
      target
        ? `Fitur "${target.title}" dihapus dari struktur dan database.`
        : "Fitur dihapus dari struktur dan database.",
      { markStructureUpdated: false },
    );
    if (!result.ok) {
      return result.errorMessage;
    }

    const nextRecentlyAdded = new Set(recentlyAddedKeys);
    let nextTasks = tasks;
    if (target) {
      if (selectedKey === target.key) {
        setSelectedKey(null);
      }
      nextRecentlyAdded.delete(target.key);
      nextTasks = tasks.filter((t) => t.featureKey !== target.key);
      if (nextTasks.length !== tasks.length) {
        setTasks(nextTasks);
      }
    }
    setRecentlyAddedKeys(nextRecentlyAdded);

    const remainingUncovered =
      nextTasks.length > 0
        ? findUncoveredFeatureKeys(
            nextFeatures.map((f) => f.key),
            nextTasks.map((t) => t.featureKey),
          )
        : [];
    if (nextRecentlyAdded.size === 0 && remainingUncovered.length === 0) {
      setStructureUpdatedSync(false);
    }
    return null;
  }

  async function saveChanges(): Promise<boolean> {
    const result = await persistStructure(
      features,
      "Perubahan struktur tersimpan.",
      { markStructureUpdated: prdDoneCount > 0 || tasks.length > 0 },
    );
    return result.ok;
  }

  async function handleGoToPrd() {
    setError(null);
    if (dirty) {
      const savedOk = await saveChanges();
      if (!savedOk) return;
    }
    const targetPath = `/app/p/${projectId}/prd`;
    if (!structureApproved) {
      setApprovingPrd(true);
      let navigating = false;
      try {
        const res = await fetchAppApi(
          `/api/app/projects/${projectId}/approve`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ gate: "structure" }),
          },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );
        if (!res.ok) {
          setError(
            res.status === 401
              ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
              : await readApiErrorMessage(res, "Gagal mengonfirmasi lanjut ke PRD."),
          );
          return;
        }
        setStructureApprovedLocal(true);
        navigating = true;
        if (navTimerRef.current) clearTimeout(navTimerRef.current);
        navTimerRef.current = setTimeout(() => {
          navTimerRef.current = null;
          setApprovingPrd(false);
        }, 10_000);
        startNavigation(targetPath);
        router.push(targetPath);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof AppFetchError && err.kind === "timeout"
            ? "Permintaan ke server melebihi batas waktu. Coba lagi."
            : "Gagal terhubung ke server.",
        );
        return;
      } finally {
        if (!navigating) {
          setApprovingPrd(false);
        }
      }
      return;
    }
    setApprovingPrd(true);
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    navTimerRef.current = setTimeout(() => {
      navTimerRef.current = null;
      setApprovingPrd(false);
    }, 10_000);
    startNavigation(targetPath);
    router.push(targetPath);
    router.refresh();
  }

  if (features.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl px-3 py-5 sm:px-4 sm:py-10">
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
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="border-b border-border bg-background/80">
        <div className="mx-auto w-full max-w-7xl px-2.5 py-1.5 sm:px-4 sm:py-2.5">
          <WaitingAgentBanner
            projectId={projectId}
            status={bannerState.status}
            statusLabel={bannerState.statusLabel}
            title={bannerState.title}
            description={bannerState.description}
            compact={
              (!structureApproved || prdDoneCount > 0) &&
              newFeatureKeysForSync.length === 0 &&
              !structureUpdatedSync
            }
            showPrompt={
              (structureApproved && prdDoneCount === 0) ||
              newFeatureKeysForSync.length > 0 ||
              structureUpdatedSync
            }
            promptText={
              newFeatureKeysForSync.length > 0 || structureUpdatedSync
                ? buildProjectSyncPrompt({
                    projectId,
                    uncoveredFeatures: newFeatureKeysForSync,
                  })
                : structureApproved && prdDoneCount === 0
                  ? `lanjut (project ${projectId})`
                  : undefined
            }
            isDisconnected={isDisconnected}
            connectionState={connectionState}
            onRetryNow={retryNow}
          />
        </div>
      </div>
      <div className="border-b border-border bg-surface/70">
        <div className="mx-auto flex w-full max-w-7xl flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-4">
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 shrink-0">
          <Button
            variant="secondary"
            size="xs"
            aria-expanded={desktopListOpen}
            onClick={() => setDesktopListOpen((prev) => !prev)}
            className="hidden md:inline-flex shrink-0"
          >
            <List className="h-3 w-3" aria-hidden="true" />
            Daftar Fitur ({features.length})
          </Button>
          <Button
            variant="secondary"
            size="xs"
            aria-expanded={mobileListOpen}
            onClick={() => setMobileListOpen((prev) => !prev)}
            className="md:hidden shrink-0"
          >
            <List className="h-3 w-3" aria-hidden="true" />
            Daftar Fitur ({features.length})
          </Button>
          <Button
            variant="secondary"
            size="xs"
            className="shrink-0"
            disabled={saving}
            onClick={() => {
              setError(null);
              setSaveMessage(null);
              setCreateModalOpen(true);
            }}
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            Tambah Fitur
          </Button>
          {tasks.length > 0 && (
            <Button
              variant="secondary"
              size="xs"
              className="shrink-0"
              aria-pressed={showTasks}
              onClick={() => setShowTasks((prev) => !prev)}
            >
              <CheckSquare className="h-3 w-3 text-accent" aria-hidden="true" />
              {showTasks ? "Sembunyikan Task" : "Tampilkan Task"} ({tasks.length})
            </Button>
          )}
          {dirty && (
            <Button
              variant="primary"
              size="xs"
              className="shrink-0"
              disabled={saving}
              onClick={saveChanges}
            >
              <Save className="h-3 w-3" aria-hidden="true" />
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          )}
          {saveMessage && (
            <span className="shrink-0 text-[11px] sm:text-xs text-success font-medium">
              {saveMessage}
            </span>
          )}
          {error && <span className="shrink-0 text-[11px] sm:text-xs text-danger">{error}</span>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="primary"
            size="xs"
            className="shrink-0"
            disabled={approvingPrd}
            onClick={handleGoToPrd}
          >
            {approvingPrd ? "Memproses..." : "Lanjut ke PRD"}
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Button>
        </div>
        </div>
      </div>

      <div className="flex flex-1 min-h-[420px] sm:min-h-[540px] w-full bg-background overflow-hidden">
        <div className="mx-auto flex flex-1 min-w-0 w-full max-w-7xl sm:px-4">
          <div className="flex flex-1 min-w-0 overflow-hidden sm:border-x sm:border-border/60">
            <FeatureListPanel
          features={features}
          selectedKey={selectedKey}
          recentlyAddedKeys={recentlyAddedKeys}
          uncoveredKeySet={uncoveredKeySet}
          taskCountByFeature={taskCountByFeature}
          desktopOpen={desktopListOpen}
          mobileOpen={mobileListOpen}
          busy={saving}
          onSelect={(key) => {
            setSelectedTaskKey(null);
            setSelectedKey(key);
            setMobileListOpen(false);
          }}
          onDelete={handleDeleteFeature}
          onCloseMobile={() => setMobileListOpen(false)}
        />

        <div className="relative flex-1 min-w-0 min-h-[420px] sm:min-h-[540px]">
          <div className="absolute inset-0">
            <ReactFlow
              nodes={graph.nodes}
              edges={graph.edges}
              nodeTypes={NODE_TYPES}
              minZoom={canvasMinZoom}
              fitView
              fitViewOptions={canvasFitViewOptions}
              onInit={(instance) => {
                rfInstanceRef.current = instance;
                if (isMobile) {
                  void instance.fitView({
                    padding: 0.08,
                    minZoom: MOBILE_MIN_ZOOM,
                  });
                }
              }}
              proOptions={{ hideAttribution: true }}
              style={{ background: "transparent" }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={24}
                size={1.2}
                color="var(--vk-border)"
                bgColor="transparent"
              />
              <Controls
                showInteractive={false}
                fitViewOptions={canvasFitViewOptions}
                className="!bg-surface !border-border !rounded-[10px] [&_button]:!bg-surface [&_button]:!border-border [&_button]:!text-foreground hover:[&_button]:!bg-surface-elevated"
              />
            </ReactFlow>
          </div>
        </div>
          </div>
        </div>
      </div>

      {createModalOpen && (
        <FeatureCreateModal
          existingFeatures={features}
          onCreate={handleCreateFeature}
          onClose={() => setCreateModalOpen(false)}
        />
      )}

      {selectedFeature && selectedIndex >= 0 && (
        <FeatureEditDrawer
          key={selectedFeature.key}
          feature={selectedFeature}
          index={selectedIndex}
          totalFeatures={features.length}
          deleteBlockedReason={
            selectedDeleteGuard && !selectedDeleteGuard.allowed
              ? selectedDeleteGuard.reason
              : null
          }
          busy={saving}
          dirty={dirty}
          onChange={(updated) => updateFeatureAt(selectedIndex, updated)}
          onMove={(dir) => moveFeature(selectedIndex, dir)}
          onSave={saveChanges}
          onDelete={() => handleDeleteFeature(selectedIndex)}
          onClose={() => setSelectedKey(null)}
        />
      )}

      {selectedTask && (
        <TaskPreviewDrawer
          projectId={projectId}
          task={selectedTask}
          featureTitle={selectedTaskFeatureTitle}
          onClose={() => setSelectedTaskKey(null)}
        />
      )}
    </div>
  );
}

