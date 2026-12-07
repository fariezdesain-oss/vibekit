import { BETTER_AUTH_GUIDE_URI } from "@/core/auth-blueprint";
import type { ProjectAuthPolicy } from "@/core/auth-policy";

export type AgentRulesFormat = "agents" | "claude" | "gemini";

const FORMAT_FILENAME: Record<AgentRulesFormat, string> = {
  agents: "AGENTS.md",
  claude: "CLAUDE.md",
  gemini: "GEMINI.md",
};

export function renderAgentRules(params: {
  projectId: string;
  projectTitle: string;
  format: AgentRulesFormat;
  authPolicy?: ProjectAuthPolicy | null;
}): { filename: string; content: string } {
  const filename = FORMAT_FILENAME[params.format];
  const authSection = params.authPolicy?.enforced
    ? `
## Autentikasi (Better Auth)
- Proyek ini memiliki fitur akun/login dan **WAJIB** menggunakan **Better Auth** (\`https://better-auth.com/\`, baca resource MCP \`${BETTER_AUTH_GUIDE_URI}\`).
- Gunakan adapter & target stack resmi (${params.authPolicy.adapterHint?.framework ?? "sesuai tech_stack PRD"} · ${params.authPolicy.adapterHint?.database ?? "sesuai skema PRD"}), jalankan \`npx auth@latest generate\`, dan simpan rahasia hanya di environment variable (\`BETTER_AUTH_SECRET\`, \`BETTER_AUTH_URL\`).
- **DILARANG** menulis hashing password manual, JWT rakitan sendiri (\`jsonwebtoken\`), tabel sesi manual, atau berpindah ke \`next-auth\`/\`lucia\`.
`
    : "";
  const content = `# Aturan Kerja dengan VibeKit

Project VibeKit: **${params.projectTitle}** · project_id: \`${params.projectId}\`

## Wajib
1. Pastikan file \`.vibekit/project.json\` berisi \`{"project_id":"${params.projectId}"}\`. Jika belum ada, buat.
2. SETIAP memulai/melanjutkan sesi: panggil tool \`get_project_status\` dengan project_id di atas, lalu ikuti LANGKAH_BERIKUTNYA.
3. Ikuti LANGKAH_BERIKUTNYA di setiap balasan tool VibeKit. Jangan melompati tahap.
4. Jangan membuat jawaban pertanyaan klarifikasi sendiri; tunggu user menjawab di web.
5. Saat implementasi: kerjakan satu task per kali dari \`get_next_task\`, verifikasi acceptance_criteria,
   lalu \`complete_task\` (atau \`fail_task\` dengan alasan). Lanjutkan sampai tidak ada task tersisa.
6. Jangan menyimpan token/API key di repo. Jangan mengubah file di luar lingkup task.
7. Tulis kode mengikuti tech stack di PRD (bagian tech_stack).
${authSection}
## Desain (DesignKit)
- Jika project punya desain (\`get_project_status.design != null\`): sebelum mengerjakan task UI, baca \`context.design\` pada task atau panggil \`get_task_design\`. Ikuti \`DESIGN.md\` dan HTML halaman; jangan menyimpang dari struktur & token.
- Jangan membuat task UI sebelum user memilih antara "desain dulu" atau "langsung task".
- Untuk MEMBUAT/MEREVISI desain: gunakan MCP \`designkit\` (\`get_design_status\`, lalu ikuti LANGKAH_BERIKUTNYA). Jika tool designkit tidak tersedia, minta user memasangnya lewat \`/designkit/connect\`.
- Jangan mengarang jawaban/persetujuan user (rencana desain, persetujuan halaman). Tunggu user.
`;

  return { filename, content };
}

/**
 * Generates starter rules for a brand-new repository without binding to any
 * previous project ID so old projects in history remain untouched.
 */
export function renderStarterAgentRules(format: AgentRulesFormat): {
  filename: string;
  content: string;
} {
  const filename = FORMAT_FILENAME[format];
  const content = `# Aturan Kerja dengan VibeKit (Proyek Baru)

## Wajib
1. Jika file \`.vibekit/project.json\` belum ada di root repo ini, panggil tool \`start_project\` dengan ide dari user terlebih dahulu, lalu simpan \`{"project_id":"<id-baru>"}\` ke \`.vibekit/project.json\`.
2. Jika \`.vibekit/project.json\` sudah ada, baca \`project_id\` dari file tersebut lalu panggil \`get_project_status\`.
3. Ikuti LANGKAH_BERIKUTNYA di setiap balasan tool VibeKit. Jangan melompati tahap atau mendahului persetujuan user di web.
4. Jangan membuat jawaban pertanyaan klarifikasi sendiri; tunggu user menjawab di web.
5. Saat implementasi: kerjakan satu task per kali dari \`get_next_task\`, verifikasi acceptance_criteria,
   lalu \`complete_task\` (atau \`fail_task\` dengan alasan). Lanjutkan sampai tidak ada task tersisa.
6. Jangan menyimpan token/API key di repo. Jangan mengubah file di luar lingkup task.
7. Tulis kode mengikuti tech stack di PRD (bagian tech_stack).

## Desain (DesignKit)
- Jika project punya desain (\`get_project_status.design != null\`): sebelum mengerjakan task UI, baca \`context.design\` pada task atau panggil \`get_task_design\`. Ikuti \`DESIGN.md\` dan HTML halaman; jangan menyimpang dari struktur & token.
- Jangan membuat task UI sebelum user memilih antara "desain dulu" atau "langsung task".
- Untuk MEMBUAT/MEREVISI desain: gunakan MCP \`designkit\` (\`get_design_status\`, lalu ikuti LANGKAH_BERIKUTNYA). Jika tool designkit tidak tersedia, minta user memasangnya lewat \`/designkit/connect\`.
- Jangan mengarang jawaban/persetujuan user (rencana desain, persetujuan halaman). Tunggu user.
`;

  return { filename, content };
}

export function resolveInitialConnectProjectId(
  projects: readonly { id: string }[],
  initialProjectId?: string,
): string {
  if (
    initialProjectId &&
    projects.some((project) => project.id === initialProjectId)
  ) {
    return initialProjectId;
  }
  return "";
}

export function buildConnectStarterPrompt(
  selectedProjectId: string,
  newIdeaDraft?: string,
): string {
  if (selectedProjectId) {
    return `Gunakan tool VibeKit. Lanjutkan project ${selectedProjectId}: panggil get_project_status, lalu ikuti LANGKAH_BERIKUTNYA.`;
  }

  const trimmedIdea = newIdeaDraft?.trim();
  const ideaPart = trimmedIdea ? `"${trimmedIdea}"` : "<tulis idemu di sini>";
  return `Gunakan tool VibeKit untuk memulai project baru: ${ideaPart}. Panggil start_project lalu ikuti LANGKAH_BERIKUTNYA.`;
}
