import type { Edge, Node } from "@xyflow/react";
import type { KanbanTaskItem } from "@/components/kanban/TaskCard";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";

export interface FeatureTaskSummary {
  total: number;
  done: number;
  inProgress: number;
  failed: number;
}

export interface RootNodeData extends Record<string, unknown> {
  title: string;
  stageLabel: string;
}

export interface FeatureNodeData extends Record<string, unknown> {
  feature: FeatureTreeNode;
  selected: boolean;
  taskSummary?: FeatureTaskSummary;
  onSelect: (featureKey: string) => void;
}

export interface SubFeaturePanelData extends Record<string, unknown> {
  feature: FeatureTreeNode;
  hasRightEdge?: boolean;
  onSelect: (featureKey: string) => void;
}

export interface TaskPanelData extends Record<string, unknown> {
  projectId: string;
  featureTitle: string;
  tasks: KanbanTaskItem[];
  selectedTaskKey: string | null;
  onSelectTask: (taskKey: string) => void;
}

function summarizeTasks(items: readonly KanbanTaskItem[]): FeatureTaskSummary {
  let done = 0;
  let inProgress = 0;
  let failed = 0;
  for (const item of items) {
    if (item.status === "done") done += 1;
    else if (item.status === "in_progress") inProgress += 1;
    else if (item.status === "failed") failed += 1;
  }
  return {
    total: items.length,
    done,
    inProgress,
    failed,
  };
}

export function buildMindMapGraph(
  projectTitle: string,
  features: FeatureTreeNode[],
  options?: {
    projectId?: string;
    selectedFeatureKey?: string | null;
    onSelectFeature?: (featureKey: string) => void;
    tasks?: KanbanTaskItem[];
    showTasks?: boolean;
    selectedTaskKey?: string | null;
    onSelectTask?: (taskKey: string) => void;
  },
): { nodes: Node[]; edges: Edge[] } {
  const onSelect = options?.onSelectFeature ?? (() => {});
  const onSelectTask = options?.onSelectTask ?? (() => {});
  const selectedKey = options?.selectedFeatureKey ?? null;
  const selectedTaskKey = options?.selectedTaskKey ?? null;
  const projectId = options?.projectId ?? "";
  const allTasks = options?.tasks ?? [];
  const showTasks = options?.showTasks ?? true;

  const tasksByFeature = new Map<string, KanbanTaskItem[]>();
  for (const task of allTasks) {
    const list = tasksByFeature.get(task.featureKey);
    if (list) list.push(task);
    else tasksByFeature.set(task.featureKey, [task]);
  }

  const verticalSpacing = 175;
  const totalHeight = Math.max(features.length - 1, 0) * verticalSpacing;
  const rootY = totalHeight / 2;

  const nodes: Node[] = [
    {
      id: "root",
      type: "rootNode",
      position: { x: 40, y: rootY },
      data: {
        title: projectTitle,
        stageLabel: "Perencanaan",
      } satisfies RootNodeData,
      draggable: false,
    },
  ];

  const edges: Edge[] = [];

  features.forEach((feature, index) => {
    const y = index * verticalSpacing;
    const featureNodeId = `feature:${feature.key}`;
    const subPanelId = `subpanel:${feature.key}`;
    const featureTasks = tasksByFeature.get(feature.key) ?? [];
    const taskSummary =
      featureTasks.length > 0 ? summarizeTasks(featureTasks) : undefined;
    const shouldRenderTaskPanel = showTasks && featureTasks.length > 0;

    nodes.push({
      id: featureNodeId,
      type: "featureNode",
      position: { x: 360, y },
      data: {
        feature,
        selected: selectedKey === feature.key,
        taskSummary,
        onSelect,
      } satisfies FeatureNodeData,
      draggable: false,
    });

    nodes.push({
      id: subPanelId,
      type: "subFeaturePanel",
      position: { x: 700, y: y - 16 },
      data: {
        feature,
        hasRightEdge: shouldRenderTaskPanel,
        onSelect,
      } satisfies SubFeaturePanelData,
      draggable: false,
    });

    edges.push({
      id: `edge:root->${feature.key}`,
      source: "root",
      target: featureNodeId,
      type: "smoothstep",
      style: { stroke: "var(--vk-text-muted)", strokeWidth: 2 },
    });

    edges.push({
      id: `edge:${feature.key}->subpanel`,
      source: featureNodeId,
      target: subPanelId,
      type: "smoothstep",
      style: { stroke: "var(--vk-text-muted)", strokeWidth: 2 },
    });

    if (shouldRenderTaskPanel) {
      const taskPanelId = `taskpanel:${feature.key}`;
      nodes.push({
        id: taskPanelId,
        type: "taskPanel",
        position: { x: 1040, y: y - 16 },
        data: {
          projectId,
          featureTitle: feature.title,
          tasks: featureTasks,
          selectedTaskKey,
          onSelectTask,
        } satisfies TaskPanelData,
        draggable: false,
      });

      edges.push({
        id: `edge:${feature.key}->taskpanel`,
        source: subPanelId,
        target: taskPanelId,
        type: "smoothstep",
        style: { stroke: "var(--vk-text-muted)", strokeWidth: 2 },
      });
    }
  });

  return { nodes, edges };
}
