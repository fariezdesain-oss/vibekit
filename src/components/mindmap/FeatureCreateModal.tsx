"use client";

import { AlertCircle, Plus, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trapDialogTabKey } from "@/design/focus-helpers";
import {
  buildNewFeatureNode,
  parseBoundaryLines,
  validateFeatureForm,
  type FeatureFormSubInput,
} from "@/core/structure-validator";
import { FeatureBoundariesFields } from "./FeatureBoundariesFields";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import {
  MAX_SUB_FEATURES_PER_FEATURE,
  type FeaturePriority,
} from "@/lib/schemas/structure";

interface FeatureCreateModalProps {
  existingFeatures: FeatureTreeNode[];
  onCreate: (feature: FeatureTreeNode) => Promise<string | null>;
  onClose: () => void;
}

export function FeatureCreateModal({
  existingFeatures,
  onCreate,
  onClose,
}: FeatureCreateModalProps) {
  const headingId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleInputId = useId();

  const hasPhase1 = existingFeatures.some((f) => f.phase === 1);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [phase, setPhase] = useState<number>(hasPhase1 ? 2 : 1);
  const [priority, setPriority] = useState<FeaturePriority>("medium");
  const [subFeatures, setSubFeatures] = useState<FeatureFormSubInput[]>([
    { title: "", description: "" },
  ]);
  const [constraintsText, setConstraintsText] = useState("");
  const [nonGoalsText, setNonGoalsText] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>(
    {},
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const validation = validateFeatureForm(
    {
      title,
      description,
      phase,
      priority,
      sub_features: subFeatures,
    },
    { requireDescription: true },
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const prevFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const el = document.getElementById(titleInputId);
    if (el instanceof HTMLInputElement) {
      el.focus();
    }
    return () => {
      prevFocused?.focus();
    };
  }, [titleInputId]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  function markTouched(field: string) {
    setTouchedFields((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }

  function addSubRow() {
    if (subFeatures.length >= MAX_SUB_FEATURES_PER_FEATURE) return;
    setSubFeatures((prev) => [...prev, { title: "", description: "" }]);
  }

  function updateSubRow(
    idx: number,
    patch: Partial<FeatureFormSubInput>,
  ) {
    setSubFeatures((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  }

  function removeSubRow(idx: number) {
    if (subFeatures.length <= 1) return;
    setSubFeatures((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setShowErrors(true);
    setSubmitError(null);

    if (!validation.valid) {
      return;
    }

    setSubmitting(true);
    try {
      const built = buildNewFeatureNode(
        {
          title,
          description,
          phase,
          priority,
          sub_features: subFeatures,
          constraints: parseBoundaryLines(constraintsText),
          non_goals: parseBoundaryLines(nonGoalsText),
        },
        existingFeatures,
      );
      const errMessage = await onCreate(built);
      if (errMessage) {
        setSubmitError(errMessage);
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  const titleError =
    (showErrors || touchedFields.title) && validation.errors.title
      ? validation.errors.title
      : null;
  const descError =
    (showErrors || touchedFields.description) && validation.errors.description
      ? validation.errors.description
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="w-full max-w-lg"
      >
        <Card className="flex w-full max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] sm:max-h-[min(90dvh,780px)] flex-col overflow-hidden rounded-t-[16px] rounded-b-none sm:rounded-[16px] p-0 sm:p-0">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 id={headingId} className="text-base font-semibold text-foreground">
              Tambah Fitur Baru
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Semua kolom bertanda wajib harus diisi sebelum fitur dapat ditambahkan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup form tambah fitur"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-9 sm:min-w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:text-foreground hover:bg-surface-elevated cursor-pointer focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-5 sm:py-4 space-y-4">
          <div>
            <label
              htmlFor={titleInputId}
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              Judul Fitur <span className="text-danger">*</span>
            </label>
            <Input
              id={titleInputId}
              value={title}
              maxLength={60}
              placeholder="Contoh: Manajemen Diskon & Voucher"
              aria-invalid={Boolean(titleError)}
              onBlur={() => markTouched("title")}
              onChange={(e) => setTitle(e.target.value)}
            />
            {titleError && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-danger" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{titleError}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="new-feature-description"
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              Deskripsi Fitur <span className="text-danger">*</span>
            </label>
            <Textarea
              id="new-feature-description"
              value={description}
              maxLength={300}
              className="min-h-[80px]"
              placeholder="Jelaskan fungsi utama fitur ini dan manfaatnya untuk pengguna..."
              aria-invalid={Boolean(descError)}
              onBlur={() => markTouched("description")}
              onChange={(e) => setDescription(e.target.value)}
            />
            {descError && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-danger" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{descError}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-feature-phase"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                Fase
              </label>
              <select
                id="new-feature-phase"
                value={phase}
                onChange={(e) => setPhase(Number(e.target.value))}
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
                htmlFor="new-feature-priority"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                Prioritas
              </label>
              <select
                id="new-feature-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as FeaturePriority)}
                className="h-10 w-full rounded-[12px] border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-accent"
              >
                <option value="high">Utama</option>
                <option value="medium">Penting</option>
                <option value="low">Opsional</option>
              </select>
            </div>
          </div>

          <div className="border-t border-border pt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Sub-Fitur Wajib ({subFeatures.length}/{MAX_SUB_FEATURES_PER_FEATURE}){" "}
                <span className="text-danger">*</span>
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={
                  subFeatures.length >= MAX_SUB_FEATURES_PER_FEATURE ||
                  submitting
                }
                onClick={addSubRow}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Sub-Fitur
              </Button>
            </div>

            <div className="space-y-2.5">
              {subFeatures.map((sub, idx) => {
                const subErr =
                  (showErrors || touchedFields[`sub_${idx}`]) &&
                  validation.errors.sub_features?.[idx]
                    ? validation.errors.sub_features[idx]
                    : null;

                return (
                  <div
                    key={idx}
                    className="rounded-[10px] border border-border bg-background p-3 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <label
                          htmlFor={`new-sub-title-${idx}`}
                          className="sr-only"
                        >
                          Judul Sub-Fitur {idx + 1}
                        </label>
                        <Input
                          id={`new-sub-title-${idx}`}
                          value={sub.title}
                          maxLength={60}
                          placeholder={`Judul sub-fitur ${idx + 1} (wajib)`}
                          aria-invalid={Boolean(subErr)}
                          onBlur={() => markTouched(`sub_${idx}`)}
                          onChange={(e) =>
                            updateSubRow(idx, { title: e.target.value })
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={subFeatures.length <= 1 || submitting}
                        aria-label={`Hapus sub-fitur ${idx + 1}`}
                        onClick={() => removeSubRow(idx)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                      </Button>
                    </div>
                    {subErr && (
                      <p className="flex items-center gap-1 text-xs text-danger" role="alert">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{subErr}</span>
                      </p>
                    )}
                    <div>
                      <label
                        htmlFor={`new-sub-desc-${idx}`}
                        className="sr-only"
                      >
                        Deskripsi singkat sub-fitur {idx + 1}
                      </label>
                      <Input
                        id={`new-sub-desc-${idx}`}
                        value={sub.description}
                        maxLength={300}
                        placeholder="Deskripsi singkat sub-fitur (opsional)"
                        onChange={(e) =>
                          updateSubRow(idx, { description: e.target.value })
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <FeatureBoundariesFields
            idPrefix="new-feature"
            constraintsValue={constraintsText}
            nonGoalsValue={nonGoalsText}
            onConstraintsChange={setConstraintsText}
            onNonGoalsChange={setNonGoalsText}
            disabled={submitting}
          />
          </div>

          <div className="shrink-0 space-y-2.5 border-t border-border bg-surface px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5">
            {submitError && (
              <div
                role="alert"
                className="rounded-[10px] border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {!validation.valid ? (
                <p className="text-[11px] text-muted">
                  Lengkapi judul, deskripsi, dan minimal 1 sub-fitur.
                </p>
              ) : (
                <p className="text-[11px] text-accent font-medium">
                  Siap ditambahkan dan disimpan ke struktur proyek.
                </p>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={submitting}
                  onClick={onClose}
                  className="min-h-[44px] sm:min-h-9"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!validation.valid || submitting}
                  className="min-h-[44px] sm:min-h-9"
                >
                  {submitting ? "Menyimpan..." : "Tambahkan Fitur"}
                </Button>
              </div>
            </div>
          </div>
        </form>
        </Card>
      </div>
    </div>
  );
}
