"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { parseBoundaryLines } from "@/core/structure-validator";
import {
  getDialogFocusableElements,
  trapDialogTabKey,
} from "@/design/focus-helpers";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
} from "@/lib/http-client";
import type { FeaturePriority } from "@/lib/schemas/structure";
import {
  SYSTEM_FOUNDATION_FEATURE_KEY,
  SYSTEM_FOUNDATION_FEATURE_LABEL,
} from "@/lib/schemas/task";
import type { KanbanDesignPageOption } from "./TaskCard";

interface TaskCreateModalProps {
  features: Array<{ key: string; title: string }>;
  designPages?: KanbanDesignPageOption[];
  onCreated: () => void;
  onClose: () => void;
  projectId: string;
}

export function TaskCreateModal({
  features,
  designPages = [],
  onCreated,
  onClose,
  projectId,
}: TaskCreateModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [featureKey, setFeatureKey] = useState(
    features[0]?.key ?? SYSTEM_FOUNDATION_FEATURE_KEY,
  );
  const [phase, setPhase] = useState(1);
  const [priority, setPriority] = useState<FeaturePriority>("medium");
  const [designPageKey, setDesignPageKey] = useState("");
  const [criteria, setCriteria] = useState("Fitur berfungsi sesuai kebutuhan.");
  const [outOfScopeText, setOutOfScopeText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    submittingRef.current = submitting;
  }, [submitting]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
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

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Tab") {
        trapDialogTabKey(dialogRef.current, e);
        return;
      }
      if (e.key === "Escape" && !submittingRef.current) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      prevFocus?.focus();
    };
  }, [onClose]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/tasks`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            description,
            feature_key: featureKey,
            phase,
            priority,
            ...(designPageKey ? { design_page_key: designPageKey } : {}),
            acceptance_criteria: criteria
              .split("\n")
              .map((line) => line.trim())
              .filter((line) => line.length >= 5),
            out_of_scope: parseBoundaryLines(outOfScopeText, 5, 8, 200),
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menambah task."),
        );
        return;
      }
      onCreated();
      onClose();
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-create-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submittingRef.current) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center sm:p-4 focus:outline-none"
    >
      <Card className="flex w-full max-w-lg max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] sm:max-h-[min(90dvh,760px)] flex-col overflow-hidden rounded-t-[16px] rounded-b-none sm:rounded-[16px] p-0 sm:p-0">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 sm:py-4">
          <h2
            id="task-create-modal-title"
            className="text-base font-semibold text-foreground"
          >
            Tambah Task Manual
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup modal"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-9 sm:min-w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-5 sm:py-4 space-y-3.5">
            <div>
              <label
                htmlFor="manual-task-title"
                className="mb-1 block text-xs font-medium text-muted"
              >
                Judul Task (5-120 karakter)
              </label>
              <Input
                id="manual-task-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Tambah validasi form login"
                required
              />
            </div>

            <div>
              <label
                htmlFor="manual-task-description"
                className="mb-1 block text-xs font-medium text-muted"
              >
                Deskripsi (10-4000 karakter)
              </label>
              <Textarea
                id="manual-task-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan apa yang harus dibuat..."
                className="min-h-[84px]"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-2">
              <div className="col-span-2 sm:col-span-1">
                <label
                  htmlFor="manual-task-feature"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Fitur
                </label>
                <select
                  id="manual-task-feature"
                  value={featureKey}
                  onChange={(e) => setFeatureKey(e.target.value)}
                  className="min-h-[44px] sm:h-10 w-full rounded-[12px] border border-border bg-background px-2.5 text-xs text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <option value={SYSTEM_FOUNDATION_FEATURE_KEY}>
                    {SYSTEM_FOUNDATION_FEATURE_LABEL}
                  </option>
                  {features.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="manual-task-phase"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Fase
                </label>
                <select
                  id="manual-task-phase"
                  value={phase}
                  onChange={(e) => setPhase(Number(e.target.value))}
                  className="min-h-[44px] sm:h-10 w-full rounded-[12px] border border-border bg-background px-2.5 text-xs text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <option value={1}>Fase 1</option>
                  <option value={2}>Fase 2</option>
                  <option value={3}>Fase 3</option>
                  <option value={4}>Fase 4</option>
                  <option value={5}>Fase 5</option>
                  <option value={6}>Fase 6</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="manual-task-priority"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Prioritas
                </label>
                <select
                  id="manual-task-priority"
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as FeaturePriority)
                  }
                  className="min-h-[44px] sm:h-10 w-full rounded-[12px] border border-border bg-background px-2.5 text-xs text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <option value="high">Utama</option>
                  <option value="medium">Penting</option>
                  <option value="low">Opsional</option>
                </select>
              </div>
            </div>

            {designPages.length > 0 && (
              <div>
                <label
                  htmlFor="manual-task-design-page"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Tautan Halaman DesignKit (Opsional)
                </label>
                <select
                  id="manual-task-design-page"
                  value={designPageKey}
                  onChange={(e) => setDesignPageKey(e.target.value)}
                  className="min-h-[44px] sm:h-10 w-full rounded-[12px] border border-border bg-background px-2.5 text-xs text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <option value="">Tanpa tautan UI (non-UI task)</option>
                  {designPages.map((page) => (
                    <option key={page.key} value={page.key}>
                      {page.title} ({page.key})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="manual-task-criteria"
                className="mb-1 block text-xs font-medium text-muted"
              >
                Acceptance Criteria (satu per baris)
              </label>
              <Textarea
                id="manual-task-criteria"
                value={criteria}
                onChange={(e) => setCriteria(e.target.value)}
                rows={3}
                className="min-h-[70px]"
              />
            </div>

            <div>
              <label
                htmlFor="manual-task-out-of-scope"
                className="mb-1 block text-xs font-medium text-muted"
              >
                Di Luar Lingkup Task / Out-of-Scope (Opsional, satu per baris)
              </label>
              <Textarea
                id="manual-task-out-of-scope"
                value={outOfScopeText}
                onChange={(e) => setOutOfScopeText(e.target.value)}
                rows={2}
                className="min-h-[56px]"
                placeholder={"Contoh:\nJangan ubah endpoint pembayaran yang sudah ada"}
              />
            </div>

            {features.length === 0 && (
              <p className="text-xs text-muted">
                Belum ada fitur bisnis di Struktur; task dapat dibuat di kategori Fondasi &amp; Setup.
              </p>
            )}
          </div>

          <div className="shrink-0 space-y-2 border-t border-border bg-surface px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5">
            {error && (
              <p role="alert" className="text-xs text-danger">
                {error}
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[44px] sm:min-h-9"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={submitting || !featureKey}
                className="min-h-[44px] sm:min-h-9"
              >
                {submitting ? "Menyimpan..." : "Tambah Task"}
              </Button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}

