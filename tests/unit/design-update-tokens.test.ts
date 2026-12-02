import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { updateDesignTokensSchema } from "@/lib/schemas/design";
import { getReviseWorkNextSteps } from "@/mcp/designkit/instructions";

const {
  getDesignProjectSummaryForUserMock,
  updateDesignSetupTxMock,
  listDesignReferencesForProjectMock,
  getProjectStructureMock,
  listProjectAttachmentsForProjectMock,
} = vi.hoisted(() => ({
  getDesignProjectSummaryForUserMock: vi.fn(),
  updateDesignSetupTxMock: vi.fn(),
  listDesignReferencesForProjectMock: vi.fn(),
  getProjectStructureMock: vi.fn(),
  listProjectAttachmentsForProjectMock: vi.fn(),
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: getDesignProjectSummaryForUserMock,
  updateDesignSetupTx: updateDesignSetupTxMock,
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: vi.fn(async (slug: string) =>
    DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === slug) ?? null,
  ),
}));

vi.mock("@/db/repositories/design-references-repo", () => ({
  listDesignReferencesForProject: listDesignReferencesForProjectMock,
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: getProjectStructureMock,
}));

vi.mock("@/db/repositories/project-attachments-repo", () => ({
  listProjectAttachmentsForProject: listProjectAttachmentsForProjectMock,
}));

describe("updateDesignTokensSchema", () => {
  const projectId = "11111111-1111-4111-8111-111111111111";

  it("rejects empty payload without any token field", () => {
    const res = updateDesignTokensSchema.safeParse({ project_id: projectId });
    expect(res.success).toBe(false);
  });

  it("rejects non-null foundation_slug combined with non-null custom_palette", () => {
    const res = updateDesignTokensSchema.safeParse({
      project_id: projectId,
      foundation_slug: "linear-dark",
      custom_palette: {
        bg: "#FFFFFF",
        surface: "#F8FAFC",
        text: "#0F172A",
        primary: "#1D4ED8",
      },
    });
    expect(res.success).toBe(false);
  });

  it("rejects fonts outside CURATED_GOOGLE_FONTS", () => {
    const res = updateDesignTokensSchema.safeParse({
      project_id: projectId,
      typography: {
        display: "Comic Sans MS",
        body: "Inter",
      },
    });
    expect(res.success).toBe(false);
  });

  it("accepts explicit null clears and valid token updates", () => {
    const clearRes = updateDesignTokensSchema.safeParse({
      project_id: projectId,
      primary: null,
      custom_palette: null,
      shared_css: null,
    });
    expect(clearRes.success).toBe(true);

    const updateRes = updateDesignTokensSchema.safeParse({
      project_id: projectId,
      custom_palette: {
        name: "Teal Modern",
        mode: "light",
        bg: "#F8FAFC",
        surface: "#FFFFFF",
        text: "#0F172A",
        primary: "#0F766E",
        accent: "#0D9488",
      },
      typography: {
        display: "Plus Jakarta Sans",
        body: "Inter",
      },
      shared_css: ".shell { display: grid; }",
    });
    expect(updateRes.success).toBe(true);
  });
});

describe("updateDesignTokensTool (MCP)", () => {
  const projectId = "11111111-1111-4111-8111-111111111111";
  const ctx = {
    auth: { tokenId: "t-1", userId: "u-1", scopedProjectId: null },
    appBaseUrl: "http://localhost:3000",
    deps: { authenticate: vi.fn(), listProjects: vi.fn() },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    listDesignReferencesForProjectMock.mockResolvedValue([]);
    getProjectStructureMock.mockResolvedValue({ features: [] });
    listProjectAttachmentsForProjectMock.mockResolvedValue([]);
  });

  it("returns NOT_FOUND when project does not exist", async () => {
    getDesignProjectSummaryForUserMock.mockResolvedValue(null);
    const { updateDesignTokensTool } = await import(
      "@/mcp/designkit/tools/update-design-tokens"
    );

    const res = await updateDesignTokensTool.execute(
      { project_id: projectId, color_mode: "dark" },
      ctx,
    );
    expect(res.isError).toBe(true);
    expect((res.structuredContent as { code?: string }).code).toBe("NOT_FOUND");
  });

  it("rejects FORBIDDEN_STAGE when design status is done or planning", async () => {
    const { updateDesignTokensTool } = await import(
      "@/mcp/designkit/tools/update-design-tokens"
    );

    for (const status of ["planning", "done"] as const) {
      getDesignProjectSummaryForUserMock.mockResolvedValue({
        project: { id: projectId, title: "App", language: "id" },
        design: {
          id: "dp-1",
          projectId,
          platform: "web",
          foundationSlug: null,
          uiStyle: "custom",
          tokensOverride: null,
          userBrief: null,
          designNotes: null,
          status,
        },
        pages: [],
      });

      const res = await updateDesignTokensTool.execute(
        { project_id: projectId, color_mode: "dark" },
        ctx,
      );
      expect(res.isError).toBe(true);
      expect((res.structuredContent as { code?: string }).code).toBe(
        "FORBIDDEN_STAGE",
      );
    }
    expect(updateDesignSetupTxMock).not.toHaveBeenCalled();
  });

  it("forwards update to updateDesignSetupTx, builds resolved CSS variables, and returns stale_task_keys", async () => {
    getDesignProjectSummaryForUserMock.mockResolvedValue({
      project: { id: projectId, title: "Toko Modern", language: "id" },
      design: {
        id: "dp-1",
        projectId,
        platform: "web",
        foundationSlug: "linear-dark",
        uiStyle: "custom",
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
        status: "building",
      },
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Utama",
          platform: "web",
          status: "drafted",
          version: 1,
        },
      ],
    });

    const nextPalette = {
      name: "Emerald Studio",
      mode: "light" as const,
      bg: "#F8FAFC",
      surface: "#FFFFFF",
      text: "#0F172A",
      primary: "#047857",
      accent: "#0D9488",
    };
    const nextTypography = {
      display: "Sora" as const,
      body: "Inter" as const,
    };
    const nextSharedCss = ".tk-shell { display: grid; } .tk-card { padding: 16px; }";

    updateDesignSetupTxMock.mockResolvedValue({
      ok: true,
      design: {
        id: "dp-1",
        projectId,
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: {
          colorMode: "light",
          customPalette: nextPalette,
          typography: nextTypography,
          sharedCss: nextSharedCss,
        },
        userBrief: null,
        designNotes: null,
        status: "building",
      },
      staleTaskKeys: ["T-001", "T-004"],
    });

    const { updateDesignTokensTool } = await import(
      "@/mcp/designkit/tools/update-design-tokens"
    );

    const res = await updateDesignTokensTool.execute(
      {
        project_id: projectId,
        custom_palette: nextPalette,
        typography: nextTypography,
        shared_css: nextSharedCss,
      },
      ctx,
    );

    expect(res.isError).toBeFalsy();
    expect(updateDesignSetupTxMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u-1",
        projectId,
        allowedStatuses: ["plan_ready", "building"],
        tokensOverride: expect.objectContaining({
          customPalette: nextPalette,
          typography: nextTypography,
          sharedCss: nextSharedCss,
          colorMode: "light",
        }),
      }),
    );

    const structured = res.structuredContent as {
      data?: {
        foundation_slug?: string | null;
        foundation_name?: string;
        color_mode?: string;
        resolved_colors?: { primary?: string };
        typography?: { display?: string; body?: string };
        css_variables?: string;
        shared_css_classes?: string[];
        stale_task_keys?: string[];
      };
      next_steps?: string[];
    };

    expect(structured.data?.foundation_slug).toBeNull();
    expect(structured.data?.foundation_name).toBe("Emerald Studio");
    expect(structured.data?.color_mode).toBe("light");
    expect(structured.data?.resolved_colors?.primary).toBe("#047857");
    expect(structured.data?.typography?.display).toBe("Sora");
    expect(structured.data?.css_variables).toContain("--vk-color-primary: #047857;");
    expect(structured.data?.shared_css_classes).toEqual(["tk-shell", "tk-card"]);
    expect(structured.data?.stale_task_keys).toEqual(["T-001", "T-004"]);
    expect(structured.next_steps?.join("\n")).toContain("var(--vk-*)");
  });

  it("maps VALIDATION_FAILED, CONFLICT, and FORBIDDEN_STAGE errors from updateDesignSetupTx", async () => {
    getDesignProjectSummaryForUserMock.mockResolvedValue({
      project: { id: projectId, title: "App", language: "id" },
      design: {
        id: "dp-1",
        projectId,
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
        status: "building",
      },
      pages: [],
    });

    const { updateDesignTokensTool } = await import(
      "@/mcp/designkit/tools/update-design-tokens"
    );

    for (const code of ["VALIDATION_FAILED", "CONFLICT", "FORBIDDEN_STAGE"] as const) {
      updateDesignSetupTxMock.mockResolvedValue({
        ok: false,
        code,
        message: `Error ${code}`,
      });
      const res = await updateDesignTokensTool.execute(
        { project_id: projectId, primary: "#1D4ED8" },
        ctx,
      );
      expect(res.isError).toBe(true);
      expect((res.structuredContent as { code?: string }).code).toBe(code);
    }
  });

  it("guides agents in getReviseWorkNextSteps to call update_design_tokens for global theme, color, or font revisions", () => {
    const idSteps = getReviseWorkNextSteps("id").join("\n");
    const enSteps = getReviseWorkNextSteps("en").join("\n");

    expect(idSteps).toContain("update_design_tokens");
    expect(idSteps).toContain("Acuan Gaya Desain");
    expect(idSteps).toContain("DESIGN.md");

    expect(enSteps).toContain("update_design_tokens");
    expect(enSteps).toContain("Acuan Gaya Desain");
    expect(enSteps).toContain("DESIGN.md");
  });
});
