export interface LinkClickTrackingInput {
  href: string | null;
  currentUrl: string;
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  target: string | null;
  hasDownload: boolean;
}

export type NavigationEvent =
  | { type: "start"; href?: string }
  | { type: "stop" };

type NavigationListener = (event: NavigationEvent) => void;

const listeners = new Set<NavigationListener>();

/**
 * Determines whether clicking an anchor should trigger the global page navigation loader.
 */
export function shouldTrackLinkClick(input: LinkClickTrackingInput): boolean {
  if (
    input.defaultPrevented ||
    input.button !== 0 ||
    input.metaKey ||
    input.ctrlKey ||
    input.shiftKey ||
    input.altKey ||
    input.hasDownload
  ) {
    return false;
  }

  if (input.target && input.target.trim() !== "" && input.target !== "_self") {
    return false;
  }

  const trimmedHref = input.href?.trim() ?? "";
  if (!trimmedHref || trimmedHref.startsWith("#")) {
    return false;
  }

  try {
    const current = new URL(input.currentUrl);
    const next = new URL(trimmedHref, current);

    if (next.protocol !== "http:" && next.protocol !== "https:") {
      return false;
    }

    if (next.origin !== current.origin) {
      return false;
    }

    if (next.pathname.startsWith("/api/")) {
      return false;
    }

    if (next.pathname === current.pathname && next.search === current.search) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Maps a VibeKit or DesignKit route path to a contextual Indonesian loading label.
 */
export function getNavigationLabel(href?: string | null): string {
  const raw = href?.trim() ?? "";
  if (!raw) {
    return "Memuat halaman...";
  }

  let pathname = raw;
  try {
    pathname = new URL(raw, "https://vibekit.local").pathname;
  } catch {
    pathname = raw.split(/[?#]/)[0] ?? "";
  }

  if (pathname.startsWith("/designkit/p/")) {
    return "Menyiapkan kanvas DesignKit...";
  }
  if (pathname.startsWith("/designkit/connect")) {
    return "Membuka koneksi DesignKit...";
  }
  if (pathname.startsWith("/designkit")) {
    return "Membuka proyek DesignKit...";
  }

  if (pathname.startsWith("/app/p/")) {
    if (pathname.endsWith("/questions")) {
      return "Membuka pertanyaan klarifikasi...";
    }
    if (pathname.endsWith("/map")) {
      return "Membuka peta fitur...";
    }
    if (pathname.endsWith("/prd")) {
      return "Membuka dokumen PRD...";
    }
    if (pathname.endsWith("/tasks")) {
      return "Membuka papan Kanban...";
    }
    return "Membuka ruang kerja proyek...";
  }

  if (pathname.startsWith("/app/connect")) {
    return "Membuka koneksi agent...";
  }
  if (pathname.startsWith("/app/settings")) {
    return "Membuka pengaturan akun...";
  }
  if (pathname.startsWith("/app")) {
    return "Membuka dashboard VibeKit...";
  }
  if (pathname.startsWith("/login")) {
    return "Membuka halaman masuk...";
  }
  if (pathname.startsWith("/register")) {
    return "Membuka halaman daftar...";
  }
  if (pathname.startsWith("/oauth/authorize")) {
    return "Membuka otorisasi akses...";
  }

  return "Memuat halaman...";
}

/**
 * Triggers the global page transition loading indicator for programmatic navigations.
 */
export function startNavigation(href?: string): void {
  for (const listener of listeners) {
    listener({ type: "start", href });
  }
}

/**
 * Stops the global page transition loading indicator early if navigation is aborted.
 */
export function stopNavigation(): void {
  for (const listener of listeners) {
    listener({ type: "stop" });
  }
}

/**
 * Subscribes to global programmatic navigation progress events.
 */
export function subscribeNavigation(listener: NavigationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
