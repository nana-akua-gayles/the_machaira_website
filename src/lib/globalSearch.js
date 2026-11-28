
import { supabase } from "../lib/supabaseClient";
import { cachedQuery } from "../lib/queryCache";
import { ensureDevotionalCacheFresh } from "../lib/devotionalCacheVersion";
import { ensureSiteContentCacheFresh } from "../lib/siteContentCacheVersion";

const PAGE_SIZE = 30;
const SEARCH_CACHE_TTL = 5 * 60 * 1000;

function cleanSearchTerm(value) {
  return value
    .trim()
    .replace(/[%_\\]/g, "\\$&")
    .replace(/\s+/g, " ");
}

export async function searchAllContent(searchText, page = 0) {
  const term = cleanSearchTerm(searchText ?? "");

  if (term.length < 2) {
    return {
      devotionals: [],
      articles: [],
      featuredArticles: [],
      forumPosts: [],
      hasMore: false,
    };
  }

  const safePage = Math.max(0, Math.floor(Number(page) || 0));

  const from = safePage * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const cacheKey = `search:devotionals:${JSON.stringify({
    term: term.toLowerCase(),
    page: safePage,
  })}`;

  // Verify both devotional and general site content versions.
  await Promise.all([
    ensureDevotionalCacheFresh(),
    ensureSiteContentCacheFresh(),
  ]);

  return cachedQuery(
    cacheKey,
    async () => {
      const { data, error, count } = await supabase
        .from("devotionals")
        .select(
          "id, title, category, excerpt, created_at, flyer_url",
          { count: "exact" }
        )
        .ilike("title", `%${term}%`)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        console.error("Devotional search failed:", error);
        throw error;
      }

      const devotionals = data ?? [];

      return {
        devotionals,
        articles: [],
        featuredArticles: [],
        forumPosts: [],
        hasMore: from + devotionals.length < (count ?? 0),
      };
    },
    {
      ttl: SEARCH_CACHE_TTL,
      persist: true,
    }
  );
}
