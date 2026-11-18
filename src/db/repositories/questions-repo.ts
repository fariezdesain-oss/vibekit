import { and, asc, count, eq } from "drizzle-orm";
import { getDb, withTransaction } from "@/db/client";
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
) {
  return withTransaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const existingQuestions = await tx
      .select({
        id: questions.id,
        answerId: answers.id,
      })
      .from(questions)
      .leftJoin(answers, eq(answers.questionId, questions.id))
      .where(eq(questions.projectId, projectId));

    const answeredCount = existingQuestions.filter(
      (q) => q.answerId !== null,
    ).length;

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
    await tx
      .update(projects)
      .set({
        stage: nextStage,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId));

    await recordEventInTx(tx, projectId, "questions.saved", {
      count: inserted.length,
    });

    return { ok: true as const, project, questions: inserted };
  });
}

export async function upsertAnswerTx(
  userId: string,
  projectId: string,
  input: SaveAnswerItemInput,
) {
  return withTransaction(async (tx) => {
    const [row] = await tx
      .select({
        questionId: questions.id,
      })
      .from(questions)
      .innerJoin(projects, eq(questions.projectId, projects.id))
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.userId, userId),
          eq(questions.key, input.key),
        ),
      )
      .limit(1);

    if (!row) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const now = new Date();
    const [saved] = await tx
      .insert(answers)
      .values({
        questionId: row.questionId,
        value: input.skipped ? null : (input.value ?? null),
        skipped: input.skipped,
        answeredAt: now,
      })
      .onConflictDoUpdate({
        target: answers.questionId,
        set: {
          value: input.skipped ? null : (input.value ?? null),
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
    const [project] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);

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
        (!Array.isArray(q.value) || q.value.length > 0)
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
        answersSubmittedAt: project.answersSubmittedAt ?? now,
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

