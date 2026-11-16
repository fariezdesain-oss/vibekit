"use client";

import { AlertTriangle, Box, Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatTemplateScopeLabel } from "@/core/templates";
import type { StarterTemplateItem } from "@/db/repositories/templates-repo";

export function TemplateSelectedCard({
  template,
  isCompatible = true,
  onChangeTemplate,
  onClear,
}: {
  template: StarterTemplateItem;
  isCompatible?: boolean;
  onChangeTemplate?: () => void;
  onClear: () => void;
}) {
  return (
    <Card className="mt-4 border-accent/40 bg-surface/90 text-left space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-accent/15 text-accent">
            <Box className="h-4 w-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">
                <Check className="h-3 w-3" />
                Template terpilih
              </Badge>
              <span className="text-[11px] font-medium text-muted">
                {formatTemplateScopeLabel(template)}
              </span>
              <span className="font-mono text-[11px] text-muted">
                v{template.version}
              </span>
            </div>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {template.name}
            </p>
          </div>
        </div>

        <Button variant="secondary" size="sm" onClick={onClear}>
          <X className="h-3.5 w-3.5" />
          Lepas template
        </Button>
      </div>

      {!isCompatible && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Template ini berbeda dengan pilihan platform/penyimpanan terbaru.
          </span>
          {onChangeTemplate && (
            <button
              type="button"
              onClick={onChangeTemplate}
              className="font-semibold underline hover:opacity-80 cursor-pointer"
            >
              Ganti template
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-[10px] border border-border bg-background p-3 text-xs">
        {template.stack.frontend && (
          <div>
            <span className="text-muted block">Frontend</span>
            <span className="font-medium text-foreground">
              {template.stack.frontend}
            </span>
          </div>
        )}
        {template.stack.backend && (
          <div>
            <span className="text-muted block">Backend</span>
            <span className="font-medium text-foreground">
              {template.stack.backend}
            </span>
          </div>
        )}
        {template.stack.database && (
          <div>
            <span className="text-muted block">Database</span>
            <span className="font-medium text-foreground">
              {template.stack.database}
            </span>
          </div>
        )}
        {template.stack.deployment && (
          <div>
            <span className="text-muted block">Deployment</span>
            <span className="font-medium text-foreground">
              {template.stack.deployment}
            </span>
          </div>
        )}
      </div>

      <p className="text-[11px] text-muted">
        Tech stack PRD akan mengikuti template ini dan task pertama akan
        menyertakan langkah clone starter repository.
      </p>
    </Card>
  );
}
