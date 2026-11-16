"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

export interface ProjectEventItem {
  id: number;
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface EventsPollResponse {
  stage: string;
  answersSubmittedAt: string | null;
  events: ProjectEventItem[];
}

export function useProjectEvents(
  projectId: string,
  options?: {
    enabled?: boolean;
    onNewEvents?: (data: EventsPollResponse) => void;
  },
) {
  const lastIdRef = useRef<number>(0);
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
      const res = await fetch(
        `/api/app/projects/${projectId}/events?after=${lastIdRef.current}`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        throw new Error("Polling gagal");
      }
      const data = (await res.json()) as EventsPollResponse;
      if (data.events.length > 0) {
        lastIdRef.current = data.events[data.events.length - 1]!.id;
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

