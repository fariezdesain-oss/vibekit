import { describe, expect, it } from "vitest";
import {
  deriveMapBannerState,
  derivePrdBannerState,
  deriveQuestionsBannerState,
  deriveTasksBannerState,
} from "@/lib/agent-progress";

describe("Agent progress banner state derivation", () => {
  describe("Questions page", () => {
    it("stays in loading while waiting for agent to save questions", () => {
      const state = deriveQuestionsBannerState({
        stage: "idea",
        questionCount: 0,
        answersSubmitted: false,
        structureReady: false,
      });
      expect(state.status).toBe("loading");
      expect(state.title).toContain("Menunggu agent");
    });

    it("switches to completed checkmark once questions arrive from agent", () => {
      const state = deriveQuestionsBannerState({
        stage: "questions",
        questionCount: 5,
        answersSubmitted: false,
        structureReady: false,
      });
      expect(state.status).toBe("completed");
      expect(state.statusLabel).toBe("Output diterima");
    });

    it("returns to loading after user submits answers until structure is generated", () => {
      const loadingState = deriveQuestionsBannerState({
        stage: "questions",
        questionCount: 5,
        answersSubmitted: true,
        structureReady: false,
      });
      expect(loadingState.status).toBe("loading");
      expect(loadingState.title).toContain("peta fitur");

      const doneState = deriveQuestionsBannerState({
        stage: "prd",
        questionCount: 5,
        answersSubmitted: true,
        structureReady: true,
      });
      expect(doneState.status).toBe("completed");
      expect(doneState.statusLabel).toBe("Selesai");

      const resyncState = deriveQuestionsBannerState({
        stage: "tasks",
        questionCount: 5,
        answersSubmitted: true,
        structureReady: true,
        answersUpdatedAfterSync: true,
      });
      expect(resyncState.status).toBe("loading");
      expect(resyncState.statusLabel).toBe("Perlu sinkronisasi");
    });
  });

  describe("Map page", () => {
    it("keeps loading when features are empty or after structure is approved waiting for PRD", () => {
      expect(
        deriveMapBannerState({ featureCount: 0, prdDoneCount: 0 }).status,
      ).toBe("loading");

      const reviewStructure = deriveMapBannerState({
        featureCount: 4,
        prdDoneCount: 0,
        structureApproved: false,
      });
      expect(reviewStructure.status).toBe("completed");
      expect(reviewStructure.statusLabel).toBe("Siap ditinjau");

      const waitingPrd = deriveMapBannerState({
        featureCount: 4,
        prdDoneCount: 0,
        structureApproved: true,
      });
      expect(waitingPrd.status).toBe("loading");
      expect(waitingPrd.title).toContain("Menunggu agent");
    });

    it("switches to completed once agent produces PRD sections", () => {
      const partialPrd = deriveMapBannerState({
        featureCount: 4,
        prdDoneCount: 3,
      });
      expect(partialPrd.status).toBe("completed");
      expect(partialPrd.title).toContain("3/7");

      const fullPrd = deriveMapBannerState({
        featureCount: 4,
        prdDoneCount: 7,
      });
      expect(fullPrd.status).toBe("completed");
      expect(fullPrd.statusLabel).toBe("Selesai");

      const uncovered = deriveMapBannerState({
        featureCount: 5,
        prdDoneCount: 7,
        uncoveredFeatureCount: 1,
      });
      expect(uncovered.status).toBe("loading");
      expect(uncovered.statusLabel).toBe("Perlu sinkronisasi");
      expect(uncovered.title).toContain("1 fitur tambahan");
    });
  });

  describe("PRD page", () => {
    it("keeps loading while PRD sections are incomplete or after PRD is approved waiting for tasks", () => {
      const writingPrd = derivePrdBannerState({
        doneCount: 4,
        totalSections: 7,
        tasksCount: 0,
      });
      expect(writingPrd.status).toBe("loading");
      expect(writingPrd.title).toContain("4/7");

      const reviewPrd = derivePrdBannerState({
        doneCount: 7,
        totalSections: 7,
        tasksCount: 0,
        prdApproved: false,
      });
      expect(reviewPrd.status).toBe("completed");
      expect(reviewPrd.statusLabel).toBe("Siap ditinjau");

      const waitingTasks = derivePrdBannerState({
        doneCount: 7,
        totalSections: 7,
        tasksCount: 0,
        prdApproved: true,
      });
      expect(waitingTasks.status).toBe("loading");
      expect(waitingTasks.title).toContain("7/7");
      expect(waitingTasks.title).toContain("task");
    });

    it("switches to completed checkmark once all PRD sections and tasks exist", () => {
      const state = derivePrdBannerState({
        doneCount: 7,
        totalSections: 7,
        tasksCount: 8,
      });
      expect(state.status).toBe("completed");
      expect(state.statusLabel).toBe("Selesai");

      const resync = derivePrdBannerState({
        doneCount: 7,
        totalSections: 7,
        tasksCount: 8,
        syncState: {
          needsSync: true,
          prdNeedsUpdate: true,
          uncoveredFeatures: ["fitur-diskon"],
        },
      });
      expect(resync.status).toBe("loading");
      expect(resync.statusLabel).toBe("Perlu sinkronisasi");
    });
  });

  describe("Tasks / Kanban page", () => {
    it("shows review state before Kerjakan Agent and loading once approved or ongoing", () => {
      expect(deriveTasksBannerState({ tasks: [] }).status).toBe("loading");

      const readyForReview = deriveTasksBannerState({
        tasks: [
          { status: "todo", retryable: true },
          { status: "todo", retryable: true },
        ],
        executionApproved: false,
      });
      expect(readyForReview.status).toBe("completed");
      expect(readyForReview.statusLabel).toBe("Siap ditinjau");

      const partialUnapproved = deriveTasksBannerState({
        tasks: [
          { status: "done", retryable: true },
          { status: "todo", retryable: true },
        ],
        executionApproved: false,
      });
      expect(partialUnapproved.status).toBe("completed");
      expect(partialUnapproved.statusLabel).toBe("Siap ditinjau");

      const running = deriveTasksBannerState({
        tasks: [
          { status: "done", retryable: true },
          { status: "in_progress", retryable: true },
          { status: "todo", retryable: true },
        ],
        executionApproved: true,
      });
      expect(running.status).toBe("loading");
      expect(running.title).toContain("1/3");
    });

    it("returns blocked when remaining tasks failed with retryable=false, attempts>=3, or block downstream todos", () => {
      const blocked = deriveTasksBannerState({
        tasks: [
          { status: "done", retryable: true },
          { status: "failed", retryable: false },
        ],
      });
      expect(blocked.status).toBe("blocked");

      const exhaustedRetry = deriveTasksBannerState({
        tasks: [
          {
            key: "T-001",
            status: "failed",
            retryable: true,
            attempts: 3,
            dependsOn: [],
          },
          {
            key: "T-002",
            status: "todo",
            retryable: true,
            attempts: 0,
            dependsOn: ["T-001"],
          },
        ],
      });
      expect(exhaustedRetry.status).toBe("blocked");
    });

    it("switches to completed checkmark when all tasks are done, unless sync is required", () => {
      const done = deriveTasksBannerState({
        tasks: [
          { status: "done", retryable: true },
          { status: "done", retryable: true },
        ],
      });
      expect(done.status).toBe("completed");
      expect(done.statusLabel).toBe("Selesai");

      const resyncDone = deriveTasksBannerState({
        tasks: [
          { status: "done", retryable: true },
          { status: "done", retryable: true },
        ],
        syncState: {
          needsSync: true,
          tasksNeedsUpdate: true,
          uncoveredFeatures: ["fitur-baru"],
        },
      });
      expect(resyncDone.status).toBe("loading");
      expect(resyncDone.statusLabel).toBe("Perlu sinkronisasi");
    });

    it("returns blocked waiting_design banner when all remaining runnable tasks are gated by unapproved DesignKit pages", () => {
      const waitingDesign = deriveTasksBannerState({
        tasks: [
          {
            key: "T-001",
            status: "done",
            retryable: true,
            designPageKey: null,
          },
          {
            key: "T-002",
            status: "todo",
            retryable: true,
            dependsOn: ["T-001"],
            designPageKey: "layar-kasir",
          },
        ],
        executionApproved: true,
        designPageStatuses: {
          "layar-kasir": "drafted",
        },
      });
      expect(waitingDesign.status).toBe("blocked");
      expect(waitingDesign.statusLabel).toBe("Menunggu desain");

      const stillRunnableNonUi = deriveTasksBannerState({
        tasks: [
          {
            key: "T-001",
            status: "todo",
            retryable: true,
            designPageKey: null,
          },
          {
            key: "T-002",
            status: "todo",
            retryable: true,
            designPageKey: "layar-kasir",
          },
        ],
        executionApproved: true,
        designPageStatuses: {
          "layar-kasir": "drafted",
        },
      });
      expect(stillRunnableNonUi.status).toBe("loading");

      const blockedDepAndWaitingDesign = deriveTasksBannerState({
        tasks: [
          {
            key: "T-001",
            status: "failed",
            retryable: false,
            dependsOn: [],
            designPageKey: null,
          },
          {
            key: "T-002",
            status: "todo",
            retryable: true,
            dependsOn: ["T-001"],
            designPageKey: null,
          },
          {
            key: "T-003",
            status: "todo",
            retryable: true,
            dependsOn: [],
            designPageKey: "layar-kasir",
          },
        ],
        executionApproved: true,
        designPageStatuses: {
          "layar-kasir": "drafted",
        },
      });
      expect(blockedDepAndWaitingDesign.status).toBe("blocked");
      expect(blockedDepAndWaitingDesign.statusLabel).toBe("Menunggu desain");

      const activeInProgressRevisingDesign = deriveTasksBannerState({
        tasks: [
          {
            key: "T-001",
            status: "in_progress",
            retryable: true,
            dependsOn: [],
            designPageKey: "layar-kasir",
          },
        ],
        executionApproved: true,
        designPageStatuses: {
          "layar-kasir": "revising",
        },
      });
      expect(activeInProgressRevisingDesign.status).toBe("loading");
    });
  });
});
