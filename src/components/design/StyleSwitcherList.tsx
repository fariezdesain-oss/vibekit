"use client";

import { Check, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  filterDesignUiStyles,
  moveStyleSelection,
} from "@/components/design/style-stage-helpers";
import { Button } from "@/components/ui/button";
import {
  DESIGN_UI_STYLES,
  DESIGN_UI_STYLE_CATEGORIES,
  type DesignUiStyleCategory,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { cn } from "@/lib/utils";

interface StyleSwitcherListProps {
  value: DesignUiStyleSlug;
  onChange: (slug: DesignUiStyleSlug) => void;
  className?: string;
}

export function StyleSwitcherList({
  value,
  onChange,
  className,
}: StyleSwitcherListProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | DesignUiStyleCategory
  >("all");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef(new Map<DesignUiStyleSlug, HTMLButtonElement>());

  const filteredStyles = useMemo(
    () => filterDesignUiStyles(DESIGN_UI_STYLES, query, categoryFilter),
    [query, categoryFilter],
  );

  const filteredOrder = useMemo(
    () => filteredStyles.map((style) => style.slug),
    [filteredStyles],
  );

  useEffect(() => {
    const activeRow = rowRefs.current.get(value);
    if (activeRow) {
      activeRow.scrollIntoView({ block: "nearest" });
    }
  }, [value]);

  function handleListKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    if (
      e.key !== "ArrowUp" &&
      e.key !== "ArrowDown" &&
      e.key !== "Home" &&
      e.key !== "End"
    ) {
      return;
    }
    e.preventDefault();
    const activeEl = document.activeElement as HTMLElement | null;
    const focusedSlug = activeEl?.dataset?.styleSlug as
      | DesignUiStyleSlug
      | undefined;
    const currentSlug =
      focusedSlug && filteredOrder.includes(focusedSlug) ? focusedSlug : value;

    const nextSlug = moveStyleSelection(filteredOrder, currentSlug, e.key);
    onChange(nextSlug);

    const nextRow = rowRefs.current.get(nextSlug);
    if (nextRow) {
      nextRow.focus();
      nextRow.scrollIntoView({ block: "nearest" });
    }
  }

  function handleResetFilters() {
    setQuery("");
    setCategoryFilter("all");
    searchInputRef.current?.focus();
  }

  const trimmedQuery = query.trim();

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-[12px] border border-border bg-surface p-2.5 sm:p-3",
        className,
      )}
    >
      <div className="space-y-1.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Cari dari ${DESIGN_UI_STYLES.length} gaya UI/UX...`}
            aria-label="Cari gaya UI/UX"
            className="min-h-[44px] sm:min-h-[38px] w-full rounded-[10px] border border-border bg-background pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
          <span>
            Menampilkan {filteredStyles.length} dari {DESIGN_UI_STYLES.length} gaya
          </span>
          {(trimmedQuery !== "" || categoryFilter !== "all") && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[44px] sm:min-h-[24px] px-1.5 font-medium text-foreground underline underline-offset-2 hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded"
            >
              Reset filter
            </button>
          )}
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter kategori gaya UI/UX"
        className="flex flex-nowrap overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap gap-1.5"
      >
        <button
          type="button"
          aria-pressed={categoryFilter === "all"}
          onClick={() => setCategoryFilter("all")}
          className={cn(
            "shrink-0 min-h-[44px] sm:min-h-[30px] rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
            categoryFilter === "all"
              ? "border-accent bg-accent text-accent-foreground font-semibold"
              : "border-border bg-background text-muted hover:text-foreground hover:border-accent/50",
          )}
        >
          Semua ({DESIGN_UI_STYLES.length})
        </button>

        {DESIGN_UI_STYLE_CATEGORIES.map((category) => {
          const active = categoryFilter === category;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={active}
              onClick={() => setCategoryFilter(category)}
              className={cn(
                "shrink-0 min-h-[44px] sm:min-h-[30px] rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                active
                  ? "border-accent bg-accent text-accent-foreground font-semibold"
                  : "border-border bg-background text-muted hover:text-foreground hover:border-accent/50",
              )}
            >
              {category}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto rounded-[10px] border border-border bg-background p-1.5 max-h-[220px] sm:max-h-[420px]">
        {filteredStyles.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 px-3 py-6 text-center">
            <p className="text-xs leading-relaxed text-muted">
              {trimmedQuery
                ? `Tidak ada gaya cocok dengan '${trimmedQuery}'. Hapus filter kategori untuk melihat semua ${DESIGN_UI_STYLES.length}.`
                : `Tidak ada gaya pada kategori terpilih. Hapus filter kategori untuk melihat semua ${DESIGN_UI_STYLES.length}.`}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleResetFilters}
              className="min-h-[44px] sm:min-h-[34px]"
            >
              Hapus filter
            </Button>
          </div>
        ) : (
          <ul
            aria-label="Daftar gaya UI/UX bernomor"
            onKeyDown={handleListKeyDown}
            className="space-y-1"
          >
            {filteredStyles.map((style) => {
              const selected = style.slug === value;
              return (
                <li key={style.slug}>
                  <button
                    ref={(el) => {
                      if (el) {
                        rowRefs.current.set(style.slug, el);
                      } else {
                        rowRefs.current.delete(style.slug);
                      }
                    }}
                    type="button"
                    data-style-slug={style.slug}
                    aria-current={selected ? "true" : undefined}
                    onClick={() => onChange(style.slug)}
                    className={cn(
                      "flex w-full min-h-[44px] items-center justify-between gap-2 rounded-[8px] border px-2.5 py-2 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                      selected
                        ? "border-accent bg-accent/15 text-foreground"
                        : "border-transparent bg-transparent text-foreground hover:border-border hover:bg-surface",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex h-6 min-w-[26px] shrink-0 items-center justify-center rounded-[6px] px-1 font-mono text-[11px] tabular-nums",
                          selected
                            ? "bg-accent text-accent-foreground font-semibold"
                            : "bg-surface-elevated text-muted font-medium",
                        )}
                      >
                        {style.number}.
                      </span>
                      <div className="min-w-0">
                        <span
                          className={cn(
                            "block truncate text-xs leading-snug",
                            selected ? "font-semibold" : "font-medium",
                          )}
                        >
                          {style.name}
                        </span>
                        <span className="block truncate text-[10.5px] text-muted">
                          {style.category}
                        </span>
                      </div>
                    </div>

                    {selected && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
