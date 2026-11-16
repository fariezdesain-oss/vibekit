"use client";

import { ArrowLeft, CheckCircle2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectStage } from "@/core/state-machine";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import { cn } from "@/lib/utils";

export interface QuestionWithAnswerItem {
  id: string;
  key: string;
  position: number;
  text: string;
  type: "text" | "single_select" | "multi_select";
  options: string[] | null;
  allowOther: boolean;
  maxSelect: number | null;
  answerValue: string | string[] | null;
  skipped: boolean | null;
}

interface LocalAnswerState {
  value: string | string[] | null;
  skipped: boolean;
  otherOpen: boolean;
  otherText: string;
}

interface QuestionFormProps {
  projectId: string;
  initialStage: ProjectStage;
  initialSubmittedAt: string | null;
  questions: QuestionWithAnswerItem[];
}

function buildInitialState(
  questions: QuestionWithAnswerItem[],
): Record<string, LocalAnswerState> {
  const state: Record<string, LocalAnswerState> = {};
  for (const q of questions) {
    const val = q.answerValue ?? null;
    const optionsSet = new Set(q.options ?? []);
    let otherOpen = false;
    let otherText = "";

    if (q.type === "single_select" && typeof val === "string" && val && !optionsSet.has(val)) {
      otherOpen = true;
      otherText = val;
    } else if (q.type === "multi_select" && Array.isArray(val)) {
      const customItem = val.find((v) => !optionsSet.has(v));
      if (customItem) {
        otherOpen = true;
        otherText = customItem;
      }
    }

    state[q.key] = {
      value: val,
      skipped: Boolean(q.skipped),
      otherOpen,
      otherText,
    };
  }
  return state;
}

function isAnswerFilled(ans: LocalAnswerState | undefined): boolean {
  if (!ans) return false;
  if (ans.skipped) return true;
  if (typeof ans.value === "string") return ans.value.trim().length > 0;
  if (Array.isArray(ans.value)) return ans.value.length > 0;
  return false;
}

export function QuestionForm({
  projectId,
  initialStage,
  initialSubmittedAt,
  questions,
}: QuestionFormProps) {
  const router = useRouter();
  const [answersMap, setAnswersMap] = useState<Record<string, LocalAnswerState>>(
    () => buildInitialState(questions),
  );
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [submittedAt, setSubmittedAt] = useState<string | null>(initialSubmittedAt);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const { isDisconnected } = useProjectEvents(projectId, {
    onNewEvents: (data) => {
      if (
        data.stage === "structure" ||
        data.stage === "prd" ||
        data.stage === "tasks"
      ) {
        router.push(`/app/p/${projectId}/map`);
        return;
      }
      if (data.events.some((ev) => ev.type === "questions.saved")) {
        router.refresh();
      }
    },
  });

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) {
        clearTimeout(t);
      }
    };
  }, []);

  const persistAnswer = useCallback(
    async (key: string, value: string | string[] | null, skipped: boolean) => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/app/projects/${projectId}/answers`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key, value, skipped }),
        });
        setSaveState(res.ok ? "saved" : "error");
      } catch {
        setSaveState("error");
      }
    },
    [projectId],
  );

  const scheduleAutosave = useCallback(
    (key: string, value: string | string[] | null, skipped: boolean) => {
      const prevTimer = timersRef.current.get(key);
      if (prevTimer) {
        clearTimeout(prevTimer);
      }
      setSaveState("saving");
      const timer = setTimeout(() => {
        void persistAnswer(key, value, skipped);
      }, 600);
      timersRef.current.set(key, timer);
    },
    [persistAnswer],
  );

  const completedCount = useMemo(() => {
    return questions.filter((q) => isAnswerFilled(answersMap[q.key])).length;
  }, [questions, answersMap]);

  const canSubmit = useMemo(() => {
    if (questions.length === 0) return false;
    const answered = questions.filter((q) => {
      const st = answersMap[q.key];
      return st && !st.skipped && isAnswerFilled(st);
    }).length;
    const allSkipped = questions.every((q) => answersMap[q.key]?.skipped);
    return answered > 0 || allSkipped;
  }, [questions, answersMap]);

  if (questions.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10 space-y-6">
        <WaitingAgentBanner
          projectId={projectId}
          title={
            initialStage === "idea"
              ? "Menunggu agent memulai klarifikasi…"
              : "Menunggu agent membuat daftar pertanyaan…"
          }
          description="Tempelkan prompt di bawah ke AI agent kamu agar agent menyusun 5 pertanyaan klarifikasi khusus untuk idemu."
          isDisconnected={isDisconnected}
        />
      </div>
    );
  }

  function updateAnswer(key: string, patch: Partial<LocalAnswerState>, immediate = false) {
    setAnswersMap((prev) => {
      const current = prev[key] ?? {
        value: null,
        skipped: false,
        otherOpen: false,
        otherText: "",
      };
      const next = { ...current, ...patch };
      if (immediate) {
        const prevTimer = timersRef.current.get(key);
        if (prevTimer) clearTimeout(prevTimer);
        void persistAnswer(key, next.value, next.skipped);
      } else {
        scheduleAutosave(key, next.value, next.skipped);
      }
      return { ...prev, [key]: next };
    });
  }

  function toggleSingleOption(key: string, option: string) {
    const current = answersMap[key];
    const nextValue = current?.value === option ? null : option;
    updateAnswer(key, { value: nextValue, skipped: false }, true);
  }

  function toggleMultiOption(
    key: string,
    option: string,
    maxSelect: number | null,
  ) {
    const current = answersMap[key];
    const arr = Array.isArray(current?.value) ? [...current.value] : [];
    const exists = arr.includes(option);

    let nextArr: string[];
    if (exists) {
      nextArr = arr.filter((item) => item !== option);
    } else {
      if (maxSelect && arr.length >= maxSelect) {
        nextArr = [...arr.slice(1), option];
      } else {
        nextArr = [...arr, option];
      }
    }
    updateAnswer(key, { value: nextArr, skipped: false }, true);
  }

  function handleOtherTextChange(
    q: QuestionWithAnswerItem,
    text: string,
  ) {
    const current = answersMap[q.key];
    if (q.type === "single_select") {
      updateAnswer(q.key, {
        otherText: text,
        value: text.trim() ? text : null,
        skipped: false,
      });
    } else if (q.type === "multi_select") {
      const optionsSet = new Set(q.options ?? []);
      const baseSelected = Array.isArray(current?.value)
        ? current.value.filter((item) => optionsSet.has(item))
        : [];
      const nextArr = text.trim()
        ? [...baseSelected, text.trim()]
        : baseSelected;
      updateAnswer(q.key, {
        otherText: text,
        value: nextArr,
        skipped: false,
      });
    }
  }

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      // Flush any pending debounced saves immediately
      for (const [key, timer] of timersRef.current.entries()) {
        clearTimeout(timer);
        const st = answersMap[key];
        if (st) {
          await persistAnswer(key, st.value, st.skipped);
        }
      }
      timersRef.current.clear();

      const res = await fetch(`/api/app/projects/${projectId}/answers/submit`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        project?: { answersSubmittedAt?: string };
        error?: { message: string };
      };
      if (!res.ok) {
        setSubmitError(json.error?.message ?? "Gagal mengirim jawaban.");
        return;
      }
      setSubmittedAt(json.project?.answersSubmittedAt ?? new Date().toISOString());
      router.refresh();
    } catch {
      setSubmitError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 space-y-6">
      {submittedAt && (
        <div className="space-y-4">
          <Card className="border-accent/50 bg-accent/10">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-accent shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">
                  Jawaban tersimpan! Kembali ke agent dan ketik: lanjut
                </h2>
                <p className="text-xs text-muted">
                  Agent akan membaca jawabanmu melalui tool <code className="font-mono text-accent">get_answers</code> lalu menyusun peta fitur otomatis. Halaman ini akan berpindah otomatis saat struktur selesai dibuat.
                </p>
              </div>
            </div>
          </Card>

          <WaitingAgentBanner
            projectId={projectId}
            title="Menunggu agent menyusun peta fitur…"
            description='Kembali ke chat AI agent kamu dan ketik "lanjut". Jika sesi agent baru, gunakan prompt di bawah.'
            promptText={`lanjut (project ${projectId})`}
            isDisconnected={isDisconnected}
          />
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Beberapa pertanyaan
          </h1>
          <p className="mt-1 text-sm text-muted">
            Biar PRD-nya lebih akurat. Jawab pertanyaan di bawah atau klik
            Lewati.
          </p>
        </div>

        <div className="text-right text-xs font-medium">
          <span className="text-accent">
            {saveState === "saving"
              ? "Menyimpan..."
              : saveState === "error"
                ? "Gagal menyimpan"
                : "Tersimpan"}{" "}
            {completedCount}/{questions.length}
          </span>
        </div>
      </div>

      <div className="space-y-7">
        {questions.map((q, index) => {
          const state = answersMap[q.key] ?? {
            value: null,
            skipped: false,
            otherOpen: false,
            otherText: "",
          };

          return (
            <section
              key={q.id}
              className="space-y-3 border-b border-border/50 pb-6 last:border-b-0"
            >
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-sm sm:text-base font-medium leading-snug">
                  {index + 1}. {q.text}{" "}
                  {q.type === "multi_select" && (
                    <span className="text-xs font-normal text-muted">
                      {q.maxSelect
                        ? `(pilih maks ${q.maxSelect})`
                        : "(boleh pilih beberapa)"}
                    </span>
                  )}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    updateAnswer(
                      q.key,
                      {
                        skipped: !state.skipped,
                        value: !state.skipped ? null : state.value,
                      },
                      true,
                    )
                  }
                  className={cn(
                    "shrink-0 text-xs font-medium transition-colors cursor-pointer",
                    state.skipped
                      ? "text-accent underline"
                      : "text-muted hover:text-foreground",
                  )}
                >
                  {state.skipped ? "Dilewati" : "Lewati"}
                </button>
              </div>

              {q.type === "text" ? (
                <Textarea
                  aria-label={q.text}
                  placeholder="Ketik jawaban..."
                  disabled={state.skipped}
                  value={typeof state.value === "string" ? state.value : ""}
                  onChange={(e) =>
                    updateAnswer(q.key, {
                      value: e.target.value,
                      skipped: false,
                    })
                  }
                  className="min-h-[84px]"
                />
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    {(q.options ?? []).map((option) => {
                      const isSelected =
                        q.type === "single_select"
                          ? state.value === option
                          : Array.isArray(state.value) &&
                            state.value.includes(option);

                      return (
                        <button
                          key={option}
                          type="button"
                          disabled={state.skipped}
                          aria-pressed={isSelected}
                          onClick={() =>
                            q.type === "single_select"
                              ? toggleSingleOption(q.key, option)
                              : toggleMultiOption(q.key, option, q.maxSelect)
                          }
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-40",
                            isSelected
                              ? "border-accent bg-accent/15 text-foreground font-medium"
                              : "border-border bg-surface text-muted hover:text-foreground hover:border-accent/40",
                          )}
                        >
                          {option}
                        </button>
                      );
                    })}

                    {q.allowOther && (
                      <button
                        type="button"
                        disabled={state.skipped}
                        aria-pressed={state.otherOpen}
                        onClick={() =>
                          updateAnswer(
                            q.key,
                            { otherOpen: !state.otherOpen },
                            false,
                          )
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-40",
                          state.otherOpen
                            ? "border-accent bg-accent/15 text-accent"
                            : "border-border bg-surface text-muted hover:text-foreground",
                        )}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Lainnya
                      </button>
                    )}
                  </div>

                  {q.allowOther && state.otherOpen && !state.skipped && (
                    <Input
                      aria-label={`Jawaban lainnya untuk ${q.text}`}
                      placeholder="Tulis pilihan kamu sendiri..."
                      value={state.otherText}
                      onChange={(e) => handleOtherTextChange(q, e.target.value)}
                      className="max-w-md"
                    />
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {submitError && (
        <p role="alert" className="text-sm text-danger">
          {submitError}
        </p>
      )}

      <div className="flex items-center justify-between pt-4 border-t border-border">
        <Link
          href="/app"
          className={buttonVariants({ variant: "ghost", size: "md" })}
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </Link>

        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || submitting}
          size="lg"
        >
          {submitting
            ? "Menyimpan..."
            : submittedAt
              ? "Perbarui Jawaban"
              : "Bikin Struktur"}
        </Button>
      </div>
    </div>
  );
}

