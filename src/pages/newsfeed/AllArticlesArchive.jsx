
import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "../../lib/supabaseClient";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { cachedQuery } from "../../lib/queryCache";
import { ensureSiteContentCacheFresh } from "../../lib/siteContentCacheVersion";

export default function AllArticlesArchive({
  onSelectStory,
  excludeIds = [],
}) {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);

  const PAGE_SIZE = 10;

  const excludeRef = useRef(excludeIds);
  const requestIdRef = useRef(0);

  excludeRef.current = excludeIds;

  const excludeKey = excludeIds
    .filter(Boolean)
    .sort()
    .join(",");

  const fetchArchiveBatch = useCallback(
    async (pageNumber, reset = false) => {
      const requestId = ++requestIdRef.current;

      try {
        if (reset) {
          setLoading(true);
          setPage(0);
          setHasMore(true);
        } else {
          setLoadingMore(true);
        }

        await ensureSiteContentCacheFresh();

        const from = pageNumber * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        const validIds = [...new Set(
          (excludeRef.current || []).filter(Boolean)
        )].sort();

        const cacheKey = `site-content:articles:archive:${
          excludeKey || "all"
        }:page:${pageNumber}`;

        const result = await cachedQuery(
          cacheKey,
          async () => {
            let query = supabase
              .from("articles")
              .select(
                "id, title, category, body, created_at, image_url",
                { count: "exact" }
              )
              .order("created_at", { ascending: false })
              .range(from, to);

            if (validIds.length > 0 && validIds.length < 100) {
              query = query.not(
                "id",
                "in",
                `(${validIds.join(",")})`
              );
            }

            const { data, error, count } = await query;

            if (error) throw error;

            return {
              data: data || [],
              count,
            };
          },
          {
            ttl: Infinity,
            persist: true,
          }
        );

        // Ignore results from an outdated request.
        if (requestId !== requestIdRef.current) return;

        const formatted = result.data.map((item) => ({
          id: item.id,
          title: item.title,
          subtitle: item.category
            ? item.category.toUpperCase()
            : "ARTICLE",
          body: item.body,
          created_at: item.created_at,
          isFeatured: false,
          image_url: item.image_url,
        }));

        if (reset) {
          setArticles(formatted);
        } else {
          setArticles((prev) => {
            const existingIds = new Set(
              prev.map((article) => article.id)
            );

            const uniqueNew = formatted.filter(
              (article) => !existingIds.has(article.id)
            );

            return [...prev, ...uniqueNew];
          });
        }

        const count = result.count;

        if (
          (count !== null &&
            from + formatted.length >= count) ||
          formatted.length < PAGE_SIZE
        ) {
          setHasMore(false);
        } else {
          setHasMore(true);
        }
      } catch (err) {
        if (requestId === requestIdRef.current) {
          console.error(
            "Error fetching archive batch:",
            err.message
          );
        }
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [excludeKey]
  );

  // Reload the archive whenever the excluded articles change.
  useEffect(() => {
    fetchArchiveBatch(0, true);

    return () => {
      requestIdRef.current += 1;
    };
  }, [fetchArchiveBatch]);

  const handleLoadMore = () => {
    if (loadingMore || !hasMore || loading) return;

    const nextPage = page + 1;

    setPage(nextPage);
    fetchArchiveBatch(nextPage, false);
  };

  return (
    <section className="mt-16 sm:mt-24 pt-10 sm:pt-14 pb-12 border-t border-[#B9BEC8]/60">

      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
        <div>
          <h2 className="text-[clamp(2.2rem,5vw,4.5rem)] tracking-[-0.065em] text-[#101A2B]">
            Our Archives
          </h2>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs text-gray-400 uppercase tracking-wider flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-red-800" />
          Loading archive...
        </div>
      ) : articles.length === 0 ? (
        <div className="py-16 text-center text-xs text-gray-400 uppercase tracking-wider">
          No additional records found in the archive.
        </div>
      ) : (
        <>
          <div className="divide-y divide-gray-200 border-t border-b border-gray-200">
            {articles.map((article, index) => (
              <article
                key={`${article.id}-${index}`}
                onClick={() => onSelectStory?.(article)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " "
                  ) {
                    event.preventDefault();
                    onSelectStory?.(article);
                  }
                }}
                tabIndex={0}
                role="button"
                className="py-6 sm:py-8 group cursor-pointer hover:bg-[#F7F7F6] px-3 sm:px-5 rounded-xl transition-colors"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">

                  {/* Left Meta */}
                  <div className="lg:col-span-3 flex lg:flex-col justify-between items-center lg:items-start gap-2">
                    <span className="text-[10px] font-bold tracking-widest uppercase text-[#991313]">
                      {article.subtitle}
                    </span>

                    <time className="text-xs text-gray-400">
                      {article.created_at
                        ? new Date(article.created_at).toLocaleDateString()
                        : "Recent"}
                    </time>
                  </div>

                  {/* Right Content */}
                  <div className="lg:col-span-9 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-xl sm:text-2xl font-semibold tracking-[-0.04em] leading-tight text-[#101A2B] group-hover:text-[#991313] transition-colors">
                        {article.title}
                      </h3>

                      <span className="shrink-0 w-7 h-7 rounded-full border border-gray-300 flex items-center justify-center text-gray-400 group-hover:bg-red-800 group-hover:border-red-800 group-hover:text-white transition-all">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <p className="text-sm sm:text-base text-[#4D5057] line-clamp-2 leading-relaxed">
                      {article.body || "No preview available."}
                    </p>
                  </div>

                </div>
              </article>
            ))}
          </div>

          {hasMore && (
            <div className="pt-8 text-center">
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-6 py-2.5 rounded-full border border-gray-300 text-xs font-bold uppercase tracking-wider text-gray-700 hover:border-red-800 hover:text-red-800 transition-all disabled:opacity-50 inline-flex items-center gap-2"
              >
                {loadingMore && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                Load More Articles
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
