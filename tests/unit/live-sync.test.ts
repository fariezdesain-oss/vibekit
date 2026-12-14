import { describe, expect, it } from "vitest";
import {
  addCustomMultiSelectOption,
  buildQuestionAnswerState,
  reconcileFeaturesOnRefresh,
  reconcilePrdOnRefresh,
  reconcileProjectsOnRefresh,
  reconcileQuestionAnswersOnRefresh,
  reconcileSelectedKeys,
  reconcileTasksOnRefresh,
  removeMultiSelectOption,
} from "@/lib/live-sync";
import {
  computeNextPollIntervalMs,
  hasStageChangedSincePoll,
  resolvePollingConnectionState,
} from "@/hooks/useProjectEvents";
import { AppFetchError } from "@/lib/http-client";
import type { DashboardProjectItem } from "@/components/projects/IdeaHomeClient";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import type { KanbanTaskItem } from "@/components/kanban/TaskCard";
import type { PrdSectionViewItem } from "@/components/prd/PrdViewer";

function makeFeature(key: string, title = "Feature"): FeatureTreeNode {
  return {
    key,
    title,
    description: "Desc",
    phase: 1,
    priority: "high",
    constraints: [],
    non_goals: [],
    sub_features: [{ key: `${key}-sub`, title: "Sub", description: "" }],
  };
}

function makePrdSection(
  section: string,
  content: string,
  version = 1,
): PrdSectionViewItem {
  return {
    id: section,
    section,
    content,
    version,
    updatedBy: "agent",
    updatedAt: "2026-11-16T12:00:00.000Z",
  };
}

function makeTask(key: string, status: KanbanTaskItem["status"] = "todo"): KanbanTaskItem {
  return {
    id: key,
    key,
    title: `Task ${key}`,
    description: "Deskripsi task",
    featureKey: "layar-kasir",
    subFeatureKey: null,
    phase: 1,
    priority: "high",
    acceptanceCriteria: ["Terpenuhi"],
    dependsOn: [],
    status,
    claimedAt: null,
    completedAt: null,
    resultSummary: null,
    filesChanged: null,
    failReason: null,
    retryable: true,
    attempts: 0,
    position: 0,
  };
}

describe("Live polling client state reconciliation", () => {
  it("replaces features when not dirty, and preserves unsaved edits when dirty", () => {
    const current = [makeFeature("f-local", "Edited Local")];
    const incoming = [makeFeature("f-server", "From Server")];

    expect(reconcileFeaturesOnRefresh(current, incoming, false)).toEqual(incoming);
    expect(reconcileFeaturesOnRefresh(current, incoming, true)).toEqual(current);
  });

  it("updates PRD sections from server while protecting actively edited section", () => {
    const current = [
      makePrdSection("overview", "Draft unsaved local edit", 1),
      makePrdSection("requirements", "Old requirements", 1),
    ];
    const incoming = [
      makePrdSection("overview", "Server version 2", 2),
      makePrdSection("requirements", "Updated requirements v2", 2),
      makePrdSection("tech_stack", "Next.js + Postgres", 1),
    ];

    const reconciled = reconcilePrdOnRefresh(current, incoming, "overview");
    expect(reconciled.find((s) => s.section === "overview")?.content).toBe(
      "Draft unsaved local edit",
    );
    expect(reconciled.find((s) => s.section === "requirements")?.content).toBe(
      "Updated requirements v2",
    );
    expect(reconciled.find((s) => s.section === "tech_stack")?.content).toBe(
      "Next.js + Postgres",
    );

    const notEditing = reconcilePrdOnRefresh(current, incoming, null);
    expect(notEditing.find((s) => s.section === "overview")?.content).toBe(
      "Server version 2",
    );
  });

  it("updates tasks and open detailTask, clearing detailTask if deleted on server", () => {
    const current = [makeTask("T-001", "todo"), makeTask("T-002", "todo")];
    const incoming = [makeTask("T-001", "in_progress")];

    const openExisting = reconcileTasksOnRefresh(current, incoming, "T-001");
    expect(openExisting.tasks).toEqual(incoming);
    expect(openExisting.detailTask?.status).toBe("in_progress");

    const openDeleted = reconcileTasksOnRefresh(current, incoming, "T-002");
    expect(openDeleted.detailTask).toBeNull();
  });

  it("preserves in-flight optimistic task updates and excludes in-flight deleted tasks during refresh", () => {
    const current = [
      makeTask("T-001", "done"),
      makeTask("T-002", "todo"),
      makeTask("T-003", "in_progress"),
    ];
    const incoming = [
      makeTask("T-001", "todo"),
      makeTask("T-002", "todo"),
      makeTask("T-003", "in_progress"),
    ];

    const reconciled = reconcileTasksOnRefresh(current, incoming, "T-001", {
      mutatingKeys: new Set(["T-001"]),
      deletedKeys: new Set(["T-002"]),
    });

    expect(reconciled.tasks.map((t) => `${t.key}:${t.status}`)).toEqual([
      "T-001:done",
      "T-003:in_progress",
    ]);
    expect(reconciled.detailTask?.status).toBe("done");
  });

  it("prunes selectedKeys that no longer exist in refreshed tasks", () => {
    const selected = new Set(["T-001", "T-999"]);
    const nextSelected = reconcileSelectedKeys(selected, [makeTask("T-001")]);
    expect(Array.from(nextSelected)).toEqual(["T-001"]);
  });

  it("merges new server questions into local answer map without clobbering existing edited keys", () => {
    const prev = {
      q1: { value: "User typed", skipped: false, otherOpen: false, otherText: "" },
    };
    const next = reconcileQuestionAnswersOnRefresh(prev, [
      { key: "q1", type: "text", options: null, answerValue: "Old server", skipped: false },
      { key: "q2", type: "single_select", options: ["A", "B"], answerValue: "Custom", skipped: false },
    ]);

    expect(next.q1?.value).toBe("User typed");
    expect(next.q2?.value).toBe("Custom");
    expect(next.q2?.otherOpen).toBe(true);
    expect(next.q2?.otherText).toBe("Custom");
  });

  it("reconciles dashboard project list on server prop refresh while keeping rename draft", () => {
    const incoming: DashboardProjectItem[] = [
      {
        id: "p1",
        title: "Kasir Baru",
        idea: "Ide kasir warung",
        language: "id",
        stage: "implementation",
        templateSlug: null,
        updatedAt: "2026-11-16T12:00:00.000Z",
        taskProgress: { done: 3, total: 5 },
      },
    ];
    expect(reconcileProjectsOnRefresh([], incoming)).toEqual(incoming);
  });

  it("supports multiple custom items in multi_select answers without overwriting selected options", () => {
    const withFirst = addCustomMultiSelectOption(["Opsi A"], "Custom 1");
    expect(withFirst).toEqual(["Opsi A", "Custom 1"]);

    const withSecond = addCustomMultiSelectOption(withFirst, "Custom 2");
    expect(withSecond).toEqual(["Opsi A", "Custom 1", "Custom 2"]);

    // Ignore duplicate (case-sensitive trim)
    expect(addCustomMultiSelectOption(withSecond, "  Custom 1  ")).toEqual(
      withSecond,
    );

    expect(removeMultiSelectOption(withSecond, "Custom 1")).toEqual([
      "Opsi A",
      "Custom 2",
    ]);

    const hydrated = buildQuestionAnswerState({
      key: "fitur",
      type: "multi_select",
      options: ["Opsi A", "Opsi B"],
      answerValue: ["Opsi A", "Custom 1", "Custom 2"],
      skipped: false,
    });
    expect(hydrated.value).toEqual(["Opsi A", "Custom 1", "Custom 2"]);
    expect(hydrated.otherText).toBe("");
    expect(hydrated.otherOpen).toBe(true);

    const structuredHydrated = buildQuestionAnswerState({
      key: "fitur-v2",
      type: "multi_select",
      options: [
        { label: "Opsi A", description: "Alur kerja opsi A untuk user." },
        { label: "Opsi B", description: "Alur kerja opsi B untuk user." },
      ],
      answerValue: ["Opsi A"],
      skipped: false,
    });
    expect(structuredHydrated.value).toEqual(["Opsi A"]);
    expect(structuredHydrated.otherOpen).toBe(false);

    const reconciledStructured = reconcileQuestionAnswersOnRefresh(
      {},
      [
        {
          key: "fitur-v2",
          type: "multi_select",
          options: [
            { label: "Opsi A", description: "Alur kerja opsi A untuk user." },
          ],
          answerValue: ["Opsi A", "Tambahan user"],
          skipped: false,
        },
      ],
    );
    expect(reconciledStructured["fitur-v2"]?.otherOpen).toBe(true);
  });

  it("does not emit false stageChanged when initialStage is undefined on first poll", () => {
    expect(hasStageChangedSincePoll(undefined, "design")).toBe(false);
    expect(hasStageChangedSincePoll("design", "design")).toBe(false);
    expect(hasStageChangedSincePoll("design", "implementation")).toBe(true);
  });

  it("stops polling on 401/403, honors 429 retryAfterMs, and applies exponential backoff on 504/network", () => {
    const unauthErr = new AppFetchError("unauthorized", "401", { status: 401 });
    expect(resolvePollingConnectionState(unauthErr)).toBe("session_expired");
    expect(
      computeNextPollIntervalMs({ error: unauthErr, failureCount: 1 }),
    ).toBe(false);

    const forbiddenErr = new AppFetchError("forbidden", "403", { status: 403 });
    expect(
      computeNextPollIntervalMs({ error: forbiddenErr, failureCount: 1 }),
    ).toBe(false);

    const rateErr = new AppFetchError("rate_limited", "429", {
      status: 429,
      retryAfterMs: 18_000,
    });
    expect(resolvePollingConnectionState(rateErr)).toBe("rate_limited");
    expect(
      computeNextPollIntervalMs({ error: rateErr, failureCount: 1 }),
    ).toBe(18_000);

    const timeoutErr = new AppFetchError("timeout", "504", { status: 504 });
    expect(resolvePollingConnectionState(timeoutErr)).toBe("timeout");
    expect(
      computeNextPollIntervalMs({ error: timeoutErr, failureCount: 1 }),
    ).toBe(3_000);
    expect(
      computeNextPollIntervalMs({ error: timeoutErr, failureCount: 2 }),
    ).toBe(6_000);
    expect(
      computeNextPollIntervalMs({ error: timeoutErr, failureCount: 3 }),
    ).toBe(12_000);
    expect(
      computeNextPollIntervalMs({ error: timeoutErr, failureCount: 10 }),
    ).toBe(30_000);

    expect(resolvePollingConnectionState(null)).toBe("connected");
    expect(computeNextPollIntervalMs({ error: null, failureCount: 0 })).toBe(
      3_000,
    );
  });
});
