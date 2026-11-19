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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">DESIGN.md</h2>
          <p className="text-xs text-muted">
            Sumber kebenaran token, aturan visual, daftar halaman, dan catatan
            agent untuk implementasi di VibeKit.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`/api/designkit/projects/${projectId}/design.md`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <Download className="h-3.5 w-3.5" />
            Unduh DESIGN.md
          </a>
          <a
            href={`/api/designkit/projects/${projectId}/export.zip`}
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            <FileArchive className="h-3.5 w-3.5" />
            Export ZIP Offline
          </a>
        </div>
      </div>

      <Card className="p-6">
        <article className="space-y-3 text-sm leading-relaxed text-foreground [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_pre]:overflow-x-auto [&_pre]:rounded-[10px] [&_pre]:bg-background [&_pre]:p-3 [&_code]:font-mono [&_code]:text-xs [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-border [&_th]:px-3 [&_th]:py-1.5 [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-1.5">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
        </article>
      </Card>
    </div>
  );
}

