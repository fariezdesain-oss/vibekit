"use client";

import { Box, Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { StarterTemplateItem } from "@/db/repositories/templates-repo";
import { cn } from "@/lib/utils";

interface TemplatePickerModalProps {
  templates: StarterTemplateItem[];
  selectedSlug: string | null;
  onSelect: (template: StarterTemplateItem) => void;
  onClose: () => void;
}

export function TemplatePickerModal({
  templates,
  selectedSlug,
  onSelect,
  onClose,
}: TemplatePickerModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pilih template starter"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
    >
      <Card className="w-full max-w-3xl max-h-[85vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Box className="h-5 w-5 text-accent" />
              Template Siap Pakai
            </h2>
            <p className="mt-1 text-xs text-muted">
              Mulai dari codebase yang sudah terstruktur agar AI agent bekerja
              lebih cepat dan hemat token.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal template"
            className="rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {templates.map((tpl) => {
            const isSelected = tpl.slug === selectedSlug;
            return (
              <div
                key={tpl.slug}
                className={cn(
                  "flex flex-col justify-between rounded-[12px] border bg-background p-4 space-y-3 transition-colors",
                  isSelected
                    ? "border-accent ring-1 ring-accent/40"
                    : "border-border hover:border-accent/40",
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {tpl.name}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="success">Gratis</Badge>
                      <span className="font-mono text-[11px] text-muted">
                        v{tpl.version}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    {tpl.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tpl.stack.items.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] text-foreground"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                <Button
                  size="sm"
                  variant={isSelected ? "secondary" : "primary"}
                  className="w-full"
                  onClick={() => {
                    onSelect(tpl);
                    onClose();
                  }}
                >
                  {isSelected ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-accent" />
                      Template Terpilih
                    </>
                  ) : (
                    "Pakai template"
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

