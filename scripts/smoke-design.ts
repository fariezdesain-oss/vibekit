import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export function buildSmokeDesignPlanPages(phase1FeatureKeys: string[]) {
  const uniqueKeys = [...new Set(phase1FeatureKeys)];
  const primaryFeatureKey = uniqueKeys[0] ?? "fitur-utama";
  const page1Keys = uniqueKeys.slice(0, 6);
  const page2Keys = uniqueKeys.slice(6, 12);
  const page3Keys = uniqueKeys.slice(12, 18);

  return [
    {
      key: "halaman-utama",
      title: "Halaman Utama",
      purpose: "Menampilkan ringkasan fitur utama aplikasi.",
      route: "/",
      feature_keys: page1Keys.length > 0 ? page1Keys : [primaryFeatureKey],
      sections: ["Header", "Ringkasan"],
      states: ["empty", "loading"] as const,
    },
    {
      key: "halaman-kedua",
      title: "Halaman Kedua",
      purpose: "Menampilkan daftar data inti pengguna.",
      route: "/data",
      feature_keys: page2Keys.length > 0 ? page2Keys : [primaryFeatureKey],
      sections: ["Filter", "Tabel"],
      states: ["empty"] as const,
    },
    {
      key: "halaman-pengaturan",
      title: "Pengaturan",
      purpose: "Mengelola preferensi akun dan tampilan.",
      route: "/settings",
      feature_keys: page3Keys.length > 0 ? page3Keys : [primaryFeatureKey],
      sections: ["Profil", "Preferensi"],
      states: ["success"] as const,
    },
  ];
}

function parseArgs(argv: string[]) {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const cur = argv[i];
    if (cur?.startsWith("--")) {
      const val = argv[i + 1];
      if (val && !val.startsWith("--")) {
        args[cur.slice(2)] = val;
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
  const baseUrl = (args.url ?? "http://localhost:3000").replace(/\/+$/, "");
  const token = args.token ?? process.env.VIBEKIT_SMOKE_TOKEN;
  const vibekitOnlyToken = args["vibekit-only-token"];
  const projectId = args["project-id"];
  const cookie = args.cookie ?? process.env.VIBEKIT_SMOKE_COOKIE ?? "";

  if (!token) {
    console.error(
      "Usage: pnpm tsx scripts/smoke-design.ts --url http://localhost:3000 --token vk_... [--vibekit-only-token vk_...] [--project-id <uuid> --cookie \"...\"]",
    );
    process.exit(1);
  }

  const designMcpUrl = `${baseUrl}/api/designkit/mcp`;
  const vibeMcpUrl = `${baseUrl}/api/mcp`;

  // 1. Unauthorized token must return 401
  const unauth = await fetch(designMcpUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: "Bearer vk_invalid_smoke_design",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  assert.equal(unauth.status, 401, "Invalid token must return 401");
  console.log("[PASS] Invalid token rejected with 401");

  // 2. Optional scope isolation check (vibekit-only token rejected 403 by /api/designkit/mcp)
  if (vibekitOnlyToken) {
    const forbiddenScope = await fetch(designMcpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${vibekitOnlyToken}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    });
    assert.equal(
      forbiddenScope.status,
      403,
      "Token without designkit scope must return 403",
    );
    console.log("[PASS] Token without designkit scope rejected with 403");
  }

  // 3. Connect official MCP client to DesignKit
  const dkClient = new Client({ name: "designkit-smoke", version: "1.0.0" });
  await dkClient.connect(
    new StreamableHTTPClientTransport(new URL(designMcpUrl), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  const dkTools = await dkClient.listTools();
  const dkNames = new Set(dkTools.tools.map((t) => t.name));
  for (const name of [
    "get_design_status",
    "get_design_context",
    "save_design_plan",
    "get_next_design_work",
    "save_design_page",
    "get_design_page",
    "list_design_comments",
    "resolve_design_comment",
    "save_design_notes",
  ]) {
    assert.ok(dkNames.has(name), `Missing DesignKit tool ${name}`);
  }
  console.log(`[PASS] DesignKit MCP exposes all ${dkTools.tools.length} tools`);

  // 4. Connect official MCP client to VibeKit and verify additive tools
  const vkClient = new Client({ name: "vibekit-smoke", version: "1.0.0" });
  await vkClient.connect(
    new StreamableHTTPClientTransport(new URL(vibeMcpUrl), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  const vkTools = await vkClient.listTools();
  const vkNames = new Set(vkTools.tools.map((t) => t.name));
  assert.ok(vkNames.has("get_task_design"), "Missing VibeKit tool get_task_design");
  assert.ok(
    vkNames.has("link_tasks_to_design"),
    "Missing VibeKit tool link_tasks_to_design",
  );
  console.log(
    `[PASS] VibeKit MCP exposes design sync tools (${vkTools.tools.length} total)`,
  );

  // 5. Optional full E2E workflow when --project-id and --cookie are supplied
  if (!projectId || !cookie) {
    console.log(
      "[INFO] Skipping full DesignKit E2E flow because --project-id and/or --cookie were not supplied.",
    );
    await dkClient.close();
    await vkClient.close();
    return;
  }

  const startRes = await fetch(`${baseUrl}/api/designkit/projects/${projectId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      platform: "web",
      foundation_slug: "netral-bersih",
    }),
  });
  assert.ok(
    startRes.status === 201 || startRes.status === 409,
    `Expected 201 or 409 starting DesignKit, got ${startRes.status}`,
  );
  console.log(`[PASS] DesignKit started/active for project ${projectId}`);

  const contextRes = parseToolPayload(
    await dkClient.callTool({
      name: "get_design_context",
      arguments: { project_id: projectId },
    }),
  );
  assert.equal(contextRes.status, "ok", "get_design_context must succeed");
  const contextUiStyle = contextRes.data?.ui_style as
    | { kit?: { version?: string; icon_library?: Record<string, string>; chart_snippets?: Record<string, string>; reference_resource_uri?: string } }
    | undefined;
  assert.ok(contextUiStyle?.kit?.version, "get_design_context must include ui_style.kit.version");
  assert.equal(
    Object.keys(contextUiStyle?.kit?.icon_library ?? {}).length,
    24,
    "ui_style.kit.icon_library must include 24 icons",
  );
  assert.equal(
    Object.keys(contextUiStyle?.kit?.chart_snippets ?? {}).length,
    5,
    "ui_style.kit.chart_snippets must include 5 charts",
  );
  const styleRefUri = contextUiStyle?.kit?.reference_resource_uri;
  assert.ok(styleRefUri, "ui_style.kit.reference_resource_uri must be present");
  const styleRefRes = await dkClient.readResource({ uri: styleRefUri });
  assert.ok(
    styleRefRes.contents[0] &&
      "text" in styleRefRes.contents[0] &&
      styleRefRes.contents[0].text.includes("vk-sec-identitas"),
    "style-reference resource must return showcase specimen HTML",
  );
  console.log("[PASS] get_design_context ui_style.kit & style-reference resource verified");
  const structRes = parseToolPayload(
    await vkClient.callTool({
      name: "get_structure",
      arguments: { project_id: projectId },
    }),
  );
  const features =
    (structRes.data?.features as Array<{ key: string; phase: number }>) ?? [];
  const filteredPhase1 = features
    .filter((f) => f.phase === 1)
    .map((f) => f.key);
  const phase1FeatureKeys =
    filteredPhase1.length > 0
      ? filteredPhase1
      : features[0]
        ? [features[0].key]
        : [];
  const primaryFeatureKey = phase1FeatureKeys[0];
  assert.ok(primaryFeatureKey, "Project must have at least one structure feature");

  const planRes = parseToolPayload(
    await dkClient.callTool({
      name: "save_design_plan",
      arguments: {
        project_id: projectId,
        pages: buildSmokeDesignPlanPages(phase1FeatureKeys),
      },
    }),
  );
  assert.equal(planRes.status, "ok", "save_design_plan must succeed");
  console.log("[PASS] save_design_plan saved 3 pages");

  const approvePlanRes = await fetch(
    `${baseUrl}/api/designkit/projects/${projectId}/plan/approve`,
    { method: "POST", headers: { Cookie: cookie } },
  );
  assert.equal(approvePlanRes.status, 200, "Plan approval must return 200");
  console.log("[PASS] Plan approved -> building");

  for (const pageKey of ["halaman-utama", "halaman-kedua", "halaman-pengaturan"]) {
    const work = parseToolPayload(
      await dkClient.callTool({
        name: "get_next_design_work",
        arguments: { project_id: projectId },
      }),
    );
    assert.equal(work.status, "ok");
    const savePage = parseToolPayload(
      await dkClient.callTool({
        name: "save_design_page",
        arguments: {
          project_id: projectId,
          page_key: pageKey,
          html: `<main class="vk-screen"><h1>${pageKey}</h1><section data-state="empty"><p>Belum ada data untuk ${pageKey}. Silakan tambahkan item baru.</p></section><section data-state="loading"><p>Memuat data...</p></section><section data-state="success"><p>Data berhasil ditampilkan.</p></section></main>`,
          summary: `Draft awal halaman ${pageKey}`,
        },
      }),
    );
    assert.equal(savePage.status, "ok", `save_design_page failed for ${pageKey}`);
  }
  console.log("[PASS] Drafted all 3 design pages");

  const commentRes = await fetch(
    `${baseUrl}/api/designkit/projects/${projectId}/pages/halaman-utama/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        vk_id: "v1",
        tag: "h1",
        text_snippet: "halaman-utama",
        rect: { x: 24, y: 24, width: 200, height: 32 },
        text: "Perjelas judul utama agar lebih informatif.",
      }),
    },
  );
  assert.equal(commentRes.status, 201, "Comment creation must return 201");
  const commentJson = (await commentRes.json()) as { comment: { id: string } };

  const reviseWork = parseToolPayload(
    await dkClient.callTool({
      name: "get_next_design_work",
      arguments: { project_id: projectId },
    }),
  );
  const revisePayload = reviseWork.data?.work as { type?: string } | undefined;
  assert.equal(revisePayload?.type, "revise", "Next work must prioritize revise");

  const revisedSave = parseToolPayload(
    await dkClient.callTool({
      name: "save_design_page",
      arguments: {
        project_id: projectId,
        page_key: "halaman-utama",
        html: '<main class="vk-screen"><h1>Ringkasan Harian Aplikasi</h1><section data-state="empty"><p>Belum ada catatan hari ini. Tekan Tambah untuk memulai.</p></section><section data-state="loading"><p>Memuat ringkasan...</p></section></main>',
        summary: "Revisi judul utama sesuai komentar review.",
      },
    }),
  );
  assert.equal(revisedSave.status, "ok");

  const resolveRes = parseToolPayload(
    await dkClient.callTool({
      name: "resolve_design_comment",
      arguments: {
        project_id: projectId,
        comment_id: commentJson.comment.id,
        note: "Judul utama telah diperjelas.",
      },
    }),
  );
  assert.equal(resolveRes.status, "ok");
  console.log("[PASS] Comment revision cycle verified");

  let createdSmokeTask = false;
  const statusBeforeApprove = parseToolPayload(
    await vkClient.callTool({
      name: "get_project_status",
      arguments: { project_id: projectId },
    }),
  );
  const taskCounts = (statusBeforeApprove.data?.counts ?? {}) as {
    todo?: number;
    in_progress?: number;
    done?: number;
    failed?: number;
  };
  const existingTaskCount =
    (taskCounts.todo ?? 0) +
    (taskCounts.in_progress ?? 0) +
    (taskCounts.done ?? 0) +
    (taskCounts.failed ?? 0);

  if (existingTaskCount === 0) {
    if (statusBeforeApprove.data?.prd_approved !== true) {
      const approvePrdRes = await fetch(
        `${baseUrl}/api/app/projects/${projectId}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: cookie },
          body: JSON.stringify({ gate: "prd" }),
        },
      );
      assert.equal(approvePrdRes.status, 200, "PRD gate approval must return 200");
    }

    const createTaskRes = parseToolPayload(
      await vkClient.callTool({
        name: "create_tasks",
        arguments: {
          project_id: projectId,
          mode: "append",
          tasks: [
            {
              key: "T-001",
              title: "Bangun tampilan halaman utama",
              description:
                "Implementasikan tampilan halaman utama sesuai HTML dan token DesignKit.",
              feature_key: primaryFeatureKey,
              phase: 1,
              priority: "high",
              acceptance_criteria: [
                "Struktur bagian dan token warna sesuai pratinjau DesignKit",
              ],
              depends_on: [],
              design_page_key: "halaman-utama",
            },
          ],
        },
      }),
    );
    assert.equal(createTaskRes.status, "ok", "create_tasks for smoke task must succeed");

    const approveExecRes = await fetch(
      `${baseUrl}/api/app/projects/${projectId}/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ gate: "execution" }),
      },
    );
    assert.equal(
      approveExecRes.status,
      200,
      "Execution gate approval must return 200",
    );

    const gatedNext = parseToolPayload(
      await vkClient.callTool({
        name: "get_next_task",
        arguments: { project_id: projectId },
      }),
    );
    assert.equal(gatedNext.status, "ok");
    assert.equal(gatedNext.data?.task, null, "UI task must be gated before approval");
    assert.equal(
      gatedNext.data?.reason,
      "waiting_design",
      "get_next_task must report waiting_design before approval",
    );
    const waitingPages = (gatedNext.data?.waiting_pages as string[]) ?? [];
    assert.ok(
      waitingPages.includes("halaman-utama"),
      "waiting_pages must include halaman-utama",
    );

    const statusWhileGated = parseToolPayload(
      await vkClient.callTool({
        name: "get_project_status",
        arguments: { project_id: projectId },
      }),
    );
    assert.ok(
      Number(statusWhileGated.data?.tasks_waiting_design ?? 0) >= 1,
      "get_project_status must report tasks_waiting_design >= 1",
    );
    createdSmokeTask = true;
    console.log("[PASS] Verified waiting_design gating before page approval");
  }

  for (const pageKey of ["halaman-utama", "halaman-kedua", "halaman-pengaturan"]) {
    const approvePage = await fetch(
      `${baseUrl}/api/designkit/projects/${projectId}/pages/${pageKey}/approve`,
      { method: "POST", headers: { Cookie: cookie } },
    );
    assert.equal(approvePage.status, 200, `Approving ${pageKey} must succeed`);
  }

  const completeRes = await fetch(
    `${baseUrl}/api/designkit/projects/${projectId}/complete`,
    { method: "POST", headers: { Cookie: cookie } },
  );
  assert.equal(completeRes.status, 200, "Completing design must succeed");

  const taskDesign = parseToolPayload(
    await vkClient.callTool({
      name: "get_task_design",
      arguments: { project_id: projectId, page_key: "halaman-utama" },
    }),
  );
  assert.equal(taskDesign.status, "ok", "VibeKit get_task_design must succeed");

  if (createdSmokeTask) {
    const claimedTask = parseToolPayload(
      await vkClient.callTool({
        name: "get_next_task",
        arguments: { project_id: projectId },
      }),
    );
    assert.equal(claimedTask.status, "ok");
    const taskObj = claimedTask.data?.task as { key?: string } | null | undefined;
    const ctxObj = claimedTask.data?.context as
      | { design?: unknown }
      | undefined;
    assert.equal(
      taskObj?.key,
      "T-001",
      "Approved design page must unlock T-001 in get_next_task",
    );
    assert.ok(
      Boolean(ctxObj?.design),
      "Claimed UI task must carry context.design",
    );
    console.log("[PASS] Approved design unlocked T-001 with context.design");
  }
  console.log("[PASS] Full DesignKit E2E workflow verified!");

  await dkClient.close();
  await vkClient.close();
}

const entryArg = process.argv[1];
if (
  entryArg &&
  path.resolve(fileURLToPath(import.meta.url)).toLowerCase() ===
    path.resolve(entryArg).toLowerCase()
) {
  main().catch((err) => {
    console.error("[FAIL] smoke-design error:", err);
    process.exit(1);
  });
}
