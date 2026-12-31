"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  computeDesignProgressHealth,
  formatElapsedDuration,
  getDesignWorkspaceTurnState,
} from "@/design/canvas-flow";
import type { DesignPageViewItem } from "@/design/types";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  DEFAULT_POLL_TIMEOUT_MS,
  fetchWithTimeout,
  notifySessionExpired,
  readApiErrorMessage,
  readJsonSafe,
} from "@/lib/http-client";
import type { DesignProjectStatus } from "@/lib/schemas/design";

function computeInitialLatestActivityMs(
  pages: readonly DesignPageViewItem[],
  initialNowMs?: number,
): number {
  let latest = 0;
  for (const p of pages) {
    for (const rawTs of [p.updatedAt, p.claimedAt]) {
      if (!rawTs) continue;
      const parsed = Date.parse(rawTs);
      if (Number.isFinite(parsed) && parsed > latest) {
        latest = parsed;
      }
    }
  }
  return latest > 0 ? latest : (initialNowMs ?? 0);
}

function computeInitialNowMs(
  pages: readonly DesignPageViewItem[],
  initialNowMs?: number,
): number {
  if (typeof initialNowMs === "number" && initialNowMs > 0) {
    return initialNowMs;
  }
  return computeInitialLatestActivityMs(pages, 0);
}

export function useDesignIncrementalSync(params: {
  projectId: string;
  status: DesignProjectStatus;
  pages: DesignPageViewItem[];
  renderedFrames: Record<string, string>;
  initialStage?: string;
  initialLatestEventId?: number;
  initialNowMs?: number;
  onActionError: (msg: string | null) => void;
}) {
  const {
    projectId,
    status,
    pages,
    renderedFrames,
    initialStage,
    initialLatestEventId,
    initialNowMs,
    onActionError,
  } = params;
  const router = useRouter();

  const [prevPagesProp, setPrevPagesProp] = useState(pages);
  const [localPages, setLocalPages] = useState<DesignPageViewItem[]>(pages);
  const localPagesRef = useRef<DesignPageViewItem[]>(pages);
  const [prevFramesProp, setPrevFramesProp] = useState(renderedFrames);
  const [localRenderedFrames, setLocalRenderedFrames] =
    useState<Record<string, string>>(renderedFrames);
  const [loadingFrameKeys, setLoadingFrameKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [failedFrameKeys, setFailedFrameKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const syncAbortRef = useRef<AbortController | null>(null);
  const inFlightFrameFetchesRef = useRef<Set<string>>(new Set());
  const loadedFrameKeysRef = useRef<Set<string>>(
    new Set(Object.keys(renderedFrames)),
  );

  if (pages !== prevPagesProp) {
    setPrevPagesProp(pages);
    setLocalPages(pages);
  }
  if (renderedFrames !== prevFramesProp) {
    setPrevFramesProp(renderedFrames);
    setLocalRenderedFrames(renderedFrames);
    setFailedFrameKeys(new Set());
  }

  useEffect(() => {
    localPagesRef.current = localPages;
  }, [localPages]);

  useLayoutEffect(() => {
    loadedFrameKeysRef.current = new Set(Object.keys(localRenderedFrames));
  }, [localRenderedFrames]);

  const ensureFrameLoaded = useCallback(
    async (pageKey: string) => {
      if (
        loadedFrameKeysRef.current.has(pageKey) ||
        inFlightFrameFetchesRef.current.has(pageKey)
      ) {
        return;
      }
      const targetPage = localPagesRef.current.find((p) => p.key === pageKey);
      if (targetPage && targetPage.status === "planned") {
        return;
      }

      inFlightFrameFetchesRef.current.add(pageKey);
      setFailedFrameKeys((prev) => {
        if (!prev.has(pageKey)) return prev;
        const next = new Set(prev);
        next.delete(pageKey);
        return next;
      });
      setLoadingFrameKeys((prev) => {
        if (prev.has(pageKey)) return prev;
        const next = new Set(prev);
        next.add(pageKey);
        return next;
      });

      const markFailed = () => {
        setFailedFrameKeys((prev) => {
          if (prev.has(pageKey)) return prev;
          const next = new Set(prev);
          next.add(pageKey);
          return next;
        });
      };

      try {
        const res = await fetchWithTimeout(
          `/api/designkit/projects/${projectId}/pages/${encodeURIComponent(pageKey)}?canvasMode=1`,
          { cache: "no-store" },
          DEFAULT_POLL_TIMEOUT_MS,
        );
        if (res.status === 401) {
          notifySessionExpired();
          markFailed();
          return;
        }
        if (!res.ok) {
          markFailed();
          return;
        }
        const json = await readJsonSafe<{ renderedHtml?: string | null }>(res);
        if (typeof json?.renderedHtml === "string") {
          loadedFrameKeysRef.current.add(pageKey);
          setLocalRenderedFrames((prev) => ({
            ...prev,
            [pageKey]: json.renderedHtml!,
          }));
        } else {
          markFailed();
        }
      } catch {
        markFailed();
      } finally {
        inFlightFrameFetchesRef.current.delete(pageKey);
        setLoadingFrameKeys((prev) => {
          if (!prev.has(pageKey)) return prev;
          const next = new Set(prev);
          next.delete(pageKey);
          return next;
        });
      }
    },
    [projectId],
  );

  useEffect(() => {
    return () => {
      syncAbortRef.current?.abort();
      syncAbortRef.current = null;
    };
  }, [projectId]);

  const [lastActivityMs, setLastActivityMs] = useState<number>(() =>
    computeInitialLatestActivityMs(pages, initialNowMs),
  );
  const [nowMs, setNowMs] = useState<number>(() =>
    computeInitialNowMs(pages, initialNowMs),
  );
  const [releasingClaim, setReleasingClaim] = useState(false);

  const { isDisconnected, connectionState, retryNow } = useProjectEvents(projectId, {
    initialStage,
    initialLatestEventId,
    onNewEvents: async (data) => {
      if (
        data.stageChanged ||
        data.events.some((ev) => ev.type.startsWith("design."))
      ) {
        setLastActivityMs(Date.now());
      }

      const hasUpstreamSyncEvent = data.events.some(
        (ev) => ev.type === "structure.saved" || ev.type === "prd.updated",
      );
      const designEvents = data.events.filter((ev) =>
        ev.type.startsWith("design."),
      );
      if (data.stageChanged || hasUpstreamSyncEvent) {
        router.refresh();
        return true;
      }
      if (designEvents.length === 0) {
        return true;
      }

      const claimEvents = designEvents.filter(
        (ev) =>
          ev.type === "design.page_claimed" ||
          ev.type === "design.page_claim_released",
      );
      const savedPageEvents = designEvents.filter(
        (ev) => ev.type === "design.page_saved",
      );
      const otherStructuralEvents = designEvents.filter(
        (ev) =>
          ev.type !== "design.page_claimed" &&
          ev.type !== "design.page_claim_released" &&
          ev.type !== "design.page_saved",
      );

      if (claimEvents.length > 0) {
        setLocalPages((prev) =>
          prev.map((page) => {
            let nextClaimedAt = page.claimedAt;
            for (const ev of claimEvents) {
              const evKey =
                typeof ev.payload.pageKey === "string" ? ev.payload.pageKey : null;
              if (evKey !== page.key) continue;
              if (ev.type === "design.page_claimed") {
                nextClaimedAt =
                  typeof ev.payload.claimedAt === "string"
                    ? ev.payload.claimedAt
                    : new Date().toISOString();
              } else {
                nextClaimedAt = null;
              }
            }
            return nextClaimedAt !== page.claimedAt
              ? { ...page, claimedAt: nextClaimedAt }
              : page;
          }),
        );
      }

      if (otherStructuralEvents.length > 0) {
        router.refresh();
        return true;
      }

      if (savedPageEvents.length === 0) {
        return true;
      }

      const savedKeys = Array.from(
        new Set(
          savedPageEvents
            .map((ev) =>
              typeof ev.payload.pageKey === "string" ? ev.payload.pageKey : null,
            )
            .filter((k): k is string => Boolean(k)),
        ),
      );

      if (savedKeys.length === 0) {
        router.refresh();
        return true;
      }

      syncAbortRef.current?.abort();
      const controller = new AbortController();
      syncAbortRef.current = controller;

      try {
        const results = await Promise.all(
          savedKeys.map(async (pageKey) => {
            const res = await fetchWithTimeout(
              `/api/designkit/projects/${projectId}/pages/${encodeURIComponent(pageKey)}?canvasMode=1`,
              { cache: "no-store", signal: controller.signal },
              DEFAULT_POLL_TIMEOUT_MS,
            );
            if (res.status === 401) {
              notifySessionExpired();
              return { ok: false as const, unauthorized: true };
            }
            if (res.status === 404) {
              return { ok: true as const, deleted: true as const, pageKey };
            }
            if (!res.ok) {
              return { ok: false as const, unauthorized: false };
            }
            const json = await readJsonSafe<{
              page?: {
                id: string;
                key: string;
                title: string;
                purpose: string;
                route: string;
                platform?: DesignPageViewItem["platform"];
                featureKeys: string[];
                sections: string[];
                states: DesignPageViewItem["states"];
                notes: string | null;
                position: number;
                status: DesignPageViewItem["status"];
                version: number;
                hasSandboxCode?: boolean;
                lint: DesignPageViewItem["lint"];
                claimedAt?: string | null;
                updatedAt?: string | null;
              };
              openComments?: number;
              renderedHtml?: string | null;
            }>(res);
            if (!json?.page) {
              return { ok: false as const, unauthorized: false };
            }
            return { ok: true as const, deleted: false as const, pageKey, json };
          }),
        );

        if (controller.signal.aborted) {
          return false;
        }

        if (results.some((r) => !r.ok)) {
          if (results.some((r) => !r.ok && r.unauthorized)) {
            return false;
          }
          throw new AppFetchError(
            "server",
            "Gagal memuat pembaruan halaman desain.",
          );
        }

        const anyDeleted = results.some((r) => r.ok && r.deleted);
        if (anyDeleted) {
          router.refresh();
          return true;
        }

        const okResults = results.filter(
          (
            r,
          ): r is Extract<
            (typeof results)[number],
            { ok: true; deleted: false }
          > => r.ok && !r.deleted,
        );

        const existingKeySet = new Set(localPagesRef.current.map((p) => p.key));
        const hasNewUnknownPage = okResults.some(
          (r) => !existingKeySet.has(r.pageKey),
        );
        if (hasNewUnknownPage) {
          router.refresh();
          return true;
        }

        const currentByKey = new Map(
          localPagesRef.current.map((p) => [p.key, p] as const),
        );
        const byKey = new Map(
          okResults.map((r) => [r.pageKey, r.json] as const),
        );
        setLocalPages((prev) =>
          prev.map((p) => {
            const fetched = byKey.get(p.key);
            if (!fetched?.page || fetched.page.version < p.version) return p;
            return {
              ...p,
              title: fetched.page.title,
              purpose: fetched.page.purpose,
              route: fetched.page.route,
              platform: fetched.page.platform ?? p.platform,
              featureKeys: fetched.page.featureKeys,
              sections: fetched.page.sections,
              states: fetched.page.states,
              notes: fetched.page.notes,
              position: fetched.page.position,
              status: fetched.page.status,
              version: fetched.page.version,
              hasSandboxCode: fetched.page.hasSandboxCode ?? p.hasSandboxCode,
              lint: fetched.page.lint,
              openComments:
                typeof fetched.openComments === "number"
                  ? fetched.openComments
                  : p.openComments,
              claimedAt: fetched.page.claimedAt ?? null,
              updatedAt: fetched.page.updatedAt ?? new Date().toISOString(),
            };
          }),
        );
        setLocalRenderedFrames((prev) => {
          const next = { ...prev };
          for (const [k, fetched] of byKey) {
            const existing = currentByKey.get(k);
            if (
              existing &&
              fetched.page &&
              fetched.page.version < existing.version
            ) {
              continue;
            }
            if (typeof fetched.renderedHtml === "string") {
              next[k] = fetched.renderedHtml;
            }
          }
          return next;
        });
        return true;
      } catch {
        return false;
      } finally {
        if (syncAbortRef.current === controller) {
          syncAbortRef.current = null;
        }
      }
    },
  });

  const handleReleaseClaim = useCallback(
    async (pageKey: string) => {
      if (releasingClaim) return;
      setReleasingClaim(true);
      onActionError(null);
      try {
        const res = await fetchWithTimeout(
          `/api/designkit/projects/${projectId}/pages/${encodeURIComponent(pageKey)}/release-claim`,
          { method: "POST" },
          DEFAULT_MUTATION_TIMEOUT_MS,
        );
        if (res.status === 401) {
          notifySessionExpired();
          onActionError("Sesi login Anda telah berakhir. Silakan masuk kembali.");
          return;
        }
        if (!res.ok) {
          onActionError(
            await readApiErrorMessage(res, "Gagal melepas kunci halaman."),
          );
          return;
        }
        setLocalPages((prev) =>
          prev.map((p) => (p.key === pageKey ? { ...p, claimedAt: null } : p)),
        );
        setLastActivityMs(Date.now());
        retryNow();
      } catch (err) {
        onActionError(
          err instanceof AppFetchError && err.kind === "timeout"
            ? "Permintaan ke server melebihi batas waktu. Coba lagi."
            : "Gagal terhubung ke server.",
        );
      } finally {
        setReleasingClaim(false);
      }
    },
    [onActionError, projectId, releasingClaim, retryNow],
  );

  const openCommentCount = localPages.reduce((sum, p) => sum + p.openComments, 0);

  const turnState = getDesignWorkspaceTurnState({
    projectId,
    status,
    pages: localPages,
    openCommentCount,
  });

  const shouldTickProgress =
    turnState.actor === "agent" && connectionState === "connected";

  useEffect(() => {
    if (!shouldTickProgress) return;
    const immediate = window.setTimeout(() => {
      setNowMs(Date.now());
    }, 0);
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, [shouldTickProgress]);

  const progressHealth = computeDesignProgressHealth({
    status,
    pages: localPages,
    openCommentCount,
    nowMs,
    lastActivityMs,
  });

  const bannerStallNotice =
    progressHealth.level === "slow" || progressHealth.level === "stalled"
      ? {
          level: progressHealth.level,
          message: progressHealth.message ?? "Menunggu respons dari agent.",
          activePageKey: progressHealth.activePageKey,
          releasingClaim,
          onReleaseClaim:
            progressHealth.canReleaseClaim && progressHealth.activePageKey
              ? () => void handleReleaseClaim(progressHealth.activePageKey!)
              : undefined,
        }
      : null;

  const activeClaimElapsedLabel =
    progressHealth.activePageKey && progressHealth.level !== "idle"
      ? formatElapsedDuration(progressHealth.elapsedMs)
      : null;

  return {
    localPages,
    localRenderedFrames,
    loadingFrameKeys,
    failedFrameKeys,
    ensureFrameLoaded,
    openCommentCount,
    isDisconnected,
    connectionState,
    retryNow,
    releasingClaim,
    handleReleaseClaim,
    turnState,
    progressHealth,
    bannerStallNotice,
    activeClaimElapsedLabel,
  };
}
