import Link from "next/link";
import { Plug, Settings } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ProjectStepper } from "@/components/layout/ProjectStepper";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";
import type { ProjectStage } from "@/core/state-machine";

interface AppHeaderProps {
  projectId?: string;
  projectTitle?: string;
  stage?: ProjectStage;
  activeStep?: "idea" | "questions" | "structure" | "prd" | "tasks";
}

export function AppHeader({
  projectId,
  projectTitle,
  stage = "idea",
  activeStep = "idea",
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex min-h-11 sm:min-h-14 max-w-7xl flex-wrap items-center justify-between gap-x-2 gap-y-1.5 sm:gap-3 px-2.5 py-1.5 sm:px-4 sm:py-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <BrandLogo href="/app" />
          {projectTitle && (
            <>
              <span className="text-border text-xs sm:text-sm" aria-hidden="true">
                /
              </span>
              <span className="truncate max-w-[120px] sm:max-w-[240px] text-xs sm:text-sm font-medium text-foreground">
                {projectTitle}
              </span>
            </>
          )}
        </div>

        <div className="order-3 w-full md:order-2 md:w-auto flex justify-start sm:justify-center overflow-x-auto no-scrollbar">
          <ProjectStepper
            projectId={projectId}
            stage={stage}
            activeStep={activeStep}
          />
        </div>

        <div className="order-2 md:order-3 flex items-center gap-1.5">
          <Link
            href={projectId ? `/app/connect?projectId=${projectId}` : "/app/connect"}
            className={buttonVariants({ variant: "secondary", size: "compact" })}
          >
            <Plug className="h-3 w-3 text-accent" />
            <span className="hidden sm:inline">Koneksi Agent</span>
          </Link>
          <ThemeToggle />
          <Link
            href="/app/settings"
            aria-label="Pengaturan akun"
            className={buttonVariants({ variant: "ghost", size: "icon-xs" })}
          >
            <Settings className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}

