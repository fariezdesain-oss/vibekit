import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPAIR_HINT =
  "Remove-Item -Recurse -Force node_modules, .next -ErrorAction SilentlyContinue; pnpm install";

/**
 * @typedef {{
 *   projectRoot?: string;
 *   env?: Record<string, string | undefined>;
 *   fileExists?: (targetPath: string) => boolean;
 *   readText?: (targetPath: string) => string;
 *   resolveFromNext?: (nextPkgPath: string, specifier: string) => string;
 * }} InspectOptions
 */

/**
 * @typedef {{
 *   ok: boolean;
 *   warnings: string[];
 *   errors: string[];
 * }} HealthReport
 */

/**
 * @typedef {InspectOptions & {
 *   autoRepair?: boolean;
 *   removeDir?: (targetPath: string) => void;
 *   runInstall?: (projectRoot: string) => { status: number | null; error?: Error };
 *   log?: (message: string) => void;
 * }} EnsureOptions
 */

/**
 * @typedef {{
 *   ok: boolean;
 *   repaired: boolean;
 *   warnings: string[];
 *   errors: string[];
 * }} EnsureReport
 */

/**
 * @param {string} targetPath
 * @returns {string}
 */
function normalizeComparePath(targetPath) {
  return targetPath.replaceAll("/", "\\").replace(/\\+$/, "").toLowerCase();
}

/**
 * Checks whether a Windows `.cmd` shim contains a `NODE_PATH` pointing outside `projectRoot`.
 *
 * @param {string} shimContent
 * @param {string} projectRoot
 * @returns {string | null}
 */
function findStaleNodePath(shimContent, projectRoot) {
  const expectedPrefix = `${normalizeComparePath(projectRoot)}\\node_modules`;
  for (const match of shimContent.matchAll(/NODE_PATH=([^\r\n"]+)/gi)) {
    const segments = match[1].split(";").map((segment) => segment.trim()).filter(Boolean);
    for (const segment of segments) {
      if (segment.startsWith("%") || segment.startsWith("$")) continue;
      const normalized = normalizeComparePath(segment);
      if (
        normalized.includes("\\node_modules") &&
        normalized !== expectedPrefix &&
        !normalized.startsWith(`${expectedPrefix}\\`)
      ) {
        return segment;
      }
    }
  }
  return null;
}

/**
 * Inspects local Node/pnpm workspace health to catch moved or corrupted `node_modules`.
 *
 * @param {InspectOptions} [options]
 * @returns {HealthReport}
 */
export function inspectWorkspaceHealth(options = {}) {
  const projectRoot = options.projectRoot ?? process.cwd();
  const env = options.env ?? process.env;
  const fileExists = options.fileExists ?? ((target) => fs.existsSync(target));
  const readText =
    options.readText ?? ((target) => fs.readFileSync(target, "utf8"));
  const resolveFromNext =
    options.resolveFromNext ??
    ((nextPkgPath, specifier) =>
      createRequire(fs.realpathSync(nextPkgPath)).resolve(specifier));

  /** @type {string[]} */
  const warnings = [];
  /** @type {string[]} */
  const errors = [];

  const userAgent = (env.npm_config_user_agent ?? "").toLowerCase();
  const execPath = (env.npm_execpath ?? "").toLowerCase();
  const invokedWithNpm =
    (userAgent.startsWith("npm/") && !userAgent.includes("pnpm/")) ||
    /(?:^|[\\/])npm-cli\.c?js$/.test(execPath);

  if (invokedWithNpm) {
    warnings.push(
      "Proyek ini menggunakan pnpm (lihat pnpm-lock.yaml). Gunakan `pnpm dev` / `pnpm install`, bukan `npm`."
    );
  }

  const nextPkgPath = path.join(projectRoot, "node_modules", "next", "package.json");
  if (!fileExists(nextPkgPath)) {
    errors.push(
      "Dependensi belum terpasang (node_modules/next tidak ditemukan). Jalankan `pnpm install` terlebih dahulu."
    );
    return {
      ok: false,
      warnings,
      errors,
    };
  }

  const nextCmdPath = path.join(projectRoot, "node_modules", ".bin", "next.cmd");
  if (fileExists(nextCmdPath)) {
    const stalePath = findStaleNodePath(readText(nextCmdPath), projectRoot);
    if (stalePath) {
      errors.push(
        `Shim node_modules/.bin/next.cmd masih menyimpan NODE_PATH ke lokasi lama (${stalePath}). ` +
          `Folder proyek kemungkinan disalin bersama node_modules. Perbaiki dengan: ${REPAIR_HINT}`
      );
    }
  }

  try {
    resolveFromNext(nextPkgPath, "@swc/helpers/_/_interop_require_default");
  } catch {
    errors.push(
      "Next.js tidak dapat me-resolve '@swc/helpers/_/_interop_require_default' " +
        "(junction/symlink pnpm di node_modules kemungkinan rusak karena folder proyek di-copy). " +
        `Perbaiki dengan: ${REPAIR_HINT}`
    );
  }

  return {
    ok: errors.length === 0,
    warnings,
    errors,
  };
}

/**
 * Ensures the workspace is healthy, optionally deleting broken caches and running `pnpm install`.
 *
 * @param {EnsureOptions} [options]
 * @returns {EnsureReport}
 */
export function ensureWorkspaceReady(options = {}) {
  const projectRoot = options.projectRoot ?? process.cwd();
  const autoRepair = options.autoRepair ?? false;
  const removeDir =
    options.removeDir ??
    ((target) =>
      fs.rmSync(target, {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 200,
      }));
  const runInstall =
    options.runInstall ??
    ((cwd) =>
      spawnSync("pnpm", ["install", "--prefer-offline"], {
        cwd,
        stdio: "inherit",
        shell: process.platform === "win32",
      }));
  const log = options.log ?? ((message) => console.log(message));

  const initial = inspectWorkspaceHealth(options);
  if (initial.ok) {
    return {
      ok: true,
      repaired: false,
      warnings: initial.warnings,
      errors: [],
    };
  }

  if (!autoRepair) {
    return {
      ok: false,
      repaired: false,
      warnings: initial.warnings,
      errors: initial.errors,
    };
  }

  log(
    "[check-env] Terdeteksi node_modules rusak atau habis dipindahkan/diekstrak. " +
      "Memulai perbaikan otomatis (hapus node_modules & .next lalu pnpm install --prefer-offline)..."
  );

  removeDir(path.join(projectRoot, "node_modules"));
  removeDir(path.join(projectRoot, ".next"));

  const installResult = runInstall(projectRoot);
  if (installResult.error || installResult.status !== 0) {
    return {
      ok: false,
      repaired: false,
      warnings: initial.warnings,
      errors: [
        ...initial.errors,
        `Perbaikan otomatis (pnpm install --prefer-offline) gagal. Jalankan manual: ${REPAIR_HINT}`,
      ],
    };
  }

  const after = inspectWorkspaceHealth(options);
  return {
    ok: after.ok,
    repaired: after.ok,
    warnings: initial.warnings,
    errors: after.errors,
  };
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  path.resolve(fileURLToPath(import.meta.url)).toLowerCase() ===
    path.resolve(process.argv[1]).toLowerCase();

if (isDirectExecution) {
  const autoRepair = process.argv.includes("--auto-repair");
  const result = ensureWorkspaceReady({ autoRepair });
  for (const warning of result.warnings) {
    console.warn(`[check-env] PERINGATAN: ${warning}`);
  }
  for (const error of result.errors) {
    console.error(`[check-env] ERROR: ${error}`);
  }
  if (result.repaired) {
    console.log(
      "[check-env] Perbaikan selesai. Melanjutkan menjalankan dev server..."
    );
  }
  if (!result.ok) {
    process.exit(1);
  }
}
