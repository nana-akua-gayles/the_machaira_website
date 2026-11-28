
import { supabase } from "./supabaseClient";
import { invalidateCache } from "./queryCache";

const VERSION_KEY = "machaira-hero-slides-version";
const CHECK_INTERVAL = 60 * 1000;
const RETRY_INTERVAL = 15 * 1000;
const CACHE_KEY = "home:hero-slides";

let nextCheckAt = 0;
let pendingCheck = null;
let tabVersion = null;
let listenerAttached = false;

async function clearHeroSlidesCache() {
  await invalidateCache(CACHE_KEY);
}

function attachStorageListener() {
  if (listenerAttached || typeof window === "undefined") return;

  window.addEventListener("storage", (event) => {
    if (event.key !== VERSION_KEY) return;

    tabVersion = event.newValue;
    void clearHeroSlidesCache();
  });

  listenerAttached = true;
}

export async function ensureHeroSlidesCacheFresh() {
  if (pendingCheck) return pendingCheck;
  if (Date.now() < nextCheckAt) return;

  attachStorageListener();

  pendingCheck = (async () => {
    try {
      const { data, error } = await supabase
        .from("hero_slides_content_version")
        .select("version")
        .eq("id", 1)
        .single();

      if (error) throw error;

      const currentVersion = String(data.version);
      let savedVersion = null;

      try {
        savedVersion = localStorage.getItem(VERSION_KEY);
      } catch {
        // Continue without persistent version storage.
      }

      const previousVersion = tabVersion ?? savedVersion;

      if (previousVersion !== currentVersion) {
        await clearHeroSlidesCache();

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
      console.error("Could not verify hero slides version:", error);
      nextCheckAt = Date.now() + RETRY_INTERVAL;
    } finally {
      pendingCheck = null;
    }
  })();

  return pendingCheck;
}
