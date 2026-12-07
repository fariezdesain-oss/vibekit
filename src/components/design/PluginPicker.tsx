"use client";

import { Check, Puzzle } from "lucide-react";
import {
  listDesignPlugins,
  type DesignPluginId,
} from "@/design/plugins/registry";
import { cn } from "@/lib/utils";

interface PluginPickerProps {
  value: readonly DesignPluginId[];
  onChange: (next: DesignPluginId[]) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function PluginPicker({
  value,
  onChange,
  disabled = false,
  compact = false,
}: PluginPickerProps) {
  const catalog = listDesignPlugins();
  const selectedSet = new Set<DesignPluginId>(value);

  function togglePlugin(id: DesignPluginId) {
    if (disabled) return;
    if (selectedSet.has(id)) {
      onChange(value.filter((item) => item !== id));
    } else {
      onChange([...value, id]);
    }
  }

  return (
    <section
      aria-label="Plugin Interaktif DesignKit"
      className={cn(
        "rounded-[12px] border border-border bg-surface space-y-2.5",
        compact ? "p-3" : "p-3.5 sm:p-4",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Puzzle
            className="h-4 w-4 shrink-0 text-accent"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-foreground">
              Plugin Interaktif ({selectedSet.size}/{catalog.length} aktif)
            </h3>
            <p className="text-[11px] text-muted">
              Aktifkan komponen hidup aman untuk Canvas pratinjau, Export ZIP, dan paket kode produksi.
            </p>
          </div>
        </div>
        {selectedSet.size > 0 && !disabled && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="inline-flex min-h-[44px] sm:min-h-[30px] items-center rounded-[8px] border border-border bg-background px-2.5 text-[11px] font-medium text-muted hover:border-accent/40 hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            Kosongkan
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {catalog.map((plugin) => {
          const active = selectedSet.has(plugin.id);
          return (
            <button
              key={plugin.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => togglePlugin(plugin.id)}
              className={cn(
                "flex min-h-[44px] w-full items-start justify-between gap-2.5 rounded-[10px] border p-2.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-55",
                active
                  ? "border-accent bg-accent/10 text-foreground"
                  : "border-border bg-background text-foreground hover:border-accent/45",
              )}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    {plugin.name}
                  </span>
                  <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-muted">
                    {plugin.category}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-muted">
                  {plugin.description}
                </p>
                <p className="font-mono text-[10px] text-muted">
                  {plugin.directives.slice(0, 3).join(" · ")}
                </p>
              </div>
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[10px] font-bold",
                  active
                    ? "border-accent bg-accent text-accent-foreground"
                    : "border-border bg-surface text-transparent",
                )}
              >
                <Check className="h-3 w-3" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
