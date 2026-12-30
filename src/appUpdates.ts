const RECHECK_INTERVAL_MS = 5 * 60 * 1000;
const RELOAD_MARKER_PREFIX = "wildrush.app-update-reload:";
let checkInFlight = false;
let matchInProgress = false;
let pendingVersion: string | null = null;
let pendingReloadTimer = 0;
let notice: HTMLDivElement | null = null;

interface VersionResponse {
  version?: unknown;
}

function readReloadMarker(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeReloadMarker(key: string): void {
  try {
    sessionStorage.setItem(key, "1");
  } catch {
    // If session storage is unavailable, the cache-busting URL still helps.
  }
}

function clearReloadMarker(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Ignore storage restrictions; update checks should remain best-effort.
  }
}

function cacheBustingUrl(version: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set("app-version", version);
  return url.toString();
}

function showUpdateNotice(version: string): void {
  if (notice?.dataset.version === version) return;
  notice?.remove();

  const container = document.createElement("div");
  container.dataset.version = version;
  container.setAttribute("role", "status");
  container.className = "fixed inset-x-3 top-3 z-[200] mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-yellow-200/40 bg-[#1a0d2e] px-4 py-3 text-sm text-white shadow-2xl";

  const message = document.createElement("span");
  message.textContent = "A game update is ready.";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "rounded-xl bg-yellow-300 px-3 py-2 font-black text-[#1a0d2e] hover:bg-yellow-200";
  button.textContent = "Refresh now";
  button.addEventListener("click", () => {
    const url = new URL(cacheBustingUrl(version));
    url.searchParams.set("update-retry", String(Date.now()));
    window.location.replace(url.toString());
  });

  container.append(message, button);
  document.body.append(container);
  notice = container;
}

function reloadForVersion(version: string): void {
  const marker = `${RELOAD_MARKER_PREFIX}${version}`;
  if (readReloadMarker(marker)) {
    showUpdateNotice(version);
    return;
  }
  writeReloadMarker(marker);
  window.location.replace(cacheBustingUrl(version));
}

export function setMatchInProgress(inProgress: boolean): void {
  matchInProgress = inProgress;
  if (pendingReloadTimer) {
    window.clearTimeout(pendingReloadTimer);
    pendingReloadTimer = 0;
  }
  if (inProgress || !pendingVersion) return;

  const version = pendingVersion;
  pendingReloadTimer = window.setTimeout(() => {
    pendingReloadTimer = 0;
    if (!matchInProgress && pendingVersion === version) reloadForVersion(version);
  }, 4000);
}

async function checkForUpdate(reloadImmediately = false): Promise<void> {
  if (!import.meta.env.PROD || checkInFlight || document.visibilityState === "hidden") return;
  checkInFlight = true;

  try {
    const versionUrl = new URL("version.json", document.baseURI);
    versionUrl.searchParams.set("check", String(Date.now()));
    const response = await fetch(versionUrl, { cache: "no-store" });
    if (!response.ok) return;

    const payload = (await response.json()) as VersionResponse;
    if (typeof payload.version !== "string" || payload.version === __APP_VERSION__) {
      if (typeof payload.version === "string") {
        clearReloadMarker(`${RELOAD_MARKER_PREFIX}${payload.version}`);
        pendingVersion = null;
        notice?.remove();
        notice = null;
      }
      return;
    }

    if (!reloadImmediately && matchInProgress) {
      pendingVersion = payload.version;
      return;
    }

    pendingVersion = payload.version;
    reloadForVersion(payload.version);
  } catch {
    // Offline, blocked requests, and temporary CDN errors should not interrupt play.
  } finally {
    checkInFlight = false;
  }
}

export function startAppUpdateChecks(): void {
  if (!import.meta.env.PROD) return;

  void checkForUpdate(true);
  window.setInterval(() => void checkForUpdate(), RECHECK_INTERVAL_MS);
  window.addEventListener("focus", () => void checkForUpdate());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void checkForUpdate();
  });
}
