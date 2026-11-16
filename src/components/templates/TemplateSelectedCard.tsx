"use client";

import { Box, Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { StarterTemplateItem } from "@/db/repositories/templates-repo";

export function TemplateSelectedCard({
  template,
  onClear,
}: {
  template: StarterTemplateItem;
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
            <div className="flex items-center gap-2">
              <Badge variant="accent">
                <Check className="h-3 w-3" />
                Template terpilih
              </Badge>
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

