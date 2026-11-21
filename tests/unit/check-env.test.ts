import { describe, expect, it, vi } from "vitest";
import {
  ensureWorkspaceReady,
  inspectWorkspaceHealth,
} from "../../scripts/check-env.mjs";

describe("inspectWorkspaceHealth", () => {
  it("returns ok=true with no warnings or errors for a healthy pnpm workspace", () => {
    const projectRoot = "C:\\MY PROJECT\\VibeKit";
    const result = inspectWorkspaceHealth({
      projectRoot,
      env: {
        npm_execpath: "C:\\Users\\User\\pnpm.cjs",
        npm_config_user_agent: "pnpm/11.9.0 npm/? node/v24.15.0 win32 x64",
      },
      fileExists: () => true,
      readText: () =>
        '@SET "NODE_PATH=C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules"',
      resolveFromNext: () =>
        "C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\@swc+helpers@0.5.23\\node_modules\\@swc\\helpers\\_\\_interop_require_default.js",
    });

    expect(result).toEqual({
      ok: true,
      warnings: [],
      errors: [],
    });
  });

  it("warns when executed via npm instead of pnpm", () => {
    const projectRoot = "C:\\MY PROJECT\\VibeKit";
    const result = inspectWorkspaceHealth({
      projectRoot,
      env: {
        npm_execpath: "C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js",
        npm_config_user_agent: "npm/12.2.2 node/v24.15.0 win32 x64 workspaces/false",
      },
      fileExists: () => true,
      readText: () =>
        '@SET "NODE_PATH=C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules"',
      resolveFromNext: () =>
        "C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\@swc+helpers@0.5.23\\node_modules\\@swc\\helpers\\_\\_interop_require_default.js",
    });

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("pnpm");
  });

  it("reports ok=false when node_modules/next/package.json is missing", () => {
    const result = inspectWorkspaceHealth({
      projectRoot: "C:\\MY PROJECT\\VibeKit",
      env: {},
      fileExists: () => false,
    });

    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("pnpm install");
  });

  it("reports ok=false when next.cmd contains stale NODE_PATH from another directory", () => {
    const projectRoot = "C:\\MY PROJECT\\VibeKit";
    const result = inspectWorkspaceHealth({
      projectRoot,
      env: {},
      fileExists: () => true,
      readText: () =>
        '@SET "NODE_PATH=D:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules;D:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\node_modules"',
      resolveFromNext: () =>
        "C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\@swc+helpers@0.5.23\\node_modules\\@swc\\helpers\\_\\_interop_require_default.js",
    });

    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("NODE_PATH");
    expect(result.errors[0]).toContain("pnpm install");
  });

  it("detects stale NODE_PATH on subsequent NODE_PATH lines in next.cmd", () => {
    const projectRoot = "C:\\MY PROJECT\\VibeKit";
    const result = inspectWorkspaceHealth({
      projectRoot,
      env: {},
      fileExists: () => true,
      readText: () =>
        [
          '@SET "NODE_PATH=C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules"',
          '@SET "NODE_PATH=D:\\OLD\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules"',
        ].join("\r\n"),
      resolveFromNext: () =>
        "C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\@swc+helpers@0.5.23\\node_modules\\@swc\\helpers\\_\\_interop_require_default.js",
    });

    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("D:\\OLD\\VibeKit");
  });

  it("reports ok=false when next cannot resolve @swc/helpers/_/_interop_require_default", () => {
    const projectRoot = "C:\\MY PROJECT\\VibeKit";
    const result = inspectWorkspaceHealth({
      projectRoot,
      env: {},
      fileExists: () => true,
      readText: () =>
        '@SET "NODE_PATH=C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules"',
      resolveFromNext: () => {
        const error = new Error(
          "Cannot find module '@swc/helpers/_/_interop_require_default'"
        );
        throw error;
      },
    });

    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("@swc/helpers");
    expect(result.errors[0]).toContain("pnpm install");
  });

  it("passes on the real workspace root using default fs and realpath resolution", () => {
    const result = inspectWorkspaceHealth({
      projectRoot: process.cwd(),
      env: {
        npm_config_user_agent: "pnpm/11.9.0 node/v24.15.0 win32 x64",
      },
    });

    expect(result).toEqual({
      ok: true,
      warnings: [],
      errors: [],
    });
  });
});

describe("ensureWorkspaceReady", () => {
  it("does not repair when autoRepair is false on an unhealthy workspace", () => {
    const removeDir = vi.fn();
    const runInstall = vi.fn();

    const result = ensureWorkspaceReady({
      projectRoot: "C:\\MY PROJECT\\VibeKit",
      env: {},
      fileExists: () => false,
      autoRepair: false,
      removeDir,
      runInstall,
    });

    expect(result.ok).toBe(false);
    expect(result.repaired).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(removeDir).not.toHaveBeenCalled();
    expect(runInstall).not.toHaveBeenCalled();
  });

  it("skips repair when autoRepair is true on an already healthy workspace", () => {
    const removeDir = vi.fn();
    const runInstall = vi.fn();

    const result = ensureWorkspaceReady({
      projectRoot: "C:\\MY PROJECT\\VibeKit",
      env: {},
      fileExists: () => true,
      readText: () =>
        '@SET "NODE_PATH=C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules"',
      resolveFromNext: () =>
        "C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\@swc+helpers@0.5.23\\node_modules\\@swc\\helpers\\_\\_interop_require_default.js",
      autoRepair: true,
      removeDir,
      runInstall,
    });

    expect(result).toEqual({
      ok: true,
      repaired: false,
      warnings: [],
      errors: [],
    });
    expect(removeDir).not.toHaveBeenCalled();
    expect(runInstall).not.toHaveBeenCalled();
  });

  it("removes node_modules and .next and runs pnpm install when autoRepair is true on broken workspace", () => {
    let repaired = false;
    const removedPaths: string[] = [];
    const logs: string[] = [];

    const result = ensureWorkspaceReady({
      projectRoot: "C:\\MY PROJECT\\VibeKit",
      env: {},
      fileExists: () => true,
      readText: () =>
        repaired
          ? '@SET "NODE_PATH=C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules"'
          : '@SET "NODE_PATH=D:\\OLD\\VibeKit\\node_modules\\.pnpm\\next@16.4.6\\node_modules"',
      resolveFromNext: () => {
        if (!repaired) {
          throw new Error(
            "Cannot find module '@swc/helpers/_/_interop_require_default'"
          );
        }
        return "C:\\MY PROJECT\\VibeKit\\node_modules\\.pnpm\\@swc+helpers@0.5.23\\node_modules\\@swc\\helpers\\_\\_interop_require_default.js";
      },
      autoRepair: true,
      removeDir: (targetPath: string) => {
        removedPaths.push(targetPath);
      },
      runInstall: () => {
        repaired = true;
        return { status: 0 };
      },
      log: (message: string) => {
        logs.push(message);
      },
    });

    expect(removedPaths).toEqual([
      expect.stringContaining("node_modules"),
      expect.stringContaining(".next"),
    ]);
    expect(result).toEqual({
      ok: true,
      repaired: true,
      warnings: [],
      errors: [],
    });
    expect(logs.length).toBeGreaterThan(0);
  });

  it("returns ok=false and repaired=false when pnpm install fails during autoRepair", () => {
    const removeDir = vi.fn();

    const result = ensureWorkspaceReady({
      projectRoot: "C:\\MY PROJECT\\VibeKit",
      env: {},
      fileExists: () => false,
      autoRepair: true,
      removeDir,
      runInstall: () => ({ status: 1 }),
      log: () => {},
    });

    expect(removeDir).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(false);
    expect(result.repaired).toBe(false);
    expect(result.errors.at(-1)).toContain("pnpm install");
  });
});
