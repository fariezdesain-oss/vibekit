"use client";

import { AlertCircle, ArrowDown, ArrowUp, Plus, Save, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  generateUniqueKey,
  parseBoundaryLines,
  slugifyFeatureKey,
  validateFeatureForm,
} from "@/core/structure-validator";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import { FeatureBoundariesFields } from "./FeatureBoundariesFields";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import {
  MAX_SUB_FEATURES_PER_FEATURE,
  type FeaturePriority,
} from "@/lib/schemas/structure";

interface FeatureEditDrawerProps {
  feature: FeatureTreeNode;
  index: number;
  totalFeatures: number;
  deleteBlockedReason?: string | null;
  busy?: boolean;
  dirty?: boolean;
  onChange: (updated: FeatureTreeNode) => void;
  onMove: (direction: -1 | 1) => void;
  onSave?: () => Promise<boolean> | void;
  onDelete: () => Promise<string | null> | void;
  onClose: () => void;
}

export function FeatureEditDrawer({
  feature,
  index,
  totalFeatures,
  deleteBlockedReason = null,
  busy = false,
  dirty = false,
  onChange,
  onMove,
  onSave,
  onDelete,
  onClose,
}: FeatureEditDrawerProps) {
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const deletingRef = useRef(deleting);

  useEffect(() => {
    onCloseRef.current = onClose;
    deletingRef.current = deleting;
  });

  const [boundariesDraft, setBoundariesDraft] = useState(() => ({
    key: feature.key,
    constraintsText: (feature.constraints ?? []).join("\n"),
    nonGoalsText: (feature.non_goals ?? []).join("\n"),
  }));
  const activeBoundaries =
    boundariesDraft.key === feature.key
      ? boundariesDraft
      : {
          key: feature.key,
          constraintsText: (feature.constraints ?? []).join("\n"),
          nonGoalsText: (feature.non_goals ?? []).join("\n"),
        };

  const validation = validateFeatureForm(
    {
      title: feature.title,
      description: feature.description,
      phase: feature.phase,
      priority: feature.priority,
      sub_features: feature.sub_features,
    },
    { requireDescription: false },
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const rafId = window.requestAnimationFrame(() => {
      const el = dialogRef.current;
      if (!el) return;
      const focusables = getDialogFocusableElements(el);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        el.focus();
      }
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape" && !deletingRef.current) {
        onCloseRef.current();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      prevFocus?.focus();
    };
  }, []);

  function updateSub(
    subIndex: number,
    patch: Partial<{ key: string; title: string; description: string }>,
  ) {
    const nextSubs = feature.sub_features.map((sub, i) =>
      i === subIndex ? { ...sub, ...patch } : sub,
    );
    onChange({ ...feature, sub_features: nextSubs });
  }

  function addSubFeature() {
    if (feature.sub_features.length >= MAX_SUB_FEATURES_PER_FEATURE) return;
    const usedKeys = new Set([
      feature.key,
      ...feature.sub_features.map((sub) => sub.key),
    ]);
    const nextKey = generateUniqueKey(
      `${feature.key}-sub`,
      usedKeys,
      `${feature.key}-sub`,
    );
    onChange({
      ...feature,
      sub_features: [
        ...feature.sub_features,
        {
          key: nextKey,
          title: "",
          description: "",
        },
      ],
    });
  }

  function removeSubFeature(subIndex: number) {
    if (feature.sub_features.length <= 1) return;
    onChange({
      ...feature,
      sub_features: feature.sub_features.filter((_, i) => i !== subIndex),
    });
  }

  async function handleDelete() {
    if (deleteBlockedReason) {
      setDeleteError(deleteBlockedReason);
      return;
    }
    setDeleteError(null);
    setDeleting(true);
    try {
      const result = await onDelete();
      if (typeof result === "string" && result.length > 0) {
        setDeleteError(result);
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting && !busy) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
    >
      <aside
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Edit fitur"
        className="h-full w-full max-w-md border-l border-border bg-surface shadow-2xl flex flex-col"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-3.5 py-2.5 sm:px-5 sm:py-4">
          <div>
            <h2 className="text-sm sm:text-base font-semibold">Edit Fitur</h2>
            <p className="font-mono text-[11px] sm:text-xs text-muted">{feature.key}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting || busy}
            aria-label="Tutup panel edit"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-8 sm:min-w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-elevated disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3.5 sm:space-y-5">
        <div>
          <label
            htmlFor="edit-feature-title"
            className="mb-1.5 block text-xs font-medium text-muted"
          >
            Judul Fitur <span className="text-danger">*</span>
          </label>
          <Input
            id="edit-feature-title"
            value={feature.title}
            maxLength={60}
            aria-invalid={Boolean(validation.errors.title)}
            onChange={(e) => onChange({ ...feature, title: e.target.value })}
          />
          {validation.errors.title && (
            <p className="mt-1.5 flex items-center gap-1 text-xs text-danger" role="alert">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{validation.errors.title}</span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="edit-feature-description"
            className="mb-1.5 block text-xs font-medium text-muted"
          >
            Deskripsi
          </label>
          <Textarea
            id="edit-feature-description"
            value={feature.description}
            maxLength={300}
            className="min-h-[76px]"
            aria-invalid={Boolean(validation.errors.description)}
            onChange={(e) =>
              onChange({ ...feature, description: e.target.value })
            }
          />
          {validation.errors.description && (
            <p className="mt-1.5 flex items-center gap-1 text-xs text-danger" role="alert">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{validation.errors.description}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="edit-feature-phase"
              className="mb-1.5 block text-xs font-medium text-muted"
            >
              Fase
            </label>
            <select
              id="edit-feature-phase"
              value={feature.phase}
              onChange={(e) =>
                onChange({ ...feature, phase: Number(e.target.value) })
              }
              className="h-10 w-full rounded-[12px] border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-accent"
            >
              <option value={1}>Fase 1 (Fondasi)</option>
              <option value={2}>Fase 2 (Inti)</option>
              <option value={3}>Fase 3 (Nilai Tambah)</option>
              <option value={4}>Fase 4 (Polesan)</option>
              <option value={5}>Fase 5 (Ekspansi)</option>
              <option value={6}>Fase 6 (Skala Lanjut)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-feature-priority"
              className="mb-1.5 block text-xs font-medium text-muted"
            >
              Prioritas
            </label>
            <select
              id="edit-feature-priority"
              value={feature.priority}
              onChange={(e) =>
                onChange({
                  ...feature,
                  priority: e.target.value as FeaturePriority,
                })
              }
              className="h-10 w-full rounded-[12px] border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-accent"
            >
              <option value="high">Utama</option>
              <option value="medium">Penting</option>
              <option value="low">Opsional</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={index === 0 || busy || deleting}
              onClick={() => onMove(-1)}
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              Naik
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={index === totalFeatures - 1 || busy || deleting}
              onClick={() => onMove(1)}
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              Turun
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={Boolean(deleteBlockedReason) || busy || deleting}
              onClick={handleDelete}
              className="ml-auto min-h-[44px] sm:min-h-8"
              title={deleteBlockedReason ?? "Hapus fitur ini dari struktur"}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {deleting ? "Menghapus..." : "Hapus Fitur"}
            </Button>
          </div>

          {(deleteError || deleteBlockedReason) && (
            <p className="flex items-start gap-1.5 text-[11px] text-muted">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-warning" aria-hidden="true" />
              <span>{deleteError ?? deleteBlockedReason}</span>
            </p>
          )}
        </div>

        <div className="border-t border-border pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Sub-Fitur ({feature.sub_features.length}/{MAX_SUB_FEATURES_PER_FEATURE})
            </h3>
            <Button
              variant="secondary"
              size="sm"
              disabled={
                feature.sub_features.length >= MAX_SUB_FEATURES_PER_FEATURE
              }
              onClick={addSubFeature}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Tambah
            </Button>
          </div>

          <div className="space-y-3">
            {feature.sub_features.map((sub, subIdx) => {
              const subError = validation.errors.sub_features?.[subIdx];
              return (
                <div
                  key={sub.key}
                  className="rounded-[10px] border border-border bg-background p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <Input
                      value={sub.title}
                      maxLength={60}
                      placeholder="Judul sub-fitur (wajib)"
                      aria-label={`Judul sub-fitur ${subIdx + 1}`}
                      aria-invalid={Boolean(subError)}
                      onChange={(e) => {
                        const title = e.target.value;
                        updateSub(subIdx, {
                          title,
                          key:
                            sub.key || slugifyFeatureKey(title) || `sub-${subIdx}`,
                        });
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={feature.sub_features.length <= 1}
                      aria-label="Hapus sub-fitur"
                      onClick={() => removeSubFeature(subIdx)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                    </Button>
                  </div>
                  {subError && (
                    <p className="flex items-center gap-1 text-xs text-danger" role="alert">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{subError}</span>
                    </p>
                  )}
                  <Input
                    value={sub.description}
                    maxLength={300}
                    aria-label={`Deskripsi singkat sub-fitur ${subIdx + 1}`}
                    placeholder="Deskripsi singkat (opsional)"
                    onChange={(e) =>
                      updateSub(subIdx, { description: e.target.value })
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>

        <FeatureBoundariesFields
          idPrefix={`edit-feature-${feature.key}`}
          constraintsValue={activeBoundaries.constraintsText}
          nonGoalsValue={activeBoundaries.nonGoalsText}
          onConstraintsChange={(next) => {
            setBoundariesDraft({
              ...activeBoundaries,
              key: feature.key,
              constraintsText: next,
            });
            onChange({
              ...feature,
              constraints: parseBoundaryLines(next),
            });
          }}
          onNonGoalsChange={(next) => {
            setBoundariesDraft({
              ...activeBoundaries,
              key: feature.key,
              nonGoalsText: next,
            });
            onChange({
              ...feature,
              non_goals: parseBoundaryLines(next),
            });
          }}
          disabled={busy || deleting}
        />
      </div>

      {onSave && (
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-surface px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:py-3">
          <Button
            variant="primary"
            size="sm"
            className="min-h-[44px] sm:min-h-8"
            disabled={!dirty || !validation.valid || busy || deleting}
            onClick={() => void onSave()}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </div>
      )}
      </aside>
    </div>
  );
}

