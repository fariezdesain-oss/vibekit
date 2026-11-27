"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { readJsonSafe } from "@/lib/http-client";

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

export function hasStageChangedSincePoll(
  prevStage: string | undefined,
  nextStage: string,
): boolean {
  return prevStage !== undefined && nextStage !== prevStage;
}

export function useProjectEvents(
  projectId: string,
  options?: {
    enabled?: boolean;
    initialStage?: string;
    initialLatestEventId?: number;
    onNewEvents?: (data: EventsPollResponse) => void;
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

  useEffect(() => {
    onNewEventsRef.current = options?.onNewEvents;
  }, [options?.onNewEvents]);

  useEffect(() => {
    const prev = pollStateRef.current;
    if (prev.projectId !== projectId) {
      pollStateRef.current = {
        projectId,
        lastId: initialLatestId,
        initialized: initialLatestId > 0,
        lastStage: options?.initialStage,
      };
      return;
    }
    pollStateRef.current = {
      projectId,
      lastId: Math.max(prev.lastId, initialLatestId),
      initialized: prev.initialized || initialLatestId > 0,
      lastStage: options?.initialStage ?? prev.lastStage,
    };
  }, [projectId, initialLatestId, options?.initialStage]);

  const query = useQuery<EventsPollResponse>({
    queryKey: ["project-events", projectId],
    enabled: options?.enabled ?? true,
    refetchInterval: 3_000,
    refetchIntervalInBackground: false,
    queryFn: async ({ signal }) => {
      if (pollStateRef.current.projectId !== projectId) {
        pollStateRef.current = {
          projectId,
          lastId: initialLatestId,
          initialized: initialLatestId > 0,
          lastStage: options?.initialStage,
        };
      }
      const st = pollStateRef.current;
      const url = !st.initialized
        ? `/api/app/projects/${projectId}/events?tail=1`
        : `/api/app/projects/${projectId}/events?after=${st.lastId}`;
      const res = await fetch(url, { cache: "no-store", signal });
      if (!res.ok) {
        throw new Error("Polling gagal");
      }
      const data = await readJsonSafe<EventsPollResponse>(res);
      if (!data) {
        throw new Error("Polling gagal");
      }
      if (pollStateRef.current.projectId !== projectId) {
        return data;
      }

      if (!st.initialized) {
        st.initialized = true;
        if (typeof data.latestEventId === "number") {
          st.lastId = data.latestEventId;
        } else if (data.events.length > 0) {
          st.lastId = data.events[data.events.length - 1]!.id;
        }
        const stageChangedSinceSsr = hasStageChangedSincePoll(
          st.lastStage,
          data.stage,
        );
        st.lastStage = data.stage;
        if (stageChangedSinceSsr) {
          onNewEventsRef.current?.({
            ...data,
            stageChanged: true,
          });
        }
        return { ...data, stageChanged: stageChangedSinceSsr };
      }

      const stageChanged = hasStageChangedSincePoll(st.lastStage, data.stage);
      st.lastStage = data.stage;

      if (data.events.length > 0) {
        st.lastId = data.events[data.events.length - 1]!.id;
        onNewEventsRef.current?.({ ...data, stageChanged });
      } else if (stageChanged) {
        onNewEventsRef.current?.({ ...data, stageChanged: true });
      }

      return { ...data, stageChanged };
    },
  });

  return {
    isDisconnected: query.isError,
    stage: query.data?.stage,
    answersSubmittedAt: query.data?.answersSubmittedAt,
    isFetching: query.isFetching,
  };
}
