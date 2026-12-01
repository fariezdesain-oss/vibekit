"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchWithTimeout,
  notifySessionExpired,
  readApiErrorMessage,
} from "@/lib/http-client";

export function useDesignWorkspaceActions(params: {
  projectId: string;
  onAfterDelete: () => void;
}) {
  const { projectId, onAfterDelete } = params;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handlePageAction = useCallback(
    async (
      pageKey: string,
      action: "approve" | "request-revision",
    ): Promise<boolean> => {
      setActionError(null);
      try {
        const res = await fetchWithTimeout(
          `/api/designkit/projects/${projectId}/pages/${pageKey}/${action}`,
          { method: "POST" },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );
        if (res.status === 401) {
          notifySessionExpired();
          setActionError(
            "Sesi login Anda telah berakhir. Silakan masuk kembali.",
          );
          return false;
        }
        if (!res.ok) {
          setActionError(
            await readApiErrorMessage(
              res,
              "Gagal memperbarui status halaman desain.",
            ),
          );
          return false;
        }
        router.refresh();
        return true;
      } catch (err) {
        setActionError(
          err instanceof AppFetchError && err.kind === "timeout"
            ? "Permintaan ke server melebihi batas waktu. Coba lagi."
            : "Gagal terhubung ke server.",
        );
        return false;
      }
    },
    [projectId, router],
  );

  const handleDesignStatusAction = useCallback(
    async (
      action: "complete" | "reopen",
      reopenPayload?: { pageKeys: string[]; note?: string },
    ): Promise<boolean> => {
      setBusy(true);
      setActionError(null);
      try {
        const hasJsonPayload =
          action === "reopen" &&
          reopenPayload &&
          reopenPayload.pageKeys.length > 0;
        const res = await fetchWithTimeout(
          `/api/designkit/projects/${projectId}/${action}`,
          hasJsonPayload
            ? {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  page_keys: reopenPayload.pageKeys,
                  ...(reopenPayload.note ? { note: reopenPayload.note } : {}),
                }),
              }
            : { method: "POST" },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );
        if (res.status === 401) {
          notifySessionExpired();
          setActionError(
            "Sesi login Anda telah berakhir. Silakan masuk kembali.",
          );
          return false;
        }
        if (!res.ok) {
          setActionError(
            await readApiErrorMessage(res, "Gagal memperbarui status desain."),
          );
          return false;
        }
        router.refresh();
        return true;
      } catch (err) {
        setActionError(
          err instanceof AppFetchError && err.kind === "timeout"
            ? "Permintaan ke server melebihi batas waktu. Coba lagi."
            : "Gagal terhubung ke server.",
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    [projectId, router],
  );

  const handleDeleteDesign = useCallback(async () => {
    const confirmed = window.confirm(
      "Hapus seluruh rencana, halaman, versi HTML, komentar desain, dan lampiran referensi project ini secara permanen dari database?",
    );
    if (!confirmed) return;

    setBusy(true);
    setActionError(null);
    try {
      const res = await fetchWithTimeout(
        `/api/designkit/projects/${projectId}`,
        { method: "DELETE" },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
      if (res.status === 401) {
        notifySessionExpired();
        setActionError(
          "Sesi login Anda telah berakhir. Silakan masuk kembali.",
        );
        return;
      }
      if (!res.ok) {
        setActionError(
          await readApiErrorMessage(res, "Gagal menghapus desain project."),
        );
        return;
      }
      onAfterDelete();
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof AppFetchError && err.kind === "timeout"
          ? "Permintaan ke server melebihi batas waktu. Coba lagi."
          : "Gagal terhubung ke server.",
      );
    } finally {
      setBusy(false);
    }
  }, [onAfterDelete, projectId, router]);

  return {
    busy,
    setBusy,
    actionError,
    setActionError,
    handlePageAction,
    handleDesignStatusAction,
    handleDeleteDesign,
  };
}
