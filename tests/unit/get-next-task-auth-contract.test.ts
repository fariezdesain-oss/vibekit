import { beforeEach, describe, expect, it, vi } from "vitest";
import { BETTER_AUTH_GUIDE_URI } from "@/core/auth-blueprint";
import {
  buildTaskAuthContract,
  detectProjectAuthPolicy,
} from "@/core/auth-policy";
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

describe("get_next_task Auto-Better-Auth context injection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProjectForUserMock.mockResolvedValue({
      id: PROJECT_ID,
      title: "SaaS Portal",
      stage: "tasks",
      language: "id",
      platforms: ["web"],
      storageMode: "non_local",
      executionApprovedAt: new Date("2026-12-08T00:00:00.000Z"),
    });
  });

  it("injects context.auth_contract and mandatory Better Auth rule on foundation/auth tasks", async () => {
    const policy = detectProjectAuthPolicy({
      idea: "Portal anggota dengan register dan login",
      templateSlug: "nextjs-fullstack",
    });
    const contract = buildTaskAuthContract(policy);

    claimNextTaskTxMock.mockResolvedValueOnce({
      ok: true,
      isFirstTask: true,
      task: {
        key: "T-001",
        title: "Setup proyek dan konfigurasi Better Auth",
        description: "Pasang better-auth, schema DB, dan /api/auth/[...all].",
        featureKey: SYSTEM_FOUNDATION_FEATURE_KEY,
        subFeatureKey: null,
        phase: 1,
        priority: "high",
        acceptanceCriteria: ["Endpoint /api/auth/ok aktif"],
        outOfScope: ["Jangan membuat tabel sesi atau JWT manual"],
        dependsOn: [],
        attempts: 1,
      },
      context: {
        techStack: "## Stack\n- Next.js + better-auth",
        requirements: "## Batasan\n- Better Auth",
        coreFeaturesExcerpt: null,
        architectureExcerpt: null,
        databaseSchemaExcerpt: null,
        templateRepoUrl: null,
        featureBoundaries: null,
        authContract: contract,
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
        context: {
          auth_contract?: {
            provider: string;
            guide_resource_uri: string;
          };
          rules: string[];
        };
      };
    };

    expect(payload.data.context.auth_contract).toEqual(contract);
    expect(
      payload.data.context.rules.some(
        (rule) =>
          rule.includes("AUTENTIKASI WAJIB BETTER AUTH") &&
          rule.includes(BETTER_AUTH_GUIDE_URI),
      ),
    ).toBe(true);
  });

  it("omits context.auth_contract and Better Auth rule on unrelated tasks", async () => {
    claimNextTaskTxMock.mockResolvedValueOnce({
      ok: true,
      isFirstTask: false,
      task: {
        key: "T-005",
        title: "Ekspor laporan PDF penjualan",
        description: "Generate file laporan bulanan.",
        featureKey: "laporan",
        subFeatureKey: null,
        phase: 2,
        priority: "medium",
        acceptanceCriteria: ["File PDF terunduh rapi"],
        outOfScope: ["Jangan ubah halaman kasir"],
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
        authContract: null,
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
        context: {
          auth_contract?: unknown;
          rules: string[];
        };
      };
    };

    expect(payload.data.context.auth_contract).toBeUndefined();
    expect(
      payload.data.context.rules.some((rule) =>
        rule.includes("AUTENTIKASI WAJIB BETTER AUTH"),
      ),
    ).toBe(false);
  });
});
