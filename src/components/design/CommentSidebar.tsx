"use client";

import { Check, MessageSquare, RotateCcw, Send, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { SelectedElementPayload } from "@/components/design/PageFrame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { readApiErrorMessage } from "@/lib/http-client";

export interface DesignCommentViewItem {
  id: string;
  pageKey: string;
  pageTitle: string;
  vkId: string;
  tag: string;
  textSnippet: string;
  rect: { x: number; y: number; width: number; height: number };
  fromVersion: number;
  text: string;
  status: "open" | "resolved";
  resolutionNote: string | null;
}

interface CommentSidebarProps {
  projectId: string;
  comments: DesignCommentViewItem[];
  pendingTarget: { pageKey: string; element: SelectedElementPayload } | null;
  activeCommentId?: string | null;
  filter?: "open" | "resolved";
  onFilterChange?: (filter: "open" | "resolved") => void;
  onSelectComment?: (commentId: string) => void;
  onClearTarget: () => void;
  onChanged: () => void;
}

export function CommentSidebar({
  projectId,
  comments,
  pendingTarget,
  activeCommentId = null,
  filter: controlledFilter,
  onFilterChange,
  onSelectComment,
  onClearTarget,
  onChanged,
}: CommentSidebarProps) {
  const [localFilter, setLocalFilter] = useState<"open" | "resolved">("open");
  const filter = controlledFilter ?? localFilter;
  const setFilter = (next: "open" | "resolved") => {
    setLocalFilter(next);
    onFilterChange?.(next);
  };
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visible = comments.filter((c) => c.status === filter);

  async function submitComment() {
    if (!pendingTarget || draft.trim().length < 2) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/pages/${pendingTarget.pageKey}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vk_id: pendingTarget.element.vk_id,
            tag: pendingTarget.element.tag,
            text_snippet: pendingTarget.element.text.slice(0, 80),
            rect: pendingTarget.element.rect,
            text: draft.trim(),
          }),
        },
      );
      if (!res.ok) {
        setError(await readApiErrorMessage(res, "Gagal menambah komentar."));
        return;
      }
      setDraft("");
      onClearTarget();
      onChanged();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(c: DesignCommentViewItem) {
    setError(null);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/comments/${c.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: c.status === "open" ? "resolved" : "open",
          }),
        },
      );
      if (!res.ok) {
        setError(
          await readApiErrorMessage(res, "Gagal memperbarui status komentar."),
        );
        return;
      }
      onChanged();
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  async function removeComment(cid: string) {
    setError(null);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/comments/${cid}`,
        {
          method: "DELETE",
        },
      );
      if (!res.ok) {
        setError(await readApiErrorMessage(res, "Gagal menghapus komentar."));
        return;
      }
      onChanged();
    } catch {
      setError("Gagal terhubung ke server.");
    }
  }

  return (
    <aside className="flex w-full flex-col gap-3 rounded-[12px] border border-border bg-surface p-4 lg:w-80 lg:shrink-0 max-h-[75vh] overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <MessageSquare className="h-4 w-4 text-accent" />
          Komentar ({comments.filter((c) => c.status === "open").length})
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setFilter("open")}
            className={`inline-flex min-h-[44px] sm:min-h-0 items-center justify-center rounded px-2.5 py-0.5 text-xs ${
              filter === "open"
                ? "bg-accent/15 text-foreground font-medium"
                : "text-muted hover:text-foreground"
            }`}
          >
            Terbuka
          </button>
          <button
            type="button"
            onClick={() => setFilter("resolved")}
            className={`inline-flex min-h-[44px] sm:min-h-0 items-center justify-center rounded px-2.5 py-0.5 text-xs ${
              filter === "resolved"
                ? "bg-accent/15 text-foreground font-medium"
                : "text-muted hover:text-foreground"
            }`}
          >
            Selesai
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      {pendingTarget && (
        <div className="rounded-[10px] border border-accent/50 bg-accent/10 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-accent">
              {pendingTarget.pageKey} · &lt;{pendingTarget.element.tag}&gt; (
              {pendingTarget.element.vk_id})
            </span>
            <button
              type="button"
              onClick={onClearTarget}
              aria-label="Batal pilih elemen"
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-7 sm:min-w-7 items-center justify-center rounded text-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {pendingTarget.element.text && (
            <p className="truncate text-[11px] text-muted">
              &ldquo;{pendingTarget.element.text}&rdquo;
            </p>
          )}
          <Textarea
            rows={3}
            placeholder="Tulis komentar revisi untuk elemen ini..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
          />
          <Button
            size="sm"
            variant="primary"
            disabled={saving || draft.trim().length < 2}
            onClick={submitComment}
            className="w-full"
          >
            <Send className="h-3.5 w-3.5" />
            {saving ? "Mengirim..." : "Kirim Komentar"}
          </Button>
        </div>
      )}

      {visible.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">
          Belum ada komentar {filter === "open" ? "terbuka" : "selesai"}.
          Aktifkan mode <strong>Komentar</strong> lalu klik elemen di frame.
        </p>
      ) : (
        <div className="space-y-2">
          {visible.map((c) => {
            const isSelected = activeCommentId === c.id;
            return (
              <div
                key={c.id}
                className={`rounded-[10px] border p-3 space-y-1.5 text-xs transition-colors ${
                  isSelected
                    ? "border-accent bg-accent/10"
                    : "border-border bg-background"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectComment?.(c.id)}
                    className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center font-mono text-[10px] text-foreground underline decoration-accent/60 hover:text-accent text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded"
                  >
                    {c.pageKey} · {c.vkId}
                  </button>
                  <div className="flex items-center gap-1">
                    {isSelected && (
                      <Badge
                        variant="accent"
                        className="border-accent/60 bg-surface text-foreground"
                      >
                        Dipilih
                      </Badge>
                    )}
                    <Badge variant="neutral">dari v{c.fromVersion}</Badge>
                  </div>
                </div>
                {c.textSnippet && (
                  <p className="truncate text-[11px] text-muted">
                    &ldquo;{c.textSnippet}&rdquo;
                  </p>
                )}
                <p className="text-foreground leading-relaxed">{c.text}</p>
                {c.resolutionNote && (
                  <p className="rounded bg-surface p-1.5 text-[11px] text-success">
                    Catatan agent: {c.resolutionNote}
                  </p>
                )}
                <div className="flex items-center justify-end gap-1 pt-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="min-h-[44px] sm:min-h-8"
                    onClick={() => toggleStatus(c)}
                  >
                    {c.status === "open" ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" /> Selesaikan
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3 w-3" aria-hidden="true" /> Buka lagi
                      </>
                    )}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => removeComment(c.id)}
                    className="min-h-[44px] min-w-[44px] sm:min-h-9 sm:min-w-9 text-danger"
                    aria-label="Hapus komentar"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}

