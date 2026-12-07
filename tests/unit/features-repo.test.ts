import { describe, expect, it, vi } from "vitest";
import { projects, tasks } from "@/db/schema";

const mockSelect = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      delete: mockDelete,
      insert: vi.fn(),
      update: vi.fn(),
    }),
}));

import {
  buildStructureTree,
  canReplaceStructureFromMcp,
  replaceProjectStructureTx,
} from "@/db/repositories/features-repo";

describe("Features repository helpers", () => {
  it("blocks MCP replace when project already has tasks", () => {
    expect(canReplaceStructureFromMcp(0)).toBe(true);
    expect(canReplaceStructureFromMcp(2)).toBe(false);
  });

  it("reconstructs ordered parent features and sub_features tree from flat rows", () => {
    const tree = buildStructureTree([
      {
        id: "f-2",
        parentId: null,
        key: "stok-barang",
        title: "Stok Barang",
        description: "Kelola stok.",
        phase: 2,
        priority: "medium",
        position: 1,
        constraints: [],
        nonGoals: [],
      },
      {
        id: "f-1",
        parentId: null,
        key: "layar-kasir",
        title: "Layar Kasir",
        description: "Penjualan utama.",
        phase: 1,
        priority: "high",
        position: 0,
        constraints: [],
        nonGoals: [],
      },
      {
        id: "sf-1",
        parentId: "f-1",
        key: "pilih-barang",
        title: "Pilih Barang",
        description: "Cari barang.",
        phase: 1,
        priority: "high",
        position: 0,
        constraints: [],
        nonGoals: [],
      },
    ]);

    expect(tree).toHaveLength(2);
    expect(tree[0]?.key).toBe("layar-kasir");
    expect(tree[0]?.sub_features).toHaveLength(1);
    expect(tree[0]?.sub_features[0]?.key).toBe("pilih-barang");
    expect(tree[1]?.key).toBe("stok-barang");
    expect(tree[1]?.sub_features).toHaveLength(0);
  });

  it("blocks MCP replaceProjectStructureTx when tasks exist even if tasks-repo was never imported", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: async () => [
                {
                  id: "proj-1",
                  userId: "user-1",
                  stage: "prd",
                  summary: null,
                },
              ],
            };
          }
          if (table === tasks) {
            return Promise.resolve([{ total: 2 }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));
    mockDelete.mockImplementation(() => ({
      where: () => Promise.resolve([]),
    }));

    const result = await replaceProjectStructureTx({
      userId: "user-1",
      projectId: "proj-1",
      features: [
        {
          key: "layar-kasir",
          title: "Layar Kasir",
          description: "Penjualan utama",
          phase: 1,
          priority: "high",
          constraints: ["Maks 1 item per baris."],
          non_goals: ["Tidak mendukung multi-cabang."],
          sub_features: [
            { key: "pilih-barang", title: "Pilih Barang", description: "" },
          ],
        },
      ],
      source: "mcp",
    });

    expect(result).toEqual({ ok: false, code: "CONFLICT" });
    expect(mockDelete).not.toHaveBeenCalled();
  });
});

