import type { FeaturePriority } from "@/lib/schemas/structure";
import type { TaskStatus } from "@/lib/schemas/task";

export const STALE_CLAIM_MS = 2 * 60 * 60 * 1000; // 2 hours (§7.2)
export const MAX_RETRYABLE_ATTEMPTS = 3;

export interface TaskCandidate {
  id: string;
  key: string;
  phase: number;
  priority: FeaturePriority;
  position: number;
  status: TaskStatus;
  dependsOn: string[];
  claimedAt: Date | null;
  retryable: boolean;
  attempts?: number;
  designPageKey?: string | null;
  designPageStatus?: "planned" | "drafted" | "revising" | "approved" | null;
}

export type TaskPickResult =
  | { task: TaskCandidate }
  | {
      task: null;
      reason:
        | "all_done"
        | "no_tasks"
        | "blocked"
        | "waiting_in_progress"
        | "waiting_design";
      waitingPages?: string[];
    };

const PRIORITY_WEIGHT: Record<FeaturePriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function isStaleClaim(claimedAt: Date | null, now: Date): boolean {
  if (!claimedAt) return true;
  return now.getTime() - claimedAt.getTime() > STALE_CLAIM_MS;
}

export function isTaskGatedByDesign(task: TaskCandidate): boolean {
  if (!task.designPageKey) return false;
  if (!task.designPageStatus) return false; // deleted page -> not gated (§13.2)
  return task.designPageStatus !== "approved";
}

export function isTaskEligible(
  task: TaskCandidate,
  statusByKey: Map<string, TaskStatus>,
  now: Date,
): boolean {
  const statusEligible =
    task.status === "todo" ||
    (task.status === "failed" &&
      task.retryable &&
      (task.attempts ?? 0) < MAX_RETRYABLE_ATTEMPTS) ||
    (task.status === "in_progress" && isStaleClaim(task.claimedAt, now));

  if (!statusEligible) {
    return false;
  }

  if (isTaskGatedByDesign(task)) {
    return false;
  }

  return task.dependsOn.every((depKey) => statusByKey.get(depKey) === "done");
}

export function compareTaskOrder(a: TaskCandidate, b: TaskCandidate): number {
  const statusTierA = a.status === "failed" ? 1 : 0;
  const statusTierB = b.status === "failed" ? 1 : 0;
  if (statusTierA !== statusTierB) {
    return statusTierA - statusTierB;
  }
  if (a.phase !== b.phase) {
    return a.phase - b.phase;
  }
  const weightDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  if (weightDiff !== 0) {
    return weightDiff;
  }
  return a.position - b.position;
}

export function pickNextEligibleTask(
  tasks: TaskCandidate[],
  now: Date = new Date(),
): TaskPickResult {
  if (tasks.length === 0) {
    return { task: null, reason: "no_tasks" };
  }

  if (tasks.every((t) => t.status === "done")) {
    return { task: null, reason: "all_done" };
  }

  const statusByKey = new Map<string, TaskStatus>(
    tasks.map((t) => [t.key, t.status]),
  );

  const eligible = tasks
    .filter((t) => isTaskEligible(t, statusByKey, now))
    .sort(compareTaskOrder);

  if (eligible.length > 0) {
    return { task: eligible[0]! };
  }

  const hasActiveInProgress = tasks.some(
    (t) => t.status === "in_progress" && !isStaleClaim(t.claimedAt, now),
  );

  if (hasActiveInProgress) {
    return { task: null, reason: "waiting_in_progress" };
  }

  const waitingPages = [
    ...new Set(
      tasks
        .filter(
          (t) =>
            (t.status === "todo" ||
              (t.status === "failed" &&
                t.retryable &&
                (t.attempts ?? 0) < MAX_RETRYABLE_ATTEMPTS) ||
              (t.status === "in_progress" && isStaleClaim(t.claimedAt, now))) &&
            t.dependsOn.every((depKey) => statusByKey.get(depKey) === "done") &&
            isTaskGatedByDesign(t) &&
            Boolean(t.designPageKey),
        )
        .map((t) => t.designPageKey!),
    ),
  ];

  if (waitingPages.length > 0) {
    return { task: null, reason: "waiting_design", waitingPages };
  }

  return {
    task: null,
    reason: "blocked",
  };
}

