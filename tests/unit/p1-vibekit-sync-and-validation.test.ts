import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { diffRemovedStructureKeys } from "@/core/structure-validator";
import { computeProjectSyncState } from "@/core/sync-state";
import { events, projects, questions, tasks } from "@/db/schema";
import { saveAnswerItemSchema } from "@/lib/schemas/questions";

const { mockSelect, mockInsert, mockUpdate, mockDelete } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("@/db/client", async () => {
  const actual =
    await vi.importActual<typeof import("@/db/client")>("@/db/client");
  return {
    ...actual,
    getDb: vi.fn(),
    withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        select: mockSelect,
        insert: mockInsert,
        update: mockUpdate,
        delete: mockDelete,
      }),
  };
});

const requireSessionMock = vi.fn();
const getProjectForUserMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: getProjectForUserMock,
}));

import { deleteTaskEventsInTx, recordEventInTx } from "@/db/repositories/events-repo";
import { upsertAnswerTx } from "@/db/repositories/questions-repo";
import {
  bulkUpdateTaskStatusTx,
  linkTasksToDesignTx,
  updateManualTaskTx,
} from "@/db/repositories/tasks-repo";

describe("P1-9 / P1-10: Sync state, structure diff, event cleanup, events ?after validation & answer/bulk validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deleteTaskEventsInTx restricts deletion to task lifecycle event types and preserves tasks.created", async () => {
    let capturedWhere: unknown = null;
    const fakeTx = {
      delete: () => ({
        where: async (cond: unknown) => {
          capturedWhere = cond;
        },
      }),
    } as unknown as Parameters<typeof deleteTaskEventsInTx>[0];

    await deleteTaskEventsInTx(fakeTx, "proj-1", ["T-001"]);
    const query = new PgDialect().sqlToQuery(capturedWhere as SQL);
    expect(query.params).toContain("task.completed");
    expect(query.params).not.toContain("tasks.created");
  });

  it("recordEventInTx wraps PostgreSQL UNION branches in parentheses and preserves all sync watermark event types", async () => {
    let capturedWhere: unknown = null;
    const fakeTx = {
      insert: () => ({
        values: () => ({
          returning: async () => [
            {
              id: 1,
              projectId: "proj-1",
              type: "project.created",
              payload: {},
              createdAt: new Date(),
            },
          ],
        }),
      }),
      delete: () => ({
        where: async (cond: unknown) => {
          capturedWhere = cond;
        },
      }),
    } as unknown as Parameters<typeof recordEventInTx>[0];

    await recordEventInTx(fakeTx, "proj-1", "project.created", {});
    const query = new PgDialect().sqlToQuery(capturedWhere as SQL);
    expect(query.sql).toMatch(
      /SELECT\s+id\s+FROM\s+\(\s*\(\s*SELECT\s+id\s+FROM\s+events[\s\S]*?LIMIT\s+\$\d+\s*\)\s*UNION\s*\(\s*SELECT\s+MAX\(id\)/i,
    );
    for (const eventType of [
      "answers.submitted",
      "structure.saved",
      "prd.updated",
      "tasks.created",
      "tasks.bulk_updated",
      "task.updated",
      "task.deleted",
    ]) {
      expect(query.params).toContain(eventType);
    }
  });

  it("computeProjectSyncState keeps tasksNeedsUpdate=true after PRD update when structureSavedId > tasksCreatedId (e.g. sub-feature added)", () => {
    const state = computeProjectSyncState({
      stage: "implementation",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 10,
        structureSavedId: 60,
        prdUpdatedId: 65,
        tasksCreatedId: 40,
      },
    });

    expect(state.needsSync).toBe(true);
    expect(state.tasksNeedsUpdate).toBe(true);

    const noPrdEdit = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 0,
      totalTasks: 3,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 10,
        structureSavedId: 60,
        prdUpdatedId: 0,
        tasksCreatedId: 40,
      },
    });
    expect(noPrdEdit.tasksNeedsUpdate).toBe(true);
  });

  it("diffRemovedStructureKeys detects sub-features moved to a different parent feature", () => {
    const diff = diffRemovedStructureKeys(
      [
        { id: "p-auth", parentId: null, key: "auth" },
        { id: "p-onboard", parentId: null, key: "onboarding" },
        { id: "s-login", parentId: "p-auth", key: "login-form" },
      ],
      [
        { key: "auth", sub_features: [{ key: "register" }] },
        { key: "onboarding", sub_features: [{ key: "login-form" }] },
      ],
    );

    expect(diff.removedFeatureKeys).toEqual([]);
    expect(diff.removedSubFeatureLinks).toEqual([
      { featureKey: "auth", subFeatureKey: "login-form" },
    ]);
  });

  it("GET /api/app/projects/[id]/events rejects huge non-safe-integer ?after= with 400", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    getProjectForUserMock.mockResolvedValue({
      id: projectId,
      userId: "u-1",
      stage: "tasks",
      answersSubmittedAt: null,
    });

    const { GET } = await import("@/app/api/app/projects/[id]/events/route");
    const res = await GET(
      new Request(
        `http://localhost/api/app/projects/${projectId}/events?after=99999999999999999999`,
      ),
      { params: Promise.resolve({ id: projectId }) },
    );
    expect(res.status).toBe(400);
  });

  it("validates answer values against schema and question metadata (type, allowOther, maxSelect)", async () => {
    expect(
      saveAnswerItemSchema.safeParse({ key: "target", value: ["   "] }).success,
    ).toBe(false);

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: () => ({
            for: async () =>
              table === projects
                ? [{ id: "proj-1" }]
                : [
                    {
                      questionId: "q-1",
                      type: "multi_select",
                      options: ["Web", "Mobile", "Desktop"],
                      allowOther: false,
                      maxSelect: 1,
                    },
                  ],
          }),
        }),
        innerJoin: () => ({
          where: () => ({
            limit: async () => [
              {
                questionId: "q-1",
                type: "multi_select",
                options: ["Web", "Mobile", "Desktop"],
                allowOther: false,
                maxSelect: 1,
              },
            ],
          }),
        }),
      }),
    }));

    const tooMany = await upsertAnswerTx("u-1", "proj-1", {
      key: "platform",
      value: ["Web", "Mobile"],
      skipped: false,
    });
    expect(tooMany).toMatchObject({ ok: false, code: "VALIDATION_FAILED" });

    const disallowedCustom = await upsertAnswerTx("u-1", "proj-1", {
      key: "platform",
      value: ["CLI"],
      skipped: false,
    });
    expect(disallowedCustom).toMatchObject({
      ok: false,
      code: "VALIDATION_FAILED",
    });

    const wrongType = await upsertAnswerTx("u-1", "proj-1", {
      key: "platform",
      value: "Web",
      skipped: false,
    });
    expect(wrongType).toMatchObject({ ok: false, code: "VALIDATION_FAILED" });
  });

  it("bulkUpdateTaskStatusTx clears failReason/designStale and skips stage sync/event when 0 rows updated", async () => {
    const taskSetPayloads: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "implementation" },
                ],
              }),
            };
          }
          if (table === tasks) {
            return Promise.resolve([{ status: "done" }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    // Case 1: 0 rows updated -> no stage sync, no event inserted
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (patch: Record<string, unknown>) => {
        if (table === tasks) taskSetPayloads.push(patch);
        return {
          where: () => ({
            returning: async () => [],
          }),
        };
      },
    }));

    const noopRes = await bulkUpdateTaskStatusTx({
      userId: "u-1",
      projectId: "proj-1",
      keys: ["T-999"],
      status: "done",
    });
    expect(noopRes).toEqual({ ok: true, updatedCount: 0 });
    expect(mockInsert).not.toHaveBeenCalled();

    // Case 2: done -> clears failReason & designStale
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (patch: Record<string, unknown>) => {
        if (table === tasks) taskSetPayloads.push(patch);
        return {
          where: () => ({
            returning: async () => [{ key: "T-001" }],
          }),
        };
      },
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: 1 }],
      }),
    }));
    mockDelete.mockImplementation(() => ({
      where: async () => [],
    }));

    await bulkUpdateTaskStatusTx({
      userId: "u-1",
      projectId: "proj-1",
      keys: ["T-001"],
      status: "done",
    });
    expect(taskSetPayloads.at(-1)).toMatchObject({
      status: "done",
      failReason: null,
      designStale: false,
    });
    expect(taskSetPayloads.at(-1)?.designVersion).toBeDefined();
  });

  it("locks projects FOR UPDATE in linkTasksToDesignTx and clears claimedAt on manual failed status", async () => {
    const forModes: string[] = [];
    const manualSetPayloads: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async (mode: string) => {
                  forModes.push(mode);
                  return [{ id: "proj-1", userId: "u-1", stage: "implementation" }];
                },
              }),
            };
          }
          if (table === tasks) {
            return Promise.resolve([]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    const linkRes = await linkTasksToDesignTx({
      userId: "u-1",
      projectId: "proj-1",
      links: [],
    });
    expect(linkRes).toEqual({ ok: true, linkedCount: 0, failed: [] });
    expect(forModes).toEqual(["update"]);

    mockUpdate.mockImplementation((table: unknown) => ({
      set: (patch: Record<string, unknown>) => {
        if (table === tasks) manualSetPayloads.push(patch);
        return {
          where: () => ({
            returning: async () => [{ key: "T-001", status: "failed" }],
          }),
        };
      },
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: 2 }],
      }),
    }));

    await updateManualTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-001",
      patch: { status: "failed" },
    });
    expect(manualSetPayloads.at(-1)).toMatchObject({
      status: "failed",
      claimedAt: null,
    });
  });
});

void events;
void questions;

