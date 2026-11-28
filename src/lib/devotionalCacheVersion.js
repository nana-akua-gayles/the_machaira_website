
import { supabase } from "./supabaseClient";
import { invalidateCachePrefix } from "./queryCache";

const VERSION_STORAGE_KEY = "machaira-devotional-content-version";
const VERSION_CHECK_INTERVAL = 60 * 1000;
const RETRY_INTERVAL = 15 * 1000;

let nextCheckAt = 0;
let pendingVersionCheck = null;
let tabVersion = null;
let storageListenerAttached = false;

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

  pendingVersionCheck = (async () => {
    try {
      const { data, error } = await supabase
        .from("devotional_content_version")
        .select("version")
        .eq("id", 1)
        .single();

      if (error) throw error;

      const currentVersion = String(data.version);

      let savedVersion = null;

      try {
        savedVersion = localStorage.getItem(
          VERSION_STORAGE_KEY
        );
      } catch {
        // Continue using the in-memory version if storage is unavailable.
      }

      const previousVersion = tabVersion ?? savedVersion;

      if (previousVersion !== currentVersion) {
        await clearDevotionalCaches();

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

      // Keep existing cached content and retry after a short delay.
      nextCheckAt = Date.now() + RETRY_INTERVAL;
    } finally {
      pendingVersionCheck = null;
    }
  })();

  return pendingVersionCheck;
}
