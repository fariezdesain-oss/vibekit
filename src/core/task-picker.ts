import type { FeaturePriority } from "@/lib/schemas/structure";
import type { TaskStatus } from "@/lib/schemas/task";

export const STALE_CLAIM_MS = 2 * 60 * 60 * 1000; // 2 hours (§7.2)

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
}

export type TaskPickResult =
  | { task: TaskCandidate }
  | { task: null; reason: "all_done" | "blocked" | "waiting_in_progress" };

const PRIORITY_WEIGHT: Record<FeaturePriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function isStaleClaim(claimedAt: Date | null, now: Date): boolean {
  if (!claimedAt) return true;
  return now.getTime() - claimedAt.getTime() > STALE_CLAIM_MS;
}

export function isTaskEligible(
  task: TaskCandidate,
  statusByKey: Map<string, TaskStatus>,
  now: Date,
): boolean {
  const statusEligible =
    task.status === "todo" ||
    (task.status === "failed" && task.retryable) ||
    (task.status === "in_progress" && isStaleClaim(task.claimedAt, now));

  if (!statusEligible) {
    return false;
  }

  return task.dependsOn.every((depKey) => statusByKey.get(depKey) === "done");
}

export function compareTaskOrder(a: TaskCandidate, b: TaskCandidate): number {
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
  if (tasks.length === 0 || tasks.every((t) => t.status === "done")) {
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

  return {
    task: null,
    reason: hasActiveInProgress ? "waiting_in_progress" : "blocked",
  };
}

