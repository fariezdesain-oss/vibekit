"use client";

import { History, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTimeId } from "@/lib/format-date";

export interface PrdRevisionItem {
  id: string;
  section: string;
  content: string;
  version: number;
  createdBy: "agent" | "user";
  createdAt: string;
}

interface PrdRevisionDrawerProps {
  sectionLabel: string;
  revisions: PrdRevisionItem[];
  onRestore: (content: string) => void;
  onClose: () => void;
}

export function PrdRevisionDrawer({
  sectionLabel,
  revisions,
  onRestore,
  onClose,
}: PrdRevisionDrawerProps) {
  return (
    <aside
      aria-label="Riwayat revisi PRD"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-border bg-surface shadow-2xl flex flex-col"
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-accent" />
          <div>
            <h2 className="text-sm font-semibold">Riwayat Revisi</h2>
            <p className="text-xs text-muted">{sectionLabel}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup riwayat"
          className="rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {revisions.length === 0 ? (
          <p className="text-sm text-muted text-center py-8">
            Belum ada revisi sebelumnya untuk bagian ini.
          </p>
        ) : (
          revisions.map((rev) => (
            <div
              key={rev.id}
              className="rounded-[12px] border border-border bg-background p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold">
                    v{rev.version}
                  </span>
                  <Badge variant={rev.createdBy === "user" ? "accent" : "neutral"}>
                    {rev.createdBy === "user" ? "User" : "Agent"}
                  </Badge>
                </div>
                <span className="text-[11px] text-muted">
                  {formatDateTimeId(rev.createdAt)}
                </span>
              </div>

              <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-[8px] bg-surface p-2.5 font-mono text-xs text-muted">
                {rev.content}
              </pre>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => onRestore(rev.content)}
              >
                Gunakan ke Editor
              </Button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

