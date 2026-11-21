import { ArrowLeft, Palette, Plug } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";

interface DesignHeaderProps {
  projectId?: string;
  projectTitle?: string;
}

export function DesignHeader({ projectId, projectTitle }: DesignHeaderProps) {
  const backHref = projectId ? `/app/p/${projectId}/prd` : "/app";
  const connectHref = projectId
    ? `/designkit/connect?projectId=${projectId}`
    : "/designkit/connect";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex min-h-11 sm:min-h-14 max-w-7xl flex-nowrap items-center justify-between gap-1.5 sm:gap-3 px-2.5 py-1.5 sm:px-4 sm:py-2">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <Link
            href={backHref}
            className={buttonVariants({
              variant: "ghost",
              size: "compact",
              className: "px-1.5 sm:px-2 shrink-0",
            })}
          >
            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
            <span>VibeKit</span>
          </Link>
          <span className="text-border text-xs sm:text-sm shrink-0" aria-hidden="true">
            |
          </span>
          <Link
            href="/designkit"
            className="inline-flex items-center gap-1.5 sm:gap-2 font-semibold text-xs sm:text-sm text-foreground shrink-0"
          >
            <span className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-[6px] sm:rounded-[8px] bg-accent/15 text-accent">
              <Palette className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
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

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            href={connectHref}
            aria-label="Koneksi DesignKit"
            className={buttonVariants({ variant: "secondary", size: "compact" })}
          >
            <Plug className="h-3 w-3 text-accent" aria-hidden="true" />
            <span className="hidden sm:inline">Koneksi DesignKit</span>
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

