
import { supabase } from "./supabaseClient";
import { cachedQuery } from "./queryCache";
import { ensureDevotionalCacheFresh } from "./devotionalCacheVersion";

const DEVOTIONAL_SELECT = `
  id,
  title,
  category,
  flyer_url,
  created_at,
  updated_at,
  episode_number,
  content,
  audio_url,
  excerpt
`;

const CACHE_TTL = Infinity;
const TODAY_CACHE_TTL = Infinity;

async function cachedDevotionalRead(key, fetcher, ttl = CACHE_TTL) {
  await ensureDevotionalCacheFresh();

  return cachedQuery(
    key,
    async () => {
      const { data, error } = await fetcher();

      if (error) throw error;

      return data;
    },
    { ttl, persist: true }
  );
}

function getGhanaDateParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Accra",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(date);
  const values = {};

  parts.forEach(({ type, value }) => {
    if (type !== "literal") {
      values[type] = value;
    }
  });

  return {
    year: values.year,
    month: values.month,
    day: values.day,
  };
}

/**
 * Convert a devotional title into a URL-safe slug.
 *
 * Example:
 * EPISODE 1416 - The Strength of God
 *
 * Result:
 * episode-1416-the-strength-of-god
 */
export function createDevotionalSlug(devotional) {
  if (
    devotional?.episode_number === null ||
    devotional?.episode_number === undefined
  ) {
    return "";
  }

  const episodeNumber = String(devotional.episode_number);
  const title = String(devotional.title || "");

  const escapedEpisode = episodeNumber.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  const titleWithoutEpisode = title.replace(
    new RegExp(
      `^\\s*(?:episode\\s*)?${escapedEpisode}\\b[\\s:|–—.-]*`,
      "i"
    ),
    ""
  );

  const titleSlug = titleWithoutEpisode
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `episode-${episodeNumber}-${titleSlug || "devotional"}`;
}

/**
 * Return the canonical URL path for a devotional.
 */
export function getDevotionalPath(devotional) {
  const slug = createDevotionalSlug(devotional);

  return slug ? `/devotional/${slug}` : "/devotional";
}

/**
 * Extract the episode number from a devotional slug.
 *
 * Example:
 * episode-1416-the-strength-of-god
 *
 * Returns:
 * 1416
 */
export function getEpisodeNumberFromSlug(slug) {
  const match = String(slug || "").match(/^episode-(\d+)(?:-|$)/i);

  return match ? Number(match[1]) : null;
}

/**
 * Get today's devotional.
 */
export async function getTodaysDevotional() {
  try {
    const { year, month, day } = getGhanaDateParts();
    const dateKey = `${year}-${month}-${day}`;

    const startOfDay = `${dateKey}T00:00:00+00:00`;

    const tomorrow = new Date(
      Date.UTC(
        Number(year),
        Number(month) - 1,
        Number(day) + 1
      )
    );

    const endOfDay = tomorrow.toISOString();

    return await cachedDevotionalRead(
      `devotionals:date:${dateKey}`,
      () =>
        supabase
          .from("devotionals")
          .select(DEVOTIONAL_SELECT)
          .gte("created_at", startOfDay)
          .lt("created_at", endOfDay)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      TODAY_CACHE_TTL
    );
  } catch (error) {
    console.error("getTodaysDevotional failed:", error);
    throw error;
  }
}

/**
 * Get a devotional by date.
 */
export async function getDevotionalByDate(dateString) {
  try {
    const startOfDay = `${dateString}T00:00:00+00:00`;
    const [year, month, day] = dateString.split("-");

    const nextDay = new Date(
      Date.UTC(
        Number(year),
        Number(month) - 1,
        Number(day) + 1
      )
    );

    const endOfDay = nextDay.toISOString();

    return await cachedDevotionalRead(
      `devotionals:date:${dateString}`,
      () =>
        supabase
          .from("devotionals")
          .select(DEVOTIONAL_SELECT)
          .gte("created_at", startOfDay)
          .lt("created_at", endOfDay)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
    );
  } catch (error) {
    console.error("getDevotionalByDate failed:", error);
    throw error;
  }
}

/**
 * Get recent devotionals.
 */
export async function getRecentDevotionals(limit = 12) {
  try {
    const safeLimit = Math.max(1, Number(limit) || 12);

    const data = await cachedDevotionalRead(
      `devotionals:recent:${safeLimit}`,
      () =>
        supabase
          .from("devotionals")
          .select(DEVOTIONAL_SELECT)
          .order("created_at", { ascending: false })
          .limit(safeLimit)
    );

    return data ?? [];
  } catch (error) {
    console.error("getRecentDevotionals failed:", error);
    throw error;
  }
}

/**
 * Get devotionals belonging to a category.
 */
export async function getDevotionalsByCategory(category, limit = 12) {
  try {
    const safeCategory = String(category ?? "").trim();
    const safeLimit = Math.max(1, Number(limit) || 12);

    const data = await cachedDevotionalRead(
      `devotionals:category:${JSON.stringify([
        safeCategory,
        safeLimit,
      ])}`,
      () =>
        supabase
          .from("devotionals")
          .select(DEVOTIONAL_SELECT)
          .eq("category", safeCategory)
          .order("created_at", { ascending: false })
          .limit(safeLimit)
    );

    return data ?? [];
  } catch (error) {
    console.error("getDevotionalsByCategory failed:", error);
    throw error;
  }
}

/**
 * Get one devotional by its existing database ID.
 * Retained to support old ID-based links.
 */
export async function getDevotionalById(id) {
  try {
    return await cachedDevotionalRead(
      `devotionals:id:${id}`,
      () =>
        supabase
          .from("devotionals")
          .select(DEVOTIONAL_SELECT)
          .eq("id", id)
          .maybeSingle()
    );
  } catch (error) {
    console.error("getDevotionalById failed:", error);
    throw error;
  }
}

/**
 * Get one devotional using its episode number.
 */
export async function getDevotionalByEpisodeNumber(episodeNumber) {
  try {
    const episode = Number(episodeNumber);

    if (!Number.isInteger(episode) || episode <= 0) {
      return null;
    }

    return await cachedDevotionalRead(
      `devotionals:episode:${episode}`,
      () =>
        supabase
          .from("devotionals")
          .select(DEVOTIONAL_SELECT)
          .eq("episode_number", episode)
          .maybeSingle()
    );
  } catch (error) {
    console.error("getDevotionalByEpisodeNumber failed:", error);
    throw error;
  }
}

/**
 * Get a devotional from its title-based URL slug.
 * The episode number identifies the database record.
 */
export async function getDevotionalBySlug(slug) {
  const episodeNumber = getEpisodeNumberFromSlug(slug);

  if (!episodeNumber) {
    return null;
  }

  return getDevotionalByEpisodeNumber(episodeNumber);
}

/**
 * Get the devotional published immediately before this one.
 */
export async function getPreviousDevotional(createdAt) {
  try {
    return await cachedDevotionalRead(
      `devotionals:previous:${createdAt}`,
      () =>
        supabase
          .from("devotionals")
          .select("id, title, created_at, episode_number")
          .lt("created_at", createdAt)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
    );
  } catch (error) {
    console.error("getPreviousDevotional failed:", error);
    throw error;
  }
}

/**
 * Get the devotional published immediately after this one.
 */
export async function getNextDevotional(createdAt) {
  try {
    return await cachedDevotionalRead(
      `devotionals:next:${createdAt}`,
      () =>
        supabase
          .from("devotionals")
          .select("id, title, created_at, episode_number")
          .gt("created_at", createdAt)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle()
    );
  } catch (error) {
    console.error("getNextDevotional failed:", error);
    throw error;
  }
}

/**
 * Get devotionals for the Previous Devotional library.
 */
export async function getDevotionals({
  page = 1,
  pageSize = 10,
  search = "",
  category = "all",
  dateFrom = "",
  dateTo = "",
  episodeFrom = "",
  episodeTo = "",
} = {}) {
  try {
    const safePage = Math.max(1, Number(page) || 1);

    const safePageSize = Math.min(
      100,
      Math.max(1, Number(pageSize) || 10)
    );

    const searchTerm = String(search || "").trim();
    const safeCategory = String(category || "all").trim();

    const cacheKey = `devotionals:library:${JSON.stringify({
      page: safePage,
      pageSize: safePageSize,
      search: searchTerm,
      category: safeCategory,
      dateFrom,
      dateTo,
      episodeFrom,
      episodeTo,
    })}`;

    await ensureDevotionalCacheFresh();

    return await cachedQuery(
      cacheKey,
      async () => {
        const from = (safePage - 1) * safePageSize;
        const to = from + safePageSize - 1;

        let query = supabase
          .from("devotionals")
          .select(
            `
              id,
              title,
              category,
              flyer_url,
              created_at,
              episode_number,
              excerpt
            `,
            { count: "exact" }
          );

        if (searchTerm) {
          query = query.ilike("title", `%${searchTerm}%`);
        }

        if (safeCategory && safeCategory !== "all") {
          query = query.ilike(
            "category",
            `%${safeCategory}%`
          );
        }

        if (dateFrom) {
          query = query.gte(
            "created_at",
            `${dateFrom}T00:00:00+00:00`
          );
        }

        if (dateTo) {
          const nextDay = new Date(`${dateTo}T00:00:00+00:00`);
          nextDay.setUTCDate(nextDay.getUTCDate() + 1);

          query = query.lt(
            "created_at",
            nextDay.toISOString()
          );
        }

        if (episodeFrom !== "" && episodeFrom != null) {
          const episodeStart = Number(episodeFrom);

          if (Number.isFinite(episodeStart)) {
            query = query.gte("episode_number", episodeStart);
          }
        }

        if (episodeTo !== "" && episodeTo != null) {
          const episodeEnd = Number(episodeTo);

          if (Number.isFinite(episodeEnd)) {
            query = query.lte("episode_number", episodeEnd);
          }
        }

        query = query
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, to);

        const { data, error, count } = await query;

        if (error) throw error;

        return {
          data: data ?? [],
          count: count ?? 0,
        };
      },
      { ttl: CACHE_TTL, persist: true }
    );
  } catch (error) {
    console.error("getDevotionals failed:", error);
    throw error;
  }
}
