"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import {
  AppFetchError,
  classifyHttpError,
  DEFAULT_POLL_TIMEOUT_MS,
  fetchWithTimeout,
  notifySessionExpired,
  readJsonSafe,
  subscribeSessionRecovered,
} from "@/lib/http-client";

export interface ProjectEventItem {
  id: number;
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface EventsPollResponse {
  stage: string;
  answersSubmittedAt: string | null;
  latestEventId?: number;
  events: ProjectEventItem[];
  stageChanged?: boolean;
}

export type PollingConnectionState =
  | "connected"
  | "session_expired"
  | "timeout"
  | "rate_limited"
  | "offline";

export function hasStageChangedSincePoll(
  prevStage: string | undefined,
  nextStage: string,
): boolean {
  return prevStage !== undefined && nextStage !== prevStage;
}

export function resolvePollingConnectionState(
  error: unknown,
): PollingConnectionState {
  if (!error) return "connected";
  if (error instanceof AppFetchError) {
    switch (error.kind) {
      case "unauthorized":
        return "session_expired";
      case "timeout":
        return "timeout";
      case "rate_limited":
        return "rate_limited";
      case "forbidden":
      case "server":
      case "network":
        return "offline";
    }
  }
  return "offline";
}

export function computeNextPollIntervalMs(params: {
  error: unknown;
  failureCount: number;
  baseIntervalMs?: number;
}): number | false {
  const { error, failureCount, baseIntervalMs = 3_000 } = params;
  if (!error) {
    return baseIntervalMs;
  }
  if (error instanceof AppFetchError) {
    if (error.kind === "unauthorized" || error.kind === "forbidden") {
      return false;
    }
    if (error.kind === "rate_limited") {
      return Math.max(10_000, error.retryAfterMs ?? 15_000);
    }
  }
  const exponent = Math.min(Math.max(0, failureCount - 1), 4);
  return Math.min(30_000, 3_000 * 2 ** exponent);
}

export function useProjectEvents(
  projectId: string,
  options?: {
    enabled?: boolean;
    initialStage?: string;
    initialLatestEventId?: number;
    pollIntervalMs?: number;
    onNewEvents?: (
      data: EventsPollResponse,
    ) => boolean | void | Promise<boolean | void>;
  },
) {
  const initialLatestId =
    typeof options?.initialLatestEventId === "number" &&
    options.initialLatestEventId > 0
      ? options.initialLatestEventId
      : 0;
  const pollStateRef = useRef<{
    projectId: string;
    lastId: number;
    initialized: boolean;
    lastStage: string | undefined;
  }>({
    projectId,
    lastId: initialLatestId,
    initialized: initialLatestId > 0,
    lastStage: options?.initialStage,
  });
  const onNewEventsRef = useRef(options?.onNewEvents);
  const consecutiveFailuresRef = useRef(0);
  const isEnabled = options?.enabled ?? true;
  const enabledRef = useRef(isEnabled);

  useEffect(() => {
    onNewEventsRef.current = options?.onNewEvents;
  }, [options?.onNewEvents]);

  useEffect(() => {
    enabledRef.current = isEnabled;
  }, [isEnabled]);

  useEffect(() => {
    const prev = pollStateRef.current;
    if (prev.projectId !== projectId) {
      pollStateRef.current = {
        projectId,
        lastId: initialLatestId,
        initialized: initialLatestId > 0,
        lastStage: options?.initialStage,
      };
      consecutiveFailuresRef.current = 0;
      return;
    }
    pollStateRef.current = {
      projectId,
      lastId: Math.max(prev.lastId, initialLatestId),
      initialized: prev.initialized || initialLatestId > 0,
      lastStage: prev.lastStage ?? options?.initialStage,
    };
  }, [projectId, initialLatestId, options?.initialStage]);

  const query = useQuery<EventsPollResponse>({
    queryKey: ["project-events", projectId],
    enabled: options?.enabled ?? true,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: (q) =>
      computeNextPollIntervalMs({
        error: q.state.error,
        failureCount: consecutiveFailuresRef.current,
        baseIntervalMs: options?.pollIntervalMs,
      }),
    refetchIntervalInBackground: false,
    queryFn: async ({ signal }) => {
      if (pollStateRef.current.projectId !== projectId) {
        pollStateRef.current = {
          projectId,
          lastId: initialLatestId,
          initialized: initialLatestId > 0,
          lastStage: options?.initialStage,
        };
        consecutiveFailuresRef.current = 0;
      }
      const st = pollStateRef.current;
      const url = !st.initialized
        ? `/api/app/projects/${projectId}/events?tail=1`
        : `/api/app/projects/${projectId}/events?after=${st.lastId}`;

      let res: Response;
      try {
        res = await fetchWithTimeout(
          url,
          { cache: "no-store", signal },
          DEFAULT_POLL_TIMEOUT_MS,
        );
      } catch (err) {
        if (!signal.aborted) {
          consecutiveFailuresRef.current += 1;
        }
        throw err;
      }

      if (!res.ok) {
        consecutiveFailuresRef.current += 1;
        const classified = classifyHttpError(res);
        if (classified.kind === "unauthorized") {
          notifySessionExpired();
          throw new AppFetchError(
            "unauthorized",
            "Sesi login Anda telah berakhir.",
            { status: classified.status },
          );
        }
        throw new AppFetchError(
          classified.kind,
          classified.kind === "timeout"
            ? "Server melebihi batas waktu saat memeriksa pembaruan."
            : classified.kind === "rate_limited"
              ? "Batas permintaan pembaruan tercapai sementara."
              : "Polling gagal",
          {
            status: classified.status,
            retryAfterMs: classified.retryAfterMs,
          },
        );
      }

      const data = await readJsonSafe<EventsPollResponse>(res);
      if (!data) {
        consecutiveFailuresRef.current += 1;
        throw new AppFetchError("server", "Respons pembaruan server tidak valid.");
      }
      consecutiveFailuresRef.current = 0;
      if (pollStateRef.current.projectId !== projectId) {
        return data;
      }

      if (!st.initialized) {
        const candidateLastId =
          typeof data.latestEventId === "number"
            ? data.latestEventId
            : data.events.length > 0
              ? data.events[data.events.length - 1]!.id
              : st.lastId;
        const stageChangedSinceSsr = hasStageChangedSincePoll(
          st.lastStage,
          data.stage,
        );
        if (stageChangedSinceSsr) {
          const applied = await onNewEventsRef.current?.({
            ...data,
            stageChanged: true,
          });
          if (applied === false) {
            return { ...data, stageChanged: stageChangedSinceSsr };
          }
        }
        st.initialized = true;
        st.lastId = candidateLastId;
        st.lastStage = data.stage;
        return { ...data, stageChanged: stageChangedSinceSsr };
      }

      const stageChanged = hasStageChangedSincePoll(st.lastStage, data.stage);
      const nextLastId =
        data.events.length > 0
          ? data.events[data.events.length - 1]!.id
          : st.lastId;

      if (data.events.length > 0 || stageChanged) {
        let applied: boolean | void;
        try {
          applied = await onNewEventsRef.current?.({
            ...data,
            stageChanged,
          });
        } catch (err) {
          if (err instanceof AppFetchError) {
            consecutiveFailuresRef.current += 1;
            throw err;
          }
          throw err;
        }
        if (applied !== false) {
          st.lastId = nextLastId;
          st.lastStage = data.stage;
        }
      } else {
        st.lastStage = data.stage;
      }

      return { ...data, stageChanged };
    },
  });

  const connectionState = resolvePollingConnectionState(
    query.isError ? query.error : null,
  );
  const refetchQuery = query.refetch;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => {
      if (enabledRef.current && connectionState !== "session_expired") {
        void refetchQuery();
      }
    };
    window.addEventListener("online", onOnline);
    const unsubRecovered = subscribeSessionRecovered(() => {
      if (!enabledRef.current) return;
      consecutiveFailuresRef.current = 0;
      void refetchQuery();
    });
    return () => {
      window.removeEventListener("online", onOnline);
      unsubRecovered();
    };
  }, [connectionState, refetchQuery]);

  const retryNow = useCallback(() => {
    consecutiveFailuresRef.current = 0;
    void refetchQuery();
  }, [refetchQuery]);

  return {
    isDisconnected: query.isError,
    connectionState,
    lastSuccessAt: query.dataUpdatedAt > 0 ? query.dataUpdatedAt : null,
    lastErrorMessage: query.error instanceof Error ? query.error.message : null,
    retryNow,
    stage: query.data?.stage,
    answersSubmittedAt: query.data?.answersSubmittedAt,
    isFetching: query.isFetching,
  };
}
