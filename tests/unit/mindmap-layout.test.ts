import { describe, expect, it } from "vitest";
import type { KanbanTaskItem } from "@/components/kanban/TaskCard";
import { buildMindMapGraph } from "@/components/mindmap/layout";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";

const SAMPLE_FEATURES: FeatureTreeNode[] = [
  {
    key: "layar-kasir",
    title: "Layar Kasir",
    description: "Catat transaksi",
    phase: 1,
    priority: "high",
    constraints: [],
    non_goals: [],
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
    constraints: [],
    non_goals: [],
    sub_features: [
      { key: "daftar-stok", title: "Daftar Stok", description: "" },
    ],
  },
];

const SAMPLE_TASKS: KanbanTaskItem[] = [
  {
    id: "t1",
    key: "T-01",
    title: "Buat keranjang kasir",
    description: "Implementasi keranjang belanja",
    featureKey: "layar-kasir",
    subFeatureKey: "pilih-barang",
    phase: 1,
    priority: "high",
    acceptanceCriteria: ["Bisa tambah item"],
    dependsOn: [],
    status: "done",
    claimedAt: null,
    completedAt: null,
    resultSummary: "Selesai",
    filesChanged: null,
    failReason: null,
    retryable: true,
    attempts: 1,
    position: 0,
  },
  {
    id: "t2",
    key: "T-02",
    title: "Hitung total dan kembalian",
    description: "Kalkulasi otomatis",
    featureKey: "layar-kasir",
    subFeatureKey: "hitung-total",
    phase: 1,
    priority: "high",
    acceptanceCriteria: ["Kembalian akurat"],
    dependsOn: ["T-01"],
    status: "in_progress",
    claimedAt: null,
    completedAt: null,
    resultSummary: null,
    filesChanged: null,
    failReason: null,
    retryable: true,
    attempts: 1,
    position: 1,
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

  it("adds 4th column TaskPanel nodes and feature taskSummary when tasks exist and showTasks is true", () => {
    const { nodes, edges } = buildMindMapGraph("Kasir Sederhana", SAMPLE_FEATURES, {
      tasks: SAMPLE_TASKS,
      showTasks: true,
    });

    const sub1 = nodes.find((n) => n.id === "subpanel:layar-kasir");
    const taskPanel1 = nodes.find((n) => n.id === "taskpanel:layar-kasir");
    const taskPanel2 = nodes.find((n) => n.id === "taskpanel:stok-barang");
    const feat1 = nodes.find((n) => n.id === "feature:layar-kasir");

    expect(taskPanel1).toBeDefined();
    expect(taskPanel2).toBeUndefined();
    expect(sub1!.position.x).toBeLessThan(taskPanel1!.position.x);
    expect((feat1!.data as { taskSummary?: { done: number; total: number } }).taskSummary).toEqual({
      total: 2,
      done: 1,
      inProgress: 1,
      failed: 0,
    });
    expect(
      edges.some(
        (e) =>
          e.source === "subpanel:layar-kasir" &&
          e.target === "taskpanel:layar-kasir",
      ),
    ).toBe(true);
  });

  it("hides TaskPanel nodes when showTasks is false while preserving taskSummary on features", () => {
    const { nodes, edges } = buildMindMapGraph("Kasir Sederhana", SAMPLE_FEATURES, {
      tasks: SAMPLE_TASKS,
      showTasks: false,
    });

    expect(nodes.some((n) => n.id === "taskpanel:layar-kasir")).toBe(false);
    const feat1 = nodes.find((n) => n.id === "feature:layar-kasir");
    expect((feat1!.data as { taskSummary?: { done: number; total: number } }).taskSummary).toEqual({
      total: 2,
      done: 1,
      inProgress: 1,
      failed: 0,
    });
    expect(edges).toHaveLength(4);
  });

  it("prevents vertical overlap between consecutive TaskPanels when collapsed (>3 tasks) and when expanded", () => {
    const fourTasks: KanbanTaskItem[] = [1, 2, 3, 4].map((n) => ({
      id: `t${n}`,
      key: `T-0${n}`,
      title: `Task ${n} untuk layar kasir`,
      description: "Detail",
      featureKey: "layar-kasir",
      subFeatureKey: null,
      phase: 1,
      priority: "high",
      acceptanceCriteria: ["OK"],
      dependsOn: [],
      status: n === 1 ? "in_progress" : "todo",
      claimedAt: null,
      completedAt: null,
      resultSummary: null,
      filesChanged: null,
      failReason: null,
      retryable: true,
      attempts: 0,
      position: n - 1,
    }));
    const secondFeatureTasks: KanbanTaskItem[] = [
      {
        ...fourTasks[0]!,
        id: "t5",
        key: "T-05",
        title: "Task fitur kedua",
        featureKey: "stok-barang",
        position: 0,
      },
    ];

    const collapsedGraph = buildMindMapGraph("Kasir Sederhana", SAMPLE_FEATURES, {
      tasks: [...fourTasks, ...secondFeatureTasks],
      showTasks: true,
    });
    const cPanel1 = collapsedGraph.nodes.find((n) => n.id === "taskpanel:layar-kasir")!;
    const cPanel2 = collapsedGraph.nodes.find((n) => n.id === "taskpanel:stok-barang")!;
    expect(cPanel2.position.y - cPanel1.position.y).toBeGreaterThanOrEqual(210);

    const expandedGraph = buildMindMapGraph("Kasir Sederhana", SAMPLE_FEATURES, {
      tasks: [...fourTasks, ...secondFeatureTasks],
      showTasks: true,
      expandedTaskKeys: new Set(["layar-kasir"]),
    });
    const ePanel1 = expandedGraph.nodes.find((n) => n.id === "taskpanel:layar-kasir")!;
    const ePanel2 = expandedGraph.nodes.find((n) => n.id === "taskpanel:stok-barang")!;
    expect(ePanel2.position.y - ePanel1.position.y).toBeGreaterThan(
      cPanel2.position.y - cPanel1.position.y,
    );
    expect(ePanel2.position.y - ePanel1.position.y).toBeGreaterThanOrEqual(245);
  });
});
