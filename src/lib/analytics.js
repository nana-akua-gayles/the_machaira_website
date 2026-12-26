
import { supabase } from "./supabaseClient";

const VISITOR_KEY = "machaira_analytics_visitor";
const SESSION_KEY = "machaira_analytics_session";
const SESSION_ACTIVITY_KEY = "machaira_analytics_last_activity";

const SESSION_TIMEOUT = 30 * 60 * 1000;

// Prevent duplicate page views during React StrictMode effect replay.
const recentPageViews = new Map();

// Referrer belongs to the initial landing page.
let initialReferrer = getReferrer();

function createId() {
  return crypto.randomUUID();
}

function getStoredId(key) {
  let id = localStorage.getItem(key);

  if (!id) {
    id = createId();
    localStorage.setItem(key, id);
  }

  return id;
}

// Shared browser identity for page views and guest devotional reads.
export function getAnalyticsVisitorId() {
  if (typeof window === "undefined") return null;

  try {
    return getStoredId(VISITOR_KEY);
  } catch (error) {
    console.error("[analytics] Could not retrieve visitor ID:", error);
    return null;
  }
}

function getSessionId() {
  const now = Date.now();

  const lastActivity = Number(
    localStorage.getItem(SESSION_ACTIVITY_KEY) || 0
  );

  let sessionId = localStorage.getItem(SESSION_KEY);

  if (!sessionId || now - lastActivity > SESSION_TIMEOUT) {
    sessionId = createId();
    localStorage.setItem(SESSION_KEY, sessionId);
  }

  localStorage.setItem(SESSION_ACTIVITY_KEY, String(now));

  return sessionId;
}

function getDeviceType() {
  const ua = navigator.userAgent.toLowerCase();

  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobile|android|iphone|ipod/i.test(ua)) return "mobile";

  return "desktop";
}

function getReferrer() {
  if (typeof document === "undefined" || !document.referrer) {
    return null;
  }

  try {
    const referrer = new URL(document.referrer);

    if (referrer.origin === window.location.origin) {
      return null;
    }

    if (
      referrer.hostname === "localhost" ||
      referrer.hostname === "127.0.0.1"
    ) {
      return null;
    }

    return referrer.origin;
  } catch {
    return null;
  }
}

export async function trackPageView(path) {
  if (typeof window === "undefined") return;

  try {
    const pagePath = path.split("?")[0].split("#")[0];

    const lastTracked = recentPageViews.get(pagePath);

    if (lastTracked && Date.now() - lastTracked < 1500) {
      return;
    }

    recentPageViews.set(pagePath, Date.now());

    const visitorId = getAnalyticsVisitorId();

    if (!visitorId) {
      recentPageViews.delete(pagePath);
      return;
    }

    const sessionId = getSessionId();

    // Retrieve the current authenticated member, if any.
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      recentPageViews.delete(pagePath);
      console.error(
        "[analytics] Could not retrieve session:",
        sessionError.message
      );
      return;
    }

    const userId = session?.user?.id ?? null;
    const referrer = initialReferrer;

    const { error } = await supabase
      .from("analytics_events")
      .insert({
        visitor_id: visitorId,
        session_id: sessionId,
        user_id: userId,
        event_type: "page_view",
        page_path: pagePath,
        referrer,
        device_type: getDeviceType(),
      });

    if (error) {
      recentPageViews.delete(pagePath);
      console.error("Machaira analytics error:", error.message);
      return;
    }

    initialReferrer = null;
  } catch (error) {
    console.error("Machaira analytics tracking failed:", error);
  }
}
