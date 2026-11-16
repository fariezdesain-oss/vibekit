import { describe, expect, it } from "vitest";
import { canOverwriteQuestions, canSubmitAnswers } from "@/db/repositories/questions-repo";
import { computeProjectTaskProgress } from "@/lib/live-sync";

describe("Questions repository rules", () => {
  it("prevents overwriting questions once any answer exists or answers were submitted", () => {
    expect(canOverwriteQuestions(0, null)).toBe(true);
    expect(canOverwriteQuestions(1, null)).toBe(false);
    expect(canOverwriteQuestions(0, new Date())).toBe(false);
  });

  it("allows submitting answers when at least one question is answered or all are skipped", () => {
    expect(canSubmitAnswers(5, 1, 0)).toBe(true);
    expect(canSubmitAnswers(5, 0, 5)).toBe(true);
    expect(canSubmitAnswers(5, 0, 4)).toBe(false);
    expect(canSubmitAnswers(0, 0, 0)).toBe(false);
  });

  it("computes project task progress (done and total) from task status counts", () => {
    expect(computeProjectTaskProgress(undefined)).toEqual({ done: 0, total: 0 });
    expect(
      computeProjectTaskProgress({ todo: 3, in_progress: 1, done: 4, failed: 1 }),
    ).toEqual({ done: 4, total: 9 });
  });
});

