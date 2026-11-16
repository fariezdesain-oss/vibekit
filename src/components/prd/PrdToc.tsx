import { CheckCircle2, Circle } from "lucide-react";
import {
  PRD_SECTION_LABELS,
  PRD_SECTION_ORDER,
  type PrdSectionName,
} from "@/lib/schemas/prd";
import { cn } from "@/lib/utils";

interface PrdTocProps {
  activeSection: PrdSectionName;
  doneSections: Set<string>;
  onSelect: (section: PrdSectionName) => void;
}

export function PrdToc({
  activeSection,
  doneSections,
  onSelect,
}: PrdTocProps) {
  return (
    <nav aria-label="Daftar isi PRD" className="space-y-1">
      <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">
        PRD — Dokumen Spesifikasi
      </p>
      {PRD_SECTION_ORDER.map((section) => {
        const isActive = activeSection === section;
        const isDone = doneSections.has(section);
        return (
          <div key={section}>
            <button
              type="button"
              onClick={() => onSelect(section)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-sm transition-colors cursor-pointer",
                isActive
                  ? "bg-accent/15 text-accent font-medium"
                  : "text-muted hover:text-foreground hover:bg-surface-elevated",
              )}
            >
              <span className="truncate">{PRD_SECTION_LABELS[section]}</span>
              {isDone ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0 text-muted/40" />
              )}
            </button>
          </div>
        );
      })}
    </nav>
  );
}

