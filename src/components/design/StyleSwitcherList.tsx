"use client";

import { Check, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { filterDesignUiStyles } from "@/components/design/style-stage-helpers";
import { Button } from "@/components/ui/button";
import {
  CUSTOM_DESIGN_UI_STYLE_SLUG,
  DESIGN_UI_STYLES,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { cn } from "@/lib/utils";

interface StyleSwitcherListProps {
  value: DesignUiStyleSelection;
  onChange: (slug: DesignUiStyleSelection) => void;
  className?: string;
}

export function StyleSwitcherList({
  value,
  onChange,
  className,
}: StyleSwitcherListProps) {
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef(new Map<DesignUiStyleSelection, HTMLButtonElement>());

  const filteredStyles = useMemo(
    () => filterDesignUiStyles(DESIGN_UI_STYLES, query, "all"),
    [query],
  );

  const navOrder = useMemo<DesignUiStyleSelection[]>(
    () => [CUSTOM_DESIGN_UI_STYLE_SLUG, ...filteredStyles.map((s) => s.slug)],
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
    if (navOrder.length === 0) return;

    const activeEl = document.activeElement as HTMLElement | null;
    const focusedSlug = activeEl?.dataset?.styleSlug as
      | DesignUiStyleSelection
      | undefined;
    const currentSlug =
      focusedSlug && navOrder.includes(focusedSlug) ? focusedSlug : value;
    const currentIdx = Math.max(0, navOrder.indexOf(currentSlug));

    let nextSlug: DesignUiStyleSelection = currentSlug;
    if (e.key === "Home") {
      nextSlug = navOrder[0]!;
    } else if (e.key === "End") {
      nextSlug = navOrder[navOrder.length - 1]!;
    } else if (e.key === "ArrowDown") {
      nextSlug = navOrder[(currentIdx + 1) % navOrder.length]!;
    } else if (e.key === "ArrowUp") {
      nextSlug =
        navOrder[(currentIdx - 1 + navOrder.length) % navOrder.length]!;
    }

    onChange(nextSlug);

    const nextRow = rowRefs.current.get(nextSlug);
    if (nextRow) {
      nextRow.focus();
      nextRow.scrollIntoView({ block: "nearest" });
    }
  }

  function handleResetFilters() {
    setQuery("");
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
            {filteredStyles.length} dari {DESIGN_UI_STYLES.length} kit desain resmi
          </span>
          {trimmedQuery !== "" && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[44px] sm:min-h-[24px] px-1.5 font-medium text-foreground underline underline-offset-2 hover:text-accent cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto rounded-[10px] border border-border bg-background p-1.5 max-h-[240px] sm:max-h-[460px]">
        {filteredStyles.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 px-3 py-6 text-center">
            <p className="text-xs leading-relaxed text-muted">
              Tidak ada gaya cocok dengan &ldquo;{trimmedQuery}&rdquo;.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleResetFilters}
              className="min-h-[44px] sm:min-h-[34px]"
            >
              Tampilkan semua
            </Button>
          </div>
        ) : (
          <ul
            aria-label="Daftar gaya UI/UX resmi"
            onKeyDown={handleListKeyDown}
            className="space-y-1.5"
          >
            <li>
              <button
                ref={(el) => {
                  if (el) {
                    rowRefs.current.set(CUSTOM_DESIGN_UI_STYLE_SLUG, el);
                  } else {
                    rowRefs.current.delete(CUSTOM_DESIGN_UI_STYLE_SLUG);
                  }
                }}
                type="button"
                data-style-slug={CUSTOM_DESIGN_UI_STYLE_SLUG}
                aria-current={
                  value === CUSTOM_DESIGN_UI_STYLE_SLUG ? "true" : undefined
                }
                onClick={() => onChange(CUSTOM_DESIGN_UI_STYLE_SLUG)}
                className={cn(
                  "flex w-full min-h-[44px] items-center justify-between gap-2 rounded-[8px] border px-2.5 py-2 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                  value === CUSTOM_DESIGN_UI_STYLE_SLUG
                    ? "border-accent bg-accent/15 text-foreground"
                    : "border-border/70 bg-surface text-foreground hover:border-accent/40",
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex h-6 shrink-0 items-center justify-center rounded-[6px] px-1.5 font-mono text-[10.5px]",
                      value === CUSTOM_DESIGN_UI_STYLE_SLUG
                        ? "bg-accent text-accent-foreground font-semibold"
                        : "bg-surface-elevated text-muted font-medium",
                    )}
                  >
                    Bebas
                  </span>
                  <div className="min-w-0">
                    <span
                      className={cn(
                        "block truncate text-xs leading-snug",
                        value === CUSTOM_DESIGN_UI_STYLE_SLUG
                          ? "font-semibold"
                          : "font-medium",
                      )}
                    >
                      Arahan &amp; Referensi
                    </span>
                    <span className="block truncate text-[10.5px] text-muted">
                      Ikuti brief, template &amp; palet upload
                    </span>
                  </div>
                </div>
                {value === CUSTOM_DESIGN_UI_STYLE_SLUG && (
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
              </button>
            </li>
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
                          {style.fontDisplayName} · {style.patterns.length - 1} pola
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-0.5 rounded border border-border/60 bg-background/80 p-0.5"
                        aria-hidden="true"
                      >
                        {style.swatches.slice(0, 3).map((hex, i) => (
                          <span
                            key={`${style.slug}-sw-${i}`}
                            className="h-2.5 w-2.5 rounded-[2px] border border-black/10"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                      {selected && (
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                    </div>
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
