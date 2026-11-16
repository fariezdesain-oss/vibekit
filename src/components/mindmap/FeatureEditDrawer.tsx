"use client";

import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FeatureTreeNode } from "@/db/repositories/features-repo";
import type { FeaturePriority } from "@/lib/schemas/structure";

interface FeatureEditDrawerProps {
  feature: FeatureTreeNode;
  index: number;
  totalFeatures: number;
  onChange: (updated: FeatureTreeNode) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
  onClose: () => void;
}

function slugifyKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function FeatureEditDrawer({
  feature,
  index,
  totalFeatures,
  onChange,
  onMove,
  onDelete,
  onClose,
}: FeatureEditDrawerProps) {
  function updateSub(
    subIndex: number,
    patch: Partial<{ key: string; title: string; description: string }>,
  ) {
    const nextSubs = feature.sub_features.map((sub, i) =>
      i === subIndex ? { ...sub, ...patch } : sub,
    );
    onChange({ ...feature, sub_features: nextSubs });
  }

  function addSubFeature() {
    if (feature.sub_features.length >= 8) return;
    const suffix = `${feature.sub_features.length + 1}-${Date.now().toString(36).slice(-3)}`;
    const nextKey = `${feature.key}-sub-${suffix}`.slice(0, 60);
    onChange({
      ...feature,
      sub_features: [
        ...feature.sub_features,
        {
          key: nextKey,
          title: "Sub-fitur baru",
          description: "",
        },
      ],
    });
  }

  function removeSubFeature(subIndex: number) {
    if (feature.sub_features.length <= 1) return;
    onChange({
      ...feature,
      sub_features: feature.sub_features.filter((_, i) => i !== subIndex),
    });
  }

  return (
    <aside
      aria-label="Edit fitur"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-border bg-surface shadow-2xl flex flex-col"
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <h2 className="text-base font-semibold">Edit Fitur</h2>
          <p className="font-mono text-xs text-muted">{feature.key}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel edit"
          className="rounded-lg p-1.5 text-muted hover:text-foreground hover:bg-surface-elevated cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted">
            Judul Fitur
          </label>
          <Input
            value={feature.title}
            maxLength={60}
            onChange={(e) => onChange({ ...feature, title: e.target.value })}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted">
            Deskripsi
          </label>
          <Textarea
            value={feature.description}
            maxLength={300}
            className="min-h-[76px]"
            onChange={(e) =>
              onChange({ ...feature, description: e.target.value })
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              Fase
            </label>
            <select
              value={feature.phase}
              onChange={(e) =>
                onChange({ ...feature, phase: Number(e.target.value) })
              }
              className="h-10 w-full rounded-[12px] border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value={1}>Fase 1 (Fondasi)</option>
              <option value={2}>Fase 2 (Inti)</option>
              <option value={3}>Fase 3 (Nilai Tambah)</option>
              <option value={4}>Fase 4 (Polesan)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              Prioritas
            </label>
            <select
              value={feature.priority}
              onChange={(e) =>
                onChange({
                  ...feature,
                  priority: e.target.value as FeaturePriority,
                })
              }
              className="h-10 w-full rounded-[12px] border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value="high">Utama</option>
              <option value="medium">Penting</option>
              <option value="low">Opsional</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUp className="h-3.5 w-3.5" />
            Naik
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={index === totalFeatures - 1}
            onClick={() => onMove(1)}
          >
            <ArrowDown className="h-3.5 w-3.5" />
            Turun
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={totalFeatures <= 1}
            onClick={onDelete}
            className="ml-auto"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus Fitur
          </Button>
        </div>

        <div className="border-t border-border pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Sub-Fitur ({feature.sub_features.length}/8)
            </h3>
            <Button
              variant="secondary"
              size="sm"
              disabled={feature.sub_features.length >= 8}
              onClick={addSubFeature}
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </Button>
          </div>

          <div className="space-y-3">
            {feature.sub_features.map((sub, subIdx) => (
              <div
                key={sub.key}
                className="rounded-[10px] border border-border bg-background p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Input
                    value={sub.title}
                    maxLength={60}
                    placeholder="Judul sub-fitur"
                    onChange={(e) => {
                      const title = e.target.value;
                      updateSub(subIdx, {
                        title,
                        key: sub.key || slugifyKey(title) || `sub-${subIdx}`,
                      });
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={feature.sub_features.length <= 1}
                    aria-label="Hapus sub-fitur"
                    onClick={() => removeSubFeature(subIdx)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </Button>
                </div>
                <Input
                  value={sub.description}
                  maxLength={300}
                  placeholder="Deskripsi singkat (opsional)"
                  onChange={(e) =>
                    updateSub(subIdx, { description: e.target.value })
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}

