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
      <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo href="/app" />
          {projectTitle && (
            <>
              <span className="text-border" aria-hidden="true">
                /
              </span>
              <span className="truncate max-w-[180px] sm:max-w-[240px] text-sm font-medium text-foreground">
                {projectTitle}
              </span>
            </>
          )}
        </div>

        <div className="order-3 w-full md:order-2 md:w-auto flex justify-center">
          <ProjectStepper
            projectId={projectId}
            stage={stage}
            activeStep={activeStep}
          />
        </div>

        <div className="order-2 md:order-3 flex items-center gap-2">
          <Link
            href={projectId ? `/app/connect?projectId=${projectId}` : "/app/connect"}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <Plug className="h-3.5 w-3.5 text-accent" />
            <span className="hidden sm:inline">Koneksi Agent</span>
          </Link>
          <ThemeToggle />
          <Link
            href="/app/settings"
            aria-label="Pengaturan akun"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <Settings className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </header>
  );
}

