
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { cachedQuery } from "../../lib/queryCache";
import { ensureSiteContentCacheFresh } from "../../lib/siteContentCacheVersion";

const categories = [
  { label: "All Updates" },
  { label: "Announcements", dbValue: "ANNOUNCEMENTS" },
  { label: "Teachings", dbValue: "TEACHINGS" },
  { label: "Testimonies", dbValue: "TESTIMONIES" },
  { label: "Events", dbValue: "EVENTS" },
];

export default function MainFeedSection({
  onSelectStory,
  onArticlesLoaded,
}) {
  const [activeCategory, setActiveCategory] = useState("All Updates");
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchArticles() {
      try {
        setLoading(true);
        setError(null);

        await ensureSiteContentCacheFresh();

        const selectedCat = categories.find(
          (category) => category.label === activeCategory
        );

        const categoryValue = selectedCat?.dbValue || "ALL";
        const cacheKey = `site-content:articles:main-feed:${categoryValue}`;

        const data = await cachedQuery(
          cacheKey,
          async () => {
            let query = supabase
              .from("articles")
              .select("id, title, category, body, created_at, image_url")
              .order("created_at", { ascending: false })
              .limit(3);

            if (selectedCat?.dbValue) {
              query = query.eq("category", selectedCat.dbValue);
            }

            const { data, error: fetchError } = await query;

            if (fetchError) throw fetchError;

            return data || [];
          },
          {
            ttl: Infinity,
            persist: true,
          }
        );

        if (!cancelled) {
          setArticles(data);
          onArticlesLoaded?.(data.map((article) => article.id));
        }
      } catch (err) {
        console.error("Error fetching articles:", err.message);

        if (!cancelled) {
          setError("Failed to load feed updates. Please try again later.");
          onArticlesLoaded?.([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchArticles();

    return () => {
      cancelled = true;
    };
  }, [activeCategory, onArticlesLoaded]);

  return (
    <div className="min-w-0">
      <div
        className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto pb-3 snap-x"
        aria-label="Filter stories by category"
      >
        {categories.map((item) => {
          const selected = activeCategory === item.label;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setActiveCategory(item.label)}
              aria-pressed={selected}
              className={`shrink-0 snap-start inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-[11px] font-semibold transition-colors ${
                selected
                  ? "bg-[#101A2B] border-[#101A2B] text-white"
                  : "bg-white border-[#B9BEC8]/60 text-[#4D5057] hover:border-[#991313]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        {loading && (
          <div className="min-h-56 grid place-content-center gap-3 text-center bg-[#F7F7F6] rounded-2xl">
            <Loader2 className="animate-spin mx-auto text-[#991313]" />
            <span className="text-sm text-[#4D5057]">
              Gathering the latest...
            </span>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="p-6 rounded-2xl bg-red-50 text-[#991313] text-sm"
          >
            {error}
          </p>
        )}

        {!loading && !error && articles.length === 0 && (
          <p className="p-8 text-center bg-[#F7F7F6] rounded-2xl text-sm text-[#4D5057]">
            No stories in this category yet.
          </p>
        )}

        {!loading &&
          !error &&
          articles.map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => onSelectStory?.(article)}
              className="group w-full h-44 sm:h-52 text-left flex gap-4 sm:gap-5 items-start overflow-hidden rounded-2xl border border-[#B9BEC8]/35 bg-[#FAFAF9] p-3 sm:p-4 transition-all hover:border-[#991313]/35 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-[#991313]"
            >
              <div className="relative shrink-0 w-[108px] sm:w-[150px] h-full rounded-xl overflow-hidden bg-[#E9E9E9]">
                {article.image_url ? (
                  <img
                    src={article.image_url}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full grid place-content-center text-[#4D5057]" />
                )}
              </div>

              <div className="min-w-0 flex-1 self-stretch flex flex-col py-1">
                <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px] uppercase font-bold tracking-[0.13em] text-[#991313]">
                  <span className="truncate">
                    {article.category || "Article"}
                  </span>
                </div>

                <h3 className="mt-2 text-[15px] sm:text-xl font-semibold leading-[1.3] tracking-[-0.035em] text-[#101A2B] group-hover:text-[#991313] transition-colors">
                  {article.title}
                </h3>

                <p className="hidden sm:block mt-2 text-xs leading-relaxed text-[#4D5057] line-clamp-2">
                  {article.body || "Read the full article"}
                </p>

                <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-[10px] text-[#4D5057]">
                  <time>
                    {article.created_at
                      ? new Date(article.created_at).toLocaleDateString()
                      : "Recent"}
                  </time>
                  <span className="font-bold text-[#991313]">Read →</span>
                </div>
              </div>
            </button>
          ))}
      </div>
    </div>
  );
}
