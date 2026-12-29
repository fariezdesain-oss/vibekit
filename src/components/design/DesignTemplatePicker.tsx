"use client";

import { Download, Layers, Plus, Trash2, Upload, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { resolveDesignPlugins } from "@/design/plugins/registry";
import {
  BUILTIN_TEMPLATE_PACKS,
  type BuiltInTemplatePackItem,
} from "@/design/templates/catalog";
import type { SavedTemplatePackItem } from "@/design/templates/packs";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  DEFAULT_POLL_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import type { DesignTemplatePackPayload } from "@/lib/schemas/design";
import { cn } from "@/lib/utils";

interface DesignTemplatePickerProps {
  activePackSlug?: string | null;
  disabled?: boolean;
  canExportCurrent?: boolean;
  onApplyPack: (pack: DesignTemplatePackPayload) => Promise<boolean> | boolean;
  onDetachPack?: () => Promise<boolean> | boolean;
  onBuildCurrentPackPayload?: (name: string) => DesignTemplatePackPayload;
}

export function DesignTemplatePicker({
  activePackSlug = null,
  disabled = false,
  canExportCurrent = false,
  onApplyPack,
  onDetachPack,
  onBuildCurrentPackPayload,
}: DesignTemplatePickerProps) {
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [savedPacks, setSavedPacks] = useState<SavedTemplatePackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [packName, setPackName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchAppApi(
      "/api/designkit/template-packs",
      { cache: "no-store" },
      DEFAULT_POLL_TIMEOUT_MS,
    )
      .then(async (res) => {
        if (!res.ok) return;
        const json = await readJsonSafe<{
          savedPacks?: SavedTemplatePackItem[];
        }>(res);
        if (active && Array.isArray(json?.savedPacks)) {
          setSavedPacks(json.savedPacks);
        }
      })
      .catch(() => {
        // Starter built-in packs remain usable offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleImportFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const text = await file.text();
      const rawJson = JSON.parse(text) as unknown;
      const res = await fetchAppApi(
        "/api/designkit/template-packs",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pack: rawJson }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(
                res,
                "Gagal mengimpor file JSON Template Pack.",
              ),
        );
        return;
      }
      const json = await readJsonSafe<{ pack?: SavedTemplatePackItem }>(res);
      if (!json?.pack) {
        setError("Respons server saat mengimpor Template Pack tidak valid.");
        return;
      }
      setSavedPacks((prev) => [json.pack!, ...prev]);
      const applied = await onApplyPack(json.pack.payload);
      if (applied) {
        setStatusMessage(`Template "${json.pack.name}" berhasil diimpor & diterapkan.`);
      }
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu."
          : "File yang dipilih bukan JSON Template Pack yang valid.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCurrent = async () => {
    if (!onBuildCurrentPackPayload) return;
    const trimmed = packName.trim();
    if (trimmed.length < 2) {
      setError("Nama Template Pack minimal 2 karakter.");
      return;
    }
    setError(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const payload = onBuildCurrentPackPayload(trimmed);
      const res = await fetchAppApi(
        "/api/designkit/template-packs",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pack: payload }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menyimpan Template Pack."),
        );
        return;
      }
      const json = await readJsonSafe<{ pack?: SavedTemplatePackItem }>(res);
      if (!json?.pack) {
        setError("Respons server saat menyimpan Template Pack tidak valid.");
        return;
      }
      setSavedPacks((prev) => [json.pack!, ...prev]);
      setPackName("");
      setShowSaveForm(false);
      setStatusMessage(`Preset "${json.pack.name}" disimpan ke akun Anda.`);
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu."
          : "Koneksi terganggu saat menyimpan Template Pack.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportCurrent = () => {
    if (!onBuildCurrentPackPayload) return;
    const payload = onBuildCurrentPackPayload(packName.trim() || "VibeKit Mode Bebas Pack");
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${payload.slug ?? "template-pack"}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDeleteSaved = async (packId: string) => {
    setError(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const res = await fetchAppApi(
        `/api/designkit/template-packs/${packId}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menghapus Template Pack."),
        );
        return;
      }
      setSavedPacks((prev) => prev.filter((item) => item.id !== packId));
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu."
          : "Koneksi terganggu saat menghapus Template Pack.",
      );
    } finally {
      setBusy(false);
    }
  };

  const allItems: Array<BuiltInTemplatePackItem | SavedTemplatePackItem> = [
    ...savedPacks,
    ...BUILTIN_TEMPLATE_PACKS,
  ];

  return (
    <section
      aria-labelledby={titleId}
      className="rounded-[12px] border border-border bg-surface p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
            <h3
              id={titleId}
              className="text-xs sm:text-sm font-bold text-foreground"
            >
              Template Pack Library (Starter &amp; Kustom)
            </h3>
            <span className="inline-flex items-center rounded-md bg-surface-elevated px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted">
              {allItems.length} pack
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-muted">
            Pilih Starter Pack siap pakai untuk mengisi plugin, palet, font, dan brief, atau impor/ekspor pack Anda sendiri via JSON.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activePackSlug && onDetachPack && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled || busy}
              onClick={async () => {
                const ok = await onDetachPack();
                if (ok) {
                  setStatusMessage("Template Pack dicopot dari pengaturan proyek.");
                }
              }}
              className="min-h-[44px] sm:min-h-[32px] cursor-pointer"
            >
              <X className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              <span>Copot Pack Aktif</span>
            </Button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            aria-label="Impor file JSON Template Pack"
            className="hidden"
            onChange={(e) => {
              void handleImportFile(e.target.files);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled || busy}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] sm:min-h-[32px] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Impor JSON</span>
          </Button>
          {onBuildCurrentPackPayload && (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={disabled || busy}
                onClick={() => setShowSaveForm((prev) => !prev)}
                className="min-h-[44px] sm:min-h-[32px] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Simpan Setup</span>
              </Button>
              {canExportCurrent && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled || busy}
                  onClick={handleExportCurrent}
                  className="min-h-[44px] sm:min-h-[32px] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  <span>Ekspor JSON</span>
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {showSaveForm && onBuildCurrentPackPayload && (
        <div className="flex flex-wrap items-end gap-2 rounded-[10px] border border-border bg-background/70 p-2.5">
          <label className="flex-1 min-w-[200px] flex flex-col gap-1 text-[11px] font-medium text-foreground">
            <span>Nama Template Pack Baru</span>
            <input
              type="text"
              value={packName}
              onChange={(e) => setPackName(e.target.value)}
              placeholder="Mis. SaaS Kopi Minimalis"
              className="min-h-[44px] sm:min-h-[34px] rounded-[8px] border border-border bg-surface px-2.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
            />
          </label>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => void handleSaveCurrent()}
            className="min-h-[44px] sm:min-h-[34px] cursor-pointer"
          >
            {busy ? "Menyimpan..." : "Simpan ke Akun"}
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
      {statusMessage && (
        <p className="text-xs font-medium text-success">{statusMessage}</p>
      )}

      {loading && savedPacks.length === 0 ? (
        <p className="text-[11px] text-muted">Memuat Template Pack tersimpan...</p>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {allItems.map((item) => {
          const isSelected = activePackSlug === item.slug;
          const isSaved = item.source === "user";
          const plugins = resolveDesignPlugins(item.payload.enabledPlugins ?? []);
          const pluginNames =
            plugins.length > 0
              ? plugins.map((plugin) => plugin.name).join(" · ")
              : "Tanpa plugin";
          const sandboxDeps = Object.keys(
            item.payload.sandboxDependencies ?? {},
          ).filter((dep) => dep !== "react" && dep !== "react-dom");
          const palette = item.payload.customPalette;
          const swatches = palette
            ? [palette.bg, palette.primary, palette.accent ?? palette.surface]
            : [];
          const themeLabel =
            item.payload.colorMode === "dark" ? "Mode Gelap" : "Mode Terang";
          const fontLabel = item.payload.typography?.display;

          return (
            <div
              key={item.id}
              className={cn(
                "flex flex-col justify-between gap-2.5 rounded-[10px] border p-3 transition-colors",
                isSelected
                  ? "border-accent bg-accent/10"
                  : "border-border bg-background/70 hover:border-accent/50",
              )}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-surface-elevated text-muted">
                        {isSaved ? "Milik Anda" : item.category}
                      </span>
                      {isSelected && (
                        <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold bg-accent text-accent-foreground">
                          Terpasang
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1 text-xs font-bold text-foreground leading-snug">
                      {item.name}
                    </h4>
                  </div>
                  {isSaved && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Hapus template ${item.name}`}
                      onClick={() => void handleDeleteSaved(item.id)}
                      className="inline-flex min-h-[44px] sm:min-h-[28px] min-w-[44px] sm:min-w-[28px] items-center justify-center rounded-[8px] border border-border bg-surface text-muted hover:border-danger/60 hover:text-danger cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-muted leading-relaxed">
                  {item.description || "Template Mode Bebas siap diterapkan ke proyek."}
                </p>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-muted">
                  {swatches.length > 0 && (
                    <span
                      className="inline-flex items-center gap-1"
                      aria-hidden="true"
                    >
                      {swatches.map((hex, idx) => (
                        <span
                          key={`${item.id}-sw-${idx}`}
                          className="h-2.5 w-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  )}
                  <span>{themeLabel}</span>
                  {fontLabel ? <span>· {fontLabel}</span> : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-border/50">
                <span className="min-w-0 flex-1 text-[10.5px] font-medium text-muted leading-snug">
                  {pluginNames}
                  {item.payload.sandboxMode === "open_sandbox"
                    ? ` · Open Sandbox${sandboxDeps.length > 0 ? ` (${sandboxDeps.join(", ")})` : ""}`
                    : ""}
                </span>
                {isSelected && onDetachPack ? (
                  <button
                    type="button"
                    aria-pressed="true"
                    disabled={disabled || busy}
                    onClick={async () => {
                      const ok = await onDetachPack();
                      if (ok) {
                        setStatusMessage(`Template "${item.name}" dicopot.`);
                      }
                    }}
                    className="inline-flex min-h-[44px] sm:min-h-[30px] shrink-0 items-center gap-1 rounded-[8px] border border-accent bg-surface px-2.5 text-[11px] font-semibold text-foreground hover:border-danger/60 hover:text-danger transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    Copot Pack
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    disabled={disabled || busy}
                    onClick={async () => {
                      const ok = await onApplyPack(item.payload);
                      if (ok) {
                        setStatusMessage(
                          `Template "${item.name}" diterapkan ke pengaturan.`,
                        );
                      }
                    }}
                    className={cn(
                      "inline-flex min-h-[44px] sm:min-h-[30px] shrink-0 items-center rounded-[8px] border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent",
                      isSelected
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border bg-surface text-foreground hover:border-accent/60",
                    )}
                  >
                    {isSelected ? "Terpasang" : "Terapkan Pack"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
