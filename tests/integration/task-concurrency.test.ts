import { describe, expect, it } from "vitest";
import {
  pickNextEligibleTask,
  type TaskCandidate,
  type TaskPickResult,
} from "@/core/task-picker";

/**
 * In-memory atomic lock simulator mirroring the SKIP LOCKED claiming
 * invariant for concurrent callers when running tests without a live DB.
 */
async function simulateParallelClaims(
  candidates: TaskCandidate[],
  callerCount: number,
  now: Date = new Date(),
): Promise<TaskPickResult[]> {
  const state = candidates.map((c) => ({ ...c }));
  const lockedIds = new Set<string>();

  const attemptClaim = async (): Promise<TaskPickResult> => {
    await Promise.resolve();
    const unlocked = state.filter((t) => !lockedIds.has(t.id));
    const picked = pickNextEligibleTask(unlocked, now);
    if (!picked.task) {
      return picked;
    }
    lockedIds.add(picked.task.id);
    const target = state.find((t) => t.id === picked.task!.id);
    if (target) {
      target.status = "in_progress";
      target.claimedAt = now;
    }
    return { task: picked.task };
  };

  return Promise.all(Array.from({ length: callerCount }, () => attemptClaim()));
}

describe("Task concurrency claiming (SKIP LOCKED semantics)", () => {
  it("never hands the same task to 5 concurrent get_next_task callers", async () => {
    const tasks: TaskCandidate[] = [
      {
        id: "1",
        key: "T-001",
        phase: 1,
        priority: "high",
        position: 0,
        status: "todo",
        dependsOn: [],
        claimedAt: null,
        retryable: true,
      },
      {
        id: "2",
        key: "T-002",
        phase: 1,
        priority: "high",
        position: 1,
        status: "todo",
        dependsOn: [],
        claimedAt: null,
        retryable: true,
      },
      {
        id: "3",
        key: "T-003",
        phase: 1,
        priority: "medium",
        position: 2,
        status: "todo",
        dependsOn: [],
        claimedAt: null,
        retryable: true,
      },
      {
        id: "4",
        key: "T-004",
        phase: 2,
        priority: "high",
        position: 3,
        status: "todo",
        dependsOn: [],
        claimedAt: null,
        retryable: true,
      },
      {
        id: "5",
        key: "T-005",
        phase: 2,
        priority: "low",
        position: 4,
        status: "todo",
        dependsOn: [],
        claimedAt: null,
        retryable: true,
      },
    ];

    const claims = await simulateParallelClaims(tasks, 5);
    const claimedKeys = claims
      .map((c) => c.task?.key)
      .filter((k): k is string => Boolean(k));

    expect(claimedKeys).toHaveLength(5);
    expect(new Set(claimedKeys).size).toBe(5);
  });

  it("claims todo tasks before retryable failed tasks and ignores exhausted retries", async () => {
    const tasks: TaskCandidate[] = [
      {
        id: "1",
        key: "T-001",
        phase: 1,
        priority: "high",
        position: 0,
        status: "failed",
        dependsOn: [],
        claimedAt: null,
        retryable: true,
        attempts: 1,
      },
      {
        id: "2",
        key: "T-002",
        phase: 1,
        priority: "high",
        position: 1,
        status: "failed",
        dependsOn: [],
        claimedAt: null,
        retryable: true,
        attempts: 3,
      },
      {
        id: "3",
        key: "T-003",
        phase: 2,
        priority: "low",
        position: 2,
        status: "todo",
        dependsOn: [],
        claimedAt: null,
        retryable: true,
        attempts: 0,
      },
    ];

    const claims = await simulateParallelClaims(tasks, 3);
    const claimedKeys = claims
      .map((c) => c.task?.key)
      .filter((k): k is string => Boolean(k));

    expect(claimedKeys).toEqual(["T-003", "T-001"]);
  });
});

