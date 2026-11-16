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
    });
  });

  describe("Map page", () => {
    it("keeps loading when features are empty or PRD has not started yet", () => {
      expect(
        deriveMapBannerState({ featureCount: 0, prdDoneCount: 0 }).status,
      ).toBe("loading");

      const waitingPrd = deriveMapBannerState({
        featureCount: 4,
        prdDoneCount: 0,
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
    });
  });

  describe("PRD page", () => {
    it("keeps loading while PRD sections are incomplete or waiting for tasks", () => {
      const writingPrd = derivePrdBannerState({
        doneCount: 4,
        totalSections: 7,
        tasksCount: 0,
      });
      expect(writingPrd.status).toBe("loading");
      expect(writingPrd.title).toContain("4/7");

      const waitingTasks = derivePrdBannerState({
        doneCount: 7,
        totalSections: 7,
        tasksCount: 0,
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
    });
  });

  describe("Tasks / Kanban page", () => {
    it("keeps loading while tasks are empty or implementation is ongoing", () => {
      expect(deriveTasksBannerState({ tasks: [] }).status).toBe("loading");

      const running = deriveTasksBannerState({
        tasks: [
          { status: "done", retryable: true },
          { status: "in_progress", retryable: true },
          { status: "todo", retryable: true },
        ],
      });
      expect(running.status).toBe("loading");
      expect(running.title).toContain("1/3");
    });

    it("returns blocked when remaining tasks failed with retryable=false", () => {
      const blocked = deriveTasksBannerState({
        tasks: [
          { status: "done", retryable: true },
          { status: "failed", retryable: false },
        ],
      });
      expect(blocked.status).toBe("blocked");
    });

    it("switches to completed checkmark when all tasks are done", () => {
      const done = deriveTasksBannerState({
        tasks: [
          { status: "done", retryable: true },
          { status: "done", retryable: true },
        ],
      });
      expect(done.status).toBe("completed");
      expect(done.statusLabel).toBe("Selesai");
    });
  });
});
