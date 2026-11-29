
import { supabase } from "./supabaseClient";
import { getAnalyticsVisitorId } from "./analytics";

export const STREAK_EVENT = "machaira:streak-updated";
export const MONTHLY_ACTIVITY_EVENT = "machaira:monthly-activity-updated";

const MAX_DAYS = 90;
const storageKey = (userId) => `machaira:read-days:${userId}`;

export function getGhanaDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Accra",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export function isTodaysDevotional(publishedAt) {
  if (!publishedAt) return false;

  return String(publishedAt).slice(0, 10) === getGhanaDateString();
}

export function getReadDays(userId) {
  if (!userId) return [];

  try {
    const parsed = JSON.parse(
      localStorage.getItem(storageKey(userId)) || "[]"
    );

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveReadDay(userId, dateStr) {
  try {
    const days = getReadDays(userId);

    if (days.includes(dateStr)) return;

    const updated = [...days, dateStr].sort().slice(-MAX_DAYS);

    localStorage.setItem(storageKey(userId), JSON.stringify(updated));
  } catch (error) {
    console.warn("[streak] local history could not be saved:", error);
  }
}


async function recordGuestDevotionalRead(episodeNumber) {
  const visitorId = getAnalyticsVisitorId();

  if (!visitorId) {
    console.error("[guest reading] visitor ID unavailable");
    return null;
  }

  const devotionalDate = getGhanaDateString();

  try {
    const { error } = await supabase
      .from("devotional_guest_reads")
      .insert({
        visitor_id: visitorId,
        devotional_date: devotionalDate,
        episode_number: episodeNumber,
      });

    // A duplicate means this browser has already been counted today.
    if (error?.code === "23505") {
      console.log("[guest reading] already recorded for today");

      return {
        guest: true,
        alreadyRecorded: true,
        devotionalDate,
        episodeNumber,
      };
    }

    if (error) throw error;

    console.log("[guest reading] recorded successfully");

    return {
      guest: true,
      devotionalDate,
      episodeNumber,
    };
  } catch (error) {
    console.error("[guest reading] recording failed:", error);
    return null;
  }
}


export async function recordDevotionalActivity(publishedAt, episodeNumber) {
  if (!isTodaysDevotional(publishedAt)) {
    console.log("[devotional activity] skipped: not today's devotional");
    return null;
  }

  const normalizedEpisodeNumber = Number(episodeNumber);

  if (
    !Number.isInteger(normalizedEpisodeNumber) ||
    normalizedEpisodeNumber <= 0
  ) {
    console.error("[devotional activity] invalid episode number");
    return null;
  }

 let user = null;

try {
  const {
    data: { session },
    error: authError,
  } = await supabase.auth.getSession();

  if (authError) throw authError;

  user = session?.user ?? null;
} catch (error) {
  console.error("[devotional activity] authentication check failed:", error);
  return null;
}

  // Guests are tracked separately and never affect registered-user streaks.
  if (!user) {
    return recordGuestDevotionalRead(normalizedEpisodeNumber);
  }

  let monthlyData = null;
  let streakData = null;
  let monthlyError = null;
  let streakError = null;

  // Record monthly challenge activity independently.
  try {
    const { data, error } = await supabase.rpc(
      "record_devotional_reading_day",
      {
        p_episode_number: normalizedEpisodeNumber,
      }
    );

    if (error) throw error;
    if (!data) throw new Error("Monthly activity function returned no result.");

    monthlyData = data;

    console.log("[monthly activity] result:", monthlyData);

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(MONTHLY_ACTIVITY_EVENT));
    }
  } catch (error) {
    monthlyError = error;
    console.error("[monthly activity] failed:", error);
  }

  // Preserve the existing global streak independently.
  try {
    const { data, error } = await supabase.rpc(
      "increment_user_streak",
      {
        p_user_id: user.id,
      }
    );

    if (error) throw error;
    if (!data) throw new Error("The streak function returned no result.");

    streakData = data;

    console.log("[streak] result:", streakData);

    const today = getGhanaDateString();

    saveReadDay(user.id, today);

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(STREAK_EVENT));
    }
  } catch (error) {
    streakError = error;
    console.error("[streak] failed:", error);
  }

  if (monthlyError || streakError) {
    console.error(
      "[devotional activity] incomplete recording. A retry is safe."
    );

    return null;
  }

  return {
    ...streakData,
    monthlyActivity: monthlyData,
  };
}
