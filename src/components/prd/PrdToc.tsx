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
    <nav aria-label="Daftar isi PRD" className="space-y-1.5 md:space-y-1">
      <p className="px-0.5 pb-0.5 md:px-2 md:pb-2 text-[10px] md:text-xs font-semibold uppercase tracking-wider text-muted">
        PRD - Dokumen Spesifikasi
      </p>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:block md:space-y-1">
        {PRD_SECTION_ORDER.map((section) => {
          const isActive = activeSection === section;
          const isDone = doneSections.has(section);
          return (
            <div key={section} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(section)}
                className={cn(
                  "flex items-center justify-between gap-1.5 md:gap-2 rounded-full md:rounded-[10px] border md:border-0 px-2.5 py-1 text-left text-[11px] md:w-full md:px-3 md:py-2 md:text-sm transition-colors cursor-pointer",
                  isActive
                    ? "border-accent/40 bg-accent/15 text-accent font-medium"
                    : "border-border md:border-transparent text-muted hover:text-foreground hover:bg-surface-elevated",
                )}
              >
                <span className="truncate">{PRD_SECTION_LABELS[section]}</span>
                {isDone ? (
                  <CheckCircle2 className="h-3 w-3 md:h-3.5 md:w-3.5 shrink-0 text-success" />
                ) : (
                  <Circle className="h-3 w-3 md:h-3.5 md:w-3.5 shrink-0 text-muted/40" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

