"use client";

import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import {
  DESIGN_UI_STYLES,
  DESIGN_UI_STYLE_CATEGORIES,
  type DesignUiStyleCategory,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { cn } from "@/lib/utils";

interface UiStylePickerProps {
  value: DesignUiStyleSlug;
  onChange: (slug: DesignUiStyleSlug) => void;
}

export function UiStylePicker({ value, onChange }: UiStylePickerProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | DesignUiStyleCategory
  >("all");

  const filteredStyles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DESIGN_UI_STYLES.filter((style) => {
      if (categoryFilter !== "all" && style.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        style.name.toLowerCase().includes(q) ||
        style.slug.toLowerCase().includes(q) ||
        style.summary.toLowerCase().includes(q) ||
        String(style.number) === q
      );
    });
  }, [query, categoryFilter]);

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="flex flex-col gap-1.5 sm:gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 sm:left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari dari 34 gaya UI/UX (mis. Glassmorphism, Neubrutalism, Bento)..."
            aria-label="Cari gaya UI/UX"
            className="h-8 sm:min-h-[40px] w-full rounded-[8px] sm:rounded-[10px] border border-border bg-surface pl-8 pr-3 py-1 text-[11px] sm:text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
          />
        </div>
        <span className="text-[11px] sm:text-xs text-muted shrink-0">
          Menampilkan {filteredStyles.length} dari {DESIGN_UI_STYLES.length} gaya
        </span>
      </div>

      <div className="flex flex-nowrap overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap gap-1.5" role="group" aria-label="Filter kategori gaya UI/UX">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={cn(
            "shrink-0 h-7 sm:min-h-[32px] rounded-full border px-2.5 py-0.5 text-[10.5px] sm:text-[11px] font-medium transition-colors cursor-pointer",
            categoryFilter === "all"
              ? "border-accent bg-accent text-accent-foreground"
              : "border-border bg-surface text-muted hover:text-foreground",
          )}
        >
          Semua (34)
        </button>
        {DESIGN_UI_STYLE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={cn(
              "shrink-0 h-7 sm:min-h-[32px] rounded-full border px-2.5 py-0.5 text-[10.5px] sm:text-[11px] font-medium transition-colors cursor-pointer",
              categoryFilter === cat
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border bg-surface text-muted hover:text-foreground",
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="max-h-[260px] sm:max-h-[320px] overflow-y-auto rounded-[10px] sm:rounded-[12px] border border-border bg-surface p-1.5 sm:p-2">
        {filteredStyles.length === 0 ? (
          <p className="py-6 sm:py-8 text-center text-xs text-muted">
            Tidak ada gaya UI/UX yang cocok dengan kata kunci &ldquo;{query}&rdquo;.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-1.5 sm:gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredStyles.map((style) => {
              const selected = style.slug === value;
              return (
                <button
                  key={style.slug}
                  type="button"
                  onClick={() => onChange(style.slug)}
                  aria-pressed={selected}
                  className={cn(
                    "flex flex-col justify-between gap-1.5 sm:gap-2 rounded-[8px] sm:rounded-[10px] border p-2.5 sm:p-3 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                    selected
                      ? "border-accent bg-accent/12 ring-1 ring-accent"
                      : "border-border bg-background hover:border-accent/50 hover:bg-surface-elevated",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded bg-surface-elevated px-1 font-mono text-[10px] font-semibold text-muted">
                          {style.number}
                        </span>
                        <span className="truncate text-[11px] sm:text-xs font-semibold text-foreground">
                          {style.name}
                        </span>
                      </div>
                      <span className="mt-0.5 sm:mt-1 inline-block text-[10px] text-muted">
                        {style.category}
                      </span>
                    </div>

                    {selected && (
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-2 text-[10.5px] sm:text-[11px] text-muted leading-relaxed">
                    {style.summary}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
