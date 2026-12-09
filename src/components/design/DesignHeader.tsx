import { ArrowLeft, Palette, Plug } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";

interface DesignHeaderProps {
  projectId?: string;
  projectTitle?: string;
}

export function DesignHeader({ projectId, projectTitle }: DesignHeaderProps) {
  const backHref = projectId ? `/app/p/${projectId}` : "/app";
  const connectHref = projectId
    ? `/designkit/connect?projectId=${projectId}`
    : "/designkit/connect";

  const hasMobileContext = Boolean(projectTitle || projectId);

  return (
    <>
      {hasMobileContext && (
        <div className="sticky top-0 z-30 md:hidden border-b border-border bg-background/95 backdrop-blur">
          <div className="flex min-h-12 items-center justify-between gap-2 px-3 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href={backHref}
                className={buttonVariants({
                  variant: "ghost",
                  size: "sm",
                  className: "h-9 rounded-[9px] px-2 text-xs shrink-0",
                })}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>VibeKit</span>
              </Link>
              <span className="text-border text-sm shrink-0" aria-hidden="true">
                /
              </span>
              <span
                title={projectTitle ?? "DesignKit"}
                className="truncate text-sm font-semibold text-foreground"
              >
                {projectTitle ?? "DesignKit"}
              </span>
            </div>
            <Link
              href="/designkit"
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "h-8 rounded-[8px] px-2 text-xs shrink-0",
              })}
            >
              <Palette className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Proyek</span>
            </Link>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 hidden md:block border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex min-h-14 sm:min-h-16 max-w-7xl flex-nowrap items-center justify-between gap-2 sm:gap-3 px-3 py-2 sm:px-5 sm:py-2.5">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            href={backHref}
            className={buttonVariants({
              variant: "ghost",
              size: "sm",
              className: "h-9 rounded-[9px] px-2 sm:px-2.5 text-xs sm:text-[13px] shrink-0",
            })}
          >
            <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>VibeKit</span>
          </Link>
          <span className="text-border text-sm shrink-0" aria-hidden="true">
            |
          </span>
          <Link
            href="/designkit"
            className="inline-flex items-center gap-2 font-semibold text-sm sm:text-[15px] text-foreground shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[8px] sm:rounded-[9px] bg-accent/15 text-accent">
              <Palette className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
            </span>
            <span>DesignKit</span>
          </Link>
          {projectTitle && (
            <>
              <span className="hidden sm:inline text-border" aria-hidden="true">
                /
              </span>
              <span className="hidden sm:inline truncate max-w-[260px] text-sm font-medium text-muted">
                {projectTitle}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={connectHref}
            aria-label="Koneksi DesignKit"
            className={buttonVariants({
              variant: "secondary",
              size: "sm",
              className: "h-9 rounded-[9px] px-2.5 sm:px-3 text-xs sm:text-[13px]",
            })}
          >
            <Plug className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" aria-hidden="true" />
            <span className="hidden sm:inline">Koneksi DesignKit</span>
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
    </>
  );
}

