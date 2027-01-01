
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import {
  Flame,
  Crown,
  RefreshCw,
  TrendingUp,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Motion & Editorial Atmosphere                                      */
/* ------------------------------------------------------------------ */

const embeddedStyles = `
@keyframes lbRise {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes lbPop {
  0% { opacity: 0; transform: scale(.96); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes lbGrow {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
@keyframes lbFlame {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-3px) scale(1.06); }
}
@keyframes lbCrown {
  0%, 100% { transform: translateY(0) rotate(-3deg); }
  50% { transform: translateY(-5px) rotate(3deg); }
}
@keyframes lbDrift {
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
  50% { transform: translate3d(14px, -12px, 0) scale(1.05); }
}
@keyframes lbSpin { to { transform: rotate(360deg); } }
@keyframes lbSkeleton {
  0% { background-position: 150% 0; }
  100% { background-position: -150% 0; }
}
@keyframes heroTextIn {
  from { opacity: 0; transform: translateY(18px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes heroImageIn {
  from { opacity: 0; transform: translateX(24px); }
  to { opacity: 1; transform: translateX(0); }
}

.lb-rise { animation: lbRise .7s cubic-bezier(0.22, 1, 0.36, 1) both; }
.lb-pop { animation: lbPop .45s cubic-bezier(0.22, 1, 0.36, 1) both; }
.lb-grow {
  transform-origin: left;
  animation: lbGrow .9s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.lb-flame { animation: lbFlame 2s ease-in-out infinite; }
.lb-crown { animation: lbCrown 3.4s ease-in-out infinite; }
.lb-drift { animation: lbDrift 9s ease-in-out infinite; }
.lb-spin { animation: lbSpin 1s linear infinite; }
.lb-skeleton {
  background: linear-gradient(
    100deg,
    #F5F2EE 30%,
    #FFFFFF 50%,
    #F5F2EE 70%
  );
  background-size: 220% 100%;
  animation: lbSkeleton 1.6s ease-in-out infinite;
}

.hero-text-in {
  animation: heroTextIn .8s cubic-bezier(.22, 1, .36, 1) both;
}
.hero-image-in {
  animation: heroImageIn 1s cubic-bezier(.22, 1, .36, 1) both;
}

@media (prefers-reduced-motion: reduce) {
  .lb-rise, .lb-pop, .lb-grow, .lb-flame,
  .lb-crown, .lb-drift, .lb-spin, .lb-skeleton,
  .hero-text-in, .hero-image-in {
    animation: none !important;
  }
}
`;

/* ------------------------------------------------------------------ */
/*  Theme & Configuration                                              */
/* ------------------------------------------------------------------ */

const GOLD = "#B99A59";
const BURGUNDY = "#991313";
const GHANA_TIMEZONE = "Africa/Accra";

const TITLES = [
  { min: 0, name: "New Believer" },
  { min: 3, name: "Rooted" },
  { min: 7, name: "Set Apart" },
  { min: 14, name: "Word Walker" },
  { min: 30, name: "Unashamed" },
  { min: 60, name: "Unshaken" },
  { min: 100, name: "The Faithful" },
];

const MEDALS = {
  1: { color: GOLD, label: "1st" },
  2: { color: "#C8CCD4", label: "2nd" },
  3: { color: "#CC9274", label: "3rd" },
};

const formatPoints = (value) => Number(value || 0).toFixed(3);

const formatDays = (value) => {
  const n = Number(value || 0);
  return `${n} day${n === 1 ? "" : "s"}`;
};

function formatOrdinalRank(rank) {
  if (!rank || rank < 1) return "Unranked";
  if (rank === 1) return "First place";
  if (rank === 2) return "Second place";
  if (rank === 3) return "Third place";

  const mod100 = rank % 100;
  let suffix = "th";

  if (mod100 < 11 || mod100 > 13) {
    if (rank % 10 === 1) suffix = "st";
    else if (rank % 10 === 2) suffix = "nd";
    else if (rank % 10 === 3) suffix = "rd";
  }

  return `#${rank} · ${rank}${suffix}`;
}

function titleFor(streak) {
  let found = TITLES[0];

  for (const title of TITLES) {
    if (streak >= title.min) found = title;
  }

  return found;
}

function initials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "M"
  );
}

/* ------------------------------------------------------------------ */
/*  Competition Ranking                                                */
/* ------------------------------------------------------------------ */

/*
 * Competition ranking:
 * 1, 2, 2, 4
 *
 * Readers with equal scores share the same rank.
 * The next rank skips the tied positions.
 */

function assignCompetitionRanks(readers, valueKey = "score") {
  let previousValue = null;
  let currentRank = 0;

  return readers.map((reader, index) => {
    const value = Number(reader[valueKey] || 0);

    if (previousValue === null || value !== previousValue) {
      currentRank = index + 1;
    }

    previousValue = value;

    return {
      ...reader,
      rank: currentRank,
    };
  });
}

/* ------------------------------------------------------------------ */
/*  Ghana Date Utilities                                               */
/* ------------------------------------------------------------------ */

function getGhanaDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: GHANA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;
  const day = parts.find((part) => part.type === "day").value;

  return `${year}-${month}-${day}`;
}

function dateKeyToUtcDate(dateKey) {
  if (!dateKey) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);

  if (!match) return null;

  const [, year, month, day] = match;

  return new Date(Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day)
  ));
}

function utcDateToDateKey(date) {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function daysBetweenDateKeys(startKey, endKey) {
  const start = dateKeyToUtcDate(startKey);
  const end = dateKeyToUtcDate(endKey);

  if (!start || !end) return null;

  return Math.round(
    (end.getTime() - start.getTime()) / 86400000
  );
}

/*
 * Uses Ghana time to identify the previous completed month.
 * December 2026 is the first eligible competition month.
 */

function previousMonthName() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: GHANA_TIMEZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());

  const year = Number(parts.find((part) => part.type === "year").value);
  const month = Number(parts.find((part) => part.type === "month").value);

  const previousMonth = new Date(Date.UTC(year, month - 2, 1));

  if (previousMonth < new Date(Date.UTC(2026, 11, 1))) {
    return "";
  }

  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(previousMonth);
}

/* ------------------------------------------------------------------ */
/*  Avatar                                                             */
/* ------------------------------------------------------------------ */

function Avatar({ reader, size = 44, variant = "light" }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [reader?.avatar_url]);

  const fallbackTone =
    variant === "dark"
      ? "bg-[#2C060A] text-[#E7C988] border border-[#B99A59]/40"
      : "bg-[#FAF6F5] text-[#991313] border border-[#991313]/20";

  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full font-bold select-none ${fallbackTone}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.34,
      }}
    >
      {reader?.avatar_url && !failed ? (
        <img
          src={reader.avatar_url}
          alt={reader.name || "Reader"}
          loading="eager"
          decoding="sync"
          className="h-full w-full object-cover object-center"
          onError={() => setFailed(true)}
        />
      ) : (
        initials(reader?.name)
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Previous Month Champion Hero                                       */
/* ------------------------------------------------------------------ */

function SovereignHero({ reader }) {
  const month = previousMonthName();

  if (!reader) {
    return (
      <section className="relative isolate w-full overflow-hidden bg-white text-[#111827]">
        <div className="relative mx-auto min-h-[600px] max-w-[1440px] overflow-hidden sm:min-h-[560px] lg:min-h-[540px]">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[57%] sm:h-[72%] lg:inset-y-0 lg:left-[38%] lg:right-0 lg:h-full">
            <img
              src="/machaira-champion-team.png"
              alt="Machaira community members celebrating together with a trophy"
              className="hero-image-in absolute bottom-0 right-0 h-full w-full object-contain object-bottom brightness-[0.86] contrast-[1.10] saturate-[0.90] lg:object-right-bottom"
              loading="eager"
              decoding="async"
            />
          </div>

          <div className="relative z-10 flex min-h-[600px] flex-col justify-center px-6 pb-[265px] pt-12 sm:min-h-[560px] sm:px-12 sm:pb-[235px] lg:min-h-[540px] lg:max-w-[790px] lg:pb-10 lg:pl-20 lg:pr-0">
            <h1
              className="hero-text-in max-w-[680px] text-[46px] font-bold leading-[1.08] tracking-[-2px] text-[#991313] sm:text-[60px] lg:text-[72px]"
              style={{ animationDelay: "120ms" }}
            >
              A heart that stays
              <span className="block text-[#111827]">
                rooted in the Word.
              </span>
            </h1>

            <p
              className="hero-text-in mt-6 max-w-[510px] text-[16px] leading-[1.9] text-[#4D5057] sm:mt-7 sm:text-[18px] sm:leading-[1.9]"
              style={{ animationDelay: "260ms" }}
            >
              Some of the deepest growth happens quietly, one
              EPISODE at a time. Keep returning to the Word. Let its
              radical truth shape your heart, renew your mind, guide
              your steps, and transform you.
            </p>

            <p
              className="hero-text-in mt-6 max-w-[490px] text-[16px] font-semibold leading-[1.8] text-[#991313] sm:mt-7 sm:text-[18px]"
              style={{ animationDelay: "400ms" }}
            >
              Your journey of faithfulness is worth celebrating.
            </p>

            <p
              className="hero-text-in mt-3 text-sm font-bold tracking-[1.5px] text-[#111827] sm:text-base"
              style={{ animationDelay: "520ms" }}
            >
              BE THE NEXT WINNER FOR THE MONTH!
            </p>
          </div>
        </div>
      </section>
    );
  }

  const name = reader.name || "Machaira Reader";
  const points = Number(reader.monthly_points || 0);
  const readingDays = Number(reader.reading_days || 0);

  return (
    <section className="relative flex min-h-screen w-full items-center overflow-hidden bg-gradient-to-br from-[#270307] via-[#6B0D13] to-[#1A0204] px-6 py-16 text-white sm:px-12 lg:px-20">
      <div className="lb-drift pointer-events-none absolute -left-32 -top-32 h-[520px] w-[520px] rounded-full bg-[#991313]/30 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-36 right-0 h-[480px] w-[480px] rounded-full bg-[#B99A59]/15 blur-[120px]" />

      <div className="relative z-10 mx-auto grid w-full max-w-[1200px] items-center gap-12 lg:grid-cols-[1.25fr_auto] lg:gap-16">
        <div className="lb-rise">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold tracking-[3.2px] text-[#E7C988]">
              MONTHLY CHAMPION
            </span>

            <span className="h-3.5 w-px bg-white/25" />

            <span className="text-[11px] font-semibold uppercase tracking-[2px] text-white/65">
              {month}
            </span>
          </div>

          <h1 className="mt-6 text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-6xl lg:text-[66px]">
            {name}
          </h1>

          <div className="mt-6 flex flex-wrap items-baseline gap-4">
            <span className="text-6xl font-bold tracking-tight text-[#E7C988] sm:text-7xl">
              {formatPoints(points)}
            </span>

            <div className="flex flex-col">
              <span className="text-xs font-bold tracking-[2.4px] text-white">
                MONTHLY POINTS
              </span>

              <span className="mt-1 text-xs text-white/65">
                {formatDays(readingDays)} of reading during {month}
              </span>
            </div>
          </div>

          <div className="my-8 h-px w-full max-w-2xl bg-gradient-to-r from-[#B99A59] via-white/25 to-transparent" />

          <div className="max-w-2xl space-y-4 text-sm leading-8 text-white/85 sm:text-base sm:leading-8">
            <p>
              Machaira with Apostle Bennie is pleased to acknowledge{" "}
              <strong className="font-semibold text-white">
                {name}
              </strong>{" "}
              as our top reader for December 2026, with the highest total reading score in the Fold.
Her consistency is an inspiration to us all. Keep reading daily, your turn to be celebrated could be next.
{month}.
            </p>

            <p className="font-medium text-[#F5E0B3]">
              Your own consistency can put you among
              the readers recognised in the coming month.
            </p>
          </div>
        </div>

        <div
          className="lb-rise flex flex-col items-center lg:items-end"
          style={{ animationDelay: "120ms" }}
        >
          <div className="relative flex flex-col items-center">
            <Avatar reader={reader} size={228} variant="dark" />

            <span className="mt-5 text-[10px] font-bold uppercase tracking-[2.8px] text-[#E7C988]">
              Machaira Champion
            </span>

            <span className="mt-1 text-xs text-white/60">
              Recognised for consistency
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Podium                                                             */
/* ------------------------------------------------------------------ */

function Podium({ readers, valueKey, formatValue }) {
  const slots = [
    { reader: readers[1], rank: 2, height: 88 },
    { reader: readers[0], rank: 1, height: 122 },
    { reader: readers[2], rank: 3, height: 66 },
  ];

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-[#3E070C] via-[#2B0408] to-[#1A0204] px-4 pt-10 text-white sm:px-10">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(185,154,89,.2),transparent_65%)]" />

      <div className="relative mx-auto flex max-w-[640px] items-end justify-center gap-3 sm:gap-7">
        {slots.map(({ reader, rank, height }) => {
          if (!reader) return <div key={rank} className="w-1/3" />;

          const medal = MEDALS[rank];
          const winner = rank === 1;

          return (
            <div
              key={reader.id}
              className="group flex w-1/3 max-w-[188px] flex-col items-center"
            >
              <div className="lb-rise flex w-full flex-col items-center text-center transition-transform duration-300 group-hover:-translate-y-1">
                {winner ? (
                  <Crown
                    size={26}
                    className="lb-crown mb-2 text-[#E7C988]"
                    fill="#B99A59"
                    strokeWidth={1.2}
                  />
                ) : (
                  <div className="mb-[26px]" />
                )}

                <Avatar
                  reader={reader}
                  size={winner ? 86 : 66}
                  variant="dark"
                />

                <strong className="mt-4 max-w-full truncate text-xs font-bold text-white sm:text-sm">
                  {reader.name || "Machaira Reader"}
                </strong>

                <span
                  className="mt-1 text-[11px] font-semibold sm:text-xs"
                  style={{ color: medal.color }}
                >
                  {formatValue(reader[valueKey])}
                </span>
              </div>

              <div
                className="relative mt-4 flex w-full items-start justify-center pt-3 text-2xl font-bold transition-all duration-300 group-hover:brightness-110 sm:text-3xl"
                style={{
                  height,
                  color: medal.color,
                  borderTop: `2px solid ${medal.color}`,
                  background: `linear-gradient(180deg, ${medal.color}30, ${medal.color}06)`,
                }}
              >
                {rank}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Standing Callout                                                   */
/* ------------------------------------------------------------------ */

function StandingBand({ me, above, tiedReaders, valueKey, formatValue }) {
  let message;

  if (tiedReaders.length > 1) {
    const otherTiedReaders = tiedReaders.filter(
      (reader) => reader.id !== me.id
    );

    const names = otherTiedReaders
      .slice(0, 2)
      .map((reader) => reader.name || "another reader");

    const tiedNames = names.join(" and ");

    message = `You are tied with ${tiedNames} for this position. Your next reading could make the difference.`;
  } else if (me.rank === 1) {
    message =
      "You command the lead. Keep your consistency going and maintain your position.";
  } else if (above) {
    const diff =
      Number(above[valueKey]) - Number(me[valueKey]);

    const aboveName = above.name || "the reader ahead";

    message =
      valueKey === "score"
        ? `${diff.toFixed(3)} pts separate you from passing ${aboveName}. Keep going.`
        : `${formatDays(diff)} separate you from passing ${aboveName}. Keep going.`;
  } else {
    message = "Open today's Scripture and make your mark.";
  }

  return (
    <div className="lb-pop my-7 flex flex-col justify-between gap-4 border-y border-[#991313]/25 bg-[#FCF8F8] px-4 py-5 sm:flex-row sm:items-center sm:px-6">
      <div className="flex items-center gap-4">
        <span className="text-xs font-bold uppercase tracking-[2px] text-[#991313]">
          {formatOrdinalRank(me.rank)}
        </span>

        <span className="h-4 w-px bg-[#991313]/25" />

        <p className="flex items-center gap-2 text-sm font-medium text-[#221919]">
          <TrendingUp size={16} className="shrink-0 text-[#991313]" />
          <span>{message}</span>
        </p>
      </div>

      <span className="text-xs font-bold tracking-[1.8px] text-[#991313]">
        {formatValue(me[valueKey]).toUpperCase()}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Ranking Rows                                                       */
/* ------------------------------------------------------------------ */

function RankRow({ reader, index, max, valueKey, unit, isMe }) {
  const pct =
    max > 0
      ? Math.max(4, (Number(reader[valueKey]) / max) * 100)
      : 0;

  return (
    <div
      className={`lb-rise group relative flex items-center gap-3 px-3 py-4 transition-colors duration-200 sm:gap-5 sm:px-5 ${
        isMe ? "bg-[#FCF4F4]" : "hover:bg-[#FAF7F6]"
      }`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      {isMe && (
        <span className="absolute inset-y-2 left-0 w-[3px] bg-[#991313]" />
      )}

      <span
        className={`w-7 shrink-0 text-center text-sm font-bold ${
          isMe ? "text-[#991313]" : "text-[#8A7C78]"
        }`}
      >
        {reader.rank}
      </span>

      <Avatar reader={reader} size={44} variant="light" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <strong className="truncate text-sm font-semibold text-[#221919] transition-colors group-hover:text-[#991313]">
            {reader.name || "Machaira Reader"}
          </strong>

          {isMe && (
            <span className="text-[9px] font-bold uppercase tracking-[1.8px] text-[#991313]">
              · YOU
            </span>
          )}
        </div>

        <div className="mt-2 h-[4px] overflow-hidden bg-[#EFE9E6]">
          <div
            className="lb-grow h-full bg-gradient-to-r from-[#991313] to-[#B99A59]"
            style={{
              width: `${pct}%`,
              animationDelay: `${index * 40 + 140}ms`,
            }}
          />
        </div>
      </div>

      <div className="shrink-0 text-right">
        <strong className="block text-sm font-bold text-[#991313] sm:text-base">
          {valueKey === "score"
            ? formatPoints(reader[valueKey])
            : Number(reader[valueKey] || 0)}
        </strong>

        <span className="text-[9px] font-bold tracking-[1.6px] text-[#8E807B]">
          {unit}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Current Streak Standings                                           */
/* ------------------------------------------------------------------ */

function DailyStandings({ dailyReaders, currentUserId }) {
  const valueKey = "score";
  const unit = "PTS";
  const formatValue = (value) => `${formatPoints(value)} pts`;

  const ranked = useMemo(
    () => assignCompetitionRanks(dailyReaders, valueKey),
    [dailyReaders]
  );

  // Exactly three podium positions and up to ten listing positions.
  const topThree = ranked.slice(0, 3);
  const nextTen = ranked.slice(3, 13);

  const me = ranked.find(
    (reader) => reader.id === currentUserId
  );

  // Find the closest reader with a strictly higher score.
  // Tied readers are handled separately.
  const above = me
    ? ranked.find(
        (reader) =>
          Number(reader.score) > Number(me.score)
      ) || null
    : null;

  const tiedReaders = me
    ? ranked.filter(
        (reader) =>
          Number(reader.score) === Number(me.score)
      )
    : [];

  const max = ranked.length
    ? Number(ranked[0][valueKey])
    : 0;

  return (
    <section id="daily-standings" className="lb-rise pt-4">
      {me && (
        <StandingBand
          me={me}
          above={above}
          tiedReaders={tiedReaders}
          valueKey={valueKey}
          formatValue={formatValue}
        />
      )}

      {ranked.length > 0 ? (
        <div className="mt-6">
          <div className="mb-7 flex items-center justify-between">
            <span className="text-[15px] font-bold tracking-[2.4px] text-[#8A7C78]">
              TOP THREE CONSISTENT READERS
            </span>
          </div>

          <Podium
            readers={topThree}
            valueKey={valueKey}
            formatValue={formatValue}
          />

          {nextTen.length > 0 && (
            <div className="mt-8">
              <div className="mb-2 flex items-center justify-between border-b border-[#E6DFDC] px-3 pb-2.5 sm:px-5">
                <span className="text-[10px] font-bold tracking-[2.4px] text-[#8A7C78]">
                  NEXT TEN READERS
                </span>

                <span className="text-[10px] font-bold tracking-wider text-[#991313]">
                  {nextTen.length} OF 10
                </span>
              </div>

              <div className="divide-y divide-[#EFE9E6]">
                {nextTen.map((reader, index) => (
                  <RankRow
                    key={reader.id}
                    reader={reader}
                    index={index}
                    max={max}
                    valueKey={valueKey}
                    unit={unit}
                    isMe={reader.id === currentUserId}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-8 border-y border-dashed border-[#DFD5D0] py-16 text-center">
          <Flame
            size={30}
            strokeWidth={1.4}
            className="mx-auto mb-3 text-[#991313]"
          />

          <h3 className="text-lg font-bold text-[#221919]">
            The daily altar awaits its first reader
          </h3>

          <p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-[#6E625E]">
            Step into today's Scripture to begin building your reading
            consistency.
          </p>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Personal Streak Ring                                               */
/* ------------------------------------------------------------------ */

function StreakRing({ current, prev, next, size = 164 }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const progress = next
    ? Math.min(1, Math.max(0, (current - prev) / (next - prev)))
    : 1;

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90">
        <circle
          cx="65"
          cy="65"
          r={radius}
          fill="none"
          stroke="#EFE7E4"
          strokeWidth="7"
        />

        <circle
          cx="65"
          cy="65"
          r={radius}
          fill="none"
          stroke={BURGUNDY}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <Flame
          size={22}
          className="lb-flame text-[#991313]"
          fill="#991313"
          strokeWidth={1.4}
        />

        <strong className="mt-1 text-4xl font-bold leading-none text-[#221919]">
          {current}
        </strong>

        <span className="mt-2 text-[9px] font-bold tracking-[1.8px] text-[#8A7C78]">
          DAY STREAK
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Weekly Check-ins                                                   */
/* ------------------------------------------------------------------ */

function WeeklyCheckins({ lastActiveDate, currentStreak }) {
  const weekDays = useMemo(() => {
    const todayKey = getGhanaDateKey();
    const today = dateKeyToUtcDate(todayKey);

    if (!today) return [];

    const lastActive = dateKeyToUtcDate(lastActiveDate);

    const daysSinceLastActive = lastActive
      ? daysBetweenDateKeys(lastActiveDate, todayKey)
      : null;

    const streakIsLive =
      daysSinceLastActive !== null &&
      daysSinceLastActive >= 0 &&
      daysSinceLastActive <= 1;

    const days = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setUTCDate(today.getUTCDate() - i);

      const dateKey = utcDateToDateKey(date);

      const daysBeforeLastActive = lastActiveDate
        ? daysBetweenDateKeys(dateKey, lastActiveDate)
        : null;

      const isActive =
        streakIsLive &&
        daysBeforeLastActive !== null &&
        daysBeforeLastActive >= 0 &&
        daysBeforeLastActive < Number(currentStreak || 0);

      days.push({
        dateKey,
        dayName: new Intl.DateTimeFormat("en-US", {
          timeZone: "UTC",
          weekday: "short",
        })
          .format(date)
          .toUpperCase(),
        dateNum: date.getUTCDate(),
        isActive,
      });
    }

    return days;
  }, [lastActiveDate, currentStreak]);

  return (
    <div className="border-t border-[#E6DFDC] pt-7">
      <h3 className="mt-1 text-xl font-bold text-[#221919]">
        Weekly check-ins
      </h3>

      <div className="mt-5 grid grid-cols-7 gap-2">
        {weekDays.map((day) => (
          <div
            key={day.dateKey}
            className={`flex flex-col items-center justify-center gap-2 py-3.5 transition-transform duration-200 hover:-translate-y-0.5 ${
              day.isActive
                ? "bg-[#991313] text-white"
                : "border border-[#E6DFDC] bg-white text-[#7A6D68]"
            }`}
          >
            <span className="text-[9px] font-bold tracking-wider">
              {day.dayName}
            </span>

            <strong className="text-base">{day.dateNum}</strong>

            {day.isActive ? (
              <Flame
                size={13}
                fill="#E7C988"
                className="text-[#E7C988]"
              />
            ) : (
              <span className="h-[13px]" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Personal Record                                                    */
/* ------------------------------------------------------------------ */

function PersonalRecord({ reader, dailyRank, monthlyRank }) {
  return (
    <div className="border-t border-[#E6DFDC] pt-7">
      <h3 className="mt-1 text-xl font-bold text-[#221919]">
        Points &amp; Rankings
      </h3>

      <div className="mt-5 grid grid-cols-2 gap-6 border-b border-[#EFE9E6] pb-5">
        <div>
          <span className="block text-[9px] font-bold tracking-[1.8px] text-[#991313]">
            CURRENT STREAK POINTS
          </span>

          <strong className="mt-1 block text-2xl font-bold text-[#221919]">
            {formatPoints(reader?.score)}
          </strong>
        </div>

        <div>
          <span className="block text-[9px] font-bold tracking-[1.8px] text-[#8A7C78]">
            LONGEST STREAK
          </span>

          <strong className="mt-1 block text-2xl font-bold text-[#221919]">
            {Number(reader?.longest_streak || 0)}
          </strong>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-6">
        <div>
          <span className="block text-[9px] font-bold tracking-[1.8px] text-[#8A7C78]">
            CURRENT STREAK RANK
          </span>

          <strong className="mt-1.5 block text-base font-bold text-[#991313]">
            {formatOrdinalRank(dailyRank)}
          </strong>
        </div>

        <div>
          <span className="block text-[9px] font-bold tracking-[1.8px] text-[#8A7C78]">
            PREVIOUS MONTH RANK
          </span>

          <strong className="mt-1.5 block text-base font-bold text-[#221919]">
            {formatOrdinalRank(monthlyRank)}
          </strong>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Player Current Streak Section                                      */
/* ------------------------------------------------------------------ */

function PlayerWatch({ reader, onRefresh, loading }) {
  const current = Number(reader?.current_streak || 0);

  const title = titleFor(current);

  const nextMilestone =
    TITLES.slice(1).find((item) => item.min > current) || null;

  const prevMilestone =
    [...TITLES].reverse().find((item) => item.min <= current)?.min ?? 0;

  const daysToNext = nextMilestone ? nextMilestone.min - current : 0;

  return (
    <div className="border-t border-[#E6DFDC] pt-8">
      <div className="mb-7 flex items-center justify-between gap-4">
        <div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#221919] sm:text-3xl">
            Build your consistency
          </h2>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh rankings"
          className="grid h-10 w-10 place-items-center rounded-full border border-[#DFD5D0] bg-white text-[#991313] transition hover:border-[#991313] hover:bg-[#991313] hover:text-white disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "lb-spin" : ""}
          />
        </button>
      </div>

      <div className="grid items-center gap-8 md:grid-cols-[auto_1fr] md:gap-12">
        <div className="mx-auto md:mx-0">
          <StreakRing
            current={current}
            prev={prevMilestone}
            next={nextMilestone?.min}
          />
        </div>

        <div className="text-center md:text-left">
          <h3 className="text-2xl font-bold leading-tight text-[#221919] sm:text-3xl">
            {nextMilestone ? (
              <>
                {daysToNext} more{" "}
                {daysToNext === 1 ? "day" : "days"} to{" "}
                <span className="text-[#991313]">
                  {nextMilestone.name}
                </span>
              </>
            ) : (
              <>
                You have reached{" "}
                <span className="text-[#991313]">The Faithful</span>
              </>
            )}
          </h3>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-[#6E625E] md:mx-0">
            {current > 0
              ? `You are currently on a ${formatDays(current)} reading streak. Keep your consistency going by completing each day's devotional. Your next milestone is ${nextMilestone?.name || "The Faithful"}.`
              : "Your next streak begins with today's devotional. Complete your reading and start building a consistent daily habit."}
          </p>

          <div className="mt-6 inline-flex items-center gap-2 border-b-2 border-[#991313] pb-1.5 text-xs font-bold uppercase tracking-[1.6px] text-[#991313]">
            Current level: {title.name}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Loading State                                                      */
/* ------------------------------------------------------------------ */

function LoadingState() {
  return (
    <div className="min-h-screen bg-[#FAF8F6] p-6 sm:p-12">
      <div className="mx-auto max-w-[1120px] space-y-8">
        <div className="lb-skeleton h-[78vh] w-full" />
        <div className="lb-skeleton h-48 w-full" />
        <div className="lb-skeleton h-64 w-full" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Page                                                          */
/* ------------------------------------------------------------------ */

export default function Leaderboard() {
  const [monthlyReaders, setMonthlyReaders] = useState([]);
  const [dailyReaders, setDailyReaders] = useState([]);
  const [currentReader, setCurrentReader] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLeaderboards = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        { data: authData, error: authError },
        { data: monthlyData, error: monthlyError },
        { data: dailyData, error: dailyError },
      ] = await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc("get_previous_month_devotional_leaderboard"),
        supabase.rpc("get_current_streak_points_leaderboard"),
      ]);

      if (authError) throw authError;
      if (monthlyError) throw monthlyError;
      if (dailyError) throw dailyError;

      const userId = authData?.user?.id || null;

      const allDailyReaders = Array.isArray(dailyData)
        ? dailyData
        : [];

      setCurrentUserId(userId);

      setCurrentReader(
        allDailyReaders.find((reader) => reader.id === userId) || null
      );

      const qualifiedMonthly = (
        Array.isArray(monthlyData) ? monthlyData : []
      )
        .filter((reader) => Number(reader.monthly_points) > 0)
        .sort(
          (a, b) =>
            Number(a.rank_position) - Number(b.rank_position)
        );

      /*
       * Only readers with positive current-streak points qualify.
       * Sort by points, then name for stable ordering.
       */
      const qualifiedDaily = allDailyReaders
        .filter((reader) => Number(reader.score) > 0)
        .sort((a, b) => {
          const scoreDifference =
            Number(b.score) - Number(a.score);

          if (scoreDifference !== 0) return scoreDifference;

          return String(a.name || "").localeCompare(
            String(b.name || "")
          );
        });

      setMonthlyReaders(qualifiedMonthly);
      setDailyReaders(qualifiedDaily);
    } catch (err) {
      console.error("Leaderboard loading error:", err);
      setError("We couldn't load the rankings. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboards();
  }, [loadLeaderboards]);

  /*
   * Use the same competition-ranking rules as the displayed standings.
   * This ensures personal rank agrees with podium/list ranks.
   */
  const rankedDailyReaders = useMemo(
    () => assignCompetitionRanks(dailyReaders, "score"),
    [dailyReaders]
  );

  const dailyRank = useMemo(() => {
    const reader = rankedDailyReaders.find(
      (item) => item.id === currentUserId
    );

    return reader ? reader.rank : null;
  }, [rankedDailyReaders, currentUserId]);

  const monthlyRank = useMemo(() => {
    const reader = monthlyReaders.find(
      (item) => item.id === currentUserId
    );

    return reader ? Number(reader.rank_position) : null;
  }, [monthlyReaders, currentUserId]);

  const monthlyWinner = monthlyReaders[0] || null;

  const isInitialLoading =
    loading &&
    !currentReader &&
    !monthlyReaders.length &&
    !dailyReaders.length;

  return (
    <main className="min-h-screen w-full bg-[#FAF8F6] text-[#221919]">
      <style>{embeddedStyles}</style>

      {isInitialLoading ? (
        <LoadingState />
      ) : error ? (
        <div className="flex min-h-screen items-center justify-center px-6">
          <div className="max-w-md border-t-2 border-[#991313] bg-white px-8 py-12 text-center">
            <Flame size={28} className="mx-auto mb-4 text-[#991313]" />

            <p className="text-sm font-medium text-[#221919]">
              {error}
            </p>

            <button
              type="button"
              onClick={loadLeaderboards}
              className="mt-6 bg-[#991313] px-6 py-3 text-xs font-bold uppercase tracking-[1.8px] text-white transition hover:bg-[#770D0D]"
            >
              Try again
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Previous completed month's champion */}
          <SovereignHero reader={monthlyWinner} />

          <div className="mx-auto max-w-[1120px] space-y-12 px-5 py-12 sm:px-8 sm:py-16">

            {/* Current uninterrupted reading streak standings */}
            <DailyStandings
              dailyReaders={dailyReaders}
              currentUserId={currentUserId}
            />

            <PlayerWatch
              reader={currentReader}
              onRefresh={loadLeaderboards}
              loading={loading}
            />

            <div className="grid gap-10 md:grid-cols-2 md:gap-12">
              <WeeklyCheckins
                lastActiveDate={currentReader?.last_devotional_date}
                currentStreak={Number(
                  currentReader?.current_streak || 0
                )}
              />

              <PersonalRecord
                reader={currentReader}
                dailyRank={dailyRank}
                monthlyRank={monthlyRank}
              />
            </div>
          </div>
        </>
      )}
    </main>
  );
}
