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
  expanded?: boolean;
  onToggleExpand?: (featureKey: string) => void;
  onSelect: (featureKey: string) => void;
}

export interface TaskPanelData extends Record<string, unknown> {
  projectId: string;
  featureKey: string;
  featureTitle: string;
  tasks: KanbanTaskItem[];
  selectedTaskKey: string | null;
  expanded?: boolean;
  onToggleExpand?: (featureKey: string) => void;
  onSelectTask: (taskKey: string) => void;
}

const MIN_ROW_HEIGHT = 145;
const ROW_GAP = 36;
const PANEL_HEADER_PADDING_PX = 56;
const PANEL_ITEM_HEIGHT_PX = 34;
const PANEL_ITEM_GAP_PX = 6;
const PANEL_TOGGLE_HEIGHT_PX = 28;

/**
 * Estimates the rendered height of SubFeaturePanel / TaskPanel so consecutive
 * feature rows never collide when collapsed or expanded via "Lihat semua".
 */
function estimateListPanelHeight(totalItems: number, expanded: boolean): number {
  const visibleCount = expanded ? totalItems : Math.min(totalItems, 3);
  const itemsHeight =
    Math.max(visibleCount, 1) * PANEL_ITEM_HEIGHT_PX +
    Math.max(visibleCount - 1, 0) * PANEL_ITEM_GAP_PX;
  const toggleHeight = totalItems > 3 ? PANEL_TOGGLE_HEIGHT_PX : 0;
  return PANEL_HEADER_PADDING_PX + itemsHeight + toggleHeight;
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
    expandedSubKeys?: Set<string>;
    onToggleSubPanel?: (featureKey: string) => void;
    expandedTaskKeys?: Set<string>;
    onToggleTaskPanel?: (featureKey: string) => void;
  },
): { nodes: Node[]; edges: Edge[] } {
  const onSelect = options?.onSelectFeature ?? (() => {});
  const onSelectTask = options?.onSelectTask ?? (() => {});
  const selectedKey = options?.selectedFeatureKey ?? null;
  const selectedTaskKey = options?.selectedTaskKey ?? null;
  const projectId = options?.projectId ?? "";
  const allTasks = options?.tasks ?? [];
  const showTasks = options?.showTasks ?? true;
  const expandedSubKeys = options?.expandedSubKeys;
  const expandedTaskKeys = options?.expandedTaskKeys;

  const tasksByFeature = new Map<string, KanbanTaskItem[]>();
  for (const task of allTasks) {
    const list = tasksByFeature.get(task.featureKey);
    if (list) list.push(task);
    else tasksByFeature.set(task.featureKey, [task]);
  }

  let cursorY = 0;
  const rowPositions: Array<{ panelY: number; rowHeight: number }> = [];

  for (const feature of features) {
    const featureTasks = tasksByFeature.get(feature.key) ?? [];
    const shouldRenderTaskPanel = showTasks && featureTasks.length > 0;
    const subExpanded = expandedSubKeys?.has(feature.key) ?? false;
    const taskExpanded = expandedTaskKeys?.has(feature.key) ?? false;

    const subHeight = estimateListPanelHeight(
      feature.sub_features.length,
      subExpanded,
    );
    const taskHeight = shouldRenderTaskPanel
      ? estimateListPanelHeight(featureTasks.length, taskExpanded)
      : 0;
    const featureHeight = featureTasks.length > 0 ? 128 : 96;
    const rowHeight = Math.max(
      MIN_ROW_HEIGHT,
      featureHeight,
      subHeight,
      taskHeight,
    );

    rowPositions.push({ panelY: cursorY, rowHeight });
    cursorY += rowHeight + ROW_GAP;
  }

  const totalSpan =
    rowPositions.length > 0
      ? rowPositions[rowPositions.length - 1]!.panelY +
        rowPositions[rowPositions.length - 1]!.rowHeight
      : 0;
  const rootY = Math.max(0, totalSpan / 2 - 40);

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
    const { panelY } = rowPositions[index]!;
    const featureNodeId = `feature:${feature.key}`;
    const subPanelId = `subpanel:${feature.key}`;
    const featureTasks = tasksByFeature.get(feature.key) ?? [];
    const taskSummary =
      featureTasks.length > 0 ? summarizeTasks(featureTasks) : undefined;
    const shouldRenderTaskPanel = showTasks && featureTasks.length > 0;
    const subExpanded = expandedSubKeys?.has(feature.key) ?? false;
    const taskExpanded = expandedTaskKeys?.has(feature.key) ?? false;

    nodes.push({
      id: featureNodeId,
      type: "featureNode",
      position: { x: 360, y: panelY + 16 },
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
      position: { x: 700, y: panelY },
      data: {
        feature,
        hasRightEdge: shouldRenderTaskPanel,
        expanded: options?.onToggleSubPanel ? subExpanded : undefined,
        onToggleExpand: options?.onToggleSubPanel,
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
        position: { x: 1040, y: panelY },
        data: {
          projectId,
          featureKey: feature.key,
          featureTitle: feature.title,
          tasks: featureTasks,
          selectedTaskKey,
          expanded: options?.onToggleTaskPanel ? taskExpanded : undefined,
          onToggleExpand: options?.onToggleTaskPanel,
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
