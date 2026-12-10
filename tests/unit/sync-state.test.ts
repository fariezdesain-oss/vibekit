import { describe, expect, it, vi } from "vitest";
import {
  computeDesignSyncState,
  computeProjectSyncState,
  findUncoveredDesignFeatures,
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

    // Even after PRD is updated, PRD sync clears while tasksNeedsUpdate stays true until tasks cover the new feature.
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
    expect(afterPrdUpdated.prdNeedsUpdate).toBe(false);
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
      expect(watermark.designUpdatedId).toBe(0);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("tracks upstream Structure/PRD drift and Phase 1 vs Phase 2-4 feature coverage for DesignKit", async () => {
    const parentFeatures = [
      { key: "kasir", title: "Layar Kasir", phase: 1 },
      { key: "stok", title: "Kelola Stok", phase: 1 },
      { key: "laporan", title: "Laporan Bulanan", phase: 2 },
    ];

    const uncovered = findUncoveredDesignFeatures(parentFeatures, [
      { featureKeys: ["kasir"] },
    ]);
    expect(uncovered.uncoveredPhase1.map((f) => f.key)).toEqual(["stok"]);
    expect(uncovered.uncoveredLaterPhase.map((f) => f.key)).toEqual([
      "laporan",
    ]);

    // Legacy project without design.* events does not trigger false positive drift from old events,
    // while uncovered Phase 1 feature still surfaces and Phase 2 stays informational.
    const legacyState = computeDesignSyncState({
      designStatus: "done",
      designPages: [{ featureKeys: ["kasir", "stok"] }],
      parentFeatures,
      events: {
        answersSubmittedId: 5,
        structureSavedId: 10,
        prdUpdatedId: 15,
        tasksCreatedId: 0,
        designUpdatedId: 0,
      },
    });
    expect(legacyState.needsSync).toBe(false);
    expect(legacyState.uncoveredLaterPhaseFeatures.map((f) => f.key)).toEqual([
      "laporan",
    ]);

    // Upstream PRD/Structure update after latest design.* event raises needsSync.
    const driftedState = computeDesignSyncState({
      designStatus: "done",
      designPages: [{ featureKeys: ["kasir", "stok"] }],
      parentFeatures,
      events: {
        answersSubmittedId: 5,
        structureSavedId: 50,
        prdUpdatedId: 60,
        tasksCreatedId: 0,
        designUpdatedId: 40,
      },
    });
    expect(driftedState.needsSync).toBe(true);
    expect(driftedState.structureChangedSinceDesign).toBe(true);
    expect(driftedState.prdChangedSinceDesign).toBe(true);

    // After DesignKit saves updated page/plan (designUpdatedId >= 60), drift clears.
    const syncedState = computeDesignSyncState({
      designStatus: "building",
      designPages: [{ featureKeys: ["kasir", "stok"] }],
      parentFeatures,
      events: {
        answersSubmittedId: 5,
        structureSavedId: 50,
        prdUpdatedId: 60,
        tasksCreatedId: 0,
        designUpdatedId: 65,
      },
    });
    expect(syncedState.needsSync).toBe(false);

    vi.resetModules();
    vi.doMock("@/db/client", () => ({
      getDb: () => ({
        select: () => ({
          from: () => ({
            where: () => ({
              groupBy: async () => [
                { type: "prd.updated", latestId: 30 },
                { type: "design.page_saved", latestId: 42 },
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
      expect(watermark.prdUpdatedId).toBe(30);
      expect(watermark.designUpdatedId).toBe(42);
    } finally {
      vi.doUnmock("@/db/client");
    }

    vi.resetModules();
    vi.doMock("@/db/client", () => ({
      getDb: () => ({
        select: () => ({
          from: () => ({
            where: () => ({
              groupBy: async () => [
                { type: "structure.saved", latestId: 50 },
                { type: "task.updated", latestId: 55 },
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
      expect(watermark.tasksCreatedId).toBe(55);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });
});
