import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const current = argv[i];
    if (current?.startsWith("--")) {
      const key = current.slice(2);
      const val = argv[i + 1];
      if (val && !val.startsWith("--")) {
        args[key] = val;
        i += 1;
      }
    }
  }
  return args;
}

function parseToolPayload(result: unknown): {
  status: string;
  code?: string;
  data?: Record<string, unknown>;
  text: string;
} {
  const res = result as {
    isError?: boolean;
    content?: Array<{ type: string; text?: string }>;
    structuredContent?: {
      status?: string;
      code?: string;
      data?: Record<string, unknown>;
    };
  };
  const text = res.content?.[0]?.text ?? "";
  return {
    status: res.structuredContent?.status ?? (res.isError ? "error" : "ok"),
    code: res.structuredContent?.code,
    data: res.structuredContent?.data,
    text,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mcpUrl = args.url ?? "http://localhost:3000/api/mcp";
  const token = args.token ?? process.env.VIBEKIT_SMOKE_TOKEN;
  const cookie = args.cookie ?? process.env.VIBEKIT_SMOKE_COOKIE ?? "";

  if (!token) {
    console.error(
      "Usage: pnpm tsx scripts/smoke-mcp.ts --url <mcp-url> --token <vk_token> [--cookie <session-cookie>]",
    );
    process.exit(1);
  }

  const baseOrigin = new URL(mcpUrl).origin;

  // 1. Negative check: invalid token must yield 401
  const unauthRes = await fetch(mcpUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: "Bearer vk_invalid_smoke_token",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
  });
  assert.equal(unauthRes.status, 401, "Invalid token should return HTTP 401");
  console.log("[PASS] Unauthorized token rejected with 401");

  // 2. Connect official MCP client
  const transport = new StreamableHTTPClientTransport(new URL(mcpUrl), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });
  const client = new Client({ name: "vibekit-smoke", version: "1.0.0" });
  await client.connect(transport);

  // 3. Check tools/list
  const listed = await client.listTools();
  const names = new Set(listed.tools.map((t) => t.name));
  for (const requiredTool of [
    "list_projects",
    "start_project",
    "get_project_status",
    "save_questions",
    "get_answers",
    "save_structure",
    "get_structure",
    "save_prd_section",
    "get_prd",
    "create_tasks",
    "get_next_task",
    "complete_task",
    "fail_task",
    "list_tasks",
  ]) {
    assert.ok(names.has(requiredTool), `Missing tool ${requiredTool}`);
  }
  console.log(`[PASS] tools/list exposes all ${listed.tools.length} tools`);

  // 4. Negative check: invalid payload returns VALIDATION_FAILED with PERBAIKI + CONTOH_BENAR
  const invalidCall = parseToolPayload(
    await client.callTool({
      name: "start_project",
      arguments: { idea: "pendek" },
    }),
  );
  assert.equal(invalidCall.code, "VALIDATION_FAILED");
  assert.ok(invalidCall.text.includes("PERBAIKI:"));
  assert.ok(invalidCall.text.includes("CONTOH_BENAR:"));
  console.log("[PASS] Invalid payload returns structured VALIDATION_FAILED");

  // 5. start_project
  const started = parseToolPayload(
    await client.callTool({
      name: "start_project",
      arguments: {
        idea: "Smoke test kasir sederhana dengan manajemen barang dan cetak struk",
        language: "id",
      },
    }),
  );
  assert.equal(started.status, "ok");
  assert.equal(
    typeof started.data?.project_id,
    "string",
    "project_id string should be returned",
  );
  const projectId = started.data?.project_id as string;
  assert.ok(projectId, "project_id should be returned");
  console.log(`[PASS] start_project -> ${projectId}`);

  // 6. Negative check: calling save_structure before questions submitted -> FORBIDDEN_STAGE
  const earlyStruct = parseToolPayload(
    await client.callTool({
      name: "save_structure",
      arguments: {
        project_id: projectId,
        features: [
          {
            key: "f-1",
            title: "Fitur Satu",
            description: "Desc 1",
            phase: 1,
            priority: "high",
            sub_features: [{ key: "s-1", title: "Sub 1", description: "" }],
          },
          {
            key: "f-2",
            title: "Fitur Dua",
            description: "Desc 2",
            phase: 2,
            priority: "medium",
            sub_features: [{ key: "s-2", title: "Sub 2", description: "" }],
          },
          {
            key: "f-3",
            title: "Fitur Tiga",
            description: "Desc 3",
            phase: 3,
            priority: "low",
            sub_features: [{ key: "s-3", title: "Sub 3", description: "" }],
          },
        ],
      },
    }),
  );
  assert.equal(earlyStruct.code, "FORBIDDEN_STAGE");
  console.log("[PASS] Early save_structure blocked with FORBIDDEN_STAGE");

  // 7. save_questions
  const savedQuestions = parseToolPayload(
    await client.callTool({
      name: "save_questions",
      arguments: {
        project_id: projectId,
        questions: [
          { key: "pengguna", text: "Siapa pengguna utama?", type: "text" },
          {
            key: "aksi",
            text: "Aksi pertama di aplikasi?",
            type: "single_select",
            options: [
              {
                label: "Catat jual",
                description: "Membuka layar input transaksi penjualan untuk mencatat barang dan pembayaran.",
              },
              {
                label: "Cek stok",
                description: "Menampilkan daftar stok barang beserta jumlah sisa di toko.",
              },
            ],
          },
          {
            key: "fitur",
            text: "Fitur paling wajib?",
            type: "multi_select",
            options: [
              {
                label: "Kasir",
                description: "Menghitung total belanja pelanggan dan mencatat metode pembayaran.",
              },
              {
                label: "Stok",
                description: "Mengurangi jumlah persediaan otomatis setiap kali penjualan tersimpan.",
              },
              {
                label: "Struk",
                description: "Membuat nota transaksi digital atau cetak untuk diberikan ke pembeli.",
              },
              {
                label: "Laporan",
                description: "Menampilkan ringkasan pemasukan harian dan daftar item terlaris.",
              },
            ],
            max_select: 3,
          },
        ],
      },
    }),
  );
  assert.equal(savedQuestions.status, "ok");
  console.log("[PASS] save_questions");

  if (!cookie) {
    console.log(
      "[INFO] Skipping answer submit & full loop because --cookie session header was not provided.",
    );
    await client.close();
    return;
  }

  // 8. Simulate answering + submitting via dashboard API
  const putRes = await fetch(`${baseOrigin}/api/app/projects/${projectId}/answers`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ key: "pengguna", value: "Pemilik warung", skipped: false }),
  });
  assert.equal(putRes.status, 200, "Dashboard answer save should succeed");
  const submitRes = await fetch(
    `${baseOrigin}/api/app/projects/${projectId}/answers/submit`,
    {
      method: "POST",
      headers: { Cookie: cookie },
    },
  );
  assert.equal(submitRes.status, 200, "Dashboard answer submit should succeed");

  const answersRes = parseToolPayload(
    await client.callTool({
      name: "get_answers",
      arguments: { project_id: projectId },
    }),
  );
  assert.equal(answersRes.data?.status, "answered");
  console.log("[PASS] get_answers -> answered");

  // 9. save_structure
  const structRes = parseToolPayload(
    await client.callTool({
      name: "save_structure",
      arguments: {
        project_id: projectId,
        features: [
          {
            key: "layar-kasir",
            title: "Layar Kasir",
            description: "Transaksi penjualan harian",
            phase: 1,
            priority: "high",
            sub_features: [
              { key: "pilih-barang", title: "Pilih Barang", description: "Cari barang" },
            ],
          },
          {
            key: "stok-barang",
            title: "Stok Barang",
            description: "Kelola inventaris barang",
            phase: 2,
            priority: "medium",
            sub_features: [
              { key: "daftar-stok", title: "Daftar Stok", description: "Lihat sisa stok" },
            ],
          },
          {
            key: "laporan-harian",
            title: "Laporan Harian",
            description: "Rekap penjualan harian",
            phase: 3,
            priority: "low",
            sub_features: [
              { key: "ekspor-csv", title: "Ekspor CSV", description: "Unduh laporan" },
            ],
          },
        ],
      },
    }),
  );
  assert.equal(structRes.status, "ok");
  console.log("[PASS] save_structure");

  // Approve structure gate ("Lanjut ke PRD")
  const approveStruct = await fetch(
    `${baseOrigin}/api/app/projects/${projectId}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ gate: "structure" }),
    },
  );
  assert.equal(approveStruct.status, 200, "Approve structure gate should succeed");

  // 10. 7x save_prd_section
  for (const section of [
    "overview",
    "requirements",
    "core_features",
    "user_flow",
    "architecture",
    "database_schema",
    "tech_stack",
  ]) {
    const prdRes = parseToolPayload(
      await client.callTool({
        name: "save_prd_section",
        arguments: {
          project_id: projectId,
          section,
          content_markdown: `Konten markdown lengkap untuk bagian ${section} pada aplikasi kasir sederhana.`,
        },
      }),
    );
    assert.equal(prdRes.status, "ok");
  }
  console.log("[PASS] 7x save_prd_section");

  // Approve PRD gate ("Buka Kanban Task")
  const approvePrd = await fetch(
    `${baseOrigin}/api/app/projects/${projectId}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ gate: "prd" }),
    },
  );
  assert.equal(approvePrd.status, 200, "Approve PRD gate should succeed");

  // 11. create_tasks (>= 5 tasks with dependencies)
  const createdTasks = parseToolPayload(
    await client.callTool({
      name: "create_tasks",
      arguments: {
        project_id: projectId,
        tasks: [
          {
            key: "T-001",
            title: "Setup proyek awal dan skema database",
            description: "Inisialisasi proyek dan skema tabel utama kasir.",
            feature_key: "layar-kasir",
            sub_feature_key: "pilih-barang",
            phase: 1,
            priority: "high",
            acceptance_criteria: ["Server berjalan tanpa error"],
            depends_on: [],
          },
          {
            key: "T-002",
            title: "Bangun UI pilih barang di kasir",
            description: "Tampilkan daftar barang dan keranjang belanja.",
            feature_key: "layar-kasir",
            sub_feature_key: "pilih-barang",
            phase: 1,
            priority: "high",
            acceptance_criteria: ["Barang dapat ditambahkan ke keranjang"],
            depends_on: ["T-001"],
          },
          {
            key: "T-003",
            title: "Bangun halaman daftar stok barang",
            description: "Menampilkan stok barang dan status stok menipis.",
            feature_key: "stok-barang",
            sub_feature_key: "daftar-stok",
            phase: 2,
            priority: "medium",
            acceptance_criteria: ["Daftar stok muncul akurat"],
            depends_on: ["T-001"],
          },
          {
            key: "T-004",
            title: "Bangun halaman laporan penjualan harian",
            description: "Menampilkan total pemasukan per hari.",
            feature_key: "laporan-harian",
            sub_feature_key: "ekspor-csv",
            phase: 3,
            priority: "low",
            acceptance_criteria: ["Ringkasan harian tampil"],
            depends_on: ["T-001"],
          },
          {
            key: "T-005",
            title: "Tambah fitur ekspor laporan ke CSV",
            description: "Unduh laporan harian dalam format CSV.",
            feature_key: "laporan-harian",
            sub_feature_key: "ekspor-csv",
            phase: 3,
            priority: "low",
            acceptance_criteria: ["File CSV dapat diunduh"],
            depends_on: ["T-004"],
          },
        ],
      },
    }),
  );
  assert.equal(createdTasks.status, "ok");
  console.log("[PASS] create_tasks (5 tasks)");

  // Approve execution gate ("Kerjakan Agent")
  const approveExec = await fetch(
    `${baseOrigin}/api/app/projects/${projectId}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ gate: "execution" }),
    },
  );
  assert.equal(approveExec.status, 200, "Approve execution gate should succeed");

  // 12. Complete T-001 first so T-002..T-004 become parallel-eligible
  const firstClaim = parseToolPayload(
    await client.callTool({ name: "get_next_task", arguments: { project_id: projectId } }),
  );
  assert.equal((firstClaim.data?.task as { key: string } | null)?.key, "T-001");
  await client.callTool({
    name: "complete_task",
    arguments: {
      project_id: projectId,
      task_key: "T-001",
      summary: "Setup awal selesai dengan baik.",
      files_changed: ["package.json"],
    },
  });

  // 13. Parallel claim check (5 concurrent calls should never claim same task)
  const parallelResults = await Promise.all(
    Array.from({ length: 5 }, () =>
      client.callTool({ name: "get_next_task", arguments: { project_id: projectId } }),
    ),
  );
  const parallelKeys = parallelResults
    .map((r) => (parseToolPayload(r).data?.task as { key: string } | null)?.key)
    .filter((k): k is string => Boolean(k));
  assert.equal(
    new Set(parallelKeys).size,
    parallelKeys.length,
    "Concurrent get_next_task calls must never return duplicate task keys",
  );
  console.log(`[PASS] Parallel claim uniqueness (${parallelKeys.join(", ")})`);

  for (const key of parallelKeys) {
    await client.callTool({
      name: "complete_task",
      arguments: {
        project_id: projectId,
        task_key: key,
        summary: `Menyelesaikan task ${key} dengan verifikasi lulus.`,
      },
    });
  }

  // 14. Drain remaining tasks until all_done
  while (true) {
    const nextRes = parseToolPayload(
      await client.callTool({ name: "get_next_task", arguments: { project_id: projectId } }),
    );
    const task = nextRes.data?.task as { key: string } | null;
    if (!task) {
      assert.equal(nextRes.data?.reason, "all_done");
      break;
    }
    await client.callTool({
      name: "complete_task",
      arguments: {
        project_id: projectId,
        task_key: task.key,
        summary: `Menyelesaikan task ${task.key} sampai selesai.`,
      },
    });
  }

  const finalStatus = parseToolPayload(
    await client.callTool({
      name: "get_project_status",
      arguments: { project_id: projectId },
    }),
  );
  assert.equal(finalStatus.data?.stage, "done");
  console.log("[PASS] Full end-to-end smoke test reached stage=done!");

  await client.close();
}

main().catch((err) => {
  console.error("[FAIL] Smoke test error:", err);
  process.exit(1);
});

