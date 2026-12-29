import { and, asc, count, eq } from "drizzle-orm";
import {
  extractQuestionOptionLabels,
  type QuestionOptionStored,
} from "@/core/question-options";
import {
  computeProjectMetadataBackfill,
  type ProjectMetadataBackfillInput,
} from "@/core/templates";
import { getDb, withTransaction } from "@/db/client";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { answers, projects, questions } from "@/db/schema";
import type {
  QuestionItemInput,
  SaveAnswerItemInput,
} from "@/lib/schemas/questions";

export function canOverwriteQuestions(
  answeredCount: number,
  answersSubmittedAt: Date | null,
): boolean {
  return answeredCount === 0 && answersSubmittedAt === null;
}

export function canSubmitAnswers(
  totalQuestions: number,
  answeredCount: number,
  skippedCount: number,
): boolean {
  if (totalQuestions === 0) return false;
  return answeredCount > 0 || skippedCount === totalQuestions;
}

export async function countQuestionsForProject(
  projectId: string,
): Promise<number> {
  const [row] = await getDb()
    .select({ total: count() })
    .from(questions)
    .where(eq(questions.projectId, projectId));
  return Number(row?.total ?? 0);
}

export async function listQuestionsWithAnswers(
  userId: string,
  projectId: string,
) {
  const [project] = await getDb()
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);

  if (!project) {
    return null;
  }

  const rows = await getDb()
    .select({
      id: questions.id,
      key: questions.key,
      position: questions.position,
      text: questions.text,
      type: questions.type,
      options: questions.options,
      allowOther: questions.allowOther,
      maxSelect: questions.maxSelect,
      answerValue: answers.value,
      skipped: answers.skipped,
      answeredAt: answers.answeredAt,
    })
    .from(questions)
    .leftJoin(answers, eq(answers.questionId, questions.id))
    .where(eq(questions.projectId, projectId))
    .orderBy(asc(questions.position));

  return { project, items: rows };
}

export async function saveQuestionsTx(
  userId: string,
  projectId: string,
  items: QuestionItemInput[],
  metadata?: ProjectMetadataBackfillInput,
) {
  try {
    return await withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    if (project.stage !== "idea" && project.stage !== "questions") {
      return { ok: false as const, code: "FORBIDDEN_STAGE" as const };
    }

    const existingQuestions = await tx
      .select({
        id: questions.id,
        answerId: answers.id,
        answerValue: answers.value,
        answerSkipped: answers.skipped,
      })
      .from(questions)
      .leftJoin(answers, eq(answers.questionId, questions.id))
      .where(eq(questions.projectId, projectId));

    const answeredCount = existingQuestions.filter((q) => {
      if (q.answerId === null) return false;
      if (q.answerSkipped) return true;
      if (q.answerValue === null || q.answerValue === undefined) return false;
      if (typeof q.answerValue === "string") {
        return q.answerValue.trim().length > 0;
      }
      if (Array.isArray(q.answerValue)) {
        return q.answerValue.some((item) => String(item).trim().length > 0);
      }
      return false;
    }).length;

    if (!canOverwriteQuestions(answeredCount, project.answersSubmittedAt)) {
      return { ok: false as const, code: "CONFLICT" as const };
    }

    await tx.delete(questions).where(eq(questions.projectId, projectId));

    const inserted = await tx
      .insert(questions)
      .values(
        items.map((item, idx) => ({
          projectId,
          key: item.key,
          position: idx,
          text: item.text,
          type: item.type,
          options: item.options ?? null,
          allowOther: item.allow_other ?? true,
          maxSelect: item.max_select ?? null,
        })),
      )
      .returning();

    const nextStage = project.stage === "idea" ? "questions" : project.stage;
    const backfill = metadata
      ? computeProjectMetadataBackfill(
          {
            platforms: project.platforms,
            storageMode: project.storageMode,
            templateSlug: project.templateSlug,
          },
          metadata,
        )
      : { patch: {}, filledFields: [] };

    const [updatedProject] = await tx
      .update(projects)
      .set({
        stage: nextStage,
        updatedAt: new Date(),
        ...backfill.patch,
      })
      .where(eq(projects.id, projectId))
      .returning();

    await recordEventInTx(tx, projectId, "questions.saved", {
      count: inserted.length,
      ...(backfill.filledFields.length > 0
        ? { metadataBackfilled: backfill.filledFields }
        : {}),
    });

    return {
      ok: true as const,
      project: updatedProject ?? {
        ...project,
        stage: nextStage,
        ...backfill.patch,
      },
      questions: inserted,
      metadataBackfilled: backfill.filledFields,
    };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return { ok: false as const, code: "CONFLICT" as const };
    }
    throw err;
  }
}

function validateAnswerAgainstQuestion(
  question: {
    type: string;
    options: QuestionOptionStored[] | null;
    allowOther: boolean;
    maxSelect: number | null;
  },
  input: SaveAnswerItemInput,
): { valid: true; normalizedValue: string | string[] | null } | { valid: false; message: string } {
  if (input.skipped || input.value === null || input.value === undefined) {
    return { valid: true, normalizedValue: null };
  }

  const optionLabels = extractQuestionOptionLabels(question.options);

  if (question.type === "multi_select") {
    if (!Array.isArray(input.value)) {
      return {
        valid: false,
        message: "Jawaban multi_select harus berupa daftar pilihan.",
      };
    }
    const items = [
      ...new Set(input.value.map((v) => v.trim()).filter(Boolean)),
    ];
    if (question.maxSelect && items.length > question.maxSelect) {
      return {
        valid: false,
        message: `Maksimal ${question.maxSelect} pilihan yang diperbolehkan.`,
      };
    }
    if (!question.allowOther && optionLabels.length > 0) {
      const allowed = new Set(optionLabels);
      if (items.some((item) => !allowed.has(item))) {
        return {
          valid: false,
          message: "Pilihan kustom tidak diizinkan untuk pertanyaan ini.",
        };
      }
    }
    return { valid: true, normalizedValue: items };
  }

  if (typeof input.value !== "string") {
    return {
      valid: false,
      message: "Jawaban harus berupa teks.",
    };
  }

  const trimmed = input.value.trim();
  if (
    question.type === "single_select" &&
    trimmed.length > 0 &&
    !question.allowOther &&
    optionLabels.length > 0 &&
    !optionLabels.includes(trimmed)
  ) {
    return {
      valid: false,
      message: "Pilihan kustom tidak diizinkan untuk pertanyaan ini.",
    };
  }

  return { valid: true, normalizedValue: trimmed };
}

export async function upsertAnswerTx(
  userId: string,
  projectId: string,
  input: SaveAnswerItemInput,
) {
  return withTransaction(async (tx) => {
    // Lock projects before questions to match saveQuestionsTx / deleteProjectForUser and prevent AB-BA deadlocks.
    const [lockedProject] = await awaitForUpdate(
      tx
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );
    if (!lockedProject) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const [row] = await awaitForUpdate(
      tx
        .select({
          questionId: questions.id,
          type: questions.type,
          options: questions.options,
          allowOther: questions.allowOther,
          maxSelect: questions.maxSelect,
        })
        .from(questions)
        .where(
          and(
            eq(questions.projectId, projectId),
            eq(questions.key, input.key),
          ),
        )
        .limit(1),
    );

    if (!row) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const validation = validateAnswerAgainstQuestion(row, input);
    if (!validation.valid) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: validation.message,
      };
    }

    const now = new Date();
    const [saved] = await tx
      .insert(answers)
      .values({
        questionId: row.questionId,
        value: validation.normalizedValue,
        skipped: input.skipped,
        answeredAt: now,
      })
      .onConflictDoUpdate({
        target: answers.questionId,
        set: {
          value: validation.normalizedValue,
          skipped: input.skipped,
          answeredAt: now,
        },
      })
      .returning();

    await tx
      .update(projects)
      .set({ updatedAt: now })
      .where(eq(projects.id, projectId));

    await recordEventInTx(tx, projectId, "answers.updated", {
      key: input.key,
      skipped: input.skipped,
    });

    return { ok: true as const, answer: saved };
  });
}

export async function submitAnswersTx(userId: string, projectId: string) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const qRows = await tx
      .select({
        id: questions.id,
        skipped: answers.skipped,
        value: answers.value,
      })
      .from(questions)
      .leftJoin(answers, eq(answers.questionId, questions.id))
      .where(eq(questions.projectId, projectId));

    let answeredCount = 0;
    let skippedCount = 0;
    for (const q of qRows) {
      if (q.skipped) {
        skippedCount += 1;
      } else if (
        q.value !== null &&
        q.value !== undefined &&
        (typeof q.value !== "string" || q.value.trim().length > 0) &&
        (!Array.isArray(q.value) ||
          q.value.some((v) => typeof v === "string" && v.trim().length > 0))
      ) {
        answeredCount += 1;
      }
    }

    if (!canSubmitAnswers(qRows.length, answeredCount, skippedCount)) {
      return { ok: false as const, code: "VALIDATION_FAILED" as const };
    }

    const now = new Date();
    const [updated] = await tx
      .update(projects)
      .set({
        answersSubmittedAt: now,
        updatedAt: now,
      })
      .where(eq(projects.id, projectId))
      .returning();

    await recordEventInTx(tx, projectId, "answers.submitted", {
      answeredCount,
      skippedCount,
    });

    return { ok: true as const, project: updated };
  });
}

