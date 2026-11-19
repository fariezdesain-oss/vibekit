import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designComments,
  designPages,
  designProjects,
  prdSections,
  projects,
} from "@/db/schema";

const { mockSelect, mockGetPrdCompleteness } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockGetPrdCompleteness: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: () => ({ select: mockSelect }),
  withTransaction: vi.fn(),
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  getPrdCompletenessForProject: mockGetPrdCompleteness,
}));

import { listUserDesignProjects } from "@/db/repositories/design-projects-repo";

describe("listUserDesignProjects batch query optimization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads all user projects, designs, pages, comments, and PRD completeness in constant 5 queries without N+1", async () => {
    const t1 = new Date("2026-11-19T10:00:00.000Z");
    const t2 = new Date("2026-11-19T12:00:00.000Z");

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => {
        if (table === projects) {
          return {
            where: async () => [
              { id: "p-1", userId: "u-1", title: "Proyek Lama", updatedAt: t1 },
              { id: "p-2", userId: "u-1", title: "Proyek Baru", updatedAt: t2 },
            ],
          };
        }
        if (table === designProjects) {
          return {
            where: async () => [
              {
                id: "d-2",
                projectId: "p-2",
                platform: "web",
                foundationSlug: "netral-bersih",
                status: "building",
              },
            ],
          };
        }
        if (table === designPages) {
          return {
            where: () => ({
              orderBy: async () => [
                {
                  id: "pg-1",
                  projectId: "p-2",
                  key: "beranda",
                  status: "approved",
                  position: 0,
                },
                {
                  id: "pg-2",
                  projectId: "p-2",
                  key: "kasir",
                  status: "revising",
                  position: 1,
                },
              ],
            }),
          };
        }
        if (table === designComments) {
          return {
            innerJoin: () => ({
              where: () => ({
                groupBy: async () => [{ pageId: "pg-2", total: 3 }],
              }),
            }),
          };
        }
        if (table === prdSections) {
          return {
            where: async () => [
              { projectId: "p-2", section: "overview" },
              { projectId: "p-2", section: "requirements" },
              { projectId: "p-2", section: "core_features" },
              { projectId: "p-2", section: "user_flow" },
              { projectId: "p-2", section: "architecture" },
              { projectId: "p-2", section: "database_schema" },
              { projectId: "p-2", section: "tech_stack" },
              { projectId: "p-1", section: "overview" },
            ],
          };
        }
        return { where: async () => [] };
      },
    }));

    const items = await listUserDesignProjects("u-1");

    expect(mockSelect).toHaveBeenCalledTimes(5);
    expect(mockGetPrdCompleteness).not.toHaveBeenCalled();
    expect(items.map((i) => i.project.id)).toEqual(["p-2", "p-1"]);
    expect(items[0]?.prdComplete).toBe(true);
    expect(items[0]?.counts).toEqual({
      planned: 0,
      drafted: 0,
      revising: 1,
      approved: 1,
    });
    expect(items[0]?.pages[1]?.openComments).toBe(3);
    expect(items[1]?.prdComplete).toBe(false);
    expect(items[1]?.prdCompleteness.done).toEqual(["overview"]);
  });
});
