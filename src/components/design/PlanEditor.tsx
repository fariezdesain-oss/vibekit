"use client";

import { ArrowDown, ArrowUp, CheckCircle2, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { readApiErrorMessage } from "@/lib/http-client";
import type { DesignPageState } from "@/lib/schemas/design";

export interface DesignPageViewItem {
  id: string;
  key: string;
  title: string;
  purpose: string;
  route: string;
  featureKeys: string[];
  sections: string[];
  states: DesignPageState[];
  notes: string | null;
  position: number;
  status: "planned" | "drafted" | "revising" | "approved";
  html: string | null;
  version: number;
  lint: {
    errors: Array<{ rule: string; message: string; count: number; hint: string }>;
    warnings: Array<{ rule: string; message: string; count: number; hint: string }>;
    info?: Array<{ rule: string; message: string; count: number; hint: string }>;
  } | null;
  openComments: number;
}

interface PlanEditorProps {
  projectId: string;
  pages: DesignPageViewItem[];
  canApprove: boolean;
  canEdit: boolean;
  onApproved?: () => void;
}

export function PlanEditor({
  projectId,
  pages: initialPages,
  canApprove,
  canEdit,
  onApproved,
}: PlanEditorProps) {
  const router = useRouter();
  const [prevInitialPages, setPrevInitialPages] = useState(initialPages);
  const [pages, setPages] = useState(initialPages);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (initialPages !== prevInitialPages) {
    setPrevInitialPages(initialPages);
    if (!dirty) {
      setPages(initialPages);
    }
  }

  function movePage(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    setPages(next);
    setDirty(true);
  }

  function removePage(index: number) {
    if (busy) return;
    if (pages.length <= 3) {
      setError("Minimal 3 halaman dalam rencana desain.");
      return;
    }
    const confirmed = window.confirm(
      `Hapus halaman "${pages[index]?.title ?? ""}" secara permanen dari rencana dan database?`,
    );
    if (!confirmed) return;

    const previousPages = pages;
    const previousDirty = dirty;
    const nextPages = pages.filter((_, idx) => idx !== index);
    setPages(nextPages);
    setDirty(true);
    void persistPlan(nextPages, previousPages, previousDirty);
  }

  async function persistPlan(
    nextPages: DesignPageViewItem[],
    rollbackPages?: DesignPageViewItem[],
    rollbackDirty?: boolean,
  ): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/designkit/projects/${projectId}/plan`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pages: nextPages.map((p) => ({
            key: p.key,
            title: p.title,
            purpose: p.purpose,
            route: p.route,
            feature_keys: p.featureKeys,
            sections: p.sections,
            states: p.states,
            notes: p.notes ?? undefined,
          })),
        }),
      });
      if (!res.ok) {
        if (rollbackPages) {
          setPages(rollbackPages);
          if (typeof rollbackDirty === "boolean") {
            setDirty(rollbackDirty);
          }
        }
        setError(
          await readApiErrorMessage(res, "Gagal menyimpan perubahan rencana."),
        );
        return false;
      }
      setDirty(false);
      router.refresh();
      return true;
    } catch {
      if (rollbackPages) {
        setPages(rollbackPages);
        if (typeof rollbackDirty === "boolean") {
          setDirty(rollbackDirty);
        }
      }
      setError("Gagal terhubung ke server.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleAction(endpoint: "approve" | "reject") {
    if (endpoint === "approve" && dirty) {
      const savedOk = await persistPlan(pages);
      if (!savedOk) return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/designkit/projects/${projectId}/plan/${endpoint}`,
        { method: "POST" },
      );
      if (!res.ok) {
        setError(await readApiErrorMessage(res, "Gagal memproses rencana."));
        return;
      }
      setDirty(false);
      if (endpoint === "approve") {
        onApproved?.();
      }
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-foreground">
            Rencana Halaman ({pages.length})
          </h2>
          <p className="text-[11px] sm:text-xs text-muted">
            {canEdit
              ? "Tinjau urutan dan cakupan fitur tiap halaman sebelum agent mulai merancang HTML."
              : "Rencana terkunci karena pembuatan halaman sudah berjalan atau ada halaman yang telah dibuat."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {canEdit && (
            <Button
              variant="secondary"
              size="compact"
              disabled={busy}
              onClick={() => void persistPlan(pages)}
            >
              Simpan Perubahan Rencana
            </Button>
          )}
          {canApprove && (
            <>
              <Button
                variant="ghost"
                size="compact"
                disabled={busy}
                onClick={() => handleAction("reject")}
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Minta rencana ulang
              </Button>
              <Button
                variant="primary"
                size="compact"
                disabled={busy}
                onClick={() => handleAction("approve")}
              >
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Setujui rencana
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      <div className="space-y-2 sm:space-y-2.5">
        {pages.map((page, idx) => (
          <Card key={page.key} className="p-3 sm:p-4 space-y-1.5 sm:space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="font-mono text-[11px] sm:text-xs text-muted">#{idx + 1}</span>
                  <h3 className="text-xs sm:text-sm font-semibold text-foreground">
                    {page.title}
                  </h3>
                  <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] text-accent">
                    {page.route}
                  </code>
                </div>
                <p className="mt-1 text-[11px] sm:text-xs text-muted">{page.purpose}</p>
              </div>

              {canEdit && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    disabled={busy || idx === 0}
                    onClick={() => movePage(idx, -1)}
                    aria-label="Naikkan urutan"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    disabled={busy || idx === pages.length - 1}
                    onClick={() => movePage(idx, 1)}
                    aria-label="Turunkan urutan"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    disabled={busy}
                    onClick={() => removePage(idx)}
                    aria-label="Hapus halaman"
                    className="text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {page.featureKeys.map((fk) => (
                <Badge key={fk} variant="accent">
                  {fk}
                </Badge>
              ))}
              {page.sections.map((sec) => (
                <Badge key={sec} variant="neutral">
                  {sec}
                </Badge>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

