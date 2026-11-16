import { describe, expect, it } from "vitest";
import {
  buildStructureTree,
  canReplaceStructureFromMcp,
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
      },
    ]);

    expect(tree).toHaveLength(2);
    expect(tree[0]?.key).toBe("layar-kasir");
    expect(tree[0]?.sub_features).toHaveLength(1);
    expect(tree[0]?.sub_features[0]?.key).toBe("pilih-barang");
    expect(tree[1]?.key).toBe("stok-barang");
    expect(tree[1]?.sub_features).toHaveLength(0);
  });
});

