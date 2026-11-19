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
      <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={backHref}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>VibeKit</span>
          </Link>
          <span className="text-border" aria-hidden="true">
            |
          </span>
          <Link
            href="/designkit"
            className="inline-flex items-center gap-2 font-semibold text-sm text-foreground"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] bg-accent/15 text-accent">
              <Palette className="h-4 w-4" />
            </span>
            <span>DesignKit</span>
          </Link>
          {projectTitle && (
            <>
              <span className="text-border" aria-hidden="true">
                /
              </span>
              <span className="truncate max-w-[180px] sm:max-w-[260px] text-sm font-medium text-muted">
                {projectTitle}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={connectHref}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <Plug className="h-3.5 w-3.5 text-accent" />
            <span className="hidden sm:inline">Koneksi DesignKit</span>
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

