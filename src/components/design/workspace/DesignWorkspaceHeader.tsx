"use client";

import {
  BookOpen,
  CheckCircle2,
  FileArchive,
  ImagePlus,
  Layers,
  Palette,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { DeviceToggle } from "@/components/design/DeviceToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  buildDesignWorkspaceTabs,
  type DesignWorkspaceTab,
} from "@/design/canvas-flow";
import type { DeviceViewportKey } from "@/design/types";
import type { DesignPlatform, DesignProjectStatus } from "@/lib/schemas/design";

interface DesignWorkspaceHeaderProps {
  projectId: string;
  platform: DesignPlatform;
  effectivePlatformFilter: "all" | "web" | "mobile";
  status: DesignProjectStatus;
  tab: DesignWorkspaceTab;
  pageCount: number;
  viewport: DeviceViewportKey;
  busy: boolean;
  canEditSetup: boolean;
  canComplete: boolean;
  isCustomStyle: boolean;
  styleRefOpen: boolean;
  setupEditorOpen: boolean;
  patternEditorOpen: boolean;
  mediaEditorOpen?: boolean;
  templateEditorOpen?: boolean;
  onSelectTab: (tab: DesignWorkspaceTab) => void;
  onChangeViewport: (viewport: DeviceViewportKey) => void;
  onOpenStyleRef: (triggerEl: HTMLElement | null) => void;
  onToggleSetupEditor: () => void;
  onTogglePatternEditor: () => void;
  onToggleMediaEditor?: () => void;
  onToggleTemplateEditor?: () => void;
  onReopenDesign: (triggerEl: HTMLElement | null) => void;
  onCompleteDesign: () => void;
  onDeleteDesign: () => void;
}

export function DesignWorkspaceHeader({
  projectId,
  platform,
  effectivePlatformFilter,
  status,
  tab,
  pageCount,
  viewport,
  busy,
  canEditSetup,
  canComplete,
  isCustomStyle,
  styleRefOpen,
  setupEditorOpen,
  patternEditorOpen,
  mediaEditorOpen = false,
  templateEditorOpen = false,
  onSelectTab,
  onChangeViewport,
  onOpenStyleRef,
  onToggleSetupEditor,
  onTogglePatternEditor,
  onToggleMediaEditor,
  onToggleTemplateEditor,
  onReopenDesign,
  onCompleteDesign,
  onDeleteDesign,
}: DesignWorkspaceHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {buildDesignWorkspaceTabs(pageCount).map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTab(id)}
            className={`inline-flex shrink-0 h-7 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              tab === id
                ? "bg-accent/15 text-accent border border-accent/40"
                : "text-muted hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex w-full sm:w-auto flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 pb-0.5 sm:pb-0">
        {tab === "canvas" && (
          <DeviceToggle
            platform={
              effectivePlatformFilter === "mobile"
                ? "mobile"
                : effectivePlatformFilter === "web"
                  ? "web"
                  : platform
            }
            value={viewport}
            onChange={onChangeViewport}
          />
        )}

        <Button
          variant={styleRefOpen ? "primary" : "secondary"}
          size="compact"
          className="shrink-0"
          onClick={() =>
            onOpenStyleRef(
              typeof document !== "undefined"
                ? (document.activeElement as HTMLElement | null)
                : null,
            )
          }
        >
          <BookOpen className="h-3 w-3" aria-hidden="true" />
          Acuan gaya
        </Button>

        {canEditSetup ? (
          <Button
            variant={setupEditorOpen ? "primary" : "secondary"}
            size="compact"
            className="shrink-0"
            disabled={busy}
            onClick={onToggleSetupEditor}
          >
            <Palette className="h-3 w-3" aria-hidden="true" />
            Palet &amp; Gaya
          </Button>
        ) : (
          <Button
            variant={patternEditorOpen ? "primary" : "secondary"}
            size="compact"
            className="shrink-0"
            disabled={busy}
            onClick={onTogglePatternEditor}
          >
            <Palette className="h-3 w-3" aria-hidden="true" />
            {isCustomStyle ? "Palet & Tema" : "Palet & Pola"}
          </Button>
        )}

        {onToggleMediaEditor && (
          <Button
            variant={mediaEditorOpen ? "primary" : "secondary"}
            size="compact"
            className="shrink-0"
            disabled={busy}
            onClick={onToggleMediaEditor}
          >
            <ImagePlus className="h-3 w-3" aria-hidden="true" />
            Media
          </Button>
        )}

        {onToggleTemplateEditor && (
          <Button
            variant={templateEditorOpen ? "primary" : "secondary"}
            size="compact"
            className="shrink-0"
            disabled={busy}
            onClick={onToggleTemplateEditor}
          >
            <Layers className="h-3 w-3" aria-hidden="true" />
            Template
          </Button>
        )}

        <a
          href={`/api/designkit/projects/${projectId}/export.zip`}
          download
          className={buttonVariants({
            variant: "secondary",
            size: "compact",
            className: "shrink-0",
          })}
        >
          <FileArchive className="h-3 w-3" aria-hidden="true" />
          Export ZIP
        </a>

        {status === "done" && (
          <Button
            variant="secondary"
            size="compact"
            className="shrink-0"
            disabled={busy}
            onClick={(e) => onReopenDesign(e.currentTarget)}
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Lanjutkan revisi
          </Button>
        )}

        {status === "building" && (
          <Button
            variant="primary"
            size="compact"
            className="shrink-0"
            disabled={!canComplete || busy}
            onClick={onCompleteDesign}
            title={
              canComplete
                ? "Selesaikan desain"
                : "Semua halaman harus berstatus drafted/approved (bukan planned atau revising) dan 0 komentar terbuka"
            }
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Selesaikan desain
          </Button>
        )}

        <Button
          variant="danger"
          size="compact"
          className="shrink-0"
          disabled={busy}
          onClick={onDeleteDesign}
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          Hapus Desain
        </Button>
      </div>
    </div>
  );
}
