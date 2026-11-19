import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import { renderCssVariables } from "@/design/tokens";
import type { DesignPlatform } from "@/lib/schemas/design";
import { getPlatformRules } from "@/mcp/designkit/instructions";

export function generateDesignMd(params: {
  projectTitle: string;
  platform: DesignPlatform;
  foundation: DesignFoundationSeed;
  tokens: DesignTokens;
  pages: ReadonlyArray<{
    key: string;
    title: string;
    route: string;
    purpose: string;
    status: string;
    version: number;
  }>;
  designNotes?: string | null;
}): string {
  const cssVars = renderCssVariables(params.tokens, params.platform);
  const platformRules = getPlatformRules(params.platform);

  const pageRows =
    params.pages.length > 0
      ? params.pages
          .map(
            (p) =>
              `| \`${p.key}\` | ${p.title} | \`${p.route}\` | ${p.status} (v${p.version}) | ${p.purpose} |`,
          )
          .join("\n")
      : "| _Belum ada halaman_ | - | - | - | - |";

  const sections = [
    `# DESIGN.md — ${params.projectTitle}`,
    "",
    `- **Platform:** ${params.platform.toUpperCase()}`,
    `- **Fondasi:** ${params.foundation.name} (\`${params.foundation.slug}\`)`,
    `- **Mode:** ${params.tokens.mode}`,
    "",
    "## 1. Token Desain (CSS Variables)",
    "",
    "```css",
    cssVars,
    "```",
    "",
    "## 2. Aturan Visual & Komponen",
    "",
    params.foundation.rulesMd,
    "",
    "## 3. Aturan Platform",
    "",
    platformRules.map((r) => `- ${r}`).join("\n"),
    "",
    "## 4. Daftar Halaman & Rute",
    "",
    "| Key | Judul | Rute | Status | Tujuan |",
    "|---|---|---|---|---|",
    pageRows,
    "",
    "## 5. Catatan Agent",
    "",
    params.designNotes?.trim()
      ? params.designNotes.trim()
      : "_Belum ada catatan tambahan dari agent._",
    "",
  ];

  return sections.join("\n");
}

