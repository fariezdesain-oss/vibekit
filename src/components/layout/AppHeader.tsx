import Link from "next/link";
import { Plug, Settings, ShieldCheck } from "lucide-react";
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
  authBadgeLabel?: string;
  authBadgeTitle?: string;
}

export function AppHeader({
  projectId,
  projectTitle,
  stage = "idea",
  activeStep = "idea",
  authBadgeLabel,
  authBadgeTitle,
}: AppHeaderProps) {
  const hasMobileContext = Boolean(projectTitle || projectId);

  return (
    <>
      {hasMobileContext && (
        <>
          {(projectTitle || authBadgeLabel) && (
            <div className="sticky top-0 z-30 md:hidden border-b border-border bg-background/95 backdrop-blur">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {projectTitle && (
                    <span
                      title={projectTitle}
                      className="truncate text-sm font-semibold text-foreground"
                    >
                      {projectTitle}
                    </span>
                  )}
                  {authBadgeLabel && (
                    <span
                      title={
                        authBadgeTitle ??
                        "Kebijakan autentikasi otomatis: Better Auth aktif"
                      }
                      className="inline-flex items-center gap-1 rounded-[6px] border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[11px] font-medium text-foreground shrink-0"
                    >
                      <ShieldCheck
                        className="h-3.5 w-3.5 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 transform-gpu md:hidden border-t border-border bg-background/95 backdrop-blur px-3 py-1.5 overflow-x-auto no-scrollbar">
            <ProjectStepper
              projectId={projectId}
              stage={stage}
              activeStep={activeStep}
            />
          </div>
        </>
      )}

      <header className="sticky top-0 z-30 hidden md:block border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex min-h-14 sm:min-h-16 max-w-7xl flex-wrap lg:flex-nowrap items-center justify-between gap-x-2 gap-y-2 lg:gap-x-3 px-3 py-2 sm:px-4 sm:py-2.5">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink lg:max-w-[235px] xl:max-w-[330px] 2xl:max-w-[380px]">
          <BrandLogo href="/app" className="shrink-0" />
          {projectTitle && (
            <>
              <span className="text-border text-sm shrink-0" aria-hidden="true">
                /
              </span>
              <span
                title={projectTitle}
                className="truncate min-w-0 max-w-[130px] sm:max-w-[190px] lg:max-w-[100px] xl:max-w-[135px] 2xl:max-w-[180px] text-[13px] sm:text-sm font-medium text-foreground"
              >
                {projectTitle}
              </span>
              {authBadgeLabel && (
                <span
                  title={
                    authBadgeTitle ??
                    "Kebijakan autentikasi otomatis: Better Auth aktif"
                  }
                  className="hidden sm:inline-flex items-center gap-1 rounded-[6px] border border-accent/40 bg-accent/10 px-2 py-0.5 text-[11px] sm:text-xs font-medium text-foreground shrink-0"
                >
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span className="hidden xl:inline">{authBadgeLabel}</span>
                </span>
              )}
            </>
          )}
        </div>

        <div className="order-3 w-full border-t border-border/60 pt-2 lg:order-2 lg:w-auto lg:min-w-0 lg:flex-1 lg:border-t-0 lg:pt-0 flex items-center overflow-x-auto no-scrollbar">
          <ProjectStepper
            projectId={projectId}
            stage={stage}
            activeStep={activeStep}
          />
        </div>

        <div className="order-2 lg:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href={projectId ? `/app/connect?projectId=${projectId}` : "/app/connect"}
            aria-label="Koneksi Agent"
            className={buttonVariants({
              variant: "secondary",
              size: "sm",
              className: "h-9 rounded-[9px] px-2.5 sm:px-3 text-xs sm:text-[13px] whitespace-nowrap",
            })}
          >
            <Plug className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="hidden sm:inline">Koneksi Agent</span>
          </Link>
          <ThemeToggle />
          <Link
            href="/app/settings"
            aria-label="Pengaturan akun"
            className={buttonVariants({
              variant: "ghost",
              size: "icon",
              className: "h-9 w-9 rounded-[9px]",
            })}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
    </>
  );
}

