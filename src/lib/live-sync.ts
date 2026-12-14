import type { KanbanTaskItem } from "@/components/kanban/TaskCard";
import type { PrdSectionViewItem } from "@/components/prd/PrdViewer";
import type { DashboardProjectItem } from "@/components/projects/IdeaHomeClient";
import {
  extractQuestionOptionLabels,
  type QuestionOptionStored,
} from "@/core/question-options";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import type { PrdSectionName } from "@/lib/schemas/prd";

export interface LocalQuestionAnswerState {
  value: string | string[] | null;
  skipped: boolean;
  otherOpen: boolean;
  otherText: string;
}

export interface QuestionAnswerSeed {
  key: string;
  type: "text" | "single_select" | "multi_select";
  options: QuestionOptionStored[] | null;
  answerValue: string | string[] | null;
  skipped: boolean | null;
}

export function buildQuestionAnswerState(
  q: QuestionAnswerSeed,
): LocalQuestionAnswerState {
  const val = q.answerValue ?? null;
  const optionsSet = new Set(extractQuestionOptionLabels(q.options));
  let otherOpen = false;
  let otherText = "";

  if (
    q.type === "single_select" &&
    typeof val === "string" &&
    val &&
    !optionsSet.has(val)
  ) {
    otherOpen = true;
    otherText = val;
  } else if (q.type === "multi_select" && Array.isArray(val)) {
    const hasCustom = val.some((v) => !optionsSet.has(v));
    if (hasCustom) {
      otherOpen = true;
    }
  }

  return {
    value: val,
    skipped: Boolean(q.skipped),
    otherOpen,
    otherText,
  };
}

export function addCustomMultiSelectOption(
  current: string[] | string | null | undefined,
  rawText: string,
): string[] {
  const trimmed = rawText.trim();
  const base = Array.isArray(current) ? [...current] : [];
  if (!trimmed) return base;
  if (base.includes(trimmed)) return base;
  return [...base, trimmed];
}

export function removeMultiSelectOption(
  current: string[] | string | null | undefined,
  target: string,
): string[] {
  const base = Array.isArray(current) ? current : [];
  return base.filter((item) => item !== target);
}

/**
 * Replaces local mind-map features with refreshed server data unless the user has unsaved edits.
 */
export function reconcileFeaturesOnRefresh(
  current: FeatureTreeNode[],
  incoming: FeatureTreeNode[],
  isDirty: boolean,
): FeatureTreeNode[] {
  return isDirty ? current : incoming;
}

/**
 * Merges refreshed PRD sections from the server while preserving the section currently being edited.
 */
export function reconcilePrdOnRefresh(
  current: PrdSectionViewItem[],
  incoming: PrdSectionViewItem[],
  editingSection: PrdSectionName | null,
): PrdSectionViewItem[] {
  if (!editingSection) {
    return incoming;
  }

  const localEdited = current.find((s) => s.section === editingSection);
  if (!localEdited) {
    return incoming;
  }

  const filtered = incoming.filter((s) => s.section !== editingSection);
  return [...filtered, localEdited];
}

/**
 * Reconciles Kanban tasks and the open detail drawer against refreshed server tasks.
 */
export function reconcileTasksOnRefresh(
  current: KanbanTaskItem[],
  incoming: KanbanTaskItem[],
  openDetailKey: string | null,
  pending?: {
    mutatingKeys?: ReadonlySet<string>;
    deletedKeys?: ReadonlySet<string>;
  },
): { tasks: KanbanTaskItem[]; detailTask: KanbanTaskItem | null } {
  const deletedKeys = pending?.deletedKeys;
  const mutatingKeys = pending?.mutatingKeys;
  const currentByKey =
    mutatingKeys && mutatingKeys.size > 0
      ? new Map(current.map((t) => [t.key, t]))
      : null;

  const tasks: KanbanTaskItem[] = [];
  for (const serverTask of incoming) {
    if (deletedKeys?.has(serverTask.key)) {
      continue;
    }
    const optimistic = mutatingKeys?.has(serverTask.key)
      ? currentByKey?.get(serverTask.key)
      : undefined;
    tasks.push(optimistic ?? serverTask);
  }

  const detailTask = openDetailKey
    ? (tasks.find((t) => t.key === openDetailKey) ?? null)
    : null;
  return {
    tasks,
    detailTask,
  };
}

export function reconcileSelectedKeys(
  selected: Set<string>,
  tasks: KanbanTaskItem[],
): Set<string> {
  if (selected.size === 0) {
    return selected;
  }
  const existingKeys = new Set(tasks.map((t) => t.key));
  const next = new Set<string>();
  for (const key of selected) {
    if (existingKeys.has(key)) {
      next.add(key);
    }
  }
  return next;
}

/**
 * Merges newly arrived clarification questions without overwriting keys already touched locally.
 */
export function reconcileQuestionAnswersOnRefresh(
  current: Record<string, LocalQuestionAnswerState>,
  incomingQuestions: QuestionAnswerSeed[],
): Record<string, LocalQuestionAnswerState> {
  const next: Record<string, LocalQuestionAnswerState> = {};
  for (const q of incomingQuestions) {
    next[q.key] = current[q.key] ?? buildQuestionAnswerState(q);
  }
  return next;
}

export function computeProjectTaskProgress(
  counts:
    | { todo: number; in_progress: number; done: number; failed: number }
    | undefined,
): { done: number; total: number } {
  if (!counts) {
    return { done: 0, total: 0 };
  }
  const total =
    counts.todo + counts.in_progress + counts.done + counts.failed;
  return { done: counts.done, total };
}

export function reconcileProjectsOnRefresh(
  _current: DashboardProjectItem[],
  incoming: DashboardProjectItem[],
): DashboardProjectItem[] {
  return incoming;
}

export function removeRevokedToken<T extends { id: string }>(
  tokens: readonly T[],
  revokedId: string,
): T[] {
  return tokens.filter((t) => t.id !== revokedId);
}
