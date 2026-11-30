import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      results.push(full);
    }
  }
  return results;
}

function findForbiddenImports(
  dir: string,
  forbiddenPrefixes: readonly string[],
): string[] {
  const violations: string[] = [];
  const importRe = /(?:from|import)\s+["']([^"']+)["']/g;

  for (const file of collectSourceFiles(dir)) {
    const content = readFileSync(file, "utf8");
    const rel = path.relative(ROOT, file).replaceAll("\\", "/");
    let match: RegExpExecArray | null;
    while ((match = importRe.exec(content)) !== null) {
      const target = match[1] ?? "";
      if (forbiddenPrefixes.some((prefix) => target.startsWith(prefix))) {
        violations.push(`${rel} -> ${target}`);
      }
    }
  }
  return violations;
}

describe("Architecture layer boundaries", () => {
  it("keeps src/core/* free from UI, API, DB, and MCP layer imports", () => {
    const violations = findForbiddenImports(path.join(ROOT, "src", "core"), [
      "@/components",
      "@/app",
      "@/db",
      "@/mcp",
    ]);
    expect(violations).toEqual([]);
  });

  it("keeps src/design/* free from UI, API, and DB layer imports", () => {
    const violations = findForbiddenImports(path.join(ROOT, "src", "design"), [
      "@/components",
      "@/app",
      "@/db",
    ]);
    expect(violations).toEqual([]);
  });
});
