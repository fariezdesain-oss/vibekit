"use client";

import { Box, Check, Copy, ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ACCEPT_DESIGN_MEDIA_ATTR,
  isDesignMediaModelMimeType,
  MAX_DESIGN_MEDIA_ASSETS,
  MAX_DESIGN_MEDIA_GLB_ASSETS,
  VK_ASSET_URI_PREFIX,
  type DesignMediaAssetMeta,
} from "@/core/design-media";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  DEFAULT_POLL_TIMEOUT_MS,
  fetchAppApi,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";

interface DesignMediaManagerProps {
  projectId: string;
  initialAssets?: DesignMediaAssetMeta[];
  compact?: boolean;
}

export function DesignMediaManager({
  projectId,
  initialAssets,
  compact = false,
}: DesignMediaManagerProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);
  const [assets, setAssets] = useState<DesignMediaAssetMeta[]>(initialAssets ?? []);
  const [loading, setLoading] = useState(!initialAssets);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slugInput, setSlugInput] = useState("");
  const [altInput, setAltInput] = useState("");

  useEffect(() => {
    if (initialAssets) return;
    let active = true;
    void fetchAppApi(
      `/api/designkit/projects/${projectId}/media`,
      { cache: "no-store" },
      DEFAULT_POLL_TIMEOUT_MS,
    )
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setError(
            res.status === 401
              ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
              : await readApiErrorMessage(res, "Gagal memuat daftar aset media."),
          );
          return;
        }
        const json = await readJsonSafe<{ assets?: DesignMediaAssetMeta[] }>(res);
        if (!active) return;
        setAssets(json?.assets ?? []);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof AppFetchError && err.kind === "timeout"
            ? "Permintaan ke server melebihi batas waktu saat memuat media."
            : "Koneksi terganggu saat memuat aset media.",
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [projectId, initialAssets]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    let hadError = false;
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        if (slugInput.trim() && files.length === 1) {
          formData.append("slug", slugInput.trim());
        }
        if (altInput.trim() && files.length === 1) {
          formData.append("altText", altInput.trim());
        }
        const res = await fetchAppApi(
          `/api/designkit/projects/${projectId}/media`,
          {
            method: "POST",
            body: formData,
          },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );
        if (!res.ok) {
          hadError = true;
          setError(
            res.status === 401
              ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
              : await readApiErrorMessage(res, `Gagal mengunggah ${file.name}.`),
          );
          break;
        }
        const json = await readJsonSafe<{ asset?: DesignMediaAssetMeta }>(res);
        if (!json?.asset) {
          hadError = true;
          setError(`Respons unggahan ${file.name} tidak valid.`);
          break;
        }
        setAssets((prev) => [...prev, json.asset!]);
      }
      if (!hadError) {
        setSlugInput("");
        setAltInput("");
      }
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Unggahan media melebihi batas waktu."
          : "Koneksi terganggu saat mengunggah media.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (mediaId: string) => {
    setError(null);
    setDeletingId(mediaId);
    try {
      const res = await fetchAppApi(
        `/api/designkit/projects/${projectId}/media/${mediaId}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (!res.ok) {
        setError(
          res.status === 401
            ? "Sesi login Anda telah berakhir. Silakan masuk kembali."
            : await readApiErrorMessage(res, "Gagal menghapus aset media."),
        );
        return;
      }
      setAssets((prev) => prev.filter((item) => item.id !== mediaId));
    } catch (err) {
      setError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu saat menghapus aset."
          : "Koneksi terganggu saat menghapus aset media.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyText = async (copyKey: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(copyKey);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedKey((cur) => (cur === copyKey ? null : cur));
      }, 1500);
    } catch {
      setError("Gagal menyalin ke clipboard.");
    }
  };

  const buildImgSnippet = (asset: DesignMediaAssetMeta) => {
    const safeAlt = (asset.altText || asset.slug).replaceAll('"', "&quot;");
    const w = asset.width > 0 ? asset.width : 800;
    const h = asset.height > 0 ? asset.height : 600;
    return `<img src="${VK_ASSET_URI_PREFIX}${asset.slug}" width="${w}" height="${h}" alt="${safeAlt}">`;
  };

  const buildGlbLoaderSnippet = (asset: DesignMediaAssetMeta) => {
    return `loader.load("${VK_ASSET_URI_PREFIX}${asset.slug}", (gltf) => { scene.add(gltf.scene); });`;
  };

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className="rounded-[12px] border border-border bg-surface p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              id={`${inputId}-title`}
              className="text-xs sm:text-sm font-bold text-foreground"
            >
              Aset Media Proyek (<code className="font-mono">vk-asset://</code>)
            </h3>
            <span className="inline-flex items-center rounded-md bg-surface-elevated px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted">
              {assets.length}/{MAX_DESIGN_MEDIA_ASSETS}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-muted">
            Unggah logo, foto produk, atau model 3D (PNG, JPEG, WebP maks 1 MB; model 3D .glb maks 2 MB, hingga {MAX_DESIGN_MEDIA_GLB_ASSETS} file .glb) untuk dipakai di preview dan ZIP ekspor.
          </p>
        </div>

        <div>
          <input
            id={inputId}
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPT_DESIGN_MEDIA_ATTR}
            className="hidden"
            onChange={(e) => {
              void handleUploadFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading || assets.length >= MAX_DESIGN_MEDIA_ASSETS}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] sm:min-h-[34px] cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>{uploading ? "Mengunggah..." : "Unggah Media"}</span>
          </Button>
        </div>
      </div>

      {!compact && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[11px] font-medium text-foreground">
            <span>Slug opsional (untuk 1 file, mis. hero-banner)</span>
            <input
              type="text"
              value={slugInput}
              onChange={(e) => setSlugInput(e.target.value)}
              placeholder="otomatis dari nama file"
              className="min-h-[44px] sm:min-h-[34px] rounded-[8px] border border-border bg-background px-2.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-medium text-foreground">
            <span>Teks alt opsional</span>
            <input
              type="text"
              value={altInput}
              onChange={(e) => setAltInput(e.target.value)}
              placeholder="Deskripsi gambar untuk aksesibilitas"
              className="min-h-[44px] sm:min-h-[34px] rounded-[8px] border border-border bg-background px-2.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
            />
          </label>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-xs text-muted">Memuat aset media proyek...</p>
      ) : assets.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-border bg-background/60 px-3 py-4 text-center text-xs text-muted">
          Belum ada aset media terpasang. Setelah diunggah, agen dapat memakai{" "}
          <code className="font-mono text-foreground">vk-asset://nama-aset</code> di HTML maupun CSS.
        </div>
      ) : (
        <ul className="divide-y divide-border/70 rounded-[10px] border border-border bg-background/70">
          {assets.map((asset) => {
            const isModel = isDesignMediaModelMimeType(asset.mimeType);
            const sizeKb = Math.max(1, Math.round(asset.sizeBytes / 1024));
            const uriCopyKey = `uri:${asset.id}`;
            const snippetCopyKey = `snippet:${asset.id}`;
            const isUriCopied = copiedKey === uriCopyKey;
            const isSnippetCopied = copiedKey === snippetCopyKey;
            return (
              <li
                key={asset.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isModel && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                        <Box className="h-3 w-3" aria-hidden="true" />
                        3D GLB
                      </span>
                    )}
                    <code className="truncate font-mono text-xs font-semibold text-foreground">
                      {VK_ASSET_URI_PREFIX}
                      {asset.slug}
                    </code>
                    <span className="text-[11px] tabular-nums text-muted">
                      {isModel
                        ? "Model 3D (.glb)"
                        : asset.width && asset.height
                          ? `${asset.width}x${asset.height}px`
                          : "Dimensi otomatis"}{" "}
                      · {sizeKb} KB
                    </span>
                  </div>
                  {asset.altText ? (
                    <p className="truncate text-[11px] text-muted">
                      Alt: {asset.altText}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        uriCopyKey,
                        `${VK_ASSET_URI_PREFIX}${asset.slug}`,
                      )
                    }
                    className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded-[8px] border border-border bg-surface px-2.5 text-[11px] font-medium text-foreground hover:border-accent/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {isUriCopied ? (
                      <>
                        <Check className="h-3 w-3 text-success" aria-hidden="true" />
                        URI Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 text-muted" aria-hidden="true" />
                        Salin URI
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        snippetCopyKey,
                        isModel
                          ? buildGlbLoaderSnippet(asset)
                          : buildImgSnippet(asset),
                      )
                    }
                    className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded-[8px] border border-border bg-surface px-2.5 text-[11px] font-medium text-foreground hover:border-accent/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {isSnippetCopied ? (
                      <>
                        <Check className="h-3 w-3 text-success" aria-hidden="true" />
                        {isModel ? "Kode Tersalin" : "Tag Tersalin"}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 text-muted" aria-hidden="true" />
                        {isModel ? "Salin GLB" : "Salin <img>"}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === asset.id}
                    aria-label={`Hapus aset ${asset.slug}`}
                    onClick={() => void handleDelete(asset.id)}
                    className="inline-flex min-h-[44px] sm:min-h-[30px] items-center justify-center rounded-[8px] border border-border bg-surface px-2.5 text-muted hover:border-danger/60 hover:text-danger disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
