import * as csstree from "css-tree";
import type { StyleKitSpec } from "@/design/styles/kit/types";

export function extractSkinDeclarations(css: string): Set<string> {
  const out = new Set<string>();
  if (!css.trim()) return out;
  const ast = csstree.parse(css);
  csstree.walk(ast, {
    visit: "Rule",
    enter(rule) {
      const sel = csstree.generate(rule.prelude).replace(/\s+/g, " ");
      csstree.walk(rule.block, {
        visit: "Declaration",
        enter(d) {
          out.add(`${sel}|${d.property}:${csstree.generate(d.value)}`);
        },
      });
    },
  });
  return out;
}

export function computeSharedDeclarationRatio(
  specs: readonly StyleKitSpec[],
): {
  totalDeclarations: number;
  sharedDeclarations: number;
  ratio: number;
} {
  const ruleCount = new Map<string, number>();
  let totalDeclarations = 0;

  for (const spec of specs) {
    const decls = extractSkinDeclarations(spec.skinCss);
    totalDeclarations += decls.size;
    for (const d of decls) {
      ruleCount.set(d, (ruleCount.get(d) ?? 0) + 1);
    }
  }

  let sharedDeclarations = 0;
  for (const count of ruleCount.values()) {
    if (count >= 2) {
      sharedDeclarations += count;
    }
  }

  return {
    totalDeclarations,
    sharedDeclarations,
    ratio: totalDeclarations > 0 ? sharedDeclarations / totalDeclarations : 0,
  };
}

export function fnv1aHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/**
 * Strips style-specific color token references and whitespace so two charts or icons
 * only get different hashes when their actual geometry, structure, or styling differs.
 */
export function normalizeSvgFingerprint(markup: string): string {
  return markup
    .replace(/data-chart-style="[^"]*"/g, 'data-chart-style=""')
    .replace(/aria-label="[^"]*"/g, 'aria-label=""')
    .replace(/\s+/g, " ")
    .trim();
}
