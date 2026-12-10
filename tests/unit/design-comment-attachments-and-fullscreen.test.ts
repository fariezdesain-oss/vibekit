import { strToU8, zipSync } from "fflate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildMcpCommentAttachmentPayload,
  MAX_COMMENT_ATTACHMENT_BYTES,
  validateAndExtractCommentAttachment,
} from "@/core/design-comment-attachments";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { getFrameInspectorScript } from "@/design/inspector-script";
import { matchCanvasShortcutAction } from "@/hooks/useCanvasShortcuts";

const {
  mockCreateCommentTx,
  mockGetAttachmentById,
  mockGetSummary,
  mockResolveFoundation,
  mockGetStructure,
  mockListReferences,
  mockClaimWork,
} = vi.hoisted(() => ({
  mockCreateCommentTx: vi.fn(),
  mockGetAttachmentById: vi.fn(),
  mockGetSummary: vi.fn(),
  mockResolveFoundation: vi.fn(),
  mockGetStructure: vi.fn(),
  mockListReferences: vi.fn(),
  mockClaimWork: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: vi.fn().mockResolvedValue({ user: { id: "u-1" } }),
}));

vi.mock("@/db/repositories/design-comments-repo", () => ({
  createDesignCommentTx: mockCreateCommentTx,
  listDesignCommentsForProject: vi.fn().mockResolvedValue([]),
  listDesignCommentAttachmentsByCommentIds: vi.fn().mockResolvedValue([]),
  getDesignCommentAttachmentById: mockGetAttachmentById,
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: mockGetSummary,
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: mockResolveFoundation,
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: mockGetStructure,
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  listPrdForProject: vi.fn().mockResolvedValue({ sections: [] }),
}));

vi.mock("@/db/repositories/design-references-repo", () => ({
  listDesignReferencesForProject: mockListReferences,
}));

vi.mock("@/db/repositories/project-attachments-repo", () => ({
  listProjectAttachmentsForProject: vi.fn().mockResolvedValue([]),
  listProjectAttachmentMetaForProject: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/design-media-repo", () => ({
  listDesignMediaAssetsForProject: vi.fn().mockResolvedValue([]),
  listDesignMediaAssetMetaForProject: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/design-pages-repo", () => ({
  claimNextDesignWorkTx: mockClaimWork,
  getDesignPageWithVersions: vi.fn(),
}));

import { GET as downloadAttachmentRoute } from "@/app/api/designkit/projects/[id]/comments/attachments/[attachmentId]/route";
import { POST as postCommentRoute } from "@/app/api/designkit/projects/[id]/pages/[key]/comments/route";
import { buildStitchAgentPrompt } from "@/design/canvas-flow";
import { readDesignKitResource } from "@/mcp/designkit/resources";
import { getNextDesignWorkTool } from "@/mcp/designkit/tools/get-next-design-work";
import type { McpToolExecutionContext } from "@/mcp/types";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const COMMENT_ID = "22222222-2222-4222-8222-222222222222";
const ATTACHMENT_ID = "33333333-3333-4333-8333-333333333333";

const PNG_MAGIC = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

function makeMcpCtx(): McpToolExecutionContext {
  return {
    auth: {
      userId: "u-1",
      tokenId: "t-1",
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

describe("DesignKit arbitrary comment attachments & canvas fullscreen", () => {
  const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;

  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveFoundation.mockResolvedValue(ramp);
    mockGetStructure.mockResolvedValue({ features: [] });
    mockListReferences.mockResolvedValue([]);
    mockGetSummary.mockResolvedValue({
      project: { id: PROJECT_ID, title: "Absen SD", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: ramp.slug,
        uiStyle: "neo-brutalism",
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
      },
      pages: [],
      counts: { planned: 0, drafted: 0, revising: 1, approved: 0 },
    });
  });

  it("extracts images, UTF-8 text/code, .docx XML documents via fflate, and stores arbitrary binary files safely", () => {
    const imgRes = validateAndExtractCommentAttachment({
      filename: "referensi-tombol.png",
      mimeType: "image/png",
      bytes: PNG_MAGIC,
    });
    expect(imgRes.ok).toBe(true);
    if (imgRes.ok) {
      expect(imgRes.kind).toBe("image");
      expect(imgRes.dataBase64).toBeTruthy();
    }

    const fakePng = validateAndExtractCommentAttachment({
      filename: "palsu.png",
      mimeType: "image/png",
      bytes: strToU8("not a png"),
    });
    expect(fakePng.ok).toBe(false);

    const docxBytes = zipSync({
      "word/document.xml": strToU8(
        "<w:document><w:body><w:p><w:r><w:t>Spesifikasi Header Sekolah</w:t></w:r></w:p></w:body></w:document>",
      ),
    });
    const docxRes = validateAndExtractCommentAttachment({
      filename: "spesifikasi-ui.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes: docxBytes,
    });
    expect(docxRes.ok).toBe(true);
    if (docxRes.ok) {
      expect(docxRes.kind).toBe("document");
      expect(docxRes.textContent).toContain("Spesifikasi Header Sekolah");
      expect(docxRes.dataBase64).toBeTruthy();
    }

    const binRes = validateAndExtractCommentAttachment({
      filename: "konsep-layout.fig",
      mimeType: "application/octet-stream",
      bytes: new Uint8Array([0x00, 0xff, 0x10, 0x20, 0x30]),
    });
    expect(binRes.ok).toBe(true);
    if (binRes.ok) {
      expect(binRes.kind).toBe("binary");
      expect(binRes.dataBase64).toBeTruthy();
    }

    const oversized = validateAndExtractCommentAttachment({
      filename: "terlalu-besar.pdf",
      mimeType: "application/pdf",
      bytes: new Uint8Array(MAX_COMMENT_ATTACHMENT_BYTES + 1),
    });
    expect(oversized.ok).toBe(false);

    // Forged ZIP header (originalSize overwritten to 0) must still abort streaming inflate > 15 MB
    const hugeXml = `<w:document><w:body><w:p><w:r><w:t>${"A".repeat(16 * 1024 * 1024)}</w:t></w:r></w:p></w:body></w:document>`;
    const forgedBomb = new Uint8Array(
      zipSync({ "word/document.xml": strToU8(hugeXml) }, { level: 9 }),
    );
    for (let i = 0; i <= forgedBomb.length - 4; i += 1) {
      if (
        forgedBomb[i] === 0x50 &&
        forgedBomb[i + 1] === 0x4b &&
        forgedBomb[i + 2] === 0x03 &&
        forgedBomb[i + 3] === 0x04
      ) {
        forgedBomb.fill(0, i + 22, i + 26);
      }
      if (
        forgedBomb[i] === 0x50 &&
        forgedBomb[i + 1] === 0x4b &&
        forgedBomb[i + 2] === 0x01 &&
        forgedBomb[i + 3] === 0x02
      ) {
        forgedBomb.fill(0, i + 24, i + 28);
      }
    }
    const forgedBombRes = validateAndExtractCommentAttachment({
      filename: "bom-zip.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes: forgedBomb,
    });
    expect(forgedBombRes.ok).toBe(true);
    if (forgedBombRes.ok) {
      expect(forgedBombRes.textContent).toBeNull();
    }
  });

  it("handles multipart/form-data comment uploads and serves safe download headers per file kind", async () => {
    mockCreateCommentTx.mockResolvedValue({
      ok: true,
      comment: {
        id: COMMENT_ID,
        vkId: "frame",
        tag: "screen",
        text: "Ikuti contoh tabel di dokumen dan screenshot ini",
        attachments: [
          {
            id: ATTACHMENT_ID,
            filename: "tabel.csv",
            mimeType: "text/csv",
            kind: "text",
            sizeBytes: 22,
            createdAt: "2026-11-25T00:00:00.000Z",
          },
        ],
      },
    });

    const formData = new FormData();
    formData.append("vk_id", "frame");
    formData.append("tag", "screen");
    formData.append("text_snippet", "Dasbor Harian");
    formData.append(
      "rect",
      JSON.stringify({ x: 10, y: 20, width: 300, height: 120 }),
    );
    formData.append(
      "text",
      "Ikuti struktur kolom dari CSV ini dan buat tombol lebih jelas.",
    );
    formData.append(
      "files",
      new File(["nama,kelas\nBudi,3A\n"], "tabel.csv", { type: "text/csv" }),
    );

    const postRes = await postCommentRoute(
      new Request(
        `http://localhost/api/designkit/projects/${PROJECT_ID}/pages/dasbor/comments`,
        {
          method: "POST",
          headers: { "Sec-Fetch-Site": "same-origin" },
          body: formData,
        },
      ),
      { params: Promise.resolve({ id: PROJECT_ID, key: "dasbor" }) },
    );
    expect(postRes.status).toBe(201);
    expect(mockCreateCommentTx).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: PROJECT_ID,
        pageKey: "dasbor",
        attachments: [
          expect.objectContaining({
            filename: "tabel.csv",
            kind: "text",
            textContent: "nama,kelas\nBudi,3A\n",
          }),
        ],
      }),
    );

    mockGetAttachmentById.mockResolvedValue({
      id: ATTACHMENT_ID,
      commentId: COMMENT_ID,
      projectId: PROJECT_ID,
      filename: "tabel.csv",
      mimeType: "text/csv",
      kind: "text",
      sizeBytes: 22,
      dataBase64: null,
      textContent: "nama,kelas\nBudi,3A\n",
      createdAt: "2026-11-25T00:00:00.000Z",
    });

    const getRes = await downloadAttachmentRoute(
      new Request(
        `http://localhost/api/designkit/projects/${PROJECT_ID}/comments/attachments/${ATTACHMENT_ID}`,
      ),
      {
        params: Promise.resolve({
          id: PROJECT_ID,
          attachmentId: ATTACHMENT_ID,
        }),
      },
    );
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("content-disposition")).toContain("attachment;");
    expect(getRes.headers.get("content-security-policy")).toBe(
      "default-src 'none'; sandbox",
    );
  });

  it("delivers comment attachments (multimodal image blocks + extracted doc text + resource URI) to MCP get_next_design_work and resources/read", async () => {
    const docAtt = {
      id: ATTACHMENT_ID,
      commentId: COMMENT_ID,
      projectId: PROJECT_ID,
      filename: "mockup.png",
      mimeType: "image/png",
      kind: "image" as const,
      sizeBytes: 12,
      dataBase64: Buffer.from(PNG_MAGIC).toString("base64"),
      textContent: null,
      createdAt: "2026-11-25T00:00:00.000Z",
    };
    const txtAtt = {
      id: "44444444-4444-4444-8444-444444444444",
      commentId: COMMENT_ID,
      projectId: PROJECT_ID,
      filename: "catatan-revisi.md",
      mimeType: "text/markdown",
      kind: "text" as const,
      sizeBytes: 28,
      dataBase64: null,
      textContent: "## Wajib pakai tabel padat",
      createdAt: "2026-11-25T00:00:00.000Z",
    };

    const grouped = buildMcpCommentAttachmentPayload(
      [docAtt, txtAtt],
      PROJECT_ID,
    );
    expect(grouped.byCommentId.get(COMMENT_ID)).toHaveLength(2);
    expect(grouped.imageEntries).toHaveLength(1);

    mockClaimWork.mockResolvedValue({
      ok: true,
      work: {
        type: "revise",
        page: {
          key: "dasbor",
          title: "Dasbor",
          purpose: "Ringkasan",
          route: "/",
          featureKeys: ["dasbor"],
          sections: ["Header"],
          states: ["empty"],
          notes: null,
          version: 1,
          html: "<main><h1>Dasbor</h1></main>",
        },
        comments: [
          {
            id: COMMENT_ID,
            vkId: "frame",
            tag: "screen",
            textSnippet: "Dasbor",
            text: "Sesuaikan dengan gambar & dokumen terlampir.",
            fromVersion: 1,
          },
        ],
        commentAttachments: [docAtt, txtAtt],
      },
    });

    const mcpRes = await getNextDesignWorkTool.execute(
      { project_id: PROJECT_ID },
      makeMcpCtx(),
    );
    expect(mcpRes.isError).toBeFalsy();
    const workComments = (
      mcpRes.structuredContent as {
        data: {
          work: {
            comments: Array<{
              attachments: Array<{
                filename: string;
                text_content?: string;
                has_image_block: boolean;
                resource_uri: string;
              }>;
            }>;
          };
        };
      }
    ).data.work.comments;

    expect(workComments[0]?.attachments).toHaveLength(2);
    expect(workComments[0]?.attachments[0]?.has_image_block).toBe(true);
    expect(workComments[0]?.attachments[1]?.text_content).toBe(
      "## Wajib pakai tabel padat",
    );
    expect(
      mcpRes.content.some(
        (c) =>
          c.type === "image" &&
          c.mimeType === "image/png" &&
          c.data === docAtt.dataBase64,
      ),
    ).toBe(true);

    mockGetAttachmentById.mockResolvedValue(txtAtt);
    const resourceRes = await readDesignKitResource(
      `vibekit://project/${PROJECT_ID}/design/comment-attachments/${txtAtt.id}`,
      makeMcpCtx().auth,
    );
    expect(resourceRes.contents[0]?.text).toBe("## Wajib pakai tabel padat");
  });

  it("supports F fullscreen shortcut, forwards F from inspector script, and includes attachment filenames in copied prompt", () => {
    const onToggleFullscreen = vi.fn();
    const matched = matchCanvasShortcutAction(
      { key: "f", code: "KeyF" },
      {
        onSelectTool: vi.fn(),
        onFitAll: vi.fn(),
        onZoomToSelected: vi.fn(),
        onToggleFullscreen,
        onEscape: vi.fn(),
      },
    );
    expect(matched).toBe(true);
    expect(onToggleFullscreen).toHaveBeenCalledTimes(1);

    const script = getFrameInspectorScript();
    expect(script).toContain("ev.key === 'f'");

    const prompt = buildStitchAgentPrompt({
      projectId: PROJECT_ID,
      pageKey: "dasbor",
      pageTitle: "Dasbor",
      instruction: "Ubah layout",
      attachmentNames: ["mockup.png", "spesifikasi.pdf"],
    });
    expect(prompt).toContain("mockup.png, spesifikasi.pdf");
  });
});
