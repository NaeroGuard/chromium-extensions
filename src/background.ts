/**
 * NaeroGuard Chromium MV3 service worker.
 *
 * Static block/allow rules ship as a declarativeNetRequest ruleset
 * (`rules/dnr_rules.json`). Quick-whitelist entries live in chrome.storage.sync
 * and are mirrored into dynamic allow rules whenever storage changes.
 *
 * When the NaeroGuard desktop app is running, the whitelist is also
 * synchronized over native messaging (`com.naeroguard.bridge`).
 */

import { bridgeGetWhitelist, bridgeSetWhitelist } from "./lib/bridge";
import { getWhitelist, setWhitelist, syncWhitelistRules, WHITELIST_KEY } from "./lib/dnr";

async function pullFromApp(): Promise<void> {
  const remote = await bridgeGetWhitelist();
  if (!remote) return;
  const local = await getWhitelist();
  const merged = [...new Set([...local, ...remote.map((d) => d.toLowerCase())])].sort();
  if (merged.join("\n") !== local.join("\n")) {
    await setWhitelist(merged);
  }
}

async function pushToApp(): Promise<void> {
  const local = await getWhitelist();
  await bridgeSetWhitelist(local);
}

async function bootstrap(): Promise<void> {
  try {
    await pullFromApp();
    await syncWhitelistRules();
  } catch (err) {
    console.error("[naeroguard] whitelist sync failed", err);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void bootstrap();
});

chrome.runtime.onStartup.addListener(() => {
  void bootstrap();
});

// Keep dynamic rules in lockstep with storage (popup writes storage only).
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes[WHITELIST_KEY]) {
    void syncWhitelistRules();
    // Push local edits up to the desktop app (best-effort).
    void pushToApp();
  }
});

// Initial run when the SW is first spun up.
void bootstrap();
