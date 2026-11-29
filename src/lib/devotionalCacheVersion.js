
import { supabase } from "./supabaseClient";
import { invalidateCachePrefix } from "./queryCache";

const VERSION_STORAGE_KEY = "machaira-devotional-content-version";
const VERSION_CHECK_INTERVAL = 60 * 1000;
const RETRY_INTERVAL = 15 * 1000;

let nextCheckAt = 0;
let pendingVersionCheck = null;
let tabVersion = null;
let storageListenerAttached = false;
let versionChangeToken = 0;

async function clearDevotionalCaches() {
  await invalidateCachePrefix("devotionals:");
  await invalidateCachePrefix("search:devotionals:");
}

function attachStorageListener() {
  if (
    storageListenerAttached ||
    typeof window === "undefined"
  ) {
    return;
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== VERSION_STORAGE_KEY) return;

    versionChangeToken++;
    tabVersion = event.newValue;

    void clearDevotionalCaches();
  });

  storageListenerAttached = true;
}

export async function ensureDevotionalCacheFresh() {
  if (pendingVersionCheck) {
    return pendingVersionCheck;
  }

  if (Date.now() < nextCheckAt) {
    return;
  }

  attachStorageListener();

  const checkToken = versionChangeToken;

  const check = (async () => {
    try {
      const { data, error } = await supabase
        .from("devotional_content_version")
        .select("version")
        .eq("id", 1)
        .single();

      if (error) throw error;

      // Ignore an outdated response if another tab changed the version.
      if (checkToken !== versionChangeToken) return;

      const currentVersion = String(data.version);

      let savedVersion = null;

      try {
        savedVersion = localStorage.getItem(
          VERSION_STORAGE_KEY
        );
      } catch {
        // Continue without persistent version storage.
      }

      const previousVersion = tabVersion ?? savedVersion;

      if (previousVersion !== currentVersion) {
        await clearDevotionalCaches();

        // Don't overwrite a newer version received during invalidation.
        if (checkToken !== versionChangeToken) return;

        tabVersion = currentVersion;

        try {
          localStorage.setItem(
            VERSION_STORAGE_KEY,
            currentVersion
          );
        } catch {
          // Cache invalidation has already happened.
        }
      } else {
        tabVersion = currentVersion;
      }

      nextCheckAt = Date.now() + VERSION_CHECK_INTERVAL;
    } catch (error) {
      console.error(
        "Could not verify devotional cache version:",
        error
      );

      nextCheckAt = Date.now() + RETRY_INTERVAL;
    }
  })();

  pendingVersionCheck = check;

  try {
    return await check;
  } finally {
    if (pendingVersionCheck === check) {
      pendingVersionCheck = null;
    }
  }
}
