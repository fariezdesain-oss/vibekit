import type { Edge, Node } from "@xyflow/react";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";

export interface RootNodeData extends Record<string, unknown> {
  title: string;
  stageLabel: string;
}

export interface FeatureNodeData extends Record<string, unknown> {
  feature: FeatureTreeNode;
  selected: boolean;
  onSelect: (featureKey: string) => void;
}

export interface SubFeaturePanelData extends Record<string, unknown> {
  feature: FeatureTreeNode;
  onSelect: (featureKey: string) => void;
}

export function buildMindMapGraph(
  projectTitle: string,
  features: FeatureTreeNode[],
  options?: {
    selectedFeatureKey?: string | null;
    onSelectFeature?: (featureKey: string) => void;
  },
): { nodes: Node[]; edges: Edge[] } {
  const onSelect = options?.onSelectFeature ?? (() => {});
  const selectedKey = options?.selectedFeatureKey ?? null;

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

    nodes.push({
      id: featureNodeId,
      type: "featureNode",
      position: { x: 360, y },
      data: {
        feature,
        selected: selectedKey === feature.key,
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
  });

  return { nodes, edges };
}

