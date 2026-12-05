/** Active-tab helpers for the popup. */

export interface ActiveSite {
  /** Hostname of the active tab (empty when unavailable / non-http). */
  host: string;
  /** Full URL when available. */
  url: string;
  /** Title for display. */
  title: string;
}

function hostnameFromUrl(url: string | undefined): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.hostname.toLowerCase();
  } catch {
    return "";
  }
}

export async function getActiveSite(): Promise<ActiveSite> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? "";
  return {
    host: hostnameFromUrl(url),
    url,
    title: tab?.title ?? "",
  };
}
