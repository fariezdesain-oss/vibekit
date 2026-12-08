import { beforeEach, describe, expect, it, vi } from "vitest";
import { events, prdRevisions, prdSections, projects } from "@/db/schema";

const { mockSelect, mockInsert, mockUpdate, mockDelete } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      insert: mockInsert,
      update: mockUpdate,
      delete: mockDelete,
    }),
}));

import {
  deleteDesignCommentEventsInTx,
  deleteDesignEventsInTx,
  deleteTaskEventsInTx,
  MAX_PROJECT_EVENTS,
  recordEventInTx,
} from "@/db/repositories/events-repo";
import {
  clearPrdSectionRevisionsTx,
  deletePrdRevisionTx,
  MAX_PRD_SECTION_REVISIONS,
  upsertPrdSectionTx,
} from "@/db/repositories/prd-repo";

describe("Events auto-pruning & PRD revision cleanup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("caps MAX_PROJECT_EVENTS at 30 and prunes old events inside recordEventInTx", async () => {
    expect(MAX_PROJECT_EVENTS).toBe(30);
    const deleteWhereMock = vi.fn().mockResolvedValue([]);
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [
          {
            id: 42,
            projectId: "proj-1",
            type: "task.updated",
            payload: {},
            createdAt: new Date(),
          },
        ],
      }),
    }));
    mockDelete.mockImplementation(() => ({
      where: deleteWhereMock,
    }));

    const fakeTx = {
      insert: mockInsert,
      delete: mockDelete,
    } as unknown as Parameters<typeof recordEventInTx>[0];

    const ev = await recordEventInTx(fakeTx, "proj-1", "task.updated", {});
    expect(ev?.id).toBe(42);
    expect(mockDelete).toHaveBeenCalledWith(events);
    expect(deleteWhereMock).toHaveBeenCalledTimes(1);

    await deleteTaskEventsInTx(fakeTx, "proj-1", ["T-001", "T-002"]);
    await deleteDesignEventsInTx(fakeTx, "proj-1", ["kasir"]);
    await deleteDesignEventsInTx(fakeTx, "proj-1");
    await deleteDesignCommentEventsInTx(fakeTx, "proj-1", "comment-1");
    expect(mockDelete).toHaveBeenCalledTimes(5);
  });

  it("caps MAX_PRD_SECTION_REVISIONS at 5 and skips inserting identical PRD content into prd_revisions", async () => {
    expect(MAX_PRD_SECTION_REVISIONS).toBe(5);
    const insertedTables: unknown[] = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1", userId: "u-1", stage: "prd" }] };
          }
          if (table === prdSections) {
            return Object.assign(
              Promise.resolve([{ section: "overview" }]),
              {
                limit: async () => [
                  {
                    id: "sec-1",
                    projectId: "proj-1",
                    section: "overview",
                    content: "Konten PRD yang sama persis minimal sepuluh karakter.",
                    version: 2,
                    updatedBy: "agent",
                  },
                ],
              },
            );
          }
          return Promise.resolve([{ section: "overview" }]);
        },
      }),
    }));

    mockInsert.mockImplementation((table: unknown) => {
      insertedTables.push(table);
      return {
        values: () => ({
          returning: async () => [
            { id: 1, projectId: "proj-1", type: "prd.updated", payload: {}, createdAt: new Date() },
          ],
        }),
      };
    });
    mockUpdate.mockImplementation(() => ({
      set: () => ({
        where: () => Promise.resolve([]),
      }),
    }));
    mockDelete.mockImplementation(() => ({
      where: () => Promise.resolve([]),
    }));

    const res = await upsertPrdSectionTx({
      userId: "u-1",
      projectId: "proj-1",
      section: "overview",
      content: "  Konten PRD yang sama persis minimal sepuluh karakter.  ",
      updatedBy: "user",
    });

    expect(res.ok).toBe(true);
    expect(insertedTables).not.toContain(prdRevisions);
  });

  it("supports deleting a single PRD revision or clearing all section revisions physically", async () => {
    const deleteWhereMock = vi.fn().mockImplementation(() => ({
      returning: async () => [{ id: "rev-1" }, { id: "rev-2" }],
    }));

    mockSelect.mockImplementation(() => ({
      from: () => ({
        where: () => ({
          limit: async () => [{ id: "proj-1" }],
        }),
      }),
    }));
    mockDelete.mockImplementation(() => ({
      where: deleteWhereMock,
    }));

    const single = await deletePrdRevisionTx({
      userId: "u-1",
      projectId: "proj-1",
      section: "overview",
      revisionId: "rev-1",
    });
    expect(single).toEqual({ ok: true, deletedCount: 2 });

    const cleared = await clearPrdSectionRevisionsTx({
      userId: "u-1",
      projectId: "proj-1",
      section: "overview",
    });
    expect(cleared).toEqual({ ok: true, deletedCount: 2 });
    expect(mockDelete).toHaveBeenCalledWith(prdRevisions);
  });
});
