"use client";

import { useEffect, useMemo, useState } from "react";
import {
  normalizeDesignPluginIds,
  type DesignPluginId,
} from "@/design/plugins/registry";

const pluginCodeCache = new Map<DesignPluginId, string>();
const inflightPluginFetches = new Map<DesignPluginId, Promise<string | null>>();

export async function loadDesignPluginCode(
  pluginId: DesignPluginId,
): Promise<string | null> {
  const cached = pluginCodeCache.get(pluginId);
  if (cached !== undefined) return cached;
  if (typeof window === "undefined" || typeof fetch !== "function") return null;

  let inflight = inflightPluginFetches.get(pluginId);
  if (!inflight) {
    inflight = fetch(`/vk-plugins/${pluginId}.js`)
      .then((res) => (res.ok ? res.text() : null))
      .then((code) => {
        if (!code) return null;
        pluginCodeCache.set(pluginId, code);
        return code;
      })
      .catch(() => null)
      .finally(() => {
        inflightPluginFetches.delete(pluginId);
      });
    inflightPluginFetches.set(pluginId, inflight);
  }

  return inflight;
}

export function resetDesignPluginCacheForTest(): void {
  pluginCodeCache.clear();
  inflightPluginFetches.clear();
}

export interface DesignPluginsState {
  codeMap: Partial<Record<DesignPluginId, string>>;
  ready: boolean;
}

export function useDesignPluginsState(
  enabledPlugins: readonly string[] | null | undefined,
): DesignPluginsState {
  const normalizedIds = useMemo(
    () => normalizeDesignPluginIds(enabledPlugins),
    [enabledPlugins],
  );
  const idsKey = normalizedIds.join(",");

  const [state, setState] = useState<DesignPluginsState>(() => {
    if (normalizedIds.length === 0) {
      return { codeMap: {}, ready: true };
    }
    const initial: Partial<Record<DesignPluginId, string>> = {};
    let allCached = true;
    for (const id of normalizedIds) {
      const code = pluginCodeCache.get(id);
      if (code === undefined) {
        allCached = false;
      } else {
        initial[id] = code;
      }
    }
    return { codeMap: initial, ready: allCached };
  });

  const [prevIdsKey, setPrevIdsKey] = useState(idsKey);
  if (idsKey !== prevIdsKey) {
    setPrevIdsKey(idsKey);
    if (normalizedIds.length === 0) {
      setState({ codeMap: {}, ready: true });
    } else {
      const cachedMap: Partial<Record<DesignPluginId, string>> = {};
      let allCached = true;
      for (const id of normalizedIds) {
        const code = pluginCodeCache.get(id);
        if (code === undefined) {
          allCached = false;
        } else {
          cachedMap[id] = code;
        }
      }
      setState({ codeMap: cachedMap, ready: allCached });
    }
  }

  useEffect(() => {
    const ids = idsKey ? (idsKey.split(",") as DesignPluginId[]) : [];
    if (ids.length === 0) {
      return;
    }

    let active = true;
    let fellBackWithoutPlugins = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!active) return;
      fellBackWithoutPlugins = true;
      setState((prev) => (prev.ready ? prev : { codeMap: prev.codeMap, ready: true }));
    }, 2500);

    void Promise.all(
      ids.map(async (id) => [id, await loadDesignPluginCode(id)] as const),
    ).then((pairs) => {
      if (!active || fellBackWithoutPlugins) return;
      window.clearTimeout(fallbackTimer);
      const nextMap: Partial<Record<DesignPluginId, string>> = {};
      for (const [id, code] of pairs) {
        if (code) nextMap[id] = code;
      }
      setState({ codeMap: nextMap, ready: true });
    });

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
    };
  }, [idsKey]);

  return state;
}
