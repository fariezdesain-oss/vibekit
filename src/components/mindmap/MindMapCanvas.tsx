"use client";

import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowRight, CheckSquare, Plus, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import type { KanbanTaskItem } from "@/components/kanban/TaskCard";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button } from "@/components/ui/button";
import type { ProjectStage } from "@/core/state-machine";
import { findUncoveredFeatureKeys } from "@/core/sync-state";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import { deriveMapBannerState } from "@/lib/agent-progress";
import {
  reconcileFeaturesOnRefresh,
  reconcileTasksOnRefresh,
} from "@/lib/live-sync";
import { FeatureEditDrawer } from "./FeatureEditDrawer";
import { FeatureNode } from "./FeatureNode";
import { buildMindMapGraph } from "./layout";
import { RootNode } from "./RootNode";
import { SubFeaturePanel } from "./SubFeaturePanel";
import { TaskPanel } from "./TaskPanel";
import { TaskPreviewDrawer } from "./TaskPreviewDrawer";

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
  const [structureUpdatedSync, setStructureUpdatedSync] = useState(false);

  const { isDisconnected } = useProjectEvents(projectId, {
    initialStage: stage,
    onNewEvents: (data) => {
      if (
        data.events.some(
          (ev) => ev.type === "prd.updated" || ev.type === "tasks.created",
        )
      ) {
        setStructureUpdatedSync(false);
      }
      if (data.events.some((ev) => REFRESH_EVENT_TYPES.has(ev.type))) {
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

  const bannerState = deriveMapBannerState({
    featureCount: features.length,
    prdDoneCount,
    structureApproved,
    uncoveredFeatureCount: uncoveredFeatures.length,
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
  const selectedTask = selectedTaskKey
    ? (tasks.find((t) => t.key === selectedTaskKey) ?? null)
    : null;
  const selectedTaskFeatureTitle = selectedTask
    ? (features.find((f) => f.key === selectedTask.featureKey)?.title ??
      selectedTask.featureKey)
    : "";

  function addNewFeature() {
    const existingFeatureKeys = new Set(features.map((f) => f.key));
    const existingSubKeys = new Set(
      features.flatMap((f) => f.sub_features.map((s) => s.key)),
    );

    let counter = features.length + 1;
    let featureKey = `fitur-baru-${counter}`;
    while (existingFeatureKeys.has(featureKey) || existingSubKeys.has(featureKey)) {
      counter += 1;
      featureKey = `fitur-baru-${counter}`;
    }

    let subKey = `sub-${featureKey}`;
    let subCounter = 1;
    while (existingFeatureKeys.has(subKey) || existingSubKeys.has(subKey)) {
      subCounter += 1;
      subKey = `sub-${featureKey}-${subCounter}`;
    }

    const newFeature: FeatureTreeNode = {
      key: featureKey,
      title: `Fitur Baru ${counter}`,
      description: "Jelaskan fungsi utama fitur ini.",
      phase: 2,
      priority: "medium",
      sub_features: [
        {
          key: subKey,
          title: "Sub-fitur awal",
          description: "",
        },
      ],
    };
    setFeatures((prev) => [...prev, newFeature]);
    setSelectedTaskKey(null);
    setSelectedKey(newFeature.key);
    setDirty(true);
    setSaveMessage(null);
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

  function deleteFeatureAt(index: number) {
    setFeatures((prev) => prev.filter((_, i) => i !== index));
    setSelectedKey(null);
    setDirty(true);
    setSaveMessage(null);
  }

  async function saveChanges(): Promise<boolean> {
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      const res = await fetch(`/api/app/projects/${projectId}/structure`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: initialSummary ?? undefined,
          features,
        }),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setError(json.error?.message ?? "Gagal menyimpan perubahan struktur.");
        return false;
      }
      setDirty(false);
      setSaveMessage("Perubahan struktur tersimpan.");
      if (prdDoneCount > 0 || tasks.length > 0) {
        setStructureUpdatedSync(true);
      }
      router.refresh();
      return true;
    } catch {
      setError("Gagal terhubung ke server.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleGoToPrd() {
    setError(null);
    if (dirty) {
      const savedOk = await saveChanges();
      if (!savedOk) return;
    }
    if (!structureApproved) {
      setApprovingPrd(true);
      try {
        const res = await fetch(`/api/app/projects/${projectId}/approve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ gate: "structure" }),
        });
        if (!res.ok) {
          const json = (await res.json()) as { error?: { message: string } };
          setError(
            json.error?.message ?? "Gagal mengonfirmasi lanjut ke PRD.",
          );
          return;
        }
        setStructureApprovedLocal(true);
      } catch {
        setError("Gagal terhubung ke server.");
        return;
      } finally {
        setApprovingPrd(false);
      }
    }
    router.push(`/app/p/${projectId}/prd`);
    router.refresh();
  }

  if (features.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <WaitingAgentBanner
          projectId={projectId}
          status={bannerState.status}
          statusLabel={bannerState.statusLabel}
          title={bannerState.title}
          description={bannerState.description}
          isDisconnected={isDisconnected}
        />
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="border-b border-border bg-background/80 px-4 py-2.5">
        <WaitingAgentBanner
          projectId={projectId}
          status={bannerState.status}
          statusLabel={bannerState.statusLabel}
          title={bannerState.title}
          description={bannerState.description}
          compact={
            (!structureApproved || prdDoneCount > 0) &&
            uncoveredFeatures.length === 0 &&
            !structureUpdatedSync
          }
          showPrompt={
            (structureApproved && prdDoneCount === 0) ||
            uncoveredFeatures.length > 0 ||
            structureUpdatedSync
          }
          promptText={
            uncoveredFeatures.length > 0
              ? `Ada fitur tambahan (${uncoveredFeatures.join(", ")}) pada project ${projectId}. Panggil get_project_status dan get_structure, perbarui PRD yang terdampak, lalu tambahkan task baru dengan create_tasks (mode: append).`
              : structureUpdatedSync
                ? `Struktur fitur project ${projectId} diperbarui. Panggil get_project_status dan get_structure lalu perbarui PRD dan Task yang terdampak.`
                : structureApproved && prdDoneCount === 0
                  ? `lanjut (project ${projectId})`
                  : undefined
          }
          isDisconnected={isDisconnected}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/70 px-4 py-1.5">
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="xs" onClick={addNewFeature}>
            <Plus className="h-3 w-3" />
            Tambah Fitur
          </Button>
          {tasks.length > 0 && (
            <Button
              variant="secondary"
              size="xs"
              aria-pressed={showTasks}
              onClick={() => setShowTasks((prev) => !prev)}
            >
              <CheckSquare className="h-3 w-3 text-accent" />
              {showTasks ? "Sembunyikan Task" : "Tampilkan Task"} ({tasks.length})
            </Button>
          )}
          {dirty && (
            <Button
              variant="primary"
              size="xs"
              disabled={saving}
              onClick={saveChanges}
            >
              <Save className="h-3 w-3" />
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          )}
          {saveMessage && (
            <span className="text-xs text-success font-medium">
              {saveMessage}
            </span>
          )}
          {error && <span className="text-xs text-danger">{error}</span>}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="xs"
            disabled={approvingPrd}
            onClick={handleGoToPrd}
          >
            {approvingPrd ? "Memproses..." : "Lanjut ke PRD"}
            <ArrowRight className="h-3 w-3" />
          </Button>
        </div>
      </div>

      <div className="relative flex-1 min-h-[540px] w-full bg-background">
        <div className="absolute inset-0">
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            nodeTypes={NODE_TYPES}
            fitView
            fitViewOptions={{ padding: 0.2 }}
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
              className="!bg-surface !border-border !rounded-[10px] [&_button]:!bg-surface [&_button]:!border-border [&_button]:!text-foreground hover:[&_button]:!bg-surface-elevated"
            />
          </ReactFlow>
        </div>
      </div>

      {selectedFeature && selectedIndex >= 0 && (
        <FeatureEditDrawer
          feature={selectedFeature}
          index={selectedIndex}
          totalFeatures={features.length}
          onChange={(updated) => updateFeatureAt(selectedIndex, updated)}
          onMove={(dir) => moveFeature(selectedIndex, dir)}
          onDelete={() => deleteFeatureAt(selectedIndex)}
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

