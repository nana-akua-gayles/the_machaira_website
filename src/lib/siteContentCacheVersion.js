
import { supabase } from "./supabaseClient";
import { invalidateCachePrefix } from "./queryCache";

const VERSION_KEY = "machaira-site-content-version";
const CHECK_INTERVAL = 60 * 1000;
const RETRY_INTERVAL = 15 * 1000;

let nextCheckAt = 0;
let pendingCheck = null;
let tabVersion = null;
let listenerAttached = false;
let versionChangeToken = 0;

async function clearSiteContentCache() {
  await invalidateCachePrefix("site-content:");
}

function attachStorageListener() {
  if (listenerAttached || typeof window === "undefined") return;

  window.addEventListener("storage", (event) => {
    if (event.key !== VERSION_KEY) return;

    // Prevent an older version check from overwriting this update.
    versionChangeToken++;
    tabVersion = event.newValue;

    void clearSiteContentCache();
  });

  listenerAttached = true;
}

export async function ensureSiteContentCacheFresh() {
  if (pendingCheck) return pendingCheck;
  if (Date.now() < nextCheckAt) return;

  attachStorageListener();

  const checkToken = versionChangeToken;

  const check = (async () => {
    try {
      const { data, error } = await supabase
        .from("site_content_version")
        .select("version")
        .eq("id", 1)
        .single();

      if (error) throw error;

      // Another tab may have reported a newer version.
      if (checkToken !== versionChangeToken) return;

      const currentVersion = String(data.version);
      let savedVersion = null;

      try {
        savedVersion = localStorage.getItem(VERSION_KEY);
      } catch {
        // Continue without persistent version storage.
      }

      const previousVersion = tabVersion ?? savedVersion;

      if (previousVersion !== currentVersion) {
        await clearSiteContentCache();

        // Check again in case another tab reported an update.
        if (checkToken !== versionChangeToken) return;

        tabVersion = currentVersion;

        try {
          localStorage.setItem(VERSION_KEY, currentVersion);
        } catch {
          // Cache has already been cleared.
        }
      } else {
        tabVersion = currentVersion;
      }

      nextCheckAt = Date.now() + CHECK_INTERVAL;
    } catch (error) {
      console.error("Could not verify site content version:", error);
      nextCheckAt = Date.now() + RETRY_INTERVAL;
    }
  })();

  pendingCheck = check;

  try {
    return await check;
  } finally {
    if (pendingCheck === check) {
      pendingCheck = null;
    }
  }
}
