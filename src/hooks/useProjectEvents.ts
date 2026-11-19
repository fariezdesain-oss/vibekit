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
}

export function useProjectEvents(
  projectId: string,
  options?: {
    enabled?: boolean;
    initialStage?: string;
    onNewEvents?: (data: EventsPollResponse) => void;
  },
) {
  const lastIdRef = useRef<number>(0);
  const initializedRef = useRef<boolean>(false);
  const lastStageRef = useRef<string | undefined>(options?.initialStage);
  const onNewEventsRef = useRef(options?.onNewEvents);

  useEffect(() => {
    onNewEventsRef.current = options?.onNewEvents;
  }, [options?.onNewEvents]);

  const query = useQuery<EventsPollResponse>({
    queryKey: ["project-events", projectId],
    enabled: options?.enabled ?? true,
    refetchInterval: 3_000,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const url = !initializedRef.current
        ? `/api/app/projects/${projectId}/events?tail=1`
        : `/api/app/projects/${projectId}/events?after=${lastIdRef.current}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Polling gagal");
      }
      const data = await readJsonSafe<EventsPollResponse>(res);
      if (!data) {
        throw new Error("Polling gagal");
      }

      if (!initializedRef.current) {
        initializedRef.current = true;
        if (typeof data.latestEventId === "number") {
          lastIdRef.current = data.latestEventId;
        } else if (data.events.length > 0) {
          lastIdRef.current = data.events[data.events.length - 1]!.id;
        }
        const stageChangedSinceSsr =
          lastStageRef.current !== undefined &&
          data.stage !== lastStageRef.current;
        lastStageRef.current = data.stage;
        if (stageChangedSinceSsr) {
          onNewEventsRef.current?.(data);
        }
        return data;
      }

      const stageChanged = data.stage !== lastStageRef.current;
      lastStageRef.current = data.stage;

      if (data.events.length > 0) {
        lastIdRef.current = data.events[data.events.length - 1]!.id;
        onNewEventsRef.current?.(data);
      } else if (stageChanged) {
        onNewEventsRef.current?.(data);
      }

      return data;
    },
  });

  return {
    isDisconnected: query.isError,
    stage: query.data?.stage,
    answersSubmittedAt: query.data?.answersSubmittedAt,
    isFetching: query.isFetching,
  };
}
