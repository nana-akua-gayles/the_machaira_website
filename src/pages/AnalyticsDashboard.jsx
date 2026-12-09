
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";

const PAGE_SIZE = 20;
const GHANA_TIME_ZONE = "Africa/Accra";

const PERIODS = [
  { label: "Weekly", value: 7, title: "Weekly Website Report" },
  { label: "Monthly", value: 30, title: "Monthly Website Report" },
  { label: "Yearly", value: 365, title: "Annual Website Report" },
];

const number = (value) =>
  Number(value || 0).toLocaleString("en-GB");

const shortNumber = (value) => {
  const n = Number(value || 0);
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}m`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return number(n);
};

function getGhanaDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: GHANA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(dateString, amount) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

const dateLabel = (value) =>
  value
    ? new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";

const dayLabel = (value, yearly = false) =>
  value
    ? new Date(`${value}T00:00:00Z`).toLocaleDateString("en-GB", {
        day: yearly ? undefined : "numeric",
        month: "short",
        ...(yearly ? { year: "2-digit" } : {}),
        timeZone: "UTC",
      })
    : "";

const formatGhanaTime = (value) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: GHANA_TIME_ZONE,
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(new Date(value))
    : "—";

const csvCell = (value) =>
  `"${String(value ?? "").replaceAll('"', '""')}"`;

function pageName(path) {
  if (path === "/") return "Home";

  return String(path || "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function downloadCSV(filename, rows) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Icon({ name, size = 17 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  const paths = {
    refresh: (
      <>
        <path d="M20 7v5h-5" />
        <path d="M4 17v-5h5" />
        <path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" />
      </>
    ),
    download: (
      <>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <path d="m7 10 5 5 5-5M12 15V3" />
      </>
    ),
    print: (
      <>
        <path d="M6 9V2h12v7" />
        <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <path d="M6 14h12v8H6z" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
  };

  return <svg {...common}>{paths[name]}</svg>;
}

function MetricCard({ label, value, detail, featured = false }) {
  return (
    <div
      className={`w-full max-w-[230px] rounded-xl border p-4 ${
        featured
          ? "border-[#991313] bg-[#991313] text-white"
          : "border-[#eee8e1] bg-white text-[#211d1a]"
      }`}
    >
      <p
        className={`text-xs font-medium ${
          featured ? "text-white/75" : "text-[#89817a]"
        }`}
      >
        {label}
      </p>

      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
        {number(value)}
      </p>

      {detail && (
        <p
          className={`mt-1 text-[10px] leading-relaxed ${
            featured ? "text-white/65" : "text-[#a29a92]"
          }`}
        >
          {detail}
        </p>
      )}
    </div>
  );
}

function MetricGrid({ children }) {
  return (
    <div className="grid grid-cols-2 justify-items-start gap-3 lg:grid-cols-4">
      {children}
    </div>
  );
}

function Panel({ title, action, children, className = "" }) {
  return (
    <section
      className={`rounded-2xl border border-[#eee8e1] bg-white p-5 sm:p-7 ${className}`}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold tracking-tight text-[#211d1a]">
          {title}
        </h3>
        {action}
      </div>

      {children}
    </section>
  );
}

function ActivityChart({ data = [], yearly = false }) {
  const width = 760;
  const height = 245;
  const left = 42;
  const right = 12;
  const top = 18;
  const bottom = 34;

  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const getDate = (item) => item.date || item.day;
  const getViews = (item) => Number(item.page_views ?? item.views ?? 0);
  const getReads = (item) => Number(item.devotional_reads || 0);

  const max = Math.max(
    1,
    ...data.map((item) => Math.max(getViews(item), getReads(item)))
  );

  const x = (index) =>
    left +
    (data.length <= 1
      ? plotWidth / 2
      : (index / (data.length - 1)) * plotWidth);

  const y = (value) =>
    top + plotHeight - (Number(value || 0) / max) * plotHeight;

  const makePath = (getter) =>
    data
      .map(
        (item, index) =>
          `${index === 0 ? "M" : "L"} ${x(index)} ${y(getter(item))}`
      )
      .join(" ");

  const viewPath = makePath(getViews);
  const readPath = makePath(getReads);

  const areaPath = data.length
    ? `${viewPath} L ${x(data.length - 1)} ${
        top + plotHeight
      } L ${x(0)} ${top + plotHeight} Z`
    : "";

  const labelIndexes = data
    .map((_, index) => index)
    .filter((index) => {
      if (data.length <= 8) return true;
      const step = Math.ceil(data.length / 7);
      return index % step === 0 || index === data.length - 1;
    });

  if (!data.length) {
    return (
      <div className="grid h-[245px] place-items-center text-sm text-[#a29a92]">
        No activity recorded for this period.
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-5 pb-5">
        <div className="flex items-center gap-2 text-xs text-[#716a64]">
          <span className="h-2 w-2 rounded-full bg-[#991313]" />
          Website page views
        </div>

        <div className="flex items-center gap-2 text-xs text-[#716a64]">
          <span className="h-2 w-2 rounded-full bg-[#c6a47d]" />
          Devotional readings
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Website page views and devotional readings over time"
      >
        {[0, 1, 2, 3].map((line) => {
          const yy = top + (plotHeight / 3) * line;

          return (
            <g key={line}>
              <line
                x1={left}
                y1={yy}
                x2={width - right}
                y2={yy}
                stroke="#f0ece7"
                strokeDasharray="4 5"
              />

              <text
                x={left - 9}
                y={yy + 4}
                fontSize="10"
                textAnchor="end"
                fill="#aaa199"
              >
                {shortNumber(Math.round(max - (max / 3) * line))}
              </text>
            </g>
          );
        })}

        <defs>
          <linearGradient id="activityArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#991313" stopOpacity=".16" />
            <stop offset="100%" stopColor="#991313" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={areaPath} fill="url(#activityArea)" />

        <path
          d={viewPath}
          fill="none"
          stroke="#991313"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <path
          d={readPath}
          fill="none"
          stroke="#c6a47d"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="5 5"
        />

        {data.map((item, index) => (
          <g key={getDate(item) || index}>
            <circle
              cx={x(index)}
              cy={y(getViews(item))}
              r="3.5"
              fill="#991313"
              stroke="white"
              strokeWidth="2"
            />
            <title>
              {getDate(item)}: {number(getViews(item))} page views,{" "}
              {number(getReads(item))} devotional readings
            </title>
          </g>
        ))}

        {labelIndexes.map((index) => (
          <text
            key={getDate(data[index]) || index}
            x={x(index)}
            y={height - 7}
            fontSize="10"
            textAnchor="middle"
            fill="#99918a"
          >
            {dayLabel(getDate(data[index]), yearly)}
          </text>
        ))}
      </svg>
    </div>
  );
}

function HorizontalBars({ items = [], labelKey, valueKey }) {
  const max = Math.max(
    1,
    ...items.map((item) => Number(item[valueKey] || 0))
  );

  if (!items.length) {
    return (
      <p className="py-5 text-sm text-[#99918a]">
        No information available for this period.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {items.map((item, index) => {
        const value = Number(item[valueKey] || 0);
        const label =
          labelKey === "page_path"
            ? pageName(item[labelKey])
            : item[labelKey];

        return (
          <div key={item[labelKey] || index}>
            <div className="mb-2 flex items-center justify-between gap-4">
              <span className="min-w-0 truncate text-sm text-[#625b55]">
                {label}
              </span>

              <span className="shrink-0 text-xs font-semibold tabular-nums text-[#211d1a]">
                {number(value)}
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-[#f1ede8]">
              <div
                className="h-full rounded-full bg-[#991313] transition-all duration-700"
                style={{ width: `${(value / max) * 100}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ReadershipBreakdown({ traffic }) {
  const registered = Number(traffic?.registered_readers || 0);
  const guests = Number(traffic?.guest_readers || 0);
  const total = registered + guests;

  const registeredPercent = total ? (registered / total) * 100 : 0;

  return (
    <div>
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="text-3xl font-semibold tracking-tight text-[#211d1a]">
            {number(total)}
          </p>
          <p className="mt-1 text-xs text-[#99918a]">
            Tracked reader identifiers
          </p>
        </div>

        <span className="text-xs text-[#99918a]">Selected period</span>
      </div>

      <div className="mb-6 flex h-3 overflow-hidden rounded-full bg-[#f1ede8]">
        <div
          className="h-full bg-[#991313]"
          style={{ width: `${registeredPercent}%` }}
        />
        <div
          className="h-full bg-[#c6a47d]"
          style={{ width: `${100 - registeredPercent}%` }}
        />
      </div>

      <div className="grid grid-cols-2 gap-5">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#991313]" />
            <span className="text-xs text-[#77716c]">Registered</span>
          </div>
          <p className="text-2xl font-semibold text-[#211d1a]">
            {number(registered)}
          </p>
          <p className="mt-1 text-[11px] text-[#99918a]">
            {registeredPercent.toFixed(1)}% of tracked identifiers
          </p>
        </div>

        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#c6a47d]" />
            <span className="text-xs text-[#77716c]">Guest browsers</span>
          </div>
          <p className="text-2xl font-semibold text-[#211d1a]">
            {number(guests)}
          </p>
          <p className="mt-1 text-[11px] text-[#99918a]">
            {(100 - registeredPercent).toFixed(1)}% of tracked identifiers
          </p>
        </div>
      </div>
    </div>
  );
}

function RetentionPanel({ readership }) {
  return (
    <Panel title="Reader Retention">
      <div className="grid grid-cols-2 gap-6">
        <div>
          <p className="text-xs text-[#928981]">Returning readers</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#211d1a]">
            {number(readership?.returning_readers)}
          </p>
        </div>

        <div>
          <p className="text-xs text-[#928981]">First-time readers</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#211d1a]">
            {number(readership?.first_time_readers)}
          </p>
        </div>
      </div>
    </Panel>
  );
}

function PopularEpisodes({ items = [] }) {
  return (
    <Panel title="Most-Read Devotional Episodes">
      {items.length ? (
        <div className="space-y-5">
          {items.map((episode, index) => (
            <div
              key={episode.episode_number ?? index}
              className="flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#211d1a]">
                  Episode {episode.episode_number}
                </p>
                <p className="mt-1 text-xs text-[#928981]">
                  {number(episode.registered_reads)} registered ·{" "}
                  {number(episode.guest_reads)} guest reads
                </p>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold tabular-nums text-[#211d1a]">
                  {number(episode.unique_readers)}
                </p>
                <p className="mt-1 text-[10px] text-[#928981]">Readers</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-5 text-sm text-[#99918a]">
          No devotional reading data for this period.
        </p>
      )}
    </Panel>
  );
}

function getActivityDetails(activity) {
  const type = activity.event_type;

  const labels = {
    page_view: "Viewed a page",
    devotional_read: "Completed a devotional reading",
    guest_devotional_read: "Guest completed a devotional reading",
    devotional_comment: "Posted a comment",
    devotional_reply: "Replied to a comment",
    devotional_like: "Liked a comment",
  };

  const actor =
    activity.member_name ||
    activity.guest_name ||
    (activity.user_id ? "Registered member" : "Guest visitor");

  let detail = activity.page_path
    ? pageName(activity.page_path)
    : "";

  if (
    type === "devotional_read" ||
    type === "guest_devotional_read"
  ) {
    detail = activity.episode_number
      ? `Episode ${activity.episode_number}`
      : "Devotional";
  }

  if (
    type === "devotional_comment" ||
    type === "devotional_reply" ||
    type === "devotional_like"
  ) {
    detail = activity.episode_number
      ? `Episode ${activity.episode_number}`
      : "Devotional discussion";
  }

  return {
    label: labels[type] || "Website activity",
    actor,
    detail,
    isPageView: type === "page_view",
  };
}

function DailyActivity() {
  const [activityDate, setActivityDate] = useState(getGhanaDateString);
  const [activityMode, setActivityMode] = useState("engagement");
  const [activities, setActivities] = useState([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState("");
  const [page, setPage] = useState(0);

  const loadDailyActivity = useCallback(async () => {
    if (!activityDate) return;

    setActivityLoading(true);
    setActivityError("");

    try {
      const { data, error } = await supabase.rpc(
        "get_website_daily_activity",
        {
          p_start_date: activityDate,
          p_end_date: activityDate,
        }
      );

      if (error) throw error;

      setActivities(data || []);
      setPage(0);
    } catch (err) {
      setActivities([]);
      setActivityError(
        err.message || "Unable to load daily website activity."
      );
    } finally {
      setActivityLoading(false);
    }
  }, [activityDate]);

  useEffect(() => {
    loadDailyActivity();
  }, [loadDailyActivity]);

  const visibleActivities = useMemo(() => {
    if (activityMode === "engagement") {
      return activities.filter(
        (activity) => activity.event_type !== "page_view"
      );
    }

    return activities;
  }, [activities, activityMode]);

  const totals = useMemo(() => {
    const pageViews = activities.filter(
      (item) => item.event_type === "page_view"
    );

    const reads = activities.filter((item) =>
      ["devotional_read", "guest_devotional_read"].includes(
        item.event_type
      )
    );

    const comments = activities.filter(
      (item) => item.event_type === "devotional_comment"
    );

    const replies = activities.filter(
      (item) => item.event_type === "devotional_reply"
    );

    const likes = activities.filter(
      (item) => item.event_type === "devotional_like"
    );

    const registeredReaders = new Set(
      reads
        .filter((item) => item.user_id)
        .map((item) => item.user_id)
    );

    const guestReaders = new Set(
      reads
        .filter((item) => !item.user_id && item.visitor_id)
        .map((item) => item.visitor_id)
    );

    const visitors = new Set(
      pageViews
        .filter((item) => item.visitor_id)
        .map((item) => item.visitor_id)
    );

    return {
      pageViews: pageViews.length,
      visitors: visitors.size,
      reads: reads.length,
      registeredReaders: registeredReaders.size,
      guestReaders: guestReaders.size,
      comments: comments.length,
      replies: replies.length,
      likes: likes.length,
    };
  }, [activities]);

  const pageCount = Math.ceil(visibleActivities.length / PAGE_SIZE);

  const paginatedActivities = visibleActivities.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE
  );

  useEffect(() => {
    setPage(0);
  }, [activityMode]);

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-[#991313]">
            Daily analysis
          </p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#211d1a]">
            Activity by day
          </h2>
          <p className="mt-1 text-xs text-[#928981]">
            Review individual website activity in Ghana time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-[#eae4dd] bg-white px-3 py-2.5">
            <Icon name="calendar" size={15} />
            <input
              type="date"
              value={activityDate}
              max={getGhanaDateString()}
              onChange={(event) => setActivityDate(event.target.value)}
              className="min-w-0 bg-transparent text-xs text-[#514c47] outline-none"
            />
          </label>

          <button
            type="button"
            onClick={loadDailyActivity}
            disabled={activityLoading}
            className="rounded-xl border border-[#e5ded6] bg-white px-4 py-2.5 text-xs font-semibold text-[#514c47] transition hover:border-[#991313] hover:text-[#991313] disabled:opacity-50"
          >
            {activityLoading ? "Updating..." : "Refresh day"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <MetricCard label="Page views" value={totals.pageViews} />
        <MetricCard label="Distinct browser visitors" value={totals.visitors} />
        <MetricCard label="Devotional readings" value={totals.reads} featured />
        <MetricCard label="Registered readers" value={totals.registeredReaders} />
        <MetricCard label="Guest readers" value={totals.guestReaders} />
        <MetricCard label="Comments" value={totals.comments} />
        <MetricCard label="Replies" value={totals.replies} />
        <MetricCard label="Likes" value={totals.likes} />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#eee8e1] bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#eee8e1] p-5 sm:flex-row sm:items-center sm:px-7">
          <div>
            <h3 className="text-[15px] font-semibold text-[#211d1a]">
              Activity timeline
            </h3>
            <p className="mt-1 text-xs text-[#928981]">
              {dateLabel(activityDate)} · Africa/Accra
            </p>
          </div>

          <div className="flex rounded-xl border border-[#eae4dd] bg-[#faf9f7] p-1">
            <button
              type="button"
              onClick={() => setActivityMode("engagement")}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                activityMode === "engagement"
                  ? "bg-[#991313] text-white"
                  : "text-[#817970] hover:text-[#211d1a]"
              }`}
            >
              Engagement
            </button>

            <button
              type="button"
              onClick={() => setActivityMode("all")}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                activityMode === "all"
                  ? "bg-[#991313] text-white"
                  : "text-[#817970] hover:text-[#211d1a]"
              }`}
            >
              All activity
            </button>
          </div>
        </div>

        {activityError && (
          <div className="m-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            {activityError}
          </div>
        )}

        {activityLoading ? (
          <div className="grid min-h-[220px] place-items-center text-sm text-[#928981]">
            <div className="flex items-center gap-3">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#eadbd6] border-t-[#991313]" />
              Loading daily activity
            </div>
          </div>
        ) : activityError ? null : paginatedActivities.length ? (
          <div className="divide-y divide-[#f0ece7]">
            {paginatedActivities.map((activity) => {
              const details = getActivityDetails(activity);

              return (
                <div
                  key={`${activity.event_type}-${activity.activity_id}`}
                  className="flex flex-col gap-2 px-5 py-4 transition hover:bg-[#faf9f7] sm:flex-row sm:items-center sm:justify-between sm:px-7"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                        details.isPageView
                          ? "bg-[#c6a47d]"
                          : "bg-[#991313]"
                      }`}
                    />

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#292521]">
                        {details.label}
                      </p>

                      <p className="mt-1 truncate text-xs text-[#716a64]">
                        {details.actor}
                        {details.detail ? ` · ${details.detail}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 pl-5 text-left sm:pl-0 sm:text-right">
                    <p className="text-xs font-medium tabular-nums text-[#514c47]">
                      {formatGhanaTime(activity.activity_time)}
                    </p>

                    <p className="mt-1 text-[10px] text-[#a29a92]">
                      {activity.event_type.replaceAll("_", " ")}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid min-h-[220px] place-items-center px-5 text-center">
            <div>
              <p className="text-sm font-medium text-[#514c47]">
                No activity recorded for this date.
              </p>
              <p className="mt-1 text-xs text-[#a29a92]">
                Try another date or switch to all activity.
              </p>
            </div>
          </div>
        )}

        {!activityLoading && !activityError && visibleActivities.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#eee8e1] px-5 py-4 sm:px-7">
            <p className="text-xs text-[#928981]">
              Showing {page * PAGE_SIZE + 1}–
              {Math.min((page + 1) * PAGE_SIZE, visibleActivities.length)} of{" "}
              {number(visibleActivities.length)} activities
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
                className="rounded-lg border border-[#e8e2db] px-4 py-2 text-xs font-semibold text-[#716a64] transition hover:border-[#991313] hover:text-[#991313] disabled:opacity-35"
              >
                Previous
              </button>

              <button
                type="button"
                disabled={page + 1 >= pageCount}
                onClick={() =>
                  setPage((value) => Math.min(pageCount - 1, value + 1))
                }
                className="rounded-lg border border-[#e8e2db] px-4 py-2 text-xs font-semibold text-[#716a64] transition hover:border-[#991313] hover:text-[#991313] disabled:opacity-35"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function AnalyticsDashboard() {
  const [tab, setTab] = useState("overview");
  const [days, setDays] = useState(30);
  const [traffic, setTraffic] = useState(null);
  const [users, setUsers] = useState(null);
  const [userList, setUserList] = useState([]);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [userLoading, setUserLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const selectedPeriod =
    PERIODS.find((period) => period.value === days) || PERIODS[1];

  const generatedAt = new Date();

  const reportDates = useMemo(() => {
    const end = getGhanaDateString();

    return {
      start: shiftDate(end, -(days - 1)),
      end,
    };
  }, [days]);

  const reportRange = useMemo(
    () =>
      `${dateLabel(reportDates.start)} – ${dateLabel(reportDates.end)}`,
    [reportDates]
  );

  const overview = traffic?.overview || {};
  const readership = traffic?.readership || {};

  const loadOverview = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      try {
        const [trafficResult, usersResult] = await Promise.all([
          supabase.rpc("get_website_dashboard_summary", {
            p_start_date: reportDates.start,
            p_end_date: reportDates.end,
          }),

          supabase.rpc("get_user_analytics_summary"),
        ]);

        if (trafficResult.error) throw trafficResult.error;
        if (usersResult.error) throw usersResult.error;

        setTraffic(trafficResult.data || {});
        setUsers(usersResult.data || {});
      } catch (err) {
        setError(err.message || "Unable to load website analytics.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [reportDates]
  );

  const loadUserList = useCallback(async () => {
    setUserLoading(true);
    setError("");

    try {
      const { data, error: requestError } = await supabase.rpc(
        "get_analytics_users",
        {
          p_search: search.trim() || null,
          p_limit: PAGE_SIZE,
          p_offset: offset,
        }
      );

      if (requestError) throw requestError;

      setUserList(data || []);
    } catch (err) {
      setError(err.message || "Unable to load community records.");
      setUserList([]);
    } finally {
      setUserLoading(false);
    }
  }, [search, offset]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab !== "community") return;

    const timer = setTimeout(loadUserList, 300);
    return () => clearTimeout(timer);
  }, [tab, loadUserList]);

  const exportReport = () => {
    if (!traffic) return;

    const dailyActivity = traffic.daily_activity || [];
    const popularPages = traffic.popular_pages || [];
    const popularEpisodes = traffic.popular_episodes || [];

    const reportDate = new Date().toLocaleString("en-GB");

    const rows = [
      ["MACHAIRA"],
      ["WEBSITE ANALYTICS REPORT"],
      ["Reporting period", selectedPeriod.title],
      ["Dates covered", reportRange],
      ["Timezone", GHANA_TIME_ZONE],
      ["Prepared", reportDate],
      [],
      ["01. WEBSITE ACTIVITY"],
      ["Measure", "Total"],
      ["Website page views", overview.page_views || 0],
      ["Distinct browser visitors", overview.unique_visitors || 0],
      ["Website sessions", overview.sessions || 0],
      [],
      ["02. DEVOTIONAL PARTICIPATION"],
      ["Measure", "Total"],
      ["Total tracked devotional readings", overview.devotional_reads || 0],
      ["Registered tracked readers", overview.registered_readers || 0],
      ["Guest tracked readers", overview.guest_readers || 0],
      ["Registered reading events by top episodes", popularEpisodes.reduce(
        (sum, item) => sum + Number(item.registered_reads || 0),
        0
      )],
      ["Guest reading events by top episodes", popularEpisodes.reduce(
        (sum, item) => sum + Number(item.guest_reads || 0),
        0
      )],
      [],
      ["03. READER RETENTION"],
      ["Measure", "Total"],
      ["Returning readers", readership.returning_readers || 0],
      ["First-time readers", readership.first_time_readers || 0],
      [],
      ["04. COMMUNITY ACCOUNT SUMMARY"],
      ["Measure", "Total"],
      ["Logged-in accounts", users?.total_users || 0],
      ["New accounts in the last 30 days", users?.new_users_30_days || 0],
      ["Members active today", users?.daily_active_users || 0],
      ["Members active this week", users?.weekly_active_users || 0],
      ["Members active this month", users?.monthly_active_users || 0],
      ["Google accounts", users?.google_users || 0],
      ["Email accounts", users?.email_users || 0],
      [],
      ["05. DAILY WEBSITE ACTIVITY"],
      [
        "Date",
        "Page views",
        "Distinct visitors",
        "Devotional readings",
        "Comments",
        "Replies",
        "Likes",
      ],
      ...dailyActivity.map((item) => [
        item.date || item.day,
        item.page_views ?? item.views ?? 0,
        item.visitors || 0,
        item.devotional_reads || 0,
        item.comments || 0,
        item.replies || 0,
        item.likes || 0,
      ]),
      [],
      ["06. MOST VISITED PAGES"],
      ["Page", "Page views"],
      ...popularPages.map((item) => [
        pageName(item.page_path),
        item.views || 0,
      ]),
      [],
      ["07. MOST-READ DEVOTIONAL EPISODES"],
      ["Episode", "Registered reads", "Guest reads", "Unique readers"],
      ...popularEpisodes.map((item) => [
        item.episode_number,
        item.registered_reads || 0,
        item.guest_reads || 0,
        item.unique_readers || 0,
      ]),
      [],
      ["REPORT NOTES"],
      [
        "Reader counts represent identifiers recorded by the website analytics event system for the selected period.",
      ],
      [
        "Guest reader counts are based on browser identifiers and do not represent verified individual identities.",
      ],
      [
        "Registered and guest reading event totals in the top-episode section cover only the episodes listed in that ranking.",
      ],
      [
        "Community account figures are supplied by the membership summary and are not presented as website-origin registrations.",
      ],
      [],
      ["Machaira Ministry"],
    ];

    const filename = `Machaira-Website-Analytics-${days}-Days-${getGhanaDateString()}.csv`;

    downloadCSV(filename, rows);
  };

  const refresh = () => {
    if (tab === "community") {
      loadUserList();
    } else {
      loadOverview(true);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f6f3] px-4 py-6 text-[#211d1a] sm:px-7 sm:py-9 lg:px-10">
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-8 flex flex-col justify-between gap-6 border-b border-[#e8e2db] pb-7 lg:flex-row lg:items-end">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.055em] text-[#211d1a] sm:text-5xl">
              WEBSITE ANALYTICS
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              onClick={refresh}
              disabled={refreshing || loading || userLoading}
              className="flex items-center gap-2 rounded-xl border border-[#e5ded6] bg-white px-4 py-3 text-xs font-semibold text-[#514c47] transition hover:border-[#991313] hover:text-[#991313] disabled:opacity-50"
            >
              <Icon name="refresh" size={15} />
              {refreshing || userLoading ? "Updating" : "Refresh"}
            </button>

            {tab === "overview" && (
              <button
                onClick={exportReport}
                disabled={!traffic}
                className="flex items-center gap-2 rounded-xl bg-[#991313] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#7f1010] disabled:opacity-50"
              >
                <Icon name="download" size={15} />
                Download report
              </button>
            )}

            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-xl border border-[#e5ded6] bg-white px-4 py-3 text-xs font-semibold text-[#514c47] transition hover:border-[#991313] hover:text-[#991313]"
            >
              <Icon name="print" size={15} />
              Save as PDF
            </button>
          </div>
        </header>

        <div className="mb-7 hidden print:block">
          <div className="border-b-2 border-[#991313] pb-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#991313]">
              MACHAIRA
            </p>

            <h2 className="mt-2 text-2xl font-semibold text-[#211d1a]">
              {tab === "overview"
                ? selectedPeriod.title
                : "Community Report"}
            </h2>

            <p className="mt-2 text-xs text-[#716a64]">
              {tab === "overview" ? reportRange : "Registered community"}
            </p>

            <p className="mt-1 text-[10px] text-[#928981]">
              Prepared: {generatedAt.toLocaleString("en-GB")}
            </p>
          </div>
        </div>

        <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-center print:hidden">
          <nav className="flex gap-1 rounded-xl border border-[#eae4dd] bg-white p-1">
            {[
              { id: "overview", label: "Overview" },
              { id: "community", label: "Community" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-5 py-2.5 text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-[#991313] text-white shadow-sm"
                    : "text-[#817970] hover:text-[#211d1a]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {tab === "overview" && (
            <div className="flex rounded-xl border border-[#eae4dd] bg-white p-1">
              {PERIODS.map((period) => (
                <button
                  key={period.value}
                  onClick={() => setDays(period.value)}
                  className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                    days === period.value
                      ? "bg-[#f4eae7] text-[#991313]"
                      : "text-[#817970] hover:text-[#211d1a]"
                  }`}
                >
                  {period.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-100 bg-red-50 px-5 py-4 text-sm text-red-700 print:hidden">
            {error}
          </div>
        )}

        {tab === "overview" &&
          (loading ? (
            <div className="grid min-h-[400px] place-items-center text-sm text-[#928981] print:hidden">
              <div className="flex items-center gap-3">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#eadbd6] border-t-[#991313]" />
                Preparing website report
              </div>
            </div>
          ) : (
            <div className="space-y-7 animate-[fadeIn_.3s_ease-out]">
              <section>
                <div className="mb-4">
                  <h2 className="text-sm font-semibold text-[#514c47]">
                    Website Activity
                  </h2>
                </div>

                <MetricGrid>
                  <MetricCard
                    label="Page views"
                    value={overview.page_views}
                    featured
                  />
                  <MetricCard
                    label="Distinct visitors"
                    value={overview.unique_visitors}
                  />
                  <MetricCard
                    label="Website sessions"
                    value={overview.sessions}
                  />
                  <MetricCard
                    label="Logged-in accounts"
                    value={users?.total_users}
                    detail={`${number(users?.new_users_30_days)} new accounts in the last 30 days`}
                  />
                </MetricGrid>
              </section>

              <Panel
                title="Website Visits & Devotional Readings"
                action={
                  <span className="rounded-lg bg-[#f7f4f0] px-3 py-2 text-[10px] font-semibold text-[#817970]">
                    {selectedPeriod.label}
                  </span>
                }
              >
                <ActivityChart
                  data={traffic?.daily_activity || []}
                  yearly={days === 365}
                />
              </Panel>

              <section>
                <div className="mb-4">
                  <h2 className="text-sm font-semibold text-[#514c47]">
                    Devotional Participation
                  </h2>
                </div>

                <MetricGrid>
                  <MetricCard
                    label="Tracked reader identifiers"
                    value={
                      Number(overview.registered_readers || 0) +
                      Number(overview.guest_readers || 0)
                    }
                    featured
                  />
                  <MetricCard
                    label="Registered readers"
                    value={overview.registered_readers}
                  />
                  <MetricCard
                    label="Guest readers"
                    value={overview.guest_readers}
                  />
                  <MetricCard
                    label="Completed readings"
                    value={overview.devotional_reads}
                  />
                </MetricGrid>
              </section>

              <div className="grid gap-7 lg:grid-cols-2">
                <Panel title="Participation">
                  <ReadershipBreakdown traffic={overview} />
                </Panel>

                <Panel title="Community">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-8">
                    {[
                      ["Active today", users?.daily_active_users],
                      ["Active this week", users?.weekly_active_users],
                      ["Active this month", users?.monthly_active_users],
                      ["New accounts", users?.new_users_30_days],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-xs text-[#928981]">{label}</p>
                        <p className="mt-2 text-3xl font-semibold tracking-tight text-[#211d1a]">
                          {number(value)}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-8 border-t border-[#eee8e1] pt-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#928981]">Google accounts</span>
                      <strong className="text-[#211d1a]">
                        {number(users?.google_users)}
                      </strong>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs">
                      <span className="text-[#928981]">Email accounts</span>
                      <strong className="text-[#211d1a]">
                        {number(users?.email_users)}
                      </strong>
                    </div>
                  </div>
                </Panel>
              </div>

              <div className="grid gap-7 lg:grid-cols-2">
                <Panel title="Most Visited Pages">
                  <HorizontalBars
                    items={traffic?.popular_pages || []}
                    labelKey="page_path"
                    valueKey="views"
                  />
                </Panel>

                <RetentionPanel readership={readership} />
              </div>

              <PopularEpisodes items={traffic?.popular_episodes || []} />

              <Panel title="Website Engagement">
                <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
                  {[
                    ["Comments", overview.comments],
                    ["Replies", overview.replies],
                    ["Likes", overview.likes],
                    ["Devotional readings", overview.devotional_reads],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-xs text-[#928981]">{label}</p>
                      <p className="mt-2 text-2xl font-semibold tracking-tight text-[#211d1a]">
                        {number(value)}
                      </p>
                    </div>
                  ))}
                </div>
              </Panel>

              <DailyActivity />
            </div>
          ))}

        {tab === "community" && (
          <section className="animate-[fadeIn_.3s_ease-out]">
            <div className="mb-5">
              <h2 className="text-sm font-semibold text-[#514c47]">
                Community Overview
              </h2>
            </div>

            <div className="mb-7 flex flex-wrap gap-3">
              <MetricCard
                label="Logged-in accounts"
                value={users?.total_users}
                featured
              />
              <MetricCard
                label="New accounts"
                value={users?.new_users_30_days}
              />
              <MetricCard
                label="Active this month"
                value={users?.monthly_active_users}
              />
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#eee8e1] bg-white">
              <div className="flex flex-col justify-between gap-4 border-b border-[#eee8e1] p-5 sm:flex-row sm:items-center sm:px-7">
                <h2 className="text-base font-semibold text-[#211d1a]">
                  Logged-in Users
                </h2>

                <div className="relative w-full sm:max-w-[300px] print:hidden">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a29a92]">
                    <Icon name="search" size={16} />
                  </span>

                  <input
                    type="search"
                    placeholder="Search name or email"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setOffset(0);
                    }}
                    className="w-full rounded-xl border border-[#eee8e1] bg-[#faf9f7] py-3 pl-10 pr-4 text-xs outline-none transition focus:border-[#991313]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left">
                  <thead>
                    <tr className="border-b border-[#eee8e1] bg-[#faf9f7] text-[10px] uppercase tracking-[0.1em] text-[#928981]">
                      <th className="px-6 py-4 font-semibold">Member</th>
                      <th className="px-4 py-4 font-semibold">Date joined</th>
                      <th className="px-4 py-4 font-semibold">Account</th>
                      <th className="px-4 py-4 font-semibold">Readings</th>
                      <th className="px-4 py-4 font-semibold">Streak</th>
                      <th className="px-6 py-4 font-semibold">Last activity</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#f0ece7]">
                    {userLoading ? (
                      <tr>
                        <td
                          colSpan="6"
                          className="py-16 text-center text-sm text-[#928981]"
                        >
                          Loading community records...
                        </td>
                      </tr>
                    ) : userList.length ? (
                      userList.map((user) => (
                        <tr
                          key={user.user_id}
                          className="transition hover:bg-[#faf9f7]"
                        >
                          <td className="px-6 py-5">
                            <p className="text-sm font-semibold text-[#292521]">
                              {user.name || "Unnamed member"}
                            </p>
                            <p className="mt-1 text-xs text-[#928981]">
                              {user.email}
                            </p>
                          </td>

                          <td className="px-4 py-5 text-xs text-[#716a64]">
                            {dateLabel(user.registered_at)}
                          </td>

                          <td className="px-4 py-5">
                            <span className="rounded-full bg-[#f5f1ec] px-3 py-1.5 text-[10px] capitalize text-[#716a64]">
                              {user.provider || "Unknown"}
                            </span>
                          </td>

                          <td className="px-4 py-5 text-sm font-medium tabular-nums">
                            {number(user.devotional_reads)}
                          </td>

                          <td className="px-4 py-5 text-sm font-medium tabular-nums">
                            {number(user.current_streak)}
                          </td>

                          <td className="px-6 py-5 text-xs text-[#716a64]">
                            {dateLabel(user.last_activity)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan="6"
                          className="py-16 text-center text-sm text-[#928981]"
                        >
                          No members found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#eee8e1] px-5 py-4 sm:px-7 print:hidden">
                <p className="text-xs text-[#928981]">
                  Showing {userList.length ? offset + 1 : 0}–
                  {offset + userList.length}
                </p>

                <div className="flex gap-2">
                  <button
                    disabled={offset === 0 || userLoading}
                    onClick={() =>
                      setOffset((value) => Math.max(0, value - PAGE_SIZE))
                    }
                    className="rounded-lg border border-[#e8e2db] px-4 py-2.5 text-xs font-semibold text-[#716a64] transition hover:border-[#991313] hover:text-[#991313] disabled:opacity-35"
                  >
                    Previous
                  </button>

                  <button
                    disabled={userLoading || userList.length < PAGE_SIZE}
                    onClick={() => setOffset((value) => value + PAGE_SIZE)}
                    className="rounded-lg border border-[#e8e2db] px-4 py-2.5 text-xs font-semibold text-[#716a64] transition hover:border-[#991313] hover:text-[#991313] disabled:opacity-35"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(5px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media print {
          @page {
            size: landscape;
            margin: 14mm;
          }

          body {
            background: white !important;
          }

          main {
            padding: 0 !important;
            background: white !important;
          }

          main > div {
            max-width: none !important;
          }

          button,
          nav,
          input,
          select,
          .print\\:hidden {
            display: none !important;
          }

          .print\\:block {
            display: block !important;
          }

          section,
          header,
          footer {
            break-inside: avoid;
          }

          section {
            margin-bottom: 18px;
          }

          .rounded-2xl {
            box-shadow: none !important;
          }

          * {
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }

          svg {
            max-height: 240px;
          }
        }
      `}</style>
    </main>
  );
}

export default AnalyticsDashboard;
