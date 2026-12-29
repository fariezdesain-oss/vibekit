"use client";

import { ArrowLeft, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WaitingAgentBanner } from "@/components/layout/WaitingAgentBanner";
import { PersistedProjectAttachmentPanel } from "@/components/projects/ProjectAttachmentPicker";
import { OptionChipWithTooltip } from "@/components/questions/OptionChipWithTooltip";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectAttachmentMeta } from "@/core/project-attachment-meta";
import {
  extractQuestionOptionLabels,
  normalizeQuestionOptions,
  type QuestionOptionStored,
} from "@/core/question-options";
import type { ProjectStage } from "@/core/state-machine";
import {
  getPlatformLabel,
  getStorageLabel,
  type StorageMode,
  type TargetPlatform,
} from "@/core/templates";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import { deriveQuestionsBannerState } from "@/lib/agent-progress";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchAppApi,
  readJsonSafe,
} from "@/lib/http-client";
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
  options: QuestionOptionStored[] | null;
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
  return ans.otherOpen && ans.otherText.trim().length > 0;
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
  initialAttachments = [],
  initialLatestEventId,
}: {
  projectId: string;
  initialStage: ProjectStage;
  initialSubmittedAt: string | null;
  structureReady?: boolean;
  initialAnswersUpdated?: boolean;
  platforms?: TargetPlatform[];
  storageMode?: StorageMode | null;
  questions: QuestionWithAnswerItem[];
  initialAttachments?: ProjectAttachmentMeta[];
  initialLatestEventId?: number;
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
  const [openTooltipId, setOpenTooltipId] = useState<string | null>(null);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const inFlightPromisesRef = useRef<Map<string, Promise<boolean>>>(new Map());
  const failedKeysRef = useRef<Set<string>>(new Set());
  const requestSeqRef = useRef<Map<string, number>>(new Map());
  const answersRef = useRef(answersMap);

  if (questions !== prevQuestions) {
    setPrevQuestions(questions);
    setAnswersMap(reconcileQuestionAnswersOnRefresh(answersMap, questions));
  }

  useEffect(() => {
    answersRef.current = answersMap;
  }, [answersMap]);

  const { isDisconnected, connectionState, retryNow } = useProjectEvents(projectId, {
    initialStage,
    initialLatestEventId,
    onNewEvents: (data) => {
      const hasRelevantEvent =
        data.stageChanged ||
        data.events.some((ev) => !ev.type.startsWith("design."));
      if (hasRelevantEvent) {
        router.refresh();
      }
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
    async (
      key: string,
      value: string | string[] | null,
      skipped: boolean,
    ): Promise<boolean> => {
      const seq = (requestSeqRef.current.get(key) ?? 0) + 1;
      requestSeqRef.current.set(key, seq);
      setSaveState("saving");
      const requestPromise = (async (): Promise<boolean> => {
        try {
          const res = await fetchAppApi(
            `/api/app/projects/${projectId}/answers`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ key, value, skipped }),
            },
            DEFAULT_MUTATION_TIMEOUT_MS,
          );
          const isLatestForKey = requestSeqRef.current.get(key) === seq;
          if (res.ok) {
            if (isLatestForKey) {
              failedKeysRef.current.delete(key);
            }
            return true;
          }
          if (isLatestForKey) {
            failedKeysRef.current.add(key);
          }
          return false;
        } catch {
          if (requestSeqRef.current.get(key) === seq) {
            failedKeysRef.current.add(key);
          }
          return false;
        } finally {
          if (requestSeqRef.current.get(key) === seq) {
            inFlightPromisesRef.current.delete(key);
          }
          if (failedKeysRef.current.size > 0) {
            setSaveState("error");
          } else if (
            timersRef.current.size > 0 ||
            inFlightPromisesRef.current.size > 0
          ) {
            setSaveState("saving");
          } else {
            setSaveState("saved");
          }
        }
      })();
      inFlightPromisesRef.current.set(key, requestPromise);
      return requestPromise;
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
        timersRef.current.delete(key);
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
        <PersistedProjectAttachmentPanel
          projectId={projectId}
          initialAttachments={initialAttachments}
        />
        <WaitingAgentBanner
          projectId={projectId}
          status={bannerState.status}
          statusLabel={bannerState.statusLabel}
          title={bannerState.title}
          description={bannerState.description}
          isDisconnected={isDisconnected}
          connectionState={connectionState}
          onRetryNow={retryNow}
        />
      </div>
    );
  }

  function updateAnswer(
    key: string,
    patch: Partial<LocalQuestionAnswerState>,
    immediate = false,
  ) {
    const current = answersRef.current[key] ?? {
      value: null,
      skipped: false,
      otherOpen: false,
      otherText: "",
    };
    const next = { ...current, ...patch };
    answersRef.current = { ...answersRef.current, [key]: next };
    setAnswersMap((prev) => ({ ...prev, [key]: next }));

    if (immediate) {
      const prevTimer = timersRef.current.get(key);
      if (prevTimer) {
        clearTimeout(prevTimer);
        timersRef.current.delete(key);
      }
      void persistAnswer(key, next.value, next.skipped);
    } else {
      scheduleAutosave(key, next.value, next.skipped);
    }
  }

  function toggleSingleOption(key: string, option: string) {
    const current = answersRef.current[key];
    const nextValue = current?.value === option ? null : option;
    updateAnswer(
      key,
      { value: nextValue, skipped: false, otherOpen: false, otherText: "" },
      true,
    );
  }

  function toggleMultiOption(q: QuestionWithAnswerItem, option: string) {
    const current = answersRef.current[q.key];
    const arr = Array.isArray(current?.value) ? [...current.value] : [];
    const exists = arr.includes(option);
    if (!exists && q.maxSelect !== null && q.maxSelect > 0 && arr.length >= q.maxSelect) {
      return;
    }
    const nextArr = exists
      ? arr.filter((item) => item !== option)
      : [...arr, option];
    updateAnswer(q.key, { value: nextArr, skipped: false }, true);
  }

  function handleAddCustomOption(q: QuestionWithAnswerItem) {
    const current = answersRef.current[q.key];
    const raw = current?.otherText ?? "";
    if (!raw.trim()) return;
    const existing = Array.isArray(current?.value) ? current.value : [];
    if (
      !existing.includes(raw.trim()) &&
      q.maxSelect !== null &&
      q.maxSelect > 0 &&
      existing.length >= q.maxSelect
    ) {
      return;
    }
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
    const current = answersRef.current[q.key];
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
      const current = answersRef.current[q.key] ?? {
        value: [],
        skipped: false,
        otherOpen: true,
        otherText: "",
      };
      const next = { ...current, otherText: text, skipped: false };
      answersRef.current = { ...answersRef.current, [q.key]: next };
      setAnswersMap((prev) => ({
        ...prev,
        [q.key]: next,
      }));
    }
  }

  async function handleSubmit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const pendingCustomSaves: Array<{
        key: string;
        value: string[];
        skipped: boolean;
      }> = [];
      for (const q of questions) {
        if (q.type !== "multi_select") continue;
        const st = answersRef.current[q.key];
        if (st && !st.skipped && st.otherOpen && st.otherText.trim()) {
          const existing = Array.isArray(st.value) ? st.value : [];
          if (
            !existing.includes(st.otherText.trim()) &&
            q.maxSelect !== null &&
            q.maxSelect > 0 &&
            existing.length >= q.maxSelect
          ) {
            continue;
          }
          const nextArr = addCustomMultiSelectOption(st.value, st.otherText);
          pendingCustomSaves.push({
            key: q.key,
            value: nextArr,
            skipped: false,
          });
        }
      }

      const keysToFlush = new Set<string>([
        ...timersRef.current.keys(),
        ...failedKeysRef.current,
      ]);
      let allSaved = true;
      for (const key of keysToFlush) {
        const timer = timersRef.current.get(key);
        if (timer) {
          clearTimeout(timer);
          timersRef.current.delete(key);
        }
        const st = answersRef.current[key];
        if (st) {
          const ok = await persistAnswer(key, st.value, st.skipped);
          if (!ok) allSaved = false;
        } else {
          failedKeysRef.current.delete(key);
        }
      }

      for (const item of pendingCustomSaves) {
        const ok = await persistAnswer(item.key, item.value, item.skipped);
        if (!ok) allSaved = false;
      }

      if (inFlightPromisesRef.current.size > 0) {
        const remainingResults = await Promise.all([
          ...inFlightPromisesRef.current.values(),
        ]);
        if (remainingResults.some((ok) => !ok)) {
          allSaved = false;
        }
      }

      if (!allSaved || failedKeysRef.current.size > 0) {
        setSubmitError(
          "Sebagian jawaban gagal disimpan. Periksa koneksi lalu coba kirim ulang.",
        );
        return;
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

      const res = await fetchAppApi(
        `/api/app/projects/${projectId}/answers/submit`,
        {
          method: "POST",
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      const json = await readJsonSafe<{
        project?: { answersSubmittedAt?: string };
        error?: { message?: string };
      }>(res);
      if (!res.ok) {
        setSubmitError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : (json?.error?.message ?? "Gagal mengirim jawaban."),
        );
        return;
      }
      setSubmittedAtLocal(json?.project?.answersSubmittedAt ?? new Date().toISOString());
      if (isStructureReady) {
        setAnswersUpdatedLocal(true);
      }
      router.refresh();
    } catch (err) {
      setSubmitError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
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
        connectionState={connectionState}
        onRetryNow={retryNow}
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

      <PersistedProjectAttachmentPanel
        projectId={projectId}
        initialAttachments={initialAttachments}
      />

      <div className="space-y-4 sm:space-y-7">
        {questions.map((q, index) => {
          const state = answersMap[q.key] ?? {
            value: null,
            skipped: false,
            otherOpen: false,
            otherText: "",
          };
          const normalizedOptions = normalizeQuestionOptions(q.options);
          const optionLabels = extractQuestionOptionLabels(q.options);
          const selectedCount = Array.isArray(state.value)
            ? state.value.length
            : 0;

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
                      {q.maxSelect
                        ? selectedCount > 0
                          ? `(pilih maks. ${q.maxSelect}, ${selectedCount} dipilih)`
                          : `(pilih maks. ${q.maxSelect})`
                        : selectedCount > 0
                          ? `(boleh pilih beberapa, ${selectedCount} dipilih)`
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
                        ...(!state.skipped
                          ? { otherText: "", otherOpen: false }
                          : {}),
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
                  <div className="flex flex-wrap gap-2">
                    {normalizedOptions.map((option) => {
                      const isSelected =
                        q.type === "single_select"
                          ? state.value === option.label
                          : Array.isArray(state.value) &&
                            state.value.includes(option.label);
                      const atMaxLimit =
                        q.type === "multi_select" &&
                        q.maxSelect !== null &&
                        q.maxSelect > 0 &&
                        selectedCount >= q.maxSelect &&
                        !isSelected;
                      const chipTooltipId = `${q.key}::${option.label}`;

                      return (
                        <OptionChipWithTooltip
                          key={option.label}
                          label={option.label}
                          description={option.description}
                          isSelected={isSelected}
                          disabled={state.skipped || atMaxLimit}
                          tooltipDisabled={state.skipped}
                          onSelect={() =>
                            q.type === "single_select"
                              ? toggleSingleOption(q.key, option.label)
                              : toggleMultiOption(q, option.label)
                          }
                          isTooltipOpen={openTooltipId === chipTooltipId}
                          onToggleTooltip={() =>
                            setOpenTooltipId((curr) =>
                              curr === chipTooltipId ? null : chipTooltipId,
                            )
                          }
                          onDismiss={() =>
                            setOpenTooltipId((curr) =>
                              curr === chipTooltipId ? null : curr,
                            )
                          }
                        />
                      );
                    })}

                    {q.type === "multi_select" &&
                      Array.isArray(state.value) &&
                      state.value
                        .filter((item) => !optionLabels.includes(item))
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
                        onClick={() => {
                          const current = answersRef.current[q.key] ?? {
                            value: null,
                            skipped: false,
                            otherOpen: false,
                            otherText: "",
                          };
                          const opening = !current.otherOpen;
                          if (opening) {
                            const next = { ...current, otherOpen: true };
                            answersRef.current = {
                              ...answersRef.current,
                              [q.key]: next,
                            };
                            setAnswersMap((prev) => ({ ...prev, [q.key]: next }));
                            return;
                          }
                          const shouldClearSingleCustom =
                            q.type === "single_select" &&
                            typeof current.value === "string" &&
                            !optionLabels.includes(current.value);
                          if (shouldClearSingleCustom) {
                            updateAnswer(
                              q.key,
                              { otherOpen: false, otherText: "", value: null },
                              true,
                            );
                          } else {
                            const next = {
                              ...current,
                              otherOpen: false,
                              otherText: "",
                            };
                            answersRef.current = {
                              ...answersRef.current,
                              [q.key]: next,
                            };
                            setAnswersMap((prev) => ({ ...prev, [q.key]: next }));
                          }
                        }}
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
                        maxLength={
                          q.type === "multi_select"
                            ? 300
                            : QUESTION_TEXT_ANSWER_MAX_LENGTH
                        }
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

