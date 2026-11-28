
import { useEffect, useState } from "react";

import DevotionalHero from "./devotionalFeatures/DevotionalHero";
import DevotionalExperience from "./devotionalFeatures/DevotionalExperience";
import DevotionalRecentList from "./devotionalFeatures/DevotionalRecentList";
import DevotionalTopics from "./devotionalFeatures/DevotionalTopics";

import {
  getTodaysDevotional,
  getDevotionalByDate,
  getRecentDevotionals,
} from "../../lib/devotionalService";

// ==========================================
// RESPONSIVE VIEWPORT
// ==========================================

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.innerWidth >= 1024
  );

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");

    const handleChange = (event) => {
      setIsDesktop(event.matches);
    };

    setIsDesktop(media.matches);
    media.addEventListener("change", handleChange);

    return () => {
      media.removeEventListener("change", handleChange);
    };
  }, []);

  return isDesktop;
}

// ==========================================
// GHANA DATE
// ==========================================

function getTodayDate() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Accra",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(new Date());

  const values = {};

  parts.forEach(({ type, value }) => {
    if (type !== "literal") {
      values[type] = value;
    }
  });

  return `${values.year}-${values.month}-${values.day}`;
}

// ==========================================
// DEVOTIONAL PAGE
// ==========================================

function Devotional() {
  const isDesktop = useIsDesktop();

  const [devotional, setDevotional] = useState(null);
  const [selectedDate, setSelectedDate] = useState(getTodayDate());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [recentDevotionals, setRecentDevotionals] = useState([]);

  // ==========================================
  // LOAD TODAY'S DEVOTIONAL
  // ==========================================

  useEffect(() => {
    let active = true;

    async function loadTodaysDevotional() {
      try {
        setLoading(true);
        setError(null);

        const data = await getTodaysDevotional();

        if (!active) return;

        setSelectedDate(getTodayDate());
        setDevotional(data);
      } catch (err) {
        console.error("DEVOTIONAL LOAD FAILED:", err);

        if (active) {
          setError("Unable to load today's devotional.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadTodaysDevotional();

    return () => {
      active = false;
    };
  }, []);

  // ==========================================
  // LOAD RECENT DEVOTIONALS
  // ==========================================

  useEffect(() => {
    let active = true;

    async function loadRecentDevotionals() {
      try {
        // Fetch six records, then remove today's devotional
        // because it is already displayed in the hero.
        const data = await getRecentDevotionals(6);

        if (active) {
          setRecentDevotionals(data);
        }
      } catch (err) {
        console.error("RECENT DEVOTIONALS LOAD FAILED:", err);
      }
    }

    loadRecentDevotionals();

    return () => {
      active = false;
    };
  }, []);

  // ==========================================
  // DATE SELECTION
  // ==========================================

  async function handleDateSelect(date) {
    try {
      setLoading(true);
      setError(null);

      setSelectedDate(date);

      const data = await getDevotionalByDate(date);

      setDevotional(data);
    } catch (err) {
      console.error("DATE DEVOTIONAL LOAD FAILED:", err);
      setError("Unable to load the devotional for this date.");
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // RECENT DEVOTIONALS
  // ==========================================

  const recentToShow = recentDevotionals
    .filter((item) => item.id !== devotional?.id)
    .slice(0, 6);

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <main className="devotional-page bg-white">
      <section className="relative">
        <DevotionalHero
          devotional={devotional}
          loading={loading}
          error={error}
          selectedDate={selectedDate}
          onDateSelect={handleDateSelect}
        />

        {/* Desktop experience panel */}
        {isDesktop && (
          <div className="pointer-events-none absolute right-8 top-16 z-20 lg:right-10">
            <div className="pointer-events-auto">
              <DevotionalExperience />
            </div>
          </div>
        )}
      </section>

      {/* Mobile experience panel */}
      {!isDesktop && <DevotionalExperience />}

      <DevotionalRecentList devotionals={recentToShow} />

      <DevotionalTopics />
    </main>
  );
}

export default Devotional;
