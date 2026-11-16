import { describe, expect, it } from "vitest";
import { buildMindMapGraph } from "@/components/mindmap/layout";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";

const SAMPLE_FEATURES: FeatureTreeNode[] = [
  {
    key: "layar-kasir",
    title: "Layar Kasir",
    description: "Catat transaksi",
    phase: 1,
    priority: "high",
    sub_features: [
      { key: "pilih-barang", title: "Pilih Barang", description: "" },
      { key: "hitung-total", title: "Hitung Total", description: "" },
    ],
  },
  {
    key: "stok-barang",
    title: "Stok Barang",
    description: "Pantau stok",
    phase: 2,
    priority: "medium",
    sub_features: [
      { key: "daftar-stok", title: "Daftar Stok", description: "" },
    ],
  },
];

describe("Mind map graph layout builder", () => {
  it("lays out RootNode -> FeatureNode -> SubFeaturePanel strictly left-to-right", () => {
    const { nodes, edges } = buildMindMapGraph("Kasir Sederhana", SAMPLE_FEATURES);

    const root = nodes.find((n) => n.id === "root");
    const feat1 = nodes.find((n) => n.id === "feature:layar-kasir");
    const sub1 = nodes.find((n) => n.id === "subpanel:layar-kasir");
    const feat2 = nodes.find((n) => n.id === "feature:stok-barang");

    expect(root).toBeDefined();
    expect(feat1).toBeDefined();
    expect(sub1).toBeDefined();
    expect(feat2).toBeDefined();

    expect(root!.position.x).toBeLessThan(feat1!.position.x);
    expect(feat1!.position.x).toBeLessThan(sub1!.position.x);
    expect(feat1!.position.y).not.toBe(feat2!.position.y);

    expect(edges).toHaveLength(4); // root->2 features + 2 features->2 subpanels
  });
});

