"use client";

import {
  FolderKanban,
  Home,
  Layers,
  LogIn,
  Palette,
  Plug,
  Settings,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { BrandMark } from "@/components/layout/BrandLogo";
import { useThemeToggle } from "@/components/layout/ThemeToggle";
import {
  getMobileNavMemoryServerSnapshot,
  getMobileNavMemorySnapshot,
  recordMobileNavVisit,
  resolveMobileNavTargets,
  resolvePublicMobileNav,
  subscribeMobileNavMemory,
  syncMobileNavProjects,
} from "@/lib/mobile-nav-memory";
import { cn } from "@/lib/utils";

type NavSlotIndex = 0 | 1 | 3 | 4;

const ITEM_BASE_CLASS =
  "relative z-10 flex min-h-[48px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 py-1 text-[11px] font-medium transition-colors active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function subscribeWindowSearch(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getWindowSearchSnapshot(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getWindowSearchServerSnapshot(): string {
  return "";
}

function renderActivePill(activeIndex: NavSlotIndex | null) {
  if (activeIndex === null) return null;
  return (
    <div
      className="pointer-events-none absolute inset-y-1.5 inset-x-1.5 grid grid-cols-5"
      aria-hidden="true"
    >
      <div
        className="h-full rounded-[10px] bg-accent/12 border border-accent/20 transition-transform duration-200 ease-out"
        style={{ transform: `translateX(${activeIndex * 100}%)` }}
      />
    </div>
  );
}

export function MobileNavProjectSync({
  projectIds,
}: {
  projectIds: string[];
}) {
  useEffect(() => {
    syncMobileNavProjects(projectIds);
  }, [projectIds]);

  return null;
}

function MobileBottomNavSearchSync({
  isAppOrDesignKit,
  pathname,
  onSearchChange,
}: {
  isAppOrDesignKit: boolean;
  pathname: string;
  onSearchChange: (search: string) => void;
}) {
  const searchParams = useSearchParams();
  const rawSearch = searchParams?.toString() ?? "";
  const formattedSearch = rawSearch ? `?${rawSearch}` : "";

  useEffect(() => {
    onSearchChange(formattedSearch);
    if (isAppOrDesignKit) {
      recordMobileNavVisit(pathname, formattedSearch);
    }
  }, [formattedSearch, isAppOrDesignKit, onSearchChange, pathname]);

  return null;
}

export function MobileBottomNav() {
  const pathname = usePathname() ?? "";
  const isAppOrDesignKit =
    pathname === "/app" ||
    pathname.startsWith("/app/") ||
    pathname === "/designkit" ||
    pathname.startsWith("/designkit/");

  const { isDark, toggleTheme } = useThemeToggle();
  const navMemory = useSyncExternalStore(
    subscribeMobileNavMemory,
    getMobileNavMemorySnapshot,
    getMobileNavMemoryServerSnapshot,
  );
  const windowSearch = useSyncExternalStore(
    subscribeWindowSearch,
    getWindowSearchSnapshot,
    getWindowSearchServerSnapshot,
  );
  const [trackedSearch, setTrackedSearch] = useState<string | null>(null);
  const currentSearch = trackedSearch ?? windowSearch;
  const [pending, setPending] = useState<{
    fromPath: string;
    slot: NavSlotIndex;
  } | null>(null);
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    if (pending !== null) {
      setPending(null);
    }
  }
  useEffect(() => {
    if (pending === null) return;
    const timer = window.setTimeout(() => {
      setPending(null);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [pending]);
  const [marketingAnchorSlot, setMarketingAnchorSlot] = useState<0 | 1>(0);
  const publicNav = resolvePublicMobileNav({ pathname, marketingAnchorSlot });
  let authQuerySuffix = "";
  if (pathname === "/login" || pathname === "/register") {
    const params = new URLSearchParams(currentSearch);
    const oauthReturn = params.get("oauth_return");
    const nextParam = params.get("next");
    if (oauthReturn === "1") {
      authQuerySuffix = "?oauth_return=1";
    } else if (
      nextParam &&
      nextParam.startsWith("/") &&
      !nextParam.startsWith("//") &&
      nextParam.length <= 256
    ) {
      authQuerySuffix = `?next=${encodeURIComponent(nextParam)}`;
    }
  }
  const loginHref = `${publicNav.loginHref}${authQuerySuffix}`;
  const registerHref = `${publicNav.registerHref}${authQuerySuffix}`;

  if (!publicNav.visible && !isAppOrDesignKit) {
    return null;
  }

  const searchSyncNode = (
    <Suspense fallback={null}>
      <MobileBottomNavSearchSync
        isAppOrDesignKit={isAppOrDesignKit}
        pathname={pathname}
        onSearchChange={setTrackedSearch}
      />
    </Suspense>
  );

  const themeLabel = isDark ? "Ubah ke tema terang" : "Ubah ke tema gelap";

  const centerLogoThemeButton = (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={themeLabel}
      title={themeLabel}
      className="relative z-10 mx-auto flex min-h-[48px] min-w-[48px] items-center justify-center rounded-[13px] transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent cursor-pointer"
    >
      <BrandMark
        className="h-12 w-12 rounded-[13px] shadow-sm"
        svgClassName="h-8 w-8"
      />
    </button>
  );

  if (publicNav.visible) {
    const publicActiveIndex: NavSlotIndex =
      (pending && pending.fromPath === pathname ? pending.slot : null) ??
      publicNav.activeSlot;

    const homeClassName = cn(
      ITEM_BASE_CLASS,
      publicActiveIndex === 0
        ? "text-accent font-semibold"
        : "text-muted hover:text-foreground",
    );

    const flowClassName = cn(
      ITEM_BASE_CLASS,
      publicActiveIndex === 1
        ? "text-accent font-semibold"
        : "text-muted hover:text-foreground",
    );

    return (
      <nav
        aria-label="Navigasi utama mobile"
        className="fixed inset-x-0 bottom-0 z-40 transform-gpu md:hidden border-t border-border bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
      >
        <div className="relative mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1.5">
          {renderActivePill(publicActiveIndex)}

          {publicNav.isMarketing ? (
            <a
              href={publicNav.homeHref}
              onClick={() => {
                setPending(null);
                setMarketingAnchorSlot(0);
              }}
              aria-current={publicActiveIndex === 0 ? "page" : undefined}
              className={homeClassName}
            >
              <Home className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
              <span>Beranda</span>
            </a>
          ) : (
            <Link
              href={publicNav.homeHref}
              onClick={() => {
                setMarketingAnchorSlot(0);
                setPending({ fromPath: pathname, slot: 0 });
              }}
              aria-current={publicActiveIndex === 0 ? "page" : undefined}
              className={homeClassName}
            >
              <Home className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          )}

          {publicNav.isMarketing ? (
            <a
              href={publicNav.flowHref}
              onClick={() => {
                setPending(null);
                setMarketingAnchorSlot(1);
              }}
              aria-current={publicActiveIndex === 1 ? "page" : undefined}
              className={flowClassName}
            >
              <Layers className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
              <span>Alur</span>
            </a>
          ) : (
            <Link
              href={publicNav.flowHref}
              onClick={() => {
                setMarketingAnchorSlot(1);
                setPending({ fromPath: pathname, slot: 1 });
              }}
              aria-current={publicActiveIndex === 1 ? "page" : undefined}
              className={flowClassName}
            >
              <Layers className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
              <span>Alur</span>
            </Link>
          )}

          {centerLogoThemeButton}

          <Link
            href={loginHref}
            onClick={() => {
              if (pathname !== "/login") {
                setPending({ fromPath: pathname, slot: 3 });
              }
            }}
            aria-current={publicActiveIndex === 3 ? "page" : undefined}
            className={cn(
              ITEM_BASE_CLASS,
              publicActiveIndex === 3
                ? "text-accent font-semibold"
                : "text-muted hover:text-foreground",
            )}
          >
            <LogIn className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
            <span>Masuk</span>
          </Link>

          <Link
            href={registerHref}
            onClick={() => {
              if (pathname !== "/register") {
                setPending({ fromPath: pathname, slot: 4 });
              }
            }}
            aria-current={publicActiveIndex === 4 ? "page" : undefined}
            className={cn(
              ITEM_BASE_CLASS,
              publicActiveIndex === 4
                ? "text-accent font-semibold"
                : "text-accent/90 font-semibold hover:text-accent",
            )}
          >
            <UserPlus className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
            <span>Daftar</span>
          </Link>
        </div>
      </nav>
    );
  }

  const { activeWorkspace, isOnWorkspaceSlot, switcherHref, connectHref } =
    resolveMobileNavTargets({
      pathname,
      search: currentSearch,
      memory: navMemory,
    });

  const slotOneAriaLabel = isOnWorkspaceSlot
    ? activeWorkspace === "designkit"
      ? "DesignKit aktif, ketuk untuk pindah ke VibeKit"
      : "VibeKit aktif, ketuk untuk pindah ke DesignKit"
    : activeWorkspace === "designkit"
      ? "Buka DesignKit"
      : "Buka VibeKit";

  const routeActiveIndex: NavSlotIndex | null =
    pathname === "/app"
      ? 0
      : pathname.startsWith("/app/p/") ||
          pathname === "/designkit" ||
          pathname.startsWith("/designkit/p/")
        ? 1
        : pathname === "/app/connect" || pathname === "/designkit/connect"
          ? 3
          : pathname === "/app/settings"
            ? 4
            : null;

  const activeIndex: NavSlotIndex | null =
    (pending && pending.fromPath === pathname ? pending.slot : null) ??
    routeActiveIndex;

  return (
    <>
      {searchSyncNode}
      <nav
        aria-label="Navigasi utama mobile"
        className="fixed inset-x-0 bottom-0 z-40 transform-gpu md:hidden border-t border-border bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
      >
      <div className="relative mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1.5">
        {renderActivePill(activeIndex)}

        <Link
          href="/app"
          onClick={() => setPending({ fromPath: pathname, slot: 0 })}
          aria-current={activeIndex === 0 ? "page" : undefined}
          className={cn(
            ITEM_BASE_CLASS,
            activeIndex === 0
              ? "text-accent font-semibold"
              : "text-muted hover:text-foreground",
          )}
        >
          <FolderKanban
            className="h-[19px] w-[19px] shrink-0"
            aria-hidden="true"
          />
          <span>Ide</span>
        </Link>

        <Link
          href={switcherHref}
          onClick={() => {
            const targetPath = switcherHref.split("#")[0] ?? switcherHref;
            const currentFull = currentSearch ? `${pathname}${currentSearch}` : pathname;
            if (targetPath !== pathname && targetPath !== currentFull) {
              setPending({ fromPath: pathname, slot: 1 });
            }
          }}
          aria-current={activeIndex === 1 ? "page" : undefined}
          aria-label={slotOneAriaLabel}
          className={cn(
            ITEM_BASE_CLASS,
            activeIndex === 1
              ? "text-accent font-semibold"
              : "text-muted hover:text-foreground",
          )}
        >
          {activeWorkspace === "designkit" ? (
            <>
              <Palette
                className="h-[19px] w-[19px] shrink-0"
                aria-hidden="true"
              />
              <span>DesignKit</span>
            </>
          ) : (
            <>
              <Layers
                className="h-[19px] w-[19px] shrink-0"
                aria-hidden="true"
              />
              <span>VibeKit</span>
            </>
          )}
        </Link>

        {centerLogoThemeButton}

        <Link
          href={connectHref}
          onClick={() => setPending({ fromPath: pathname, slot: 3 })}
          aria-current={activeIndex === 3 ? "page" : undefined}
          className={cn(
            ITEM_BASE_CLASS,
            activeIndex === 3
              ? "text-accent font-semibold"
              : "text-muted hover:text-foreground",
          )}
        >
          <Plug className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />
          <span>Koneksi</span>
        </Link>

        <Link
          href="/app/settings"
          onClick={() => setPending({ fromPath: pathname, slot: 4 })}
          aria-current={activeIndex === 4 ? "page" : undefined}
          className={cn(
            ITEM_BASE_CLASS,
            activeIndex === 4
              ? "text-accent font-semibold"
              : "text-muted hover:text-foreground",
          )}
        >
          <Settings
            className="h-[19px] w-[19px] shrink-0"
            aria-hidden="true"
          />
          <span>Pengaturan</span>
        </Link>
      </div>
    </nav>
    </>
  );
}
