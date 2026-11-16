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
}): { filename: string; content: string } {
  const filename = FORMAT_FILENAME[params.format];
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
`;

  return { filename, content };
}

