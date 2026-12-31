export type MobileNavWorkspace = "vibekit" | "designkit";
export type PublicMobileNavSlot = 0 | 1 | 3 | 4;

export interface PublicMobileNavState {
  visible: boolean;
  isMarketing: boolean;
  isAuth: boolean;
  activeSlot: PublicMobileNavSlot;
  homeHref: string;
  flowHref: string;
  loginHref: string;
  registerHref: string;
}

export function resolvePublicMobileNav(params: {
  pathname: string;
  marketingAnchorSlot?: 0 | 1;
}): PublicMobileNavState {
  const { pathname, marketingAnchorSlot = 0 } = params;
  const isMarketing = pathname === "/";
  const isAuth = pathname === "/login" || pathname === "/register";
  const visible = isMarketing || isAuth;
  const activeSlot: PublicMobileNavSlot =
    pathname === "/login"
      ? 3
      : pathname === "/register"
        ? 4
        : marketingAnchorSlot;

  return {
    visible,
    isMarketing,
    isAuth,
    activeSlot,
    homeHref: isMarketing ? "#top" : "/",
    flowHref: isMarketing ? "#alur" : "/#alur",
    loginHref: "/login",
    registerHref: "/register",
  };
}

export interface MobileNavMemory {
  lastWorkspace: MobileNavWorkspace;
  lastProjectId: string | null;
  lastStageByProject: Record<string, string>;
  knownProjectCount: number | null;
  onlyProjectId: string | null;
}

export interface MobileNavTargets {
  activeWorkspace: MobileNavWorkspace;
  isOnWorkspaceSlot: boolean;
  effectiveProjectId: string | null;
  switcherHref: string;
  connectHref: string;
}

export const MOBILE_NAV_STORAGE_KEY = "vibekit:mobile-nav:v1";

export const EMPTY_NAV_MEMORY: MobileNavMemory = {
  lastWorkspace: "vibekit",
  lastProjectId: null,
  lastStageByProject: {},
  knownProjectCount: null,
  onlyProjectId: null,
};

const VALID_STAGE_PATH_RE = /^\/app\/p\/([^/]+)\/(questions|map|prd|tasks)$/;
const PATH_PROJECT_RE = /^\/(?:app|designkit)\/p\/([^/]+)/;

let cachedNavMemory: MobileNavMemory | null = null;
const navMemoryListeners = new Set<() => void>();

function isDesignKitWorkspacePath(pathname: string): boolean {
  return pathname === "/designkit" || pathname.startsWith("/designkit/p/");
}

function isVibeKitWorkspacePath(pathname: string): boolean {
  return pathname.startsWith("/app/p/");
}

function areStageMapsEqual(
  a: Record<string, string>,
  b: Record<string, string>,
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

function areMemoriesEqual(a: MobileNavMemory, b: MobileNavMemory): boolean {
  return (
    a.lastWorkspace === b.lastWorkspace &&
    a.lastProjectId === b.lastProjectId &&
    a.knownProjectCount === b.knownProjectCount &&
    a.onlyProjectId === b.onlyProjectId &&
    areStageMapsEqual(a.lastStageByProject, b.lastStageByProject)
  );
}

function extractQueryProjectId(search: string): string | null {
  if (!search) return null;
  const raw = new URLSearchParams(search).get("projectId")?.trim();
  return raw && raw.length > 0 ? raw : null;
}

export function applyMobileNavVisit(
  current: MobileNavMemory,
  pathname: string,
  search: string,
): MobileNavMemory {
  const nextWorkspace: MobileNavWorkspace = isDesignKitWorkspacePath(pathname)
    ? "designkit"
    : isVibeKitWorkspacePath(pathname)
      ? "vibekit"
      : current.lastWorkspace;

  const stageMatch = pathname.match(VALID_STAGE_PATH_RE);
  const pathProjectId = pathname.match(PATH_PROJECT_RE)?.[1] ?? null;
  const queryProjectId = extractQueryProjectId(search);
  const urlProjectId = pathProjectId ?? queryProjectId;

  let nextLastProjectId = current.lastProjectId;
  let nextStageMap = current.lastStageByProject;

  if (stageMatch) {
    const stageProjectId = stageMatch[1]!;
    nextLastProjectId = stageProjectId;
    if (current.lastStageByProject[stageProjectId] !== pathname) {
      nextStageMap = {
        ...current.lastStageByProject,
        [stageProjectId]: pathname,
      };
    }
  } else if (urlProjectId) {
    nextLastProjectId = urlProjectId;
  }

  const next: MobileNavMemory = {
    ...current,
    lastWorkspace: nextWorkspace,
    lastProjectId: nextLastProjectId,
    lastStageByProject: nextStageMap,
  };

  return areMemoriesEqual(current, next) ? current : next;
}

export function reconcileMobileNavProjects(
  current: MobileNavMemory,
  projectIds: readonly string[],
): MobileNavMemory {
  const uniqueIds = Array.from(
    new Set(projectIds.map((id) => id.trim()).filter((id) => id.length > 0)),
  );
  const idSet = new Set(uniqueIds);
  const knownProjectCount = uniqueIds.length;
  const onlyProjectId = uniqueIds.length === 1 ? uniqueIds[0]! : null;

  const nextStageMap: Record<string, string> = {};
  for (const [id, path] of Object.entries(current.lastStageByProject)) {
    if (idSet.has(id) && VALID_STAGE_PATH_RE.test(path)) {
      nextStageMap[id] = path;
    }
  }

  const nextLastProjectId =
    current.lastProjectId && idSet.has(current.lastProjectId)
      ? current.lastProjectId
      : onlyProjectId;

  const next: MobileNavMemory = {
    lastWorkspace: current.lastWorkspace,
    lastProjectId: nextLastProjectId,
    lastStageByProject: nextStageMap,
    knownProjectCount,
    onlyProjectId,
  };

  return areMemoriesEqual(current, next) ? current : next;
}

export function resolveMobileNavTargets(params: {
  pathname: string;
  search?: string;
  memory: MobileNavMemory;
}): MobileNavTargets {
  const { pathname, search = "", memory } = params;
  const onDesignKitPath = isDesignKitWorkspacePath(pathname);
  const onVibeKitPath = isVibeKitWorkspacePath(pathname);
  const isOnWorkspaceSlot = onDesignKitPath || onVibeKitPath;

  const activeWorkspace: MobileNavWorkspace = onDesignKitPath
    ? "designkit"
    : onVibeKitPath
      ? "vibekit"
      : memory.lastWorkspace;

  const targetWorkspace: MobileNavWorkspace = isOnWorkspaceSlot
    ? activeWorkspace === "designkit"
      ? "vibekit"
      : "designkit"
    : activeWorkspace;

  const pathProjectId = pathname.match(PATH_PROJECT_RE)?.[1] ?? null;
  const queryProjectId = extractQueryProjectId(search);
  const explicitProjectId = pathProjectId ?? queryProjectId;
  const effectiveProjectId =
    explicitProjectId ?? memory.lastProjectId ?? memory.onlyProjectId;
  const hasMultipleProjects = (memory.knownProjectCount ?? 0) >= 2;

  let switcherHref: string;
  if (targetWorkspace === "vibekit") {
    switcherHref = effectiveProjectId
      ? (memory.lastStageByProject[effectiveProjectId] ??
        `/app/p/${effectiveProjectId}`)
      : pathname === "/app"
        ? "/designkit"
        : "/app";
  } else if (explicitProjectId) {
    switcherHref = `/designkit/p/${explicitProjectId}`;
  } else if (hasMultipleProjects) {
    switcherHref = "/designkit";
  } else if (effectiveProjectId) {
    switcherHref = `/designkit/p/${effectiveProjectId}`;
  } else {
    switcherHref = "/designkit";
  }

  const connectBase =
    pathname === "/app/connect"
      ? "/app/connect"
      : pathname === "/designkit/connect"
        ? "/designkit/connect"
        : activeWorkspace === "designkit"
          ? "/designkit/connect"
          : "/app/connect";
  const connectProjectId =
    explicitProjectId ?? (hasMultipleProjects ? null : effectiveProjectId);
  const connectHref = connectProjectId
    ? `${connectBase}?projectId=${connectProjectId}`
    : connectBase;

  return {
    activeWorkspace,
    isOnWorkspaceSlot,
    effectiveProjectId,
    switcherHref,
    connectHref,
  };
}

function readStoredNavMemory(): MobileNavMemory {
  if (typeof window === "undefined") {
    return EMPTY_NAV_MEMORY;
  }
  try {
    const raw = window.localStorage.getItem(MOBILE_NAV_STORAGE_KEY);
    if (!raw) return EMPTY_NAV_MEMORY;
    const parsed = JSON.parse(raw) as Partial<MobileNavMemory>;
    const lastWorkspace: MobileNavWorkspace =
      parsed.lastWorkspace === "designkit" ? "designkit" : "vibekit";
    const lastProjectId =
      typeof parsed.lastProjectId === "string" &&
      parsed.lastProjectId.trim().length > 0
        ? parsed.lastProjectId.trim()
        : null;
    const onlyProjectId =
      typeof parsed.onlyProjectId === "string" &&
      parsed.onlyProjectId.trim().length > 0
        ? parsed.onlyProjectId.trim()
        : null;
    const knownProjectCount =
      typeof parsed.knownProjectCount === "number" &&
      Number.isInteger(parsed.knownProjectCount) &&
      parsed.knownProjectCount >= 0
        ? parsed.knownProjectCount
        : null;
    const lastStageByProject: Record<string, string> = {};
    if (
      parsed.lastStageByProject &&
      typeof parsed.lastStageByProject === "object"
    ) {
      for (const [k, v] of Object.entries(parsed.lastStageByProject)) {
        if (typeof v === "string" && VALID_STAGE_PATH_RE.test(v)) {
          lastStageByProject[k] = v;
        }
      }
    }
    return {
      lastWorkspace,
      lastProjectId,
      lastStageByProject,
      knownProjectCount,
      onlyProjectId,
    };
  } catch {
    return EMPTY_NAV_MEMORY;
  }
}

function commitNavMemory(next: MobileNavMemory): void {
  const current = getMobileNavMemorySnapshot();
  if (areMemoriesEqual(current, next)) return;

  cachedNavMemory = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        MOBILE_NAV_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // ignore storage errors in restricted contexts
    }
  }
  for (const listener of navMemoryListeners) {
    listener();
  }
}

export function getMobileNavMemorySnapshot(): MobileNavMemory {
  if (typeof window === "undefined") {
    return EMPTY_NAV_MEMORY;
  }
  if (!cachedNavMemory) {
    cachedNavMemory = readStoredNavMemory();
  }
  return cachedNavMemory;
}

export function getMobileNavMemoryServerSnapshot(): MobileNavMemory {
  return EMPTY_NAV_MEMORY;
}

export function subscribeMobileNavMemory(callback: () => void): () => void {
  navMemoryListeners.add(callback);
  if (typeof window === "undefined") {
    return () => {
      navMemoryListeners.delete(callback);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === MOBILE_NAV_STORAGE_KEY) {
      cachedNavMemory = readStoredNavMemory();
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    navMemoryListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function recordMobileNavVisit(pathname: string, search: string): void {
  if (typeof window === "undefined") return;
  const current = getMobileNavMemorySnapshot();
  commitNavMemory(applyMobileNavVisit(current, pathname, search));
}

export function syncMobileNavProjects(projectIds: readonly string[]): void {
  if (typeof window === "undefined") return;
  const current = getMobileNavMemorySnapshot();
  commitNavMemory(reconcileMobileNavProjects(current, projectIds));
}

export function clearMobileNavMemory(): void {
  cachedNavMemory = EMPTY_NAV_MEMORY;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(MOBILE_NAV_STORAGE_KEY);
    } catch {
      // ignore storage errors in restricted contexts
    }
  }
  for (const listener of navMemoryListeners) {
    listener();
  }
}
