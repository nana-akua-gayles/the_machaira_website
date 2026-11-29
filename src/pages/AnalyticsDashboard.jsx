
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";

const PAGE_SIZE = 20;

const PERIODS = [
  { label: "Weekly", value: 7, title: "Weekly Ministry Report" },
  { label: "Monthly", value: 30, title: "Monthly Ministry Report" },
  { label: "Yearly", value: 365, title: "Annual Ministry Report" },
];

const number = (value) => Number(value || 0).toLocaleString();

const shortNumber = (value) => {
  const n = Number(value || 0);
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}m`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return number(n);
};

const dateLabel = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

const dayLabel = (value, yearly = false) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: yearly ? undefined : "numeric",
    month: "short",
    ...(yearly ? { year: "2-digit" } : {}),
  });

const csvCell = (value) =>
  `"${String(value ?? "").replaceAll('"', '""')}"`;

// Convert page paths into readable labels for the dashboard.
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
  };

  return <svg {...common}>{paths[name]}</svg>;
}

/* Compact ministry statistic */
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

/* Website visits and devotional participation */
function ActivityChart({ data = [], yearly = false }) {
  const width = 760;
  const height = 245;
  const left = 42;
  const right = 12;
  const top = 18;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;

  const reads = data.map(
    (item) =>
      Number(item.registered_reads || 0) +
      Number(item.guest_reads || 0)
  );

  const max = Math.max(
    1,
    ...data.map((item) => Number(item.views || 0)),
    ...reads
  );

  const x = (index) =>
    left +
    (data.length <= 1
      ? plotWidth / 2
      : (index / (data.length - 1)) * plotWidth);

  const y = (value) =>
    top + plotHeight - (Number(value || 0) / max) * plotHeight;

  const viewPath = data
    .map(
      (item, index) =>
        `${index === 0 ? "M" : "L"} ${x(index)} ${y(item.views)}`
    )
    .join(" ");

  const readPath = reads
    .map(
      (value, index) =>
        `${index === 0 ? "M" : "L"} ${x(index)} ${y(value)}`
    )
    .join(" ");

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
          Website visits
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
        aria-label="Website visits and devotional readings over time"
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
          <g key={item.day}>
            <circle
              cx={x(index)}
              cy={y(item.views)}
              r="3.5"
              fill="#991313"
              stroke="white"
              strokeWidth="2"
            />
            <title>
              {item.day}: {number(item.views)} website visits,{" "}
              {number(reads[index])} devotional readings
            </title>
          </g>
        ))}

        {labelIndexes.map((index) => (
          <text
            key={data[index].day}
            x={x(index)}
            y={height - 7}
            fontSize="10"
            textAnchor="middle"
            fill="#99918a"
          >
            {dayLabel(data[index].day, yearly)}
          </text>
        ))}
      </svg>
    </div>
  );
}

function DeviceChart({ items = [] }) {
  const colors = ["#991313", "#c6a47d", "#28384b", "#d9d0c6", "#8d8278"];

  const total = items.reduce(
    (sum, item) => sum + Number(item.views || 0),
    0
  );

  let running = 0;

  const gradient = items.length
    ? items
        .map((item, index) => {
          const start = running;
          const amount = total
            ? (Number(item.views || 0) / total) * 100
            : 0;

          running += amount;

          return `${colors[index % colors.length]} ${start}% ${running}%`;
        })
        .join(", ")
    : "#eee8e1 0% 100%";

  return (
    <div className="flex flex-col items-center gap-8 sm:flex-row">
      <div
        className="relative grid h-44 w-44 shrink-0 place-items-center rounded-full"
        style={{ background: `conic-gradient(${gradient})` }}
      >
        <div className="grid h-[116px] w-[116px] place-items-center rounded-full bg-white text-center">
          <div>
            <p className="text-2xl font-semibold tracking-tight text-[#211d1a]">
              {number(total)}
            </p>
            <p className="mt-1 text-[10px] text-[#99918a]">Total visits</p>
          </div>
        </div>
      </div>

      <div className="w-full space-y-4">
        {items.length ? (
          items.map((item, index) => (
            <div
              key={item.device_type}
              className="flex items-center justify-between gap-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: colors[index % colors.length],
                  }}
                />
                <span className="truncate text-sm capitalize text-[#716a64]">
                  {item.device_type}
                </span>
              </div>

              <span className="text-sm font-semibold tabular-nums text-[#211d1a]">
                {total
                  ? `${(
                      (Number(item.views) / total) *
                      100
                    ).toFixed(1)}%`
                  : "0%"}
              </span>
            </div>
          ))
        ) : (
          <p className="text-sm text-[#99918a]">
            No device information available.
          </p>
        )}
      </div>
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

  const registeredPercent = total
    ? (registered / total) * 100
    : 0;

  return (
    <div>
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="text-3xl font-semibold tracking-tight text-[#211d1a]">
            {number(total)}
          </p>
          <p className="mt-1 text-xs text-[#99918a]">
            Estimated distinct readers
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
            {registeredPercent.toFixed(1)}% of readers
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
            {(100 - registeredPercent).toFixed(1)}% of readers
          </p>
        </div>
      </div>
    </div>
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

  const reportRange = useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - (days - 1));

    return `${dateLabel(start)} – ${dateLabel(end)}`;
  }, [days, traffic]);

  const loadOverview = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      try {
        const [trafficResult, usersResult] = await Promise.all([
          supabase.rpc("get_analytics_summary", {
            p_days: days,
          }),
          supabase.rpc("get_user_analytics_summary"),
        ]);

        if (trafficResult.error) throw trafficResult.error;
        if (usersResult.error) throw usersResult.error;

        setTraffic(trafficResult.data || {});
        setUsers(usersResult.data || {});
      } catch (err) {
        setError(err.message || "Unable to load ministry reports.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [days]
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

  const totals = useMemo(
    () => ({
      registeredReads: Number(traffic?.registered_reads || 0),
      guestReads: Number(traffic?.guest_reads || 0),
      registeredReaders: Number(traffic?.registered_readers || 0),
      guestReaders: Number(traffic?.guest_readers || 0),
    }),
    [traffic]
  );

  const exportReport = () => {
    if (!traffic) return;

    const reportDate = new Date().toLocaleString("en-GB");

    const rows = [
      ["MACHAIRA"],
      ["MINISTRY ACTIVITY REPORT"],
      ["Reporting period", selectedPeriod.title],
      ["Dates covered", reportRange],
      ["Prepared", reportDate],
      [],
      ["01. WEBSITE ACTIVITY"],
      ["Measure", "Total"],
      ["Website page views", traffic.page_views || 0],
      ["Distinct browser visitors", traffic.unique_visitors || 0],
      ["Website sessions", traffic.sessions || 0],
      [],
      ["02. DEVOTIONAL PARTICIPATION"],
      ["Measure", "Total"],
      ["Registered devotional readings", totals.registeredReads],
      ["Guest devotional readings", totals.guestReads],
      ["Total devotional readings", traffic.total_devotional_reads || 0],
      ["Logged-in readers", totals.registeredReaders],
      ["Guest browser readers", totals.guestReaders],
      [
        "Estimated distinct readers",
        totals.registeredReaders + totals.guestReaders,
      ],
      [],
      ["03. COMMUNITY"],
      ["Measure", "Total"],
      ["Registered members", users?.total_users || 0],
      ["New members in the last 30 days", users?.new_users_30_days || 0],
      ["Members active today", users?.daily_active_users || 0],
      ["Members active this week", users?.weekly_active_users || 0],
      ["Members active this month", users?.monthly_active_users || 0],
      ["Google accounts", users?.google_users || 0],
      ["Email accounts", users?.email_users || 0],
      [],
      ["04. DAILY ACTIVITY"],
      [
        "Date",
        "Website page views",
        "Distinct visitors",
        "Registered readings",
        "Guest readings",
        "Logged-in readers",
        "Guest readers",
      ],
      ...(traffic.daily_trend || []).map((item) => [
        item.day,
        item.views || 0,
        item.visitors || 0,
        item.registered_reads || 0,
        item.guest_reads || 0,
        item.registered_readers || 0,
        item.guest_readers || 0,
      ]),
      [],
      ["05. MOST VISITED PAGES"],
      ["Page", "Page views"],
      ...(traffic.top_pages || []).map((item) => [
        pageName(item.page_path),
        item.views || 0,
      ]),
      [],
      ["06. VISITS BY DEVICE"],
      ["Device", "Page views"],
      ...(traffic.devices || []).map((item) => [
        item.device_type,
        item.views || 0,
      ]),
      [],
      ["07. SOURCES OF VISITS"],
      ["Source", "Visits"],
      ...(traffic.sources || []).map((item) => [
        item.source,
        item.visits || 0,
      ]),
      [],
      ["REPORT NOTES"],
      [
        "Guest readers are counted using distinct browser identifiers and should not be interpreted as verified individual identities.",
      ],
      [
        "Website page views and qualifying devotional readings are separate measures.",
      ],
      [
        "Community activity figures are supplied by the membership summary report.",
      ],
      [],
      ["Machaira Ministry"],
    ];

    const filename = `Machaira-Ministry-Report-${days}-Days-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    downloadCSV(filename, rows);
  };

  const refresh = () => {
    if (tab === "community") loadUserList();
    else loadOverview(true);
  };

  return (
    <main className="min-h-screen bg-[#f7f6f3] px-4 py-6 text-[#211d1a] sm:px-7 sm:py-9 lg:px-10">
      <div className="mx-auto max-w-[1500px]">

        {/* Screen header */}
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

        {/* Print report heading */}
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

        {/* Navigation and reporting period */}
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

        {/* Overview */}
        {tab === "overview" &&
          (loading ? (
            <div className="grid min-h-[400px] place-items-center text-sm text-[#928981] print:hidden">
              <div className="flex items-center gap-3">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#eadbd6] border-t-[#991313]" />
                Preparing ministry report
              </div>
            </div>
          ) : (
            <div className="space-y-7 animate-[fadeIn_.3s_ease-out]">

              {/* Website activity */}
              <section>
                <div className="mb-4">
                  <h2 className="text-sm font-semibold text-[#514c47]">
                    Website Activity
                  </h2>
                </div>

                <MetricGrid>
                  <MetricCard
                    label="Page views"
                    value={traffic?.page_views}
                    featured
                  />
                  <MetricCard
                    label="Distinct visitors"
                    value={traffic?.unique_visitors}
                  />
                  <MetricCard
                    label="Website sessions"
                    value={traffic?.sessions}
                  />
                  <MetricCard
                    label="Registered members"
                    value={users?.total_users}
                    detail={`${number(users?.new_users_30_days)} new in the last 30 days`}
                  />
                </MetricGrid>
              </section>

              {/* Activity chart */}
              <Panel
                title="Website Visits & Devotional Readings"
                action={
                  <span className="rounded-lg bg-[#f7f4f0] px-3 py-2 text-[10px] font-semibold text-[#817970]">
                    {selectedPeriod.label}
                  </span>
                }
              >
                <ActivityChart
                  data={traffic?.daily_trend || []}
                  yearly={days === 365}
                />
              </Panel>

              {/* Devotional participation */}
              <section>
                <div className="mb-4">
                  <h2 className="text-sm font-semibold text-[#514c47]">
                    Devotional Participation
                  </h2>
                </div>

                <MetricGrid>
                  <MetricCard
                    label="Estimated readers"
                    value={totals.registeredReaders + totals.guestReaders}
                    featured
                  />
                  <MetricCard
                    label="Logged-in readers"
                    value={totals.registeredReaders}
                  />
                  <MetricCard
                    label="Guest readers"
                    value={totals.guestReaders}
                  />
                  <MetricCard
                    label="Completed readings"
                    value={traffic?.total_devotional_reads}
                  />
                </MetricGrid>
              </section>

              {/* Participation and community */}
              <div className="grid gap-7 lg:grid-cols-2">
                <Panel title="Participation">
                  <ReadershipBreakdown traffic={traffic} />
                </Panel>

                <Panel title="Community">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-8">
                    {[
                      ["Active today", users?.daily_active_users],
                      ["Active this week", users?.weekly_active_users],
                      ["Active this month", users?.monthly_active_users],
                      ["New members", users?.new_users_30_days],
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

              {/* Pages and devices */}
              <div className="grid gap-7 lg:grid-cols-2">
                <Panel title="Most Visited Pages">
                  <HorizontalBars
                    items={traffic?.top_pages || []}
                    labelKey="page_path"
                    valueKey="views"
                  />
                </Panel>

                <Panel title="Visits by Device">
                  <DeviceChart items={traffic?.devices || []} />
                </Panel>
              </div>

              {/* Sources */}
              <Panel title="Where Visitors Come From">
                <HorizontalBars
                  items={traffic?.sources || []}
                  labelKey="source"
                  valueKey="visits"
                />
              </Panel>
            </div>
          ))}

        {/* Community */}
        {tab === "community" && (
          <section className="animate-[fadeIn_.3s_ease-out]">
            <div className="mb-5">
              <h2 className="text-sm font-semibold text-[#514c47]">
                Community Overview
              </h2>
            </div>

            <div className="mb-7 flex flex-wrap gap-3">
              <MetricCard
                label="Registered members"
                value={users?.total_users}
                featured
              />
              <MetricCard
                label="New members"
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
                  Registered Members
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
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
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
