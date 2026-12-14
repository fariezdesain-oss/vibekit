import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  extractQuestionOptionLabels,
  findSelectedOptionDetails,
  normalizeQuestionOption,
  normalizeQuestionOptions,
} from "@/core/question-options";
import { projects } from "@/db/schema";

const {
  mockSelect,
  mockInsert,
  mockUpdate,
  listQuestionsWithAnswersMock,
  resolveTemplateDetailMock,
  listProjectAttachmentsForProjectMock,
} = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  listQuestionsWithAnswersMock: vi.fn(),
  resolveTemplateDetailMock: vi.fn().mockResolvedValue(null),
  listProjectAttachmentsForProjectMock: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/client", async () => {
  const actual =
    await vi.importActual<typeof import("@/db/client")>("@/db/client");
  return {
    ...actual,
    getDb: vi.fn(),
    withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        select: mockSelect,
        insert: mockInsert,
        update: mockUpdate,
      }),
  };
});

vi.mock("@/db/repositories/questions-repo", async () => {
  const actual = await vi.importActual<
    typeof import("@/db/repositories/questions-repo")
  >("@/db/repositories/questions-repo");
  return {
    ...actual,
    listQuestionsWithAnswers: listQuestionsWithAnswersMock,
  };
});

vi.mock("@/db/repositories/templates-repo", () => ({
  resolveTemplateDetail: resolveTemplateDetailMock,
}));

vi.mock("@/db/repositories/events-repo", () => ({
  recordEventInTx: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/db/repositories/project-attachments-repo", () => ({
  listProjectAttachmentsForProject: listProjectAttachmentsForProjectMock,
}));

import { upsertAnswerTx } from "@/db/repositories/questions-repo";
import { getAnswersTool } from "@/mcp/tools/get-answers";

describe("Question options normalization, repo validation, and get_answers details", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes legacy string[], structured options, and mixed arrays cleanly", () => {
    expect(normalizeQuestionOption("  Kasir cepat  ")).toEqual({
      label: "Kasir cepat",
    });
    expect(normalizeQuestionOption("   ")).toBeNull();
    expect(
      normalizeQuestionOption({
        label: "  Cetak struk ",
        description: "  Cetak nota transaksi ke printer thermal. ",
      }),
    ).toEqual({
      label: "Cetak struk",
      description: "Cetak nota transaksi ke printer thermal.",
    });
    expect(
      normalizeQuestionOption({
        label: "Tanpa desc",
        description: "   ",
      }),
    ).toEqual({
      label: "Tanpa desc",
    });

    const mixed = normalizeQuestionOptions([
      "Legacy string",
      { label: "  ", description: "Kosong" },
      { label: "Fitur baru", description: "Penjelasan alur kerja fitur baru." },
    ]);
    expect(mixed).toEqual([
      { label: "Legacy string" },
      { label: "Fitur baru", description: "Penjelasan alur kerja fitur baru." },
    ]);
    expect(extractQuestionOptionLabels(mixed)).toEqual([
      "Legacy string",
      "Fitur baru",
    ]);
  });

  it("returns selected_option_details in answer order for matching options with descriptions", () => {
    const options = [
      "Legacy tanpa deskripsi",
      {
        label: "Wizard 3 langkah",
        description: "Panduan input data rumah bertahap dalam 3 layar.",
      },
      {
        label: "Tombol cepat Terjual",
        description: "Mengurangi stok unit tersisa satu klik dari kartu listing.",
      },
    ];

    expect(
      findSelectedOptionDetails(options, [
        "Tombol cepat Terjual",
        "Legacy tanpa deskripsi",
        "Opsi kustom user",
        "Wizard 3 langkah",
        "Tombol cepat Terjual",
      ]),
    ).toEqual([
      {
        label: "Tombol cepat Terjual",
        description: "Mengurangi stok unit tersisa satu klik dari kartu listing.",
      },
      {
        label: "Wizard 3 langkah",
        description: "Panduan input data rumah bertahap dalam 3 layar.",
      },
    ]);

    expect(
      findSelectedOptionDetails(options, "Wizard 3 langkah"),
    ).toEqual([
      {
        label: "Wizard 3 langkah",
        description: "Panduan input data rumah bertahap dalam 3 layar.",
      },
    ]);

    expect(findSelectedOptionDetails(options, null)).toEqual([]);
  });

  it("validates upsertAnswerTx against structured options when allowOther is false", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: () => ({
            for: async () =>
              table === projects
                ? [{ id: "proj-1" }]
                : [
                    {
                      questionId: "q-1",
                      type: "multi_select",
                      options: [
                        {
                          label: "Kasir cepat",
                          description: "Hitung total transaksi dalam satu layar.",
                        },
                        {
                          label: "Pantau stok",
                          description: "Kurangi stok otomatis setiap transaksi.",
                        },
                      ],
                      allowOther: false,
                      maxSelect: null,
                    },
                  ],
          }),
        }),
      }),
    }));

    mockInsert.mockImplementation(() => ({
      values: () => ({
        onConflictDoUpdate: () => ({
          returning: async () => [
            { id: "ans-1", questionId: "q-1", value: ["Kasir cepat"], skipped: false },
          ],
        }),
      }),
    }));
    mockUpdate.mockImplementation(() => ({
      set: () => ({
        where: async () => [],
      }),
    }));

    const disallowed = await upsertAnswerTx("u-1", "proj-1", {
      key: "fitur",
      value: ["Fitur tidak ada"],
      skipped: false,
    });
    expect(disallowed).toMatchObject({ ok: false, code: "VALIDATION_FAILED" });

    const allowed = await upsertAnswerTx("u-1", "proj-1", {
      key: "fitur",
      value: ["Kasir cepat"],
      skipped: false,
    });
    expect(allowed).toMatchObject({ ok: true });
  });

  it("emits selected_option_details in get_answers only for chosen structured options", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    listQuestionsWithAnswersMock.mockResolvedValue({
      project: {
        id: projectId,
        userId: "user-1",
        title: "Portal Properti",
        idea: "Aplikasi listing perumahan untuk agen properti.",
        language: "id",
        stage: "questions",
        platforms: ["web"],
        storageMode: "non_local",
        templateSlug: null,
        answersSubmittedAt: new Date(),
      },
      items: [
        {
          id: "q-1",
          key: "fitur-utama",
          position: 0,
          text: "Fitur mana saja yang Anda inginkan di versi pertama?",
          type: "multi_select",
          options: [
            {
              label: "Wizard tambah perumahan",
              description: "Input data perumahan bertahap 3 langkah agar rapi.",
            },
            {
              label: "Tombol cepat Terjual 1 unit",
              description: "Mengurangi stok unit langsung dari daftar tanpa buka form edit.",
            },
            {
              label: "Kelola developer",
              description: "Tambah dan edit data pengembang langsung dari modal form.",
            },
          ],
          allowOther: true,
          maxSelect: null,
          answerValue: ["Wizard tambah perumahan", "Fitur kustom user"],
          skipped: false,
          answeredAt: new Date(),
        },
        {
          id: "q-2",
          key: "catatan",
          position: 1,
          text: "Catatan tambahan?",
          type: "text",
          options: null,
          allowOther: true,
          maxSelect: null,
          answerValue: "Fokus mobile friendly",
          skipped: false,
          answeredAt: new Date(),
        },
      ],
    });

    const res = await getAnswersTool.execute(
      { project_id: projectId },
      {
        auth: { tokenId: "t-1", userId: "user-1", scopedProjectId: null },
        appBaseUrl: "http://localhost:3000",
        deps: {
          authenticate: vi.fn(),
          listProjects: vi.fn(),
        },
      },
    );

    expect(res.isError).not.toBe(true);
    const data = (
      res.structuredContent as {
        data?: {
          answers?: Array<{
            key: string;
            selected_option_details?: Array<{ label: string; description: string }>;
          }>;
        };
      }
    )?.data;

    expect(data?.answers?.[0]?.selected_option_details).toEqual([
      {
        label: "Wizard tambah perumahan",
        description: "Input data perumahan bertahap 3 langkah agar rapi.",
      },
    ]);
    expect(data?.answers?.[1]?.selected_option_details).toBeUndefined();
  });
});
