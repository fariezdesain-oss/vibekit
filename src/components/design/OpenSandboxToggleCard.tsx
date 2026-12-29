"use client";

import { useId } from "react";
import {
  MAX_SANDBOX_DEPENDENCIES,
  type DesignSandboxMode,
} from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

const SAFE_PKG_NAME_RE =
  /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const SAFE_PKG_VER_RE = /^[0-9A-Za-z.^~*-]{1,32}$/;
const FORBIDDEN_DEP_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function formatSandboxDepsInput(
  deps?: Readonly<Record<string, string>> | null,
): string {
  if (!deps) return "";
  return Object.entries(deps)
    .map(([pkg, ver]) => (ver ? `${pkg}@${ver}` : pkg))
    .join(", ");
}

export function validateSandboxDepsInput(raw: string): {
  deps?: Record<string, string>;
  errors: string[];
} {
  const entries = raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (entries.length === 0) return { errors: [] };

  const out: Record<string, string> = {};
  const errors: string[] = [];
  for (const token of entries) {
    const atIdx = token.lastIndexOf("@");
    let pkg = token;
    let ver = "latest";
    if (atIdx > 0) {
      pkg = token.slice(0, atIdx).trim();
      ver = token.slice(atIdx + 1).trim() || "latest";
    }
    if (
      pkg.length > 100 ||
      pkg.includes("..") ||
      ver.includes("..") ||
      FORBIDDEN_DEP_KEYS.has(pkg) ||
      !SAFE_PKG_NAME_RE.test(pkg) ||
      !SAFE_PKG_VER_RE.test(ver)
    ) {
      errors.push(`Paket "${token}" tidak valid (gunakan huruf kecil, mis. three@0.170.0).`);
      continue;
    }
    if (!Object.hasOwn(out, pkg) && Object.keys(out).length >= MAX_SANDBOX_DEPENDENCIES) {
      errors.push(`Maksimal ${MAX_SANDBOX_DEPENDENCIES} paket dependensi Open Sandbox.`);
      break;
    }
    out[pkg] = ver;
  }
  return {
    deps: Object.keys(out).length > 0 ? out : undefined,
    errors,
  };
}

export function parseSandboxDepsInput(
  raw: string,
): Record<string, string> | undefined {
  return validateSandboxDepsInput(raw).deps;
}

interface OpenSandboxToggleCardProps {
  mode: DesignSandboxMode;
  depsText: string;
  disabled?: boolean;
  onChangeMode: (mode: DesignSandboxMode) => void;
  onChangeDepsText: (depsText: string) => void;
}

export function OpenSandboxToggleCard({
  mode,
  depsText,
  disabled = false,
  onChangeMode,
  onChangeDepsText,
}: OpenSandboxToggleCardProps) {
  const depsInputId = useId();
  const isEnabled = mode === "open_sandbox";
  const depValidation = validateSandboxDepsInput(depsText);

  return (
    <div className="rounded-[12px] border border-border bg-surface p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 space-y-1 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-foreground">
              Open Sandbox (React / Three.js / ESM Eksternal)
            </h3>
            <span
              className={cn(
                "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold",
                isEnabled
                  ? "bg-accent/15 text-accent"
                  : "bg-surface-elevated text-muted",
              )}
            >
              {isEnabled ? "Aktif (Opt-In)" : "Mode HTML Standar"}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-muted leading-relaxed">
            Izinkan agent membuat komponen TSX interaktif (React 19, Three.js, Recharts, dll.) di iframe terisolasi tanpa{" "}
            <code className="font-mono text-foreground">allow-same-origin</code>. CDN dibatasi ke{" "}
            <code className="font-mono text-foreground">esm.sh</code> &amp;{" "}
            <code className="font-mono text-foreground">cdn.jsdelivr.net</code>.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isEnabled}
          disabled={disabled}
          onClick={() =>
            onChangeMode(isEnabled ? "standard" : "open_sandbox")
          }
          className={cn(
            "inline-flex min-h-[44px] sm:min-h-[34px] shrink-0 items-center rounded-[8px] border px-3 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent",
            isEnabled
              ? "border-accent bg-accent text-accent-foreground"
              : "border-border bg-surface-elevated text-foreground hover:border-accent/60",
          )}
        >
          {isEnabled ? "Nonaktifkan Sandbox" : "Aktifkan Open Sandbox"}
        </button>
      </div>

      {isEnabled && (
        <div className="space-y-1.5 border-t border-border/60 pt-2.5">
          <label
            htmlFor={depsInputId}
            className="block text-[11px] font-medium text-foreground"
          >
            Dependensi ESM Tambahan (opsional, pisahkan koma)
          </label>
          <input
            id={depsInputId}
            type="text"
            value={depsText}
            disabled={disabled}
            onChange={(e) => onChangeDepsText(e.target.value)}
            placeholder="three@0.170.0, recharts@2.15.0, framer-motion@11"
            className="w-full min-h-[44px] sm:min-h-[34px] rounded-[8px] border border-border bg-background px-2.5 font-mono text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
          />
          <p className="text-[11px] text-muted">
            Paket <code className="font-mono">react</code>, <code className="font-mono">react-dom</code>, dan{" "}
            <code className="font-mono">lucide-react</code> selalu terpasang otomatis.
          </p>
          {depValidation.errors.length > 0 && (
            <p role="alert" className="text-[11px] font-medium text-danger">
              {depValidation.errors[0]}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
