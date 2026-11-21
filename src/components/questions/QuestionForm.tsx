"use client";

import { ArrowLeft, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectStage } from "@/core/state-machine";
import {
  getPlatformLabel,
  getStorageLabel,
  type StorageMode,
  type TargetPlatform,
} from "@/core/templates";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import { deriveQuestionsBannerState } from "@/lib/agent-progress";
import { readJsonSafe } from "@/lib/http-client";
import {
  addCustomMultiSelectOption,
  buildQuestionAnswerState,
  reconcileQuestionAnswersOnRefresh,
  removeMultiSelectOption,
  type LocalQuestionAnswerState,
} from "@/lib/live-sync";
import { QUESTION_TEXT_ANSWER_MAX_LENGTH } from "@/lib/schemas/questions";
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

function buildInitialState(
  questions: QuestionWithAnswerItem[],
): Record<string, LocalQuestionAnswerState> {
  const state: Record<string, LocalQuestionAnswerState> = {};
  for (const q of questions) {
    state[q.key] = buildQuestionAnswerState(q);
  }
  return state;
}

function isAnswerFilled(ans: LocalQuestionAnswerState | undefined): boolean {
  if (!ans) return false;
  if (ans.skipped) return true;
  if (typeof ans.value === "string") return ans.value.trim().length > 0;
  if (Array.isArray(ans.value) && ans.value.length > 0) return true;
  return ans.otherText.trim().length > 0;
}

export function QuestionForm({
  projectId,
  initialStage,
  initialSubmittedAt,
  structureReady = false,
  initialAnswersUpdated = false,
  platforms = [],
  storageMode = null,
  questions,
}: {
  projectId: string;
  initialStage: ProjectStage;
  initialSubmittedAt: string | null;
  structureReady?: boolean;
  initialAnswersUpdated?: boolean;
  platforms?: TargetPlatform[];
  storageMode?: StorageMode | null;
  questions: QuestionWithAnswerItem[];
}) {
  const router = useRouter();
  const [prevQuestions, setPrevQuestions] = useState(questions);
  const [answersMap, setAnswersMap] = useState<
    Record<string, LocalQuestionAnswerState>
  >(() => buildInitialState(questions));
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [submittedAtLocal, setSubmittedAtLocal] = useState<string | null>(null);
  const submittedAt = submittedAtLocal ?? initialSubmittedAt;
  const [answersUpdatedLocal, setAnswersUpdatedLocal] = useState(false);
  const [prevInitialAnswersUpdated, setPrevInitialAnswersUpdated] = useState(
    initialAnswersUpdated,
  );
  if (initialAnswersUpdated !== prevInitialAnswersUpdated) {
    setPrevInitialAnswersUpdated(initialAnswersUpdated);
    setAnswersUpdatedLocal(initialAnswersUpdated);
  }
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  if (questions !== prevQuestions) {
    setPrevQuestions(questions);
    setAnswersMap(reconcileQuestionAnswersOnRefresh(answersMap, questions));
  }

  const { isDisconnected } = useProjectEvents(projectId, {
    initialStage,
    onNewEvents: () => {
      router.refresh();
    },
  });

  const isStructureReady =
    structureReady ||
    (initialStage !== "idea" && initialStage !== "questions");

  const answersUpdatedAfterSync = answersUpdatedLocal || initialAnswersUpdated;

  const bannerState = deriveQuestionsBannerState({
    stage: initialStage,
    questionCount: questions.length,
    answersSubmitted: Boolean(submittedAt),
    structureReady: isStructureReady,
    answersUpdatedAfterSync,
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

  const preferenceChips =
    platforms.length > 0 || storageMode ? (
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-muted">Preferensi awal:</span>
        {platforms.map((plat) => (
          <span
            key={plat}
            className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-medium text-foreground"
          >
            {getPlatformLabel(plat)}
          </span>
        ))}
        {storageMode && (
          <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-medium text-foreground">
            Database {getStorageLabel(storageMode)}
          </span>
        )}
      </div>
    ) : null;

  if (questions.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl px-3 py-5 sm:px-4 sm:py-10 space-y-4 sm:space-y-6">
        {preferenceChips}
        <WaitingAgentBanner
          projectId={projectId}
          status={bannerState.status}
          statusLabel={bannerState.statusLabel}
          title={bannerState.title}
          description={bannerState.description}
          isDisconnected={isDisconnected}
        />
      </div>
    );
  }

  function updateAnswer(
    key: string,
    patch: Partial<LocalQuestionAnswerState>,
    immediate = false,
  ) {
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

  function toggleMultiOption(key: string, option: string) {
    const current = answersMap[key];
    const arr = Array.isArray(current?.value) ? [...current.value] : [];
    const exists = arr.includes(option);
    const nextArr = exists
      ? arr.filter((item) => item !== option)
      : [...arr, option];
    updateAnswer(key, { value: nextArr, skipped: false }, true);
  }

  function handleAddCustomOption(q: QuestionWithAnswerItem) {
    const current = answersMap[q.key];
    const raw = current?.otherText ?? "";
    if (!raw.trim()) return;
    const nextArr = addCustomMultiSelectOption(current?.value, raw);
    updateAnswer(
      q.key,
      {
        value: nextArr,
        otherText: "",
        skipped: false,
      },
      true,
    );
  }

  function handleRemoveCustomOption(q: QuestionWithAnswerItem, target: string) {
    const current = answersMap[q.key];
    const nextArr = removeMultiSelectOption(current?.value, target);
    updateAnswer(q.key, { value: nextArr, skipped: false }, true);
  }

  function handleOtherTextChange(
    q: QuestionWithAnswerItem,
    text: string,
  ) {
    if (q.type === "single_select") {
      updateAnswer(q.key, {
        otherText: text,
        value: text.trim() ? text : null,
        skipped: false,
      });
    } else if (q.type === "multi_select") {
      setAnswersMap((prev) => {
        const current = prev[q.key] ?? {
          value: [],
          skipped: false,
          otherOpen: true,
          otherText: "",
        };
        return {
          ...prev,
          [q.key]: { ...current, otherText: text, skipped: false },
        };
      });
    }
  }

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      // Include any pending multi_select custom input not yet added via button/Enter
      const pendingCustomSaves: Array<{
        key: string;
        value: string[];
        skipped: boolean;
      }> = [];
      for (const q of questions) {
        if (q.type !== "multi_select") continue;
        const st = answersMap[q.key];
        if (st && !st.skipped && st.otherText.trim()) {
          const nextArr = addCustomMultiSelectOption(st.value, st.otherText);
          pendingCustomSaves.push({
            key: q.key,
            value: nextArr,
            skipped: false,
          });
        }
      }

      // Flush any pending debounced saves immediately
      for (const [key, timer] of timersRef.current.entries()) {
        clearTimeout(timer);
        const st = answersMap[key];
        if (st) {
          await persistAnswer(key, st.value, st.skipped);
        }
      }
      timersRef.current.clear();

      for (const item of pendingCustomSaves) {
        await persistAnswer(item.key, item.value, item.skipped);
      }

      if (pendingCustomSaves.length > 0) {
        setAnswersMap((prev) => {
          const next = { ...prev };
          for (const item of pendingCustomSaves) {
            const current = next[item.key] ?? {
              value: [],
              skipped: false,
              otherOpen: true,
              otherText: "",
            };
            next[item.key] = {
              ...current,
              value: item.value,
              otherText: "",
              skipped: false,
            };
          }
          return next;
        });
      }

      const res = await fetch(`/api/app/projects/${projectId}/answers/submit`, {
        method: "POST",
      });
      const json = await readJsonSafe<{
        project?: { answersSubmittedAt?: string };
        error?: { message?: string };
      }>(res);
      if (!res.ok) {
        setSubmitError(json?.error?.message ?? "Gagal mengirim jawaban.");
        return;
      }
      setSubmittedAtLocal(json?.project?.answersSubmittedAt ?? new Date().toISOString());
      if (isStructureReady) {
        setAnswersUpdatedLocal(true);
      }
      router.refresh();
    } catch {
      setSubmitError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-4 sm:py-8 space-y-4 sm:space-y-6">
      <WaitingAgentBanner
        projectId={projectId}
        status={bannerState.status}
        statusLabel={bannerState.statusLabel}
        title={bannerState.title}
        description={bannerState.description}
        compact={!submittedAt || (isStructureReady && !answersUpdatedAfterSync)}
        showPrompt={
          (Boolean(submittedAt) && !isStructureReady) ||
          (isStructureReady && answersUpdatedAfterSync)
        }
        promptText={
          isStructureReady && answersUpdatedAfterSync
            ? `Sinkronkan perubahan jawaban klarifikasi pada project ${projectId}: panggil get_project_status dan get_answers, lalu perbarui Struktur, PRD, dan Task yang terdampak.`
            : submittedAt && !isStructureReady
              ? `lanjut (project ${projectId})`
              : undefined
        }
        action={
          isStructureReady ? (
            <Link
              href={`/app/p/${projectId}/map`}
              className={buttonVariants({
                variant: "primary",
                size: "compact",
                className: "h-6 sm:h-6 rounded-[6px] px-2 text-[10.5px]",
              })}
            >
              Lihat Peta Fitur
            </Link>
          ) : undefined
        }
        isDisconnected={isDisconnected}
      />

      <div className="flex flex-wrap items-end justify-between gap-2 sm:gap-3">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight">
            Beberapa pertanyaan
          </h1>
          <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-muted">
            Biar PRD-nya lebih akurat. Jawab pertanyaan di bawah atau klik
            Lewati.
          </p>
        </div>

        <div className="text-right text-[11px] sm:text-xs font-medium">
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

      {preferenceChips}

      <div className="space-y-4 sm:space-y-7">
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
              className="space-y-2 sm:space-y-3 border-b border-border/50 pb-4 sm:pb-6 last:border-b-0"
            >
              <div className="flex items-start justify-between gap-3 sm:gap-4">
                <h2 className="text-[13px] sm:text-base font-medium leading-snug">
                  {index + 1}. {q.text}{" "}
                  {q.type === "multi_select" && (
                    <span className="text-[11px] sm:text-xs font-normal text-muted">
                      (boleh pilih beberapa)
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
                    "shrink-0 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer",
                    state.skipped
                      ? "text-accent underline"
                      : "text-muted hover:text-foreground",
                  )}
                >
                  {state.skipped ? "Dilewati" : "Lewati"}
                </button>
              </div>

              {q.type === "text" ? (
                <div className="space-y-1">
                  <Textarea
                    aria-label={q.text}
                    placeholder="Tulis selengkapnya alur, aturan, atau ide yang kamu inginkan..."
                    disabled={state.skipped}
                    rows={3}
                    maxLength={QUESTION_TEXT_ANSWER_MAX_LENGTH}
                    value={typeof state.value === "string" ? state.value : ""}
                    onChange={(e) =>
                      updateAnswer(q.key, {
                        value: e.target.value,
                        skipped: false,
                      })
                    }
                    className="min-h-[84px] sm:min-h-[110px] max-h-[260px] overflow-y-auto leading-relaxed"
                  />
                  <div className="text-right text-[10.5px] sm:text-[11px] text-muted">
                    {typeof state.value === "string" ? state.value.length : 0}/
                    {QUESTION_TEXT_ANSWER_MAX_LENGTH}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 sm:space-y-2.5">
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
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
                              : toggleMultiOption(q.key, option)
                          }
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px] sm:px-3.5 sm:py-1.5 sm:text-sm transition-colors cursor-pointer disabled:opacity-40",
                            isSelected
                              ? "border-accent bg-accent/15 text-foreground font-medium"
                              : "border-border bg-surface text-muted hover:text-foreground hover:border-accent/40",
                          )}
                        >
                          {option}
                        </button>
                      );
                    })}

                    {q.type === "multi_select" &&
                      Array.isArray(state.value) &&
                      state.value
                        .filter((item) => !(q.options ?? []).includes(item))
                        .map((customItem) => (
                          <span
                            key={customItem}
                            className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-accent bg-accent/15 px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-sm font-medium text-foreground"
                          >
                            <span>{customItem}</span>
                            <button
                              type="button"
                              disabled={state.skipped}
                              onClick={() => handleRemoveCustomOption(q, customItem)}
                              aria-label={`Hapus ${customItem}`}
                              className="rounded-full p-0.5 text-muted hover:text-foreground cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}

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
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] sm:px-3.5 sm:py-1.5 sm:text-sm transition-colors cursor-pointer disabled:opacity-40",
                          state.otherOpen
                            ? "border-accent bg-accent/15 text-accent"
                            : "border-border bg-surface text-muted hover:text-foreground",
                        )}
                      >
                        <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                        Lainnya
                      </button>
                    )}
                  </div>

                  {q.allowOther && state.otherOpen && !state.skipped && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        aria-label={`Jawaban lainnya untuk ${q.text}`}
                        placeholder={
                          q.type === "multi_select"
                            ? "Ketik ide/fitur tambahan lalu tekan Enter..."
                            : "Tulis pilihan kamu sendiri..."
                        }
                        value={state.otherText}
                        onChange={(e) => handleOtherTextChange(q, e.target.value)}
                        onKeyDown={(e) => {
                          if (q.type === "multi_select" && e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomOption(q);
                          }
                        }}
                        className="max-w-md"
                      />
                      {q.type === "multi_select" && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={!state.otherText.trim()}
                          onClick={() => handleAddCustomOption(q)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah
                        </Button>
                      )}
                    </div>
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

      <div className="flex items-center justify-between pt-3 sm:pt-4 border-t border-border">
        <Link
          href="/app"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali
        </Link>

        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || submitting}
          size="sm"
        >
          {submitting
            ? "Menyimpan..."
            : submittedAt
              ? "Kirim Jawaban"
              : "Bikin Struktur"}
        </Button>
      </div>
    </div>
  );
}

