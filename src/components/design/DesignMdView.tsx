"use client";

import { Download, FileArchive } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface DesignMdViewProps {
  projectId: string;
  markdown: string;
}

export function DesignMdView({ projectId, markdown }: DesignMdViewProps) {
  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-foreground">DESIGN.md</h2>
          <p className="text-[11px] sm:text-xs text-muted">
            Sumber kebenaran token, aturan visual, daftar halaman, dan catatan
            agent untuk implementasi di VibeKit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <a
            href={`/api/designkit/projects/${projectId}/design.md`}
            download="DESIGN.md"
            className={buttonVariants({ variant: "secondary", size: "compact" })}
          >
            <Download className="h-3 w-3" />
            Unduh DESIGN.md
          </a>
          <a
            href={`/api/designkit/projects/${projectId}/export.zip`}
            download
            className={buttonVariants({ variant: "primary", size: "compact" })}
          >
            <FileArchive className="h-3 w-3" />
            Export ZIP Offline
          </a>
        </div>
      </div>

      <Card className="p-3.5 sm:p-6">
        <article className="space-y-2.5 sm:space-y-3 text-[13px] sm:text-sm leading-relaxed text-foreground [&_h1]:text-base sm:[&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-sm sm:[&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-3 sm:[&_h2]:mt-4 [&_ul]:list-disc [&_ul]:pl-4 sm:[&_ul]:pl-5 [&_pre]:overflow-x-auto [&_pre]:rounded-[8px] sm:[&_pre]:rounded-[10px] [&_pre]:bg-background [&_pre]:p-2.5 sm:[&_pre]:p-3 [&_code]:font-mono [&_code]:text-[11px] sm:[&_code]:text-xs [&_table]:block [&_table]:overflow-x-auto sm:[&_table]:table [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-border [&_th]:px-2 sm:[&_th]:px-3 [&_th]:py-1 sm:[&_th]:py-1.5 [&_td]:border [&_td]:border-border [&_td]:px-2 sm:[&_td]:px-3 [&_td]:py-1 sm:[&_td]:py-1.5">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
        </article>
      </Card>
    </div>
  );
}

