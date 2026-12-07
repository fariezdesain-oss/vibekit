import Link from "next/link";
import type { ProjectStage } from "@/core/state-machine";
import { cn } from "@/lib/utils";

interface StepItem {
  id: "idea" | "questions" | "structure" | "prd" | "tasks";
  label: string;
  href?: string;
}

const STAGE_ORDER: Record<ProjectStage, number> = {
  idea: 0,
  questions: 1,
  structure: 2,
  prd: 3,
  tasks: 4,
  implementation: 4,
  done: 4,
};

const STEP_INDEX: Record<StepItem["id"], number> = {
  idea: 0,
  questions: 1,
  structure: 2,
  prd: 3,
  tasks: 4,
};

export function ProjectStepper({
  projectId,
  stage,
  activeStep,
}: {
  projectId?: string;
  stage: ProjectStage;
  activeStep: StepItem["id"];
}) {
  const unlockedRank = STAGE_ORDER[stage] ?? 0;

  const steps: StepItem[] = [
    { id: "idea", label: "Ide", href: "/app" },
    {
      id: "questions",
      label: "Pertanyaan",
      href: projectId ? `/app/p/${projectId}/questions` : undefined,
    },
    {
      id: "structure",
      label: "Struktur",
      href: projectId ? `/app/p/${projectId}/map` : undefined,
    },
    {
      id: "prd",
      label: "PRD",
      href: projectId ? `/app/p/${projectId}/prd` : undefined,
    },
    {
      id: "tasks",
      label: "Task",
      href: projectId ? `/app/p/${projectId}/tasks` : undefined,
    },
  ];

  return (
    <nav aria-label="Tahapan proyek" className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
      {steps.map((step, index) => {
        const isCurrent = step.id === activeStep;
        const isReached = STEP_INDEX[step.id] <= unlockedRank;
        const canNavigate =
          Boolean(step.href) && (isReached || isCurrent || step.id === "idea");

        return (
          <div key={step.id} className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {index > 0 && (
              <span className="h-px w-2 sm:w-3 xl:w-4 bg-border" aria-hidden="true" />
            )}
            {step.id === "tasks" && projectId && unlockedRank >= 3 && (
              <>
                <Link
                  href={`/designkit/p/${projectId}`}
                  title="Opsional: rancang tampilan UI di DesignKit sebelum atau sambil mengerjakan task"
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-accent/40 bg-accent/5 px-2 py-0.5 text-[10.5px] sm:text-[11px] font-medium text-accent hover:bg-accent/15 transition-colors"
                >
                  DesignKit
                  <span className="hidden xl:inline text-[9px] uppercase opacity-75">opsional</span>
                </Link>
                <span className="h-px w-2 sm:w-3 bg-border" aria-hidden="true" />
              </>
            )}
            {canNavigate && step.href ? (
              <Link
                href={step.href}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] sm:px-2.5 sm:py-1 sm:text-xs font-medium transition-colors",
                  isCurrent
                    ? "bg-accent/15 text-accent border border-accent/40"
                    : "text-foreground/80 hover:text-foreground hover:bg-surface-elevated",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    isCurrent ? "bg-accent" : "bg-muted",
                  )}
                />
                {step.label}
              </Link>
            ) : (
              <span
                title="Tahap ini belum tercapai"
                aria-disabled="true"
                className="inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] sm:px-2.5 sm:py-1 sm:text-xs text-muted/60 cursor-not-allowed"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-muted/40" />
                {step.label}
              </span>
            )}
          </div>
        );
      })}
    </nav>
  );
}

