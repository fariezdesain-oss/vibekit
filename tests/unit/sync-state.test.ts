import { describe, expect, it, vi } from "vitest";
import {
  computeProjectSyncState,
  findUncoveredFeatureKeys,
} from "@/core/sync-state";

describe("Upstream-to-downstream project sync state", () => {
  it("detects parent features that have no tasks mapped yet", () => {
    expect(
      findUncoveredFeatureKeys(
        ["kasir", "stok", "diskon"],
        ["kasir", "kasir", "stok"],
      ),
    ).toEqual(["diskon"]);

    expect(
      findUncoveredFeatureKeys(["kasir", "stok"], ["kasir", "stok"]),
    ).toEqual([]);
  });

  it("stays idle during normal initial progression", () => {
    const atQuestions = computeProjectSyncState({
      stage: "questions",
      prdDoneCount: 0,
      totalTasks: 0,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 10,
        structureSavedId: 0,
        prdUpdatedId: 0,
        tasksCreatedId: 0,
      },
    });
    expect(atQuestions.needsSync).toBe(false);

    const atTasks = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 10,
        structureSavedId: 20,
        prdUpdatedId: 30,
        tasksCreatedId: 40,
      },
    });
    expect(atTasks.needsSync).toBe(false);
  });

  it("flags PRD and tasks for update when answers are re-submitted in tasks stage", () => {
    const state = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 50,
        structureSavedId: 20,
        prdUpdatedId: 30,
        tasksCreatedId: 40,
      },
    });

    expect(state.needsSync).toBe(true);
    expect(state.answersUpdated).toBe(true);
    expect(state.structureNeedsUpdate).toBe(true);
    expect(state.prdNeedsUpdate).toBe(true);
    expect(state.tasksNeedsUpdate).toBe(true);

    // If agent updates structure first and exposes a new uncovered feature, PRD and tasks remain due.
    const afterStructureUpdatedWithNewFeature = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: ["fitur-dari-jawaban"],
      events: {
        answersSubmittedId: 50,
        structureSavedId: 52,
        prdUpdatedId: 30,
        tasksCreatedId: 40,
      },
    });
    expect(afterStructureUpdatedWithNewFeature.structureNeedsUpdate).toBe(false);
    expect(afterStructureUpdatedWithNewFeature.structureUpdated).toBe(true);
    expect(afterStructureUpdatedWithNewFeature.prdNeedsUpdate).toBe(true);
    expect(afterStructureUpdatedWithNewFeature.tasksNeedsUpdate).toBe(true);

    // Once PRD is updated (id=55) while tasks haven't synced (id=40 < 50), PRD clears but tasks stay due.
    const afterPrdSync = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 50,
        structureSavedId: 20,
        prdUpdatedId: 55,
        tasksCreatedId: 40,
      },
    });
    expect(afterPrdSync.prdNeedsUpdate).toBe(false);
    expect(afterPrdSync.tasksNeedsUpdate).toBe(true);
    expect(afterPrdSync.answersUpdated).toBe(true);
    expect(afterPrdSync.needsSync).toBe(true);

    // Once tasks are also updated (id=60 >= 50), sync clears cleanly even without re-saving structure.
    const cleared = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 50,
        structureSavedId: 20,
        prdUpdatedId: 55,
        tasksCreatedId: 60,
      },
    });
    expect(cleared.needsSync).toBe(false);
    expect(cleared.answersUpdated).toBe(false);
    expect(cleared.structureNeedsUpdate).toBe(false);
  });

  it("keeps requiring tasks sync when a newly added feature has no tasks yet", () => {
    const afterFeatureAdded = computeProjectSyncState({
      stage: "done",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: ["fitur-diskon"],
      events: {
        answersSubmittedId: 10,
        structureSavedId: 60,
        prdUpdatedId: 30,
        tasksCreatedId: 40,
      },
    });
    expect(afterFeatureAdded.needsSync).toBe(true);
    expect(afterFeatureAdded.structureUpdated).toBe(true);
    expect(afterFeatureAdded.prdNeedsUpdate).toBe(true);
    expect(afterFeatureAdded.tasksNeedsUpdate).toBe(true);
    expect(afterFeatureAdded.uncoveredFeatures).toEqual(["fitur-diskon"]);

    // Even after PRD is updated, tasksNeedsUpdate stays true until tasks cover the new feature.
    const afterPrdUpdated = computeProjectSyncState({
      stage: "done",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: ["fitur-diskon"],
      events: {
        answersSubmittedId: 10,
        structureSavedId: 60,
        prdUpdatedId: 65,
        tasksCreatedId: 40,
      },
    });
    expect(afterPrdUpdated.prdNeedsUpdate).toBe(true);
    expect(afterPrdUpdated.tasksNeedsUpdate).toBe(true);

    // Once tasks are appended for the new feature, sync is complete.
    const afterTasksAppended = computeProjectSyncState({
      stage: "implementation",
      prdDoneCount: 7,
      totalTasks: 7,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 10,
        structureSavedId: 60,
        prdUpdatedId: 65,
        tasksCreatedId: 70,
      },
    });
    expect(afterTasksAppended.needsSync).toBe(false);
  });

  it("includes tasks.bulk_deleted in getLatestSyncEventIds so bulk task deletion updates tasksCreatedId watermark", async () => {
    vi.doMock("@/db/client", () => ({
      getDb: () => ({
        select: () => ({
          from: () => ({
            where: () => ({
              groupBy: async () => [
                { type: "structure.saved", latestId: 20 },
                { type: "tasks.bulk_deleted", latestId: 25 },
              ],
            }),
          }),
        }),
      }),
    }));

    try {
      const { getLatestSyncEventIds } = await import(
        "@/db/repositories/events-repo"
      );
      const watermark = await getLatestSyncEventIds("proj-1");
      expect(watermark.structureSavedId).toBe(20);
      expect(watermark.tasksCreatedId).toBe(25);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });
});
