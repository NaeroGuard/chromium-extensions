/** Shared DNR / whitelist types and storage helpers (Chromium). */

export interface DnrCondition {
  requestDomains?: string[];
  urlFilter?: string;
  resourceTypes?: string[];
  initiatorDomains?: string[];
  domainType?: "third_party" | "first_party";
}

export interface DnrRule {
  id: number;
  priority: number;
  action: { type: "allow" | "block" | "blockRequests" | "upgradeScheme" | "modifyHeaders" };
  condition: DnrCondition;
}

/** storage.sync key for the quick-whitelist (array of hostnames). */
export const WHITELIST_KEY = "whitelist";

/**
 * Dynamic-rule ID floor for user whitelist entries. Static ruleset IDs live
 * in their own space; dynamic + session share one space starting here so
 * future dynamic rules never collide with whitelist IDs.
 */
export const WHITELIST_RULE_ID_BASE = 1_000_000;

/** Allow priority — must beat static block (1) and list allow (2). */
export const WHITELIST_PRIORITY = 100;

export async function getWhitelist(): Promise<string[]> {
  const stored = await chrome.storage.sync.get(WHITELIST_KEY);
  const value = stored[WHITELIST_KEY];
  return Array.isArray(value) ? (value as string[]) : [];
}

export async function setWhitelist(domains: string[]): Promise<void> {
  const unique = [...new Set(domains.map((d) => d.toLowerCase()).filter(Boolean))];
  await chrome.storage.sync.set({ [WHITELIST_KEY]: unique });
}

export function isWhitelisted(whitelist: string[], host: string): boolean {
  const h = host.toLowerCase();
  return whitelist.some((entry) => h === entry || h.endsWith(`.${entry}`));
}

/** Rebuild dynamic allow-rules from the whitelist (source of truth = storage.sync). */
export async function syncWhitelistRules(): Promise<void> {
  const whitelist = await getWhitelist();
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);

  const addRules: chrome.declarativeNetRequest.Rule[] = whitelist.map((domain, index) => ({
    id: WHITELIST_RULE_ID_BASE + index,
    priority: WHITELIST_PRIORITY,
    action: { type: "allow" as const },
    condition: {
      requestDomains: [domain],
    },
  }));

  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
}

export async function setSiteWhitelisted(host: string, allowed: boolean): Promise<void> {
  const current = await getWhitelist();
  const h = host.toLowerCase();
  const next = allowed ? [...new Set([...current, h])] : current.filter((d) => d !== h);
  await setWhitelist(next);
  await syncWhitelistRules();
}
