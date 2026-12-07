import { beforeEach, describe, expect, it, vi } from "vitest";

const getProjectForUserMock = vi.fn();
const createTasksTxMock = vi.fn();

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: getProjectForUserMock,
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  createTasksTx: createTasksTxMock,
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

describe("create_tasks DesignKit linkage awareness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProjectForUserMock.mockResolvedValue({
      id: PROJECT_ID,
      title: "Kasir Warung",
      stage: "prd",
      language: "id",
      prdApprovedAt: new Date(),
      executionApprovedAt: null,
    });
  });

  it("includes optional design_page_key in createTasksTool.example", async () => {
    const { createTasksTool } = await import("@/mcp/tools/create-tasks");
    const exampleTasks = (
      createTasksTool.example as {
        tasks: Array<Record<string, unknown>>;
      }
    ).tasks;
    expect(exampleTasks[0]).toHaveProperty("design_page_key");
  });

  it("surfaces unlinked_design_pages and link_tasks_to_design guidance when DesignKit pages remain unlinked", async () => {
    createTasksTxMock.mockResolvedValueOnce({
      ok: true,
      project: {
        id: PROJECT_ID,
        title: "Kasir Warung",
        stage: "tasks",
        language: "id",
        executionApprovedAt: null,
      },
      tasks: [{ key: "T-001" }],
      unlinkedDesignPages: ["daftar-stok", "laporan"],
    });

    const { createTasksTool } = await import("@/mcp/tools/create-tasks");
    const res = await createTasksTool.execute(
      {
        project_id: PROJECT_ID,
        mode: "append",
        tasks: [
          {
            key: "T-001",
            title: "Bangun layar kasir utama",
            description: "Implementasi UI kasir sesuai DESIGN.md.",
            feature_key: "kasir",
            phase: 1,
            priority: "high",
            acceptance_criteria: ["Tampil sesuai desain"],
            out_of_scope: [],
            depends_on: [],
            design_page_key: "layar-kasir",
          },
        ],
      },
      makeCtx(),
    );

    const structured = res.structuredContent as {
      data: { unlinked_design_pages?: string[] };
      next_steps: string[];
    };

    expect(structured.data.unlinked_design_pages).toEqual([
      "daftar-stok",
      "laporan",
    ]);
    expect(
      structured.next_steps.some((step) =>
        step.includes("link_tasks_to_design"),
      ),
    ).toBe(true);
  });

  it("omits unlinked_design_pages when all DesignKit pages are linked or no DesignKit exists", async () => {
    createTasksTxMock.mockResolvedValueOnce({
      ok: true,
      project: {
        id: PROJECT_ID,
        title: "Kasir Warung",
        stage: "tasks",
        language: "id",
        executionApprovedAt: null,
      },
      tasks: [{ key: "T-001" }],
      unlinkedDesignPages: [],
    });

    const { createTasksTool } = await import("@/mcp/tools/create-tasks");
    const res = await createTasksTool.execute(
      {
        project_id: PROJECT_ID,
        mode: "append",
        tasks: [
          {
            key: "T-001",
            title: "Inisialisasi proyek dan database",
            description: "Setup struktur folder dan PostgreSQL.",
            feature_key: "kasir",
            phase: 1,
            priority: "high",
            acceptance_criteria: ["Server berjalan lokal"],
            out_of_scope: [],
            depends_on: [],
          },
        ],
      },
      makeCtx(),
    );

    const structured = res.structuredContent as {
      data: { unlinked_design_pages?: string[] };
      next_steps: string[];
    };

    expect(structured.data.unlinked_design_pages).toBeUndefined();
    expect(
      structured.next_steps.some((step) =>
        step.includes("link_tasks_to_design"),
      ),
    ).toBe(false);
  });
});
