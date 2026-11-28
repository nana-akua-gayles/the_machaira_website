
import { useState, useEffect } from 'react';
import { cachedQuery } from '../../lib/queryCache';
import { ensureHeroSlidesCacheFresh } from '../../lib/heroSlidesCacheVersion';
import { supabase } from '../../lib/supabaseClient';

export default function ScriptureCard() {
  const [testimonies, setTestimonies] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [animatingQuote, setAnimatingQuote] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function fetchTestimonies() {
      try {
        await ensureHeroSlidesCacheFresh();

        const data = await cachedQuery(
          'home:hero-slides',
          async () => {
            const { data, error } = await supabase
              .from('hero_slides')
              .select('*')
              .order('created_at', { ascending: true });

            if (error) throw error;

            return data ?? [];
          },
          {
            ttl: Infinity,
            persist: true,
          }
        );

        if (active) {
          setTestimonies(
            data
              .filter((slide) => slide.testimony)
              .map((slide) => ({
                id: slide.id,
                testimony: slide.testimony,
              }))
          );
        }
      } catch (err) {
        console.error('Error fetching testimonies:', err);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchTestimonies();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (testimonies.length <= 1) return;

    let transitionTimer;

    const interval = setInterval(() => {
      setAnimatingQuote(true);

      transitionTimer = setTimeout(() => {
        setCurrentIndex((prevIndex) => (prevIndex + 1) % testimonies.length);
        setAnimatingQuote(false);
      }, 400);
    }, 6000);

    return () => {
      clearInterval(interval);
      clearTimeout(transitionTimer);
    };
  }, [testimonies.length]);

  if (loading || testimonies.length === 0) {
    return null;
  }

  const currentTestimony = testimonies[currentIndex]?.testimony;

  return (
    <div className="max-w-md">
      <div className="relative rounded-2xl border border-[#5A181C]/10 bg-white/85 p-6 shadow-sm backdrop-blur-md">
        <div
          className={`transition-all duration-400 ease-out ${
            animatingQuote
              ? 'translate-y-2 opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="flex items-start gap-4">
            <div className="select-none text-3xl font-semibold leading-none text-[#5A181C]">
              “
            </div>

            <div className="space-y-1.5">
              <p className="whitespace-pre-line text-xs font-normal italic leading-relaxed text-[#2B2625] sm:text-sm">
                {currentTestimony}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
