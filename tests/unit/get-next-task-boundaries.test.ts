import { beforeEach, describe, expect, it, vi } from "vitest";
import { SYSTEM_FOUNDATION_FEATURE_KEY } from "@/lib/schemas/task";

const getProjectForUserMock = vi.fn();
const claimNextTaskTxMock = vi.fn();

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: getProjectForUserMock,
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  claimNextTaskTx: claimNextTaskTxMock,
}));

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

function makeCtx() {
  return {
    auth: {
      tokenId: "tok-1",
      userId: "user-1",
      scopedProjectId: null,
    },
    appBaseUrl: "http://localhost:3000",
    deps: {
      authenticate: vi.fn(),
      listProjects: vi.fn(),
    },
  };
}

describe("get_next_task feature_boundaries & out_of_scope injection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProjectForUserMock.mockResolvedValue({
      id: PROJECT_ID,
      title: "Kasir Warung",
      stage: "tasks",
      language: "id",
      platforms: ["web"],
      storageMode: "non_local",
      executionApprovedAt: new Date("2026-12-08T00:00:00.000Z"),
    });
  });

  it("exposes task.out_of_scope, context.feature_boundaries, and strict boundary rule for Indonesian and English projects", async () => {
    claimNextTaskTxMock.mockResolvedValueOnce({
      ok: true,
      isFirstTask: false,
      task: {
        key: "T-002",
        title: "Implementasi pembayaran kasir",
        description: "Simpan transaksi tunai ke database.",
        featureKey: "kasir",
        subFeatureKey: "bayar",
        phase: 1,
        priority: "high",
        acceptanceCriteria: ["Transaksi tunai tersimpan atomik"],
        outOfScope: ["Jangan ubah tabel riwayat_stok"],
        dependsOn: ["T-001"],
        attempts: 1,
      },
      context: {
        techStack: "## Stack\n- Next.js",
        requirements: "## Batasan\n- Maks 1 kupon",
        coreFeaturesExcerpt: "## Kasir",
        architectureExcerpt: null,
        databaseSchemaExcerpt: null,
        templateRepoUrl: null,
        featureBoundaries: {
          feature_key: "kasir",
          constraints: ["Maksimal 1 mata uang IDR per transaksi"],
          non_goals: ["Tidak mendukung split bill atau multi-cabang"],
        },
        design: null,
        designFoundation: null,
        deletedDesignPageWarning: false,
        projectAttachments: [],
      },
    });

    const { getNextTaskTool } = await import("@/mcp/tools/get-next-task");
    const resId = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      makeCtx(),
    );

    const payloadId = resId.structuredContent as {
      data: {
        task: { out_of_scope: string[] };
        context: {
          feature_boundaries?: {
            feature_key: string;
            constraints: string[];
            non_goals: string[];
          };
          rules: string[];
        };
      };
    };

    expect(payloadId.data.task.out_of_scope).toEqual([
      "Jangan ubah tabel riwayat_stok",
    ]);
    expect(payloadId.data.context.feature_boundaries).toEqual({
      feature_key: "kasir",
      constraints: ["Maksimal 1 mata uang IDR per transaksi"],
      non_goals: ["Tidak mendukung split bill atau multi-cabang"],
    });
    expect(
      payloadId.data.context.rules.some((r) =>
        r.includes("PATUHI BATASAN & LARANGAN"),
      ),
    ).toBe(true);
    expect(
      payloadId.data.context.rules.some((r) => r.includes("fail_task")),
    ).toBe(true);

    getProjectForUserMock.mockResolvedValueOnce({
      id: PROJECT_ID,
      title: "POS App",
      stage: "tasks",
      language: "en",
      platforms: ["web"],
      storageMode: "non_local",
      executionApprovedAt: new Date("2026-12-08T00:00:00.000Z"),
    });
    claimNextTaskTxMock.mockResolvedValueOnce({
      ok: true,
      isFirstTask: false,
      task: {
        key: "T-003",
        title: "Implement cashier checkout",
        description: "Persist cash checkout.",
        featureKey: "kasir",
        subFeatureKey: null,
        phase: 1,
        priority: "high",
        acceptanceCriteria: ["Checkout persists cleanly"],
        outOfScope: [],
        dependsOn: [],
        attempts: 1,
      },
      context: {
        techStack: "## Stack",
        requirements: "## Requirements",
        coreFeaturesExcerpt: "## Cashier",
        architectureExcerpt: null,
        databaseSchemaExcerpt: null,
        templateRepoUrl: null,
        featureBoundaries: {
          feature_key: "kasir",
          constraints: ["Single IDR currency only"],
          non_goals: ["No split payments"],
        },
        design: null,
        designFoundation: null,
        deletedDesignPageWarning: false,
        projectAttachments: [],
      },
    });

    const resEn = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      makeCtx(),
    );
    const payloadEn = resEn.structuredContent as {
      data: { context: { rules: string[] } };
    };
    expect(
      payloadEn.data.context.rules.some((r) =>
        r.includes("STRICT BOUNDARIES & NON-GOALS"),
      ),
    ).toBe(true);
  });

  it("omits feature_boundaries for _foundation tasks when boundaries and out_of_scope are empty", async () => {
    claimNextTaskTxMock.mockResolvedValueOnce({
      ok: true,
      isFirstTask: true,
      task: {
        key: "T-001",
        title: "Setup struktur awal repo",
        description: "Inisialisasi layout dan DB pool.",
        featureKey: SYSTEM_FOUNDATION_FEATURE_KEY,
        subFeatureKey: null,
        phase: 1,
        priority: "high",
        acceptanceCriteria: ["Build berjalan sukses"],
        outOfScope: [],
        dependsOn: [],
        attempts: 1,
      },
      context: {
        techStack: "## Stack",
        requirements: "## Req",
        coreFeaturesExcerpt: null,
        architectureExcerpt: null,
        databaseSchemaExcerpt: null,
        templateRepoUrl: null,
        featureBoundaries: null,
        design: null,
        designFoundation: null,
        deletedDesignPageWarning: false,
        projectAttachments: [],
      },
    });

    const { getNextTaskTool } = await import("@/mcp/tools/get-next-task");
    const res = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      makeCtx(),
    );

    const payload = res.structuredContent as {
      data: {
        task: { out_of_scope: string[] };
        context: {
          feature_boundaries?: unknown;
          rules: string[];
        };
      };
    };

    expect(payload.data.task.out_of_scope).toEqual([]);
    expect(payload.data.context.feature_boundaries).toBeUndefined();
    expect(
      payload.data.context.rules.some((r) =>
        r.includes("PATUHI BATASAN & LARANGAN"),
      ),
    ).toBe(false);
  });
});
