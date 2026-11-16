import { describe, expect, it } from "vitest";
import { simulateParallelClaims } from "@/db/repositories/tasks-repo";
import type { TaskCandidate } from "@/core/task-picker";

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
});

