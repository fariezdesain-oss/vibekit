import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const ATTACHMENT_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "u-attach-1";

const {
  mockRequireSession,
  mockGetProjectForUser,
  mockListMeta,
  mockListFull,
  mockGetAttachmentForUser,
  mockAddAttachmentsTx,
  mockDeleteAttachmentTx,
  mockCountQuestions,
  mockListQuestionsWithAnswers,
  mockGetPrdCompleteness,
  mockListPrdForProject,
  mockUpsertPrdSectionTx,
  mockGetProjectStructure,
  mockListParentFeatureKeys,
  mockGetTaskCountsMap,
  mockListTaskFeatureKeys,
  mockListTasksForProject,
  mockGetLatestSyncEventIds,
  mockGetDesignProjectSummary,
  mockResolveFoundation,
  mockListDesignReferences,
  mockClaimNextTaskTx,
} = vi.hoisted(() => ({
  mockRequireSession: vi.fn(),
  mockGetProjectForUser: vi.fn(),
  mockListMeta: vi.fn(),
  mockListFull: vi.fn(),
  mockGetAttachmentForUser: vi.fn(),
  mockAddAttachmentsTx: vi.fn(),
  mockDeleteAttachmentTx: vi.fn(),
  mockCountQuestions: vi.fn(),
  mockListQuestionsWithAnswers: vi.fn(),
  mockGetPrdCompleteness: vi.fn(),
  mockListPrdForProject: vi.fn(),
  mockUpsertPrdSectionTx: vi.fn(),
  mockGetProjectStructure: vi.fn(),
  mockListParentFeatureKeys: vi.fn(),
  mockGetTaskCountsMap: vi.fn(),
  mockListTaskFeatureKeys: vi.fn(),
  mockListTasksForProject: vi.fn(),
  mockGetLatestSyncEventIds: vi.fn(),
  mockGetDesignProjectSummary: vi.fn(),
  mockResolveFoundation: vi.fn(),
  mockListDesignReferences: vi.fn(),
  mockClaimNextTaskTx: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: mockRequireSession,
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: mockGetProjectForUser,
}));

vi.mock("@/db/repositories/project-attachments-repo", () => ({
  listProjectAttachmentMetaForProject: mockListMeta,
  listProjectAttachmentsForProject: mockListFull,
  getProjectAttachmentForUser: mockGetAttachmentForUser,
  addProjectAttachmentsTx: mockAddAttachmentsTx,
  deleteProjectAttachmentTx: mockDeleteAttachmentTx,
}));

vi.mock("@/db/repositories/questions-repo", () => ({
  countQuestionsForProject: mockCountQuestions,
  listQuestionsWithAnswers: mockListQuestionsWithAnswers,
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  getPrdCompletenessForProject: mockGetPrdCompleteness,
  listPrdForProject: mockListPrdForProject,
  upsertPrdSectionTx: mockUpsertPrdSectionTx,
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: mockGetProjectStructure,
  listParentFeatureKeys: mockListParentFeatureKeys,
}));

vi.mock("@/db/repositories/design-media-repo", () => ({
  listDesignMediaAssetsForProject: vi.fn().mockResolvedValue([]),
  listDesignMediaAssetMetaForProject: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  getTaskCountsMap: mockGetTaskCountsMap,
  listTaskFeatureKeys: mockListTaskFeatureKeys,
  listTasksForProject: mockListTasksForProject,
  claimNextTaskTx: mockClaimNextTaskTx,
}));

vi.mock("@/db/repositories/events-repo", () => ({
  getLatestSyncEventIds: mockGetLatestSyncEventIds,
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: mockGetDesignProjectSummary,
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: mockResolveFoundation,
}));

vi.mock("@/db/repositories/design-references-repo", () => ({
  listDesignReferencesForProject: mockListDesignReferences,
}));

import {
  GET as getAttachmentDetailRoute,
  DELETE as deleteAttachmentRoute,
} from "@/app/api/app/projects/[id]/attachments/[attachmentId]/route";
import {
  GET as listAttachmentsRoute,
  POST as uploadAttachmentsRoute,
} from "@/app/api/app/projects/[id]/attachments/route";
import { getDesignContextTool } from "@/mcp/designkit/tools/get-design-context";
import { readVibeKitResource } from "@/mcp/resources";
import { getAnswersTool } from "@/mcp/tools/get-answers";
import { getNextTaskTool } from "@/mcp/tools/get-next-task";
import { getProjectAttachmentsTool } from "@/mcp/tools/get-project-attachments";
import { getProjectStatusTool } from "@/mcp/tools/get-project-status";
import { savePrdSectionTool } from "@/mcp/tools/save-prd-section";
import type { McpToolExecutionContext } from "@/mcp/types";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

function makeCtx(): McpToolExecutionContext {
  return {
    auth: {
      userId: USER_ID,
      tokenId: "tok-1",
      scopes: ["vibekit", "designkit"],
      scopedProjectId: null,
    },
    appBaseUrl: "http://localhost:3000",
    deps: {
      authenticate: vi.fn(),
      listProjects: vi.fn().mockResolvedValue([]),
      listDesignProjects: vi.fn().mockResolvedValue([]),
    },
  };
}

describe("Project Idea Attachments — API routes & cross-stage MCP propagation", () => {
  const sampleImage = {
    id: ATTACHMENT_ID,
    filename: "sketsa-pos.png",
    mimeType: "image/png",
    kind: "image" as const,
    sizeBytes: PNG_BYTES.byteLength,
    createdAt: "2026-11-30T00:00:00.000Z",
    dataBase64: Buffer.from(PNG_BYTES).toString("base64"),
    textContent: null,
  };

  const sampleDoc = {
    id: "33333333-3333-4333-8333-333333333333",
    filename: "alur-bisnis.md",
    mimeType: "text/markdown",
    kind: "text" as const,
    sizeBytes: 120,
    createdAt: "2026-11-30T00:01:00.000Z",
    dataBase64: null,
    textContent: "# Alur Kasir\nPelanggan bayar pakai QRIS.",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({ user: { id: USER_ID } });
    mockGetProjectForUser.mockResolvedValue({
      id: PROJECT_ID,
      userId: USER_ID,
      title: "POS Kopi",
      idea: "Aplikasi kasir kedai kopi",
      stage: "idea",
      language: "id",
      templateSlug: null,
      platforms: ["web"],
      storageMode: "non_local",
      executionApprovedAt: null,
      createdAt: new Date("2026-11-30T00:00:00.000Z"),
      updatedAt: new Date("2026-11-30T00:00:00.000Z"),
    });
    mockListMeta.mockResolvedValue([
      {
        id: sampleImage.id,
        filename: sampleImage.filename,
        mimeType: sampleImage.mimeType,
        kind: sampleImage.kind,
        sizeBytes: sampleImage.sizeBytes,
        createdAt: sampleImage.createdAt,
      },
      {
        id: sampleDoc.id,
        filename: sampleDoc.filename,
        mimeType: sampleDoc.mimeType,
        kind: sampleDoc.kind,
        sizeBytes: sampleDoc.sizeBytes,
        createdAt: sampleDoc.createdAt,
      },
    ]);
    mockListFull.mockResolvedValue([sampleImage, sampleDoc]);
    mockCountQuestions.mockResolvedValue(0);
    mockListQuestionsWithAnswers.mockResolvedValue({
      project: {
        id: PROJECT_ID,
        title: "POS Kopi",
        idea: "Aplikasi kasir kedai kopi",
        stage: "questions",
        language: "id",
        templateSlug: null,
        answersSubmittedAt: new Date("2026-11-30T00:05:00.000Z"),
      },
      items: [],
    });
    mockGetPrdCompleteness.mockResolvedValue({ done: [], missing: [] });
    mockListPrdForProject.mockResolvedValue({ sections: [] });
    mockGetProjectStructure.mockResolvedValue({ features: [] });
    mockListParentFeatureKeys.mockResolvedValue([]);
    mockGetTaskCountsMap.mockResolvedValue({});
    mockListTaskFeatureKeys.mockResolvedValue([]);
    mockListTasksForProject.mockResolvedValue({ allTasks: [] });
    mockGetLatestSyncEventIds.mockResolvedValue({
      answersSubmittedId: 0,
      structureSavedId: 0,
      prdUpdatedId: 0,
      tasksCreatedId: 0,
    });
    mockGetDesignProjectSummary.mockResolvedValue(null);
    mockResolveFoundation.mockResolvedValue(DEFAULT_DESIGN_FOUNDATIONS[0]);
    mockListDesignReferences.mockResolvedValue([]);
  });

  it("secures GET/POST/DELETE /api/app/projects/[id]/attachments* with CSRF, auth, nosniff/CSP, and slot checks", async () => {
    const unauth = await listAttachmentsRoute(
      new Request(`http://localhost:3000/api/app/projects/${PROJECT_ID}/attachments`),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(unauth.status).toBe(200);

    mockRequireSession.mockResolvedValueOnce(null);
    const rejectedUnauth = await listAttachmentsRoute(
      new Request(`http://localhost:3000/api/app/projects/${PROJECT_ID}/attachments`),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(rejectedUnauth.status).toBe(401);

    // Cross-origin POST blocked by CSRF guard
    const csrfPost = await uploadAttachmentsRoute(
      new Request(`http://localhost:3000/api/app/projects/${PROJECT_ID}/attachments`, {
        method: "POST",
        headers: {
          origin: "https://evil.example",
          host: "localhost:3000",
        },
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(csrfPost.status).toBe(403);

    // Valid same-origin multipart POST
    const form = new FormData();
    form.append(
      "files",
      new File([PNG_BYTES], "sketsa-pos.png", { type: "image/png" }),
    );
    mockAddAttachmentsTx.mockResolvedValue({
      ok: true,
      attachments: [
        {
          id: sampleImage.id,
          filename: sampleImage.filename,
          mimeType: sampleImage.mimeType,
          kind: sampleImage.kind,
          sizeBytes: sampleImage.sizeBytes,
          createdAt: sampleImage.createdAt,
        },
      ],
    });
    const okPost = await uploadAttachmentsRoute(
      new Request(`http://localhost:3000/api/app/projects/${PROJECT_ID}/attachments`, {
        method: "POST",
        headers: { origin: "http://localhost:3000", host: "localhost:3000" },
        body: form,
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(okPost.status).toBe(201);
    expect(okPost.headers.get("Cache-Control")).toBe("private, no-store");

    // Quota conflict returns 409
    const overflowForm = new FormData();
    overflowForm.append(
      "files",
      new File([PNG_BYTES], "extra.png", { type: "image/png" }),
    );
    mockAddAttachmentsTx.mockResolvedValueOnce({
      ok: false,
      code: "CONFLICT",
      message: "Maksimal 5 file lampiran per project.",
    });
    const quotaConflict = await uploadAttachmentsRoute(
      new Request(`http://localhost:3000/api/app/projects/${PROJECT_ID}/attachments`, {
        method: "POST",
        headers: { origin: "http://localhost:3000", host: "localhost:3000" },
        body: overflowForm,
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(quotaConflict.status).toBe(409);

    // Image preview route sets strict nosniff + sandbox CSP headers; text attachment blocked from binary inline route
    mockGetAttachmentForUser.mockResolvedValueOnce(sampleImage);
    const previewRes = await getAttachmentDetailRoute(
      new Request(
        `http://localhost:3000/api/app/projects/${PROJECT_ID}/attachments/${sampleImage.id}`,
      ),
      {
        params: Promise.resolve({
          id: PROJECT_ID,
          attachmentId: sampleImage.id,
        }),
      },
    );
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(previewRes.headers.get("Content-Security-Policy")).toBe(
      "default-src 'none'; sandbox",
    );

    mockGetAttachmentForUser.mockResolvedValueOnce(sampleDoc);
    const textPreviewRejected = await getAttachmentDetailRoute(
      new Request(
        `http://localhost:3000/api/app/projects/${PROJECT_ID}/attachments/${sampleDoc.id}`,
      ),
      {
        params: Promise.resolve({ id: PROJECT_ID, attachmentId: sampleDoc.id }),
      },
    );
    expect(textPreviewRejected.status).toBe(400);

    mockDeleteAttachmentTx.mockResolvedValueOnce({ id: sampleImage.id });
    const delRes = await deleteAttachmentRoute(
      new Request(
        `http://localhost:3000/api/app/projects/${PROJECT_ID}/attachments/${sampleImage.id}`,
        {
          method: "DELETE",
          headers: { origin: "http://localhost:3000", host: "localhost:3000" },
        },
      ),
      {
        params: Promise.resolve({
          id: PROJECT_ID,
          attachmentId: sampleImage.id,
        }),
      },
    );
    expect(delRes.status).toBe(200);
  });

  it("delivers idea attachments in get_project_attachments, get_project_status (idea stage), get_answers, and resource URI", async () => {
    const ctx = makeCtx();

    // 1. Dedicated MCP tool (full list & single attachment_id filter)
    const toolRes = await getProjectAttachmentsTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    expect(toolRes.isError).toBeFalsy();
    expect(toolRes.structuredContent).toMatchObject({
      data: { count: 2 },
    });
    expect(
      toolRes.content.filter((c) => c.type === "image"),
    ).toHaveLength(1);

    mockGetAttachmentForUser.mockResolvedValueOnce(sampleDoc);
    const singleToolRes = await getProjectAttachmentsTool.execute(
      { project_id: PROJECT_ID, attachment_id: sampleDoc.id },
      ctx,
    );
    expect(singleToolRes.isError).toBeFalsy();
    expect(singleToolRes.structuredContent).toMatchObject({
      data: {
        count: 1,
        attachments: [{ id: sampleDoc.id, filename: sampleDoc.filename }],
      },
    });
    expect(
      singleToolRes.content.filter((c) => c.type === "image"),
    ).toHaveLength(0);

    // 2. Resource URI
    const resourceRes = await readVibeKitResource(
      `vibekit://project/${PROJECT_ID}/attachments`,
      ctx.auth,
    );
    const parsedRes = JSON.parse(resourceRes?.contents[0]?.text ?? "{}") as {
      attachments?: unknown[];
    };
    expect(parsedRes.attachments).toHaveLength(2);

    // 3. get_project_status emits full idea_attachments + image block on stage "idea"
    const statusIdea = await getProjectStatusTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    expect(
      statusIdea.structuredContent?.data,
    ).toHaveProperty("idea_attachments");
    expect(
      statusIdea.content.filter((c) => c.type === "image"),
    ).toHaveLength(1);

    // On stage "prd", get_project_status keeps token footprint compact (meta only, no image block)
    mockGetProjectForUser.mockResolvedValueOnce({
      id: PROJECT_ID,
      userId: USER_ID,
      title: "POS Kopi",
      idea: "Aplikasi kasir kedai kopi",
      stage: "prd",
      language: "id",
      templateSlug: null,
      platforms: ["web"],
      storageMode: "non_local",
      executionApprovedAt: null,
      createdAt: new Date("2026-11-30T00:00:00.000Z"),
      updatedAt: new Date("2026-11-30T00:00:00.000Z"),
    });
    const statusPrd = await getProjectStatusTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    expect(statusPrd.structuredContent?.data).toHaveProperty(
      "project_attachments",
    );
    expect(statusPrd.structuredContent?.data).not.toHaveProperty(
      "idea_attachments",
    );
    expect(statusPrd.content.filter((c) => c.type === "image")).toHaveLength(0);

    // 4. get_answers forwards idea_attachments + multimodal image blocks
    const answersRes = await getAnswersTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    expect(answersRes.structuredContent?.data).toHaveProperty(
      "idea_attachments",
    );
    expect(answersRes.content.filter((c) => c.type === "image")).toHaveLength(1);
  });

  it("merges Idea attachments into DesignKit get_design_context (capped at 6 images) and forwards metadata in get_next_task", async () => {
    const ctx = makeCtx();
    const designSummary = {
      project: {
        id: PROJECT_ID,
        title: "POS Kopi",
        idea: "Aplikasi kasir",
        language: "id",
        platforms: ["web"],
      },
      design: {
        id: "dp-1",
        projectId: PROJECT_ID,
        status: "planning",
        platform: "web",
        foundationSlug: "ramp",
        uiStyle: "swiss_grid",
        theme: "light",
        layout: "sidebar",
        density: "balanced",
        mode: "reference",
        userBrief: null,
        tokensOverride: null,
        designVersion: 1,
      },
      pages: [],
    };
    mockGetDesignProjectSummary.mockResolvedValue(designSummary);
    mockListDesignReferences.mockResolvedValue(
      Array.from({ length: 6 }, (_, i) => ({
        id: `dk-ref-${i}`,
        filename: `dk-${i}.png`,
        mimeType: "image/png",
        kind: "image" as const,
        sizeBytes: 100,
        createdAt: "2026-11-30T00:00:00.000Z",
        dataBase64: "AQID",
        textContent: null,
      })),
    );

    const designCtx = await getDesignContextTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    expect(designCtx.isError).toBeFalsy();
    const designData = designCtx.structuredContent?.data as {
      references?: Array<{ source?: string; filename: string }>;
    };
    expect(designData.references?.some((r) => r.source === "designkit")).toBe(
      true,
    );
    expect(designData.references?.some((r) => r.source === "idea")).toBe(true);
    // 6 DesignKit images + 1 Idea image -> capped safely at 6 multimodal image blocks
    expect(designCtx.content.filter((c) => c.type === "image")).toHaveLength(6);

    // Task execution context forwards compact project_attachments + reminder rule
    mockGetProjectForUser.mockResolvedValueOnce({
      id: PROJECT_ID,
      userId: USER_ID,
      title: "POS Kopi",
      idea: "Aplikasi kasir",
      stage: "tasks",
      language: "id",
      platforms: ["web"],
      storageMode: "non_local",
      executionApprovedAt: new Date("2026-11-30T00:00:00.000Z"),
    });
    mockClaimNextTaskTx.mockResolvedValueOnce({
      ok: true,
      project: {
        id: PROJECT_ID,
        title: "POS Kopi",
        language: "id",
        platforms: ["web"],
        storageMode: "non_local",
      },
      task: {
        key: "T-001",
        title: "Setup skema DB",
        description: "Buat tabel produk dan transaksi",
        featureKey: "kasir",
        subFeatureKey: null,
        phase: 1,
        priority: "high",
        acceptanceCriteria: ["Migrasi siap"],
        dependsOn: [],
        attempts: 1,
      },
      isFirstTask: true,
      context: {
        techStack: "Next.js + Postgres",
        requirements: "...",
        coreFeaturesExcerpt: "...",
        architectureExcerpt: "...",
        databaseSchemaExcerpt: "...",
        templateRepoUrl: undefined,
        design: undefined,
        designFoundation: undefined,
        deletedDesignPageWarning: false,
        projectAttachments: [
          {
            id: sampleDoc.id,
            filename: sampleDoc.filename,
            kind: sampleDoc.kind,
            mimeType: sampleDoc.mimeType,
            sizeBytes: sampleDoc.sizeBytes,
          },
        ],
      },
    });

    const nextTask = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    const taskData = nextTask.structuredContent?.data as {
      context?: {
        project_attachments?: Array<{ filename: string }>;
        rules?: string[];
      };
    };
    expect(taskData.context?.project_attachments).toEqual([
      {
        id: sampleDoc.id,
        filename: sampleDoc.filename,
        kind: sampleDoc.kind,
        mime_type: sampleDoc.mimeType,
        size_bytes: sampleDoc.sizeBytes,
      },
    ]);
    expect(
      taskData.context?.rules?.some((r) =>
        r.includes("get_project_attachments"),
      ),
    ).toBe(true);
    expect(JSON.stringify(nextTask.structuredContent)).not.toContain(
      sampleImage.dataBase64,
    );
    expect(nextTask.content.filter((c) => c.type === "image")).toHaveLength(0);

    // save_prd_section propagates attachment reminder while PRD sections remain missing
    mockGetProjectForUser.mockResolvedValueOnce({
      id: PROJECT_ID,
      userId: USER_ID,
      title: "POS Kopi",
      idea: "Aplikasi kasir",
      stage: "prd",
      language: "id",
      platforms: ["web"],
      storageMode: "non_local",
      structureApprovedAt: new Date("2026-11-30T00:00:00.000Z"),
      prdApprovedAt: null,
    });
    mockUpsertPrdSectionTx.mockResolvedValueOnce({
      ok: true,
      section: "overview",
      version: 1,
      done: ["overview"],
      missing: ["requirements"],
    });
    const prdSaved = await savePrdSectionTool.execute(
      {
        project_id: PROJECT_ID,
        section: "overview",
        content_markdown:
          "Ringkasan aplikasi kasir kedai kopi lengkap dengan dukungan pembayaran QRIS.",
      },
      ctx,
    );
    expect(prdSaved.isError).toBeFalsy();
    expect(JSON.stringify(prdSaved)).toContain("get_project_attachments");
  });
});
