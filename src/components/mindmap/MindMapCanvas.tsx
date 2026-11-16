"use client";

import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowRight, Plus, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ProjectStage } from "@/core/state-machine";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import { deriveMapBannerState } from "@/lib/agent-progress";
import { reconcileFeaturesOnRefresh } from "@/lib/live-sync";
import { FeatureEditDrawer } from "./FeatureEditDrawer";
import { FeatureNode } from "./FeatureNode";
import { buildMindMapGraph } from "./layout";
import { RootNode } from "./RootNode";
import { SubFeaturePanel } from "./SubFeaturePanel";

const NODE_TYPES: NodeTypes = {
  rootNode: RootNode,
  featureNode: FeatureNode,
  subFeaturePanel: SubFeaturePanel,
};

interface MindMapCanvasProps {
  projectId: string;
  projectTitle: string;
  stage: ProjectStage;
  initialSummary: string | null;
  initialFeatures: FeatureTreeNode[];
  prdDoneCount?: number;
}

export function MindMapCanvas({
  projectId,
  projectTitle,
  stage,
  initialSummary,
  initialFeatures,
  prdDoneCount = 0,
}: MindMapCanvasProps) {
  const router = useRouter();
  const [prevInitialFeatures, setPrevInitialFeatures] = useState(initialFeatures);
  const [features, setFeatures] = useState<FeatureTreeNode[]>(initialFeatures);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  if (initialFeatures !== prevInitialFeatures) {
    setPrevInitialFeatures(initialFeatures);
    setFeatures(reconcileFeaturesOnRefresh(features, initialFeatures, dirty));
  }
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { isDisconnected } = useProjectEvents(projectId, {
    initialStage: stage,
    onNewEvents: (data) => {
      if (data.events.some((ev) => ev.type === "structure.saved")) {
        router.refresh();
      }
      if (data.events.some((ev) => ev.type === "prd.updated")) {
        router.refresh();
      }
    },
  });

  const bannerState = deriveMapBannerState({
    featureCount: features.length,
    prdDoneCount,
  });

  const graph = useMemo(
    () =>
      buildMindMapGraph(projectTitle, features, {
        selectedFeatureKey: selectedKey,
        onSelectFeature: (key) => setSelectedKey(key),
      }),
    [projectTitle, features, selectedKey],
  );

  const selectedIndex = features.findIndex((f) => f.key === selectedKey);
  const selectedFeature = selectedIndex >= 0 ? features[selectedIndex] : null;

  function addNewFeature() {
    const uniqueSuffix = Date.now().toString(36).slice(-4);
    const newFeature: FeatureTreeNode = {
      key: `fitur-baru-${uniqueSuffix}`,
      title: "Fitur Baru",
      description: "Jelaskan fungsi utama fitur ini.",
      phase: 2,
      priority: "medium",
      sub_features: [
        {
          key: `sub-awal-${uniqueSuffix}`,
          title: "Sub-fitur awal",
          description: "",
        },
      ],
    };
    setFeatures((prev) => [...prev, newFeature]);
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

  async function saveChanges() {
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
        return;
      }
      setDirty(false);
      setSaveMessage("Perubahan struktur tersimpan.");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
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
          compact
          showPrompt={false}
          action={
            prdDoneCount > 0 ? (
              <Link
                href={`/app/p/${projectId}/prd`}
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                Lanjut ke PRD
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : undefined
          }
          isDisconnected={isDisconnected}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={addNewFeature}>
            <Plus className="h-3.5 w-3.5" />
            Tambah Fitur
          </Button>
          {dirty && (
            <Button
              variant="primary"
              size="sm"
              disabled={saving}
              onClick={saveChanges}
            >
              <Save className="h-3.5 w-3.5" />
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
          {stage !== "structure" ? (
            <Link
              href={`/app/p/${projectId}/prd`}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Lanjut ke PRD
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <span className="text-xs text-muted">
              Klik fitur untuk mengedit atau tunggu agent menulis PRD
            </span>
          )}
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
    </div>
  );
}

