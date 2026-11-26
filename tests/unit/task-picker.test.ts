import { describe, expect, it } from "vitest";
import {
  compareKanbanTaskOrder,
  pickNextEligibleTask,
  type TaskCandidate,
} from "@/core/task-picker";

function candidate(overrides: Partial<TaskCandidate>): TaskCandidate {
  return {
    id: overrides.key ?? "id",
    key: "T-001",
    phase: 1,
    priority: "medium",
    position: 0,
    status: "todo",
    dependsOn: [],
    claimedAt: null,
    retryable: true,
    ...overrides,
  };
}

describe("Task picker deterministic rules", () => {
  const now = new Date("2026-11-16T12:00:00.000Z");

  it("orders by phase ascending, priority (high > medium > low), then position ascending", () => {
    const tasks: TaskCandidate[] = [
      candidate({ key: "T-001", phase: 2, priority: "high", position: 0 }),
      candidate({ key: "T-002", phase: 1, priority: "low", position: 0 }),
      candidate({ key: "T-003", phase: 1, priority: "high", position: 2 }),
      candidate({ key: "T-004", phase: 1, priority: "high", position: 1 }),
    ];

    const res = pickNextEligibleTask(tasks, now);
    expect(res.task?.key).toBe("T-004");
  });

  it("orders Kanban cards with compareKanbanTaskOrder by phase, priority (high > medium > low), position, then key", () => {
    const tasks = [
      candidate({ key: "T-001", phase: 1, priority: "medium", position: 0 }),
      candidate({ key: "T-002", phase: 2, priority: "high", position: 1 }),
      candidate({ key: "T-003", phase: 1, priority: "high", position: 2 }),
      candidate({ key: "T-004", phase: 1, priority: "low", position: 3 }),
    ];

    const sortedKeys = [...tasks]
      .sort(compareKanbanTaskOrder)
      .map((t) => t.key);

    expect(sortedKeys).toEqual(["T-003", "T-001", "T-004", "T-002"]);
  });

  it("skips tasks whose depends_on are not done", () => {
    const tasks: TaskCandidate[] = [
      candidate({ key: "T-001", status: "in_progress", claimedAt: now }),
      candidate({
        key: "T-002",
        phase: 1,
        priority: "high",
        dependsOn: ["T-001"],
      }),
      candidate({ key: "T-003", phase: 2, priority: "low", dependsOn: [] }),
    ];

    const res = pickNextEligibleTask(tasks, now);
    expect(res.task?.key).toBe("T-003");
  });

  it("reclaims stale in_progress tasks (> 2 hours) and retryable failed tasks", () => {
    const threeHoursAgo = new Date(now.getTime() - 3 * 60 * 60 * 1000);
    const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);

    const staleRes = pickNextEligibleTask(
      [
        candidate({ key: "T-001", status: "in_progress", claimedAt: threeHoursAgo }),
        candidate({ key: "T-002", status: "in_progress", claimedAt: tenMinutesAgo }),
      ],
      now,
    );
    expect(staleRes.task?.key).toBe("T-001");

    const retryRes = pickNextEligibleTask(
      [
        candidate({ key: "T-001", status: "failed", retryable: false }),
        candidate({ key: "T-002", status: "failed", retryable: true }),
      ],
      now,
    );
    expect(retryRes.task?.key).toBe("T-002");
  });

  it("returns exact reason (all_done | waiting_in_progress | blocked) when no task is eligible", () => {
    expect(
      pickNextEligibleTask([candidate({ key: "T-001", status: "done" })], now),
    ).toEqual({ task: null, reason: "all_done" });

    expect(
      pickNextEligibleTask(
        [
          candidate({ key: "T-001", status: "in_progress", claimedAt: now }),
          candidate({ key: "T-002", status: "todo", dependsOn: ["T-001"] }),
        ],
        now,
      ),
    ).toEqual({ task: null, reason: "waiting_in_progress" });

    expect(
      pickNextEligibleTask(
        [
          candidate({ key: "T-001", status: "failed", retryable: false }),
          candidate({ key: "T-002", status: "todo", dependsOn: ["T-001"] }),
        ],
        now,
      ),
    ).toEqual({ task: null, reason: "blocked" });
  });

  it("prioritizes todo tasks over retryable failed tasks to avoid immediate retry loops", () => {
    const tasks: TaskCandidate[] = [
      candidate({
        key: "T-001",
        phase: 1,
        priority: "high",
        position: 0,
        status: "failed",
        retryable: true,
        attempts: 1,
      }),
      candidate({
        key: "T-002",
        phase: 2,
        priority: "low",
        position: 1,
        status: "todo",
        attempts: 0,
      }),
    ];

    const res = pickNextEligibleTask(tasks, now);
    expect(res.task?.key).toBe("T-002");
  });

  it("stops reclaiming retryable failed tasks once MAX_RETRYABLE_ATTEMPTS is reached", () => {
    const tasks: TaskCandidate[] = [
      candidate({
        key: "T-001",
        status: "failed",
        retryable: true,
        attempts: 3,
      }),
    ];

    expect(pickNextEligibleTask(tasks, now)).toEqual({
      task: null,
      reason: "blocked",
    });
  });

  it("distinguishes no_tasks from all_done and classifies stale in_progress design-gated tasks as waiting_design", () => {
    expect(pickNextEligibleTask([], now)).toEqual({
      task: null,
      reason: "no_tasks",
    });

    const threeHoursAgo = new Date(now.getTime() - 3 * 60 * 60 * 1000);
    expect(
      pickNextEligibleTask(
        [
          candidate({
            key: "T-010",
            status: "in_progress",
            claimedAt: threeHoursAgo,
            designPageKey: "halaman-utama",
            designPageStatus: "drafted",
          }),
        ],
        now,
      ),
    ).toEqual({
      task: null,
      reason: "waiting_design",
      waitingPages: ["halaman-utama"],
    });
  });
});

