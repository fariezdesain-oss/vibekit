"use client";

import { Send, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  QUICK_REVISION_CHIPS,
  submitAreaComment,
} from "@/design/comment-api";
import {
  describeSemanticAreaLabel,
  type SelectedElementPayload,
} from "@/design/inspector-helpers";
import { cn } from "@/lib/utils";

interface AreaCommentComposerProps {
  projectId: string;
  pendingTarget: { pageKey: string; element: SelectedElementPayload };
  draft?: string;
  onDraftChange?: (next: string) => void;
  onUpdateTargetElement?: (element: SelectedElementPayload) => void;
  onClearTarget: () => void;
  onSubmitted: () => void;
  titlePrefix?: string;
  className?: string;
}

export function AreaCommentComposer({
  projectId,
  pendingTarget,
  draft: controlledDraft,
  onDraftChange,
  onUpdateTargetElement,
  onClearTarget,
  onSubmitted,
  titlePrefix,
  className,
}: AreaCommentComposerProps) {
  const [localDraft, setLocalDraft] = useState("");
  const draft = controlledDraft ?? localDraft;
  const setDraft = (updater: string | ((prev: string) => string)) => {
    const next = typeof updater === "function" ? updater(draft) : updater;
    if (onDraftChange) {
      onDraftChange(next);
    } else {
      setLocalDraft(next);
    }
  };

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitComment() {
    if (saving || draft.trim().length < 2) return;
    setSaving(true);
    setError(null);
    const res = await submitAreaComment({
      projectId,
      pageKey: pendingTarget.pageKey,
      element: pendingTarget.element,
      text: draft,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setDraft("");
    onClearTarget();
    onSubmitted();
  }

  const areaTitle =
    pendingTarget.element.area_label ??
    describeSemanticAreaLabel(pendingTarget.element.tag);

  return (
    <div
      className={cn(
        "rounded-[9px] sm:rounded-[10px] border border-accent/50 bg-accent/10 p-2.5 sm:p-3 space-y-2 sm:space-y-2.5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 text-[11px] sm:text-xs">
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold text-foreground truncate">
            {titlePrefix ? `${titlePrefix}: ` : ""}
            {areaTitle}
          </p>
          <p className="font-mono text-[10px] sm:text-[11px] text-accent truncate">
            {pendingTarget.pageKey} · &lt;{pendingTarget.element.tag}&gt; (
            {pendingTarget.element.vk_id})
          </p>
        </div>
        <button
          type="button"
          onClick={onClearTarget}
          aria-label="Batal pilih area"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {pendingTarget.element.ancestors &&
        pendingTarget.element.ancestors.length > 1 &&
        onUpdateTargetElement && (
          <div className="space-y-1">
            <span className="block text-[10px] font-medium uppercase tracking-wide text-muted">
              Pilih Cakupan Area
            </span>
            <div className="flex flex-wrap gap-1">
              {pendingTarget.element.ancestors.map((anc) => {
                const active = anc.vk_id === pendingTarget.element.vk_id;
                return (
                  <button
                    key={anc.vk_id}
                    type="button"
                    onClick={() =>
                      onUpdateTargetElement({
                        ...pendingTarget.element,
                        vk_id: anc.vk_id,
                        tag: anc.tag,
                        area_label: anc.area_label,
                        text: anc.text,
                        rect: anc.rect,
                      })
                    }
                    className={`min-h-[26px] sm:min-h-0 rounded-full border px-2 py-0.5 text-[10px] transition-colors cursor-pointer ${
                      active
                        ? "border-accent bg-accent text-accent-foreground font-semibold"
                        : "border-border bg-surface text-foreground hover:border-accent/60"
                    }`}
                  >
                    {anc.area_label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {pendingTarget.element.text && (
        <p className="truncate text-[11px] text-muted">
          &ldquo;{pendingTarget.element.text}&rdquo;
        </p>
      )}

      <div className="flex flex-wrap gap-1">
        {QUICK_REVISION_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() =>
              setDraft((prev) =>
                prev.trim() ? `${prev.trim()}. ${chip}` : `${chip}: `,
              )
            }
            className="rounded border border-border bg-surface px-2 py-0.5 text-[10px] text-muted hover:text-foreground hover:border-accent/50 transition-colors cursor-pointer"
          >
            + {chip}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      <Textarea
        rows={3}
        aria-label="Komentar revisi untuk area terpilih"
        placeholder="Tulis komentar revisi untuk bagian UI ini ke agent..."
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={500}
      />
      <Button
        size="sm"
        variant="primary"
        disabled={saving || draft.trim().length < 2}
        onClick={submitComment}
        className="w-full min-h-[44px] sm:min-h-8"
      >
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
        {saving ? "Menyimpan..." : "Tambahkan ke antrean"}
      </Button>
    </div>
  );
}
