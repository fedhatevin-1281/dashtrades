import { useEffect, useRef, useState } from "react";
import type { FormEvent, MouseEvent, ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { browserSupabase } from "./lib/supabase";

const icons: Record<string, ReactNode> = {
  chart: (
    <>
      <path d="M3 3v18h18M6 15l4-5 4 3 6-8" />
      <path d="M16 5h4v4" />
    </>
  ),
  pulse: <path d="M2 12h5l3-7 4 14 3-7h5" />,
  moon: <path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
    </>
  ),
  chevron: <path d="m6 9 6 6 6-6" />,
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3" />
      <path d="M5 20v-2a7 5 0 0 1 14 0v2" />
    </>
  ),
  spark: <path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  cross: <path d="m6 6 12 12M18 6 6 18" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  candle: <path d="M6 3v5m0 7v6M4 8h4v7H4zm8-5v3m0 7v5m-2-12h4v7h-4zm8 0v3m0 7v5m-2-12h4v7h-4z" />,
  reset: <path d="M4 11a8 8 0 1 1 2 7m-2-7V4m0 7h7" />,
  case: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V4h8v3M3 12a22 22 0 0 0 18 0M10 14h4" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-8v.1" />
    </>
  ),
  sliders: <path d="M4 7h6m4 0h6m-10-3v6M4 17h10m4 0h2m-6-3v6" />,
  chat: <path d="M4 4h16v13H9l-5 4z" />,
  arrow: <path d="m8 5 7 7-7 7" />,
  bolt: <path d="m13 2-8 12h6l-1 8 9-12h-6z" />,
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  next: <path d="M4 12h15m-6-6 6 6-6 6" />,
};
function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {icons[name]}
    </svg>
  );
}

const card = "rounded-xl border border-stroke bg-panel";
const control =
  "min-h-11 rounded-lg border border-stroke bg-panel hover:bg-inset transition-colors";
const primary =
  "min-h-11 rounded-lg bg-brand px-4 font-bold text-[#211308] transition-colors hover:bg-[#e55b00]";
const field = "min-h-11 w-full rounded-lg border border-stroke bg-inset px-3 text-ink";
const pill = "rounded-md px-2 py-1 text-xs font-bold";
const number = (n: number, digits = 2) =>
  n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const markets = [10, 25, 50, 75, 100].flatMap((n) => [
  `Volatility ${n} Index`,
  `Volatility ${n} (1s) Index`,
]);
const contracts = ["Even / Odd", "Match / Differ", "Over / Under"];
const nav = [
  "Trader's Hub",
  "Deposit",
  "Withdraw",
  "History",
  "AI Scanner",
  "Live Chat",
  "How to Trade",
];
const sample = [
  0, 2, -1, 4, 3, 7, 4, 5, 1, 5, 2, -3, -1, -6, -4, -7, -2, 1, 0, 5, 4, 10, 9, 14, 11, 17, 15, 20,
  19, 14, 17, 12, 15, 10, 12, 16, 14, 22, 24, 20, 28, 25, 32, 30, 35, 29, 32, 25, 26, 22, 24, 18,
  21, 19, 26, 24, 31, 28, 37, 35, 42, 39, 43, 39, 31, 34, 29, 35, 37, 34, 41, 38, 45, 42, 47, 41,
  44, 38, 40, 36, 39, 42, 38, 41,
];
const baseBias = [9.8, 10.4, 10.6, 8.1, 9.5, 10.1, 11.7, 9.4, 10, 10.4];
const currencyRate = 129;
type LiveFeedStatus = "connecting" | "live" | "offline";
type LiveTick = { quote: number; epoch: number };
const apiBaseUrl = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "" : "http://localhost:3001")
).replace(/\/$/, "");

async function apiRequest(path: string, options: RequestInit = {}, requireAuth = true) {
  if (!browserSupabase && requireAuth) throw new Error("Authentication is not configured.");
  const { data } = browserSupabase
    ? await browserSupabase.auth.getSession()
    : { data: { session: null } };
  const accessToken = data.session?.access_token;
  if (!accessToken && requireAuth) throw new Error("Log in before using the live account.");

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
  });
  const payload = await response
    .json()
    .catch(() => ({ error: "The server returned an invalid response." }));
  if (!response.ok) throw new Error(payload.error || "Request failed.");
  return payload;
}
type Trade = {
  id: string | number;
  market: string;
  side: string;
  stake: number;
  digit: number;
  mode: string;
  pnl?: number;
};
type Transaction = {
  id: string;
  user: string;
  email: string;
  amount: number;
  kind: "Manual" | "STK Push";
  ref: string;
  status: "Pending" | "Completed" | "Failed";
  at: number;
};
const seedTransactions: Transaction[] = [
  {
    id: "TX-1048",
    user: "Amina Kamau",
    email: "amina@example.com",
    amount: 125,
    kind: "STK Push",
    ref: "254712•••420",
    status: "Completed",
    at: Date.now() - 17 * 60_000,
  },
  {
    id: "TX-1047",
    user: "Brian Otieno",
    email: "brian@example.com",
    amount: 80,
    kind: "Manual",
    ref: "MP-784291",
    status: "Completed",
    at: Date.now() - 46 * 60_000,
  },
  {
    id: "TX-1046",
    user: "Njeri Wambui",
    email: "njeri@example.com",
    amount: 25,
    kind: "STK Push",
    ref: "254725•••614",
    status: "Pending",
    at: Date.now() - 94 * 60_000,
  },
  {
    id: "TX-1045",
    user: "David Mwangi",
    email: "david@example.com",
    amount: 250,
    kind: "Manual",
    ref: "MP-781052",
    status: "Completed",
    at: Date.now() - 167 * 60_000,
  },
];
type AdminUser = {
  id: string;
  email: string | null;
  balance_usd: number | string;
  total_deposited_usd: number | string;
  engine_tier: string;
};

type AdminDeposit = {
  id: string;
  user_id: string;
  email: string | null;
  amount_usd: number | string;
  method: string;
  phone_number: string | null;
  mpesa_receipt: string | null;
  reference_code: string;
  status: string;
  created_at: string;
};

type AdminWithdrawal = {
  request_id: string;
  user_id: string;
  email: string | null;
  amount_usd: number | string;
  amount_kes: number | string;
  phone_number: string;
  status: "pending" | "paid" | "rejected";
  created_at: string;
  processed_at: string | null;
};

type AdminAnalytics = {
  total_deposits_usd: number | string;
  total_deposits_kes: number | string;
  manual_deposits_total_usd: number | string;
  automatic_stk_deposits_total_usd: number | string;
};

async function loadAdminData(userId: string) {
  if (!browserSupabase) throw new Error("Supabase is not configured.");

  const { data: profile, error: profileError } = await browserSupabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);
  if (profile?.role !== "admin") throw new Error("Admin access required.");

  const [analyticsResult, usersResult, depositsResult, withdrawalsResult] = await Promise.all([
    browserSupabase.rpc("admin_get_analytics"),
    browserSupabase.rpc("admin_list_users"),
    browserSupabase.rpc("admin_list_deposits", { p_limit: 200 }),
    apiRequest("/api/admin/withdrawals"),
  ]);
  if (analyticsResult.error) throw new Error(analyticsResult.error.message);
  if (usersResult.error) throw new Error(usersResult.error.message);
  if (depositsResult.error) throw new Error(depositsResult.error.message);

  const analyticsData = analyticsResult.data as AdminAnalytics[] | null;
  return {
    analytics: analyticsData?.[0] ?? null,
    users: (usersResult.data ?? []) as AdminUser[],
    deposits: (depositsResult.data ?? []) as AdminDeposit[],
    withdrawals: (withdrawalsResult.requests ?? []) as AdminWithdrawal[],
  };
}

type AppPath = "/" | "/trade" | "/admin_secret_portal";
type Navigate = (event: MouseEvent<HTMLAnchorElement>, path: AppPath) => void;
const getPath = (): AppPath => {
  const path = window.location.pathname.replace(/\/$/, "");
  return path === "/admin_secret_portal" || path === "/trade" ? path : "/";
};

function Logo({ navigate }: { navigate?: Navigate }) {
  return (
    <a
      href="/"
      onClick={navigate && ((e) => navigate(e, "/"))}
      aria-label="dashtrades home"
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 sm:gap-2.5"
    >
      <svg aria-hidden="true" viewBox="0 0 36 36" className="size-7 sm:size-8">
        <rect width="36" height="36" rx="9" fill="#ff6600" />
        <path
          d="M10 9h7.5a9 9 0 0 1 0 18H10V9Z"
          fill="none"
          stroke="#251205"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="m10 22 5.5-5 3.5 2.8 6-6"
          fill="none"
          stroke="#251205"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[17px] font-extrabold tracking-[-.065em] sm:text-[22px]">
        dash<span className="text-accent">trades</span>
      </span>
    </a>
  );
}

function IconButton({
  name,
  label,
  onClick,
  active,
  className = "",
}: {
  name: string;
  label: string;
  onClick: () => void;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={`inline-grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-inset hover:text-ink ${className} ${active ? "bg-tint text-accent" : ""}`}
    >
      <Icon name={name} />
    </button>
  );
}

const habits = [
  {
    icon: "sliders",
    title: "Set your limits",
    description: "Decide how much you’ll stake and where you’ll stop before placing a trade.",
    check: "I’ve set my stake and loss limit.",
  },
  {
    icon: "pulse",
    title: "Practice your plan",
    description: "Try one approach at a time in the demo workspace, without risking real money.",
    check: "I know what I want to practice.",
  },
  {
    icon: "chart",
    title: "Review your session",
    description: "Compare your trade history and session P/L with the rules you started with.",
    check: "I’ll review how well I followed my plan.",
  },
];

const previewRanges = [
  { minutes: 1, count: 20 },
  { minutes: 5, count: 48 },
  { minutes: 15, count: sample.length },
];
const planPresets = [
  { name: "Small session", stake: 5, limit: 20 },
  { name: "Mid-size session", stake: 10, limit: 40 },
  { name: "Higher stake", stake: 20, limit: 60 },
];
const questions = [
  {
    question: "Do I need to deposit money to try dashtrades?",
    answer:
      "No. Open the workspace and switch to the demo account to place simulated trades. Deposit and withdrawal controls in this preview don’t move money.",
  },
  {
    question: "What does the Practice Lab calculate?",
    answer:
      "It shows how much of your session loss limit a single full-stake loss would use, and how many full losses fit inside that limit. It doesn’t predict returns or apply settings to the trade ticket.",
  },
  {
    question: "Can the chart or digit bias predict my next trade?",
    answer:
      "No. Chart history and digit bias summarize recent market activity. Neither predicts what the next tick will do.",
  },
  {
    question: "Will my checklist and planner settings be saved?",
    answer:
      "They stay on this home screen while you use it. Leaving the page or refreshing resets the checklist and planner.",
  },
];

function HomePreview({ stake, limit }: { stake: number; limit: number }) {
  const [range, setRange] = useState(1);
  const [hover, setHover] = useState<number | null>(null);
  const shown = sample.slice(-previewRanges[range].count);
  const points = shown.map((v, i) => ({
    x: (i * 460) / (shown.length - 1),
    y: 152 - v * 2.7,
    price: 9451.36 + (v - 41) * 0.83,
  }));
  const current = points[hover ?? points.length - 1];
  const trace = points.map((p) => `${p.x},${p.y}`).join(" ");
  return (
    <figure className="relative isolate m-0 min-w-0 rounded-[26px] border border-brand/25 bg-tint p-3 sm:rounded-[32px] sm:p-5 lg:p-6 motion-safe:lg:rotate-[1.2deg] motion-safe:lg:transition-transform motion-safe:lg:duration-300 motion-safe:lg:hover:rotate-0">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-[radial-gradient(var(--ui-accent)_0.7px,transparent_0.7px)] bg-size-[17px_17px] opacity-25"
      />
      <figcaption className="mb-4 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold tracking-wide text-accent uppercase">
          <span className="size-2 rounded-full bg-brand" /> Workspace preview
        </span>
        <span className={`${pill} border border-brand/30 bg-panel text-muted`}>WORKSPACE</span>
      </figcaption>
      <div className="overflow-hidden rounded-2xl border border-[#393b41] bg-[#16191e] text-[#f6f8fa] shadow-[0_18px_32px_-20px_#251205]">
        <div className="flex items-center gap-2.5 border-b border-[#363a42] px-3 py-3 sm:px-4">
          <span className="grid size-9 place-items-center rounded-lg bg-[#38271c] text-[#ff9a59]">
            <Icon name="pulse" size={17} />
          </span>
          <div>
            <p className="font-semibold">Volatility 10 (1s) Index</p>
            <p className="text-xs text-[#adb5c2]">Market preview</p>
          </div>
          <span className="ml-auto font-mono text-sm font-semibold">{number(current.price)}</span>
        </div>
        <div className="px-3 pt-3 sm:px-4">
          <svg
            role="img"
            aria-label={`Simulated ${previewRanges[range].minutes}-minute chart`}
            viewBox="0 0 460 184"
            preserveAspectRatio="none"
            className="h-[132px] w-full overflow-visible sm:h-[178px]"
            onPointerMove={(e) => {
              if (e.pointerType !== "touch") {
                const r = e.currentTarget.getBoundingClientRect();
                setHover(
                  Math.min(
                    points.length - 1,
                    Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (points.length - 1))),
                  ),
                );
              }
            }}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id="home-market-fill" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#ff6600" stopOpacity=".28" />
                <stop offset="1" stopColor="#ff6600" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[8, 50, 92, 134, 176].map((y) => (
              <path key={y} d={`M0 ${y}H460`} stroke="#383b42" vectorEffect="non-scaling-stroke" />
            ))}
            {[0, 92, 184, 276, 368, 460].map((x) => (
              <path key={x} d={`M${x} 8V176`} stroke="#383b42" vectorEffect="non-scaling-stroke" />
            ))}
            <g key={range} className="motion-safe:animate-preview-in">
              <polygon points={`0,176 ${trace} 460,176`} fill="url(#home-market-fill)" />
              <polyline
                points={trace}
                fill="none"
                stroke="#ff7b24"
                strokeWidth="2.3"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
            {hover !== null && (
              <path
                d={`M${current.x} 8V176`}
                stroke="#d2a98c"
                strokeDasharray="3 4"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <circle
              cx={current.x}
              cy={current.y}
              r="4"
              fill="#ff9a59"
              stroke="#16191e"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 px-3 pb-2 sm:px-4">
          <span className="flex items-center gap-2 text-xs text-[#adb5c2]">
            <span className="size-1.5 rounded-full bg-[#6cce8c]" /> Workspace preview
          </span>
          <div className="flex gap-0.5" role="group" aria-label="Preview chart time range">
            {previewRanges.map(({ minutes }, i) => (
              <button
                key={minutes}
                type="button"
                aria-label={`Show ${minutes}-minute chart`}
                aria-pressed={range === i}
                onClick={() => {
                  setHover(null);
                  setRange(i);
                }}
                className={`min-h-11 min-w-11 rounded-lg font-mono font-semibold transition-colors ${range === i ? "bg-[#38271c] text-[#ffb47f]" : "text-[#c1c8d3] hover:bg-[#2b3038]"}`}
              >
                {minutes}m
              </button>
            ))}
          </div>
        </div>
      </div>
      <a
        href="#practice-lab"
        className="group relative mt-3 flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-stroke bg-panel px-3 py-2.5 shadow-sm transition-colors hover:border-brand sm:px-4"
      >
        <span className="flex items-center gap-2.5 font-bold">
          <span className="grid size-8 place-items-center rounded-lg bg-tint text-accent">
            <Icon name="sliders" size={16} />
          </span>
          Practice plan
        </span>
        <span className="inline-flex items-center gap-2 sm:gap-3">
          ${stake} stake{" "}
          <span aria-hidden="true" className="text-muted">
            /
          </span>{" "}
          ${limit} limit{" "}
          <span className="text-accent transition-transform group-hover:translate-x-0.5">
            <Icon name="next" size={16} />
          </span>
        </span>
      </a>
    </figure>
  );
}

function PracticeLab({
  stake,
  limit,
  update,
}: {
  stake: number;
  limit: number;
  update: (stake: number, limit: number) => void;
}) {
  const lossShare = Math.round((stake / limit) * 100);
  const losses = Math.floor(limit / stake);
  return (
    <section
      id="practice-lab"
      aria-labelledby="lab-title"
      className="scroll-mt-24 rounded-[28px] border border-stroke bg-panel p-4 sm:p-7 lg:p-9"
    >
      <div className="mb-5 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 flex items-center gap-2 font-mono text-xs font-bold tracking-[.12em] text-accent uppercase">
            <Icon name="sliders" size={16} /> Interactive tool
          </p>
          <h2 id="lab-title" className="text-3xl font-extrabold tracking-[-.05em] sm:text-4xl">
            Practice Lab
          </h2>
          <p className="mt-2 max-w-lg text-base text-muted">
            Try a stake and a session loss limit. See what one losing trade would mean for your
            plan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => update(10, 40)}
          className={`${control} inline-flex shrink-0 items-center gap-2 px-3 font-semibold text-muted`}
        >
          <Icon name="reset" size={16} /> Reset plan
        </button>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.14fr_1fr]">
        <div className="min-w-0 rounded-2xl border border-stroke bg-page p-4 sm:p-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Practice plan presets">
            {planPresets.map((p) => (
              <button
                key={p.name}
                type="button"
                aria-pressed={stake === p.stake && limit === p.limit}
                onClick={() => update(p.stake, p.limit)}
                className={`min-h-11 rounded-lg border px-3 font-semibold transition-colors ${stake === p.stake && limit === p.limit ? "border-brand bg-tint text-accent" : "border-stroke bg-panel text-muted hover:border-brand"}`}
              >
                {p.name}
              </button>
            ))}
          </div>
          <div className="mt-4 space-y-3">
            {[
              {
                id: "lab-stake",
                label: "Stake per trade",
                value: stake,
                min: 1,
                max: 25,
                onChange: (n: number) => update(n, limit),
              },
              {
                id: "lab-limit",
                label: "Session loss limit",
                value: limit,
                min: 5,
                max: 100,
                onChange: (n: number) => update(stake, n),
              },
            ].map((option) => (
              <div key={option.id}>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={option.id} className="font-semibold">
                    {option.label}
                  </label>
                  <span className="rounded-md bg-tint px-2 py-1 font-mono font-bold text-accent">
                    ${option.value}
                  </span>
                </div>
                <input
                  type="range"
                  id={option.id}
                  min={option.min}
                  max={option.max}
                  step={1}
                  value={option.value}
                  aria-valuetext={`${option.value} US dollars`}
                  onChange={(e) => option.onChange(+e.target.value)}
                  className="block h-11 w-full cursor-pointer accent-brand"
                />
                <div className="-mt-1 flex justify-between font-mono text-sm text-muted">
                  <span>${option.min}</span>
                  <span>${option.max}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative isolate overflow-hidden rounded-2xl bg-[#181b21] p-4 text-white sm:p-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_95%_0%,#623017,transparent_65%)]"
          />
          <p className="flex items-center gap-2 font-semibold text-[#ffb98a]">
            <Icon name="pulse" size={17} /> Your practice plan
          </p>
          <div aria-live="polite" className="mt-4">
            <strong className="block text-[clamp(2.8rem,6vw,4.25rem)] leading-none tracking-[-.08em]">
              {lossShare}%
            </strong>
            <p className="mt-1 text-[#ced2db]">of your session limit used by one full loss</p>
            <div aria-hidden="true" className="mt-4 h-2 overflow-hidden rounded-full bg-[#48424a]">
              <div
                className="h-full rounded-full bg-[#ff8841] transition-[width] duration-300"
                style={{ width: `${Math.min(lossShare, 100)}%` }}
              />
            </div>
            <div className="mt-4 border-t border-white/20 pt-3">
              <p className="font-semibold">
                {losses
                  ? `${losses} full ${losses === 1 ? "loss fits" : "losses fit"} within your limit`
                  : "One full loss exceeds your limit"}
              </p>
              <p className="mt-1 text-[#ced2db]">
                {losses
                  ? "This assumes every losing trade costs the full stake."
                  : "Lower the stake or adjust the limit to make them fit."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function AuthForm({
  onSuccess,
  onClose,
}: {
  onSuccess: (user: User) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const normalizedPhone = phone.replace(/[\s()+-]/g, "").startsWith("0")
    ? `254${phone.replace(/[\s()+-]/g, "").slice(1)}`
    : phone.replace(/[\s()+-]/g, "").startsWith("254")
      ? phone.replace(/[\s()+-]/g, "")
      : `254${phone.replace(/[\s()+-]/g, "")}`;
  const validPhone = /^254[17]\d{8}$/.test(normalizedPhone);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!browserSupabase) {
      setMessage("Authentication is not configured. Add the public Supabase environment values.");
      return;
    }
    if (mode === "signup" && !validPhone) {
      setMessage("Enter a valid Kenyan M-Pesa mobile number.");
      return;
    }
    if (mode === "signup" && password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result =
        mode === "signup"
          ? await browserSupabase.auth.signUp({
              email: email.trim(),
              password,
              options: { data: { phone: normalizedPhone } },
            })
          : await browserSupabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) {
        setMessage(result.error.message);
        return;
      }
      if (mode === "signup" && !result.data.session) {
        setMessage("Account created. Check your email to confirm your sign-up.");
        return;
      }
      if (result.data.user) {
        onSuccess(result.data.user);
        onClose();
      }
    } catch {
      setMessage("Authentication is temporarily unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div
        className="mb-5 grid grid-cols-2 rounded-lg bg-inset p-1"
        role="tablist"
        aria-label="Authentication mode"
      >
        {(["login", "signup"] as const).map((tab) => (
          <button
            type="button"
            role="tab"
            aria-selected={mode === tab}
            key={tab}
            onClick={() => {
              setMode(tab);
              setMessage("");
              setConfirmPassword("");
            }}
            className={`min-h-11 rounded-md font-bold ${mode === tab ? "bg-panel text-accent shadow-sm" : "text-muted"}`}
          >
            {tab === "login" ? "Log in" : "Sign up"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-3">
        <label className="grid gap-1.5 font-semibold">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
            placeholder="you@example.com"
          />
        </label>
        <label className="grid gap-1.5 font-semibold">
          Password
          <input
            type="password"
            required
            minLength={8}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
            placeholder="At least 8 characters"
          />
        </label>
        {mode === "signup" && (
          <>
            <label className="grid gap-1.5 font-semibold">
              Confirm password
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={field}
                aria-invalid={confirmPassword.length > 0 && confirmPassword !== password}
                placeholder="Repeat your password"
              />
              {confirmPassword.length > 0 && confirmPassword !== password && (
                <span className="text-sm font-normal text-bad">Passwords do not match.</span>
              )}
            </label>
            <label className="grid gap-1.5 font-semibold">
              M-Pesa mobile number
              <input
                type="tel"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={field}
                aria-invalid={phone.length > 0 && !validPhone}
                placeholder="2547XX XXX XXX"
              />
              {phone.length > 0 && !validPhone && (
                <span className="text-sm font-normal text-bad">
                  Use a Kenyan Safaricom/Airtel number starting with 2547 or 2541.
                </span>
              )}
            </label>
          </>
        )}
        {message && (
          <p
            role="alert"
            className="rounded-lg border border-stroke bg-inset p-3 text-sm text-muted"
          >
            {message}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className={`${primary} w-full disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Log in"}
        </button>
      </form>
      <p className="mt-3 text-center text-xs text-muted">Protected with Supabase Authentication.</p>
    </div>
  );
}

function Home({
  theme,
  navigate,
  authUser,
  openAuth,
}: {
  theme: ReactNode;
  navigate: Navigate;
  authUser: User | null;
  openAuth: () => void;
}) {
  const [plan, setPlan] = useState({ stake: 10, limit: 40 });
  const [checked, setChecked] = useState([false, false, false]);
  const ready = checked.filter(Boolean).length;
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stroke bg-panel/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-[68px] max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-8 lg:px-10">
          <Logo navigate={navigate} />
          <nav aria-label="Home navigation" className="flex items-center gap-1.5 sm:gap-3">
            {[
              ["#the-process", "The process"],
              ["#practice-lab", "Practice Lab"],
              ["#home-faq", "FAQ"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="hidden min-h-11 items-center rounded-lg px-3 font-semibold text-muted hover:bg-inset hover:text-ink md:inline-flex"
              >
                {label}
              </a>
            ))}
            {theme}
            {authUser ? (
              <button
                type="button"
                onClick={openAuth}
                className={`${control} hidden items-center gap-2 px-3 font-semibold sm:inline-flex`}
              >
                <Icon name="user" size={16} />
                {authUser.email?.split("@")[0] ?? "Account"}
              </button>
            ) : (
              <button
                type="button"
                onClick={openAuth}
                className={`${control} hidden items-center gap-2 px-3 font-semibold sm:inline-flex`}
              >
                Log in
              </button>
            )}
            <a
              href="/trade"
              onClick={(e) => navigate(e, "/trade")}
              className={`${control} inline-flex items-center gap-2 px-3 font-semibold sm:px-4`}
            >
              Workspace <Icon name="next" size={16} />
            </a>
          </nav>
        </div>
      </header>
      <main className="relative isolate mx-auto max-w-[1280px] px-4 sm:px-8 lg:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[570px] bg-[radial-gradient(ellipse_at_85%_30%,var(--ui-tint),transparent_69%)] opacity-85"
        />
        <section
          aria-labelledby="home-title"
          className="grid items-center gap-8 pt-10 pb-8 sm:pt-14 sm:pb-12 lg:grid-cols-[1fr_1.06fr] lg:gap-12 lg:pt-18 lg:pb-14"
        >
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand/25 bg-tint px-3 py-1.5 text-xs font-bold tracking-[.11em] text-accent uppercase">
              <Icon name="pulse" size={14} /> Discipline first
            </p>
            <h1
              id="home-title"
              className="scroll-mt-24 text-[clamp(3.4rem,8vw,5.7rem)] leading-[.99] font-extrabold tracking-[-.085em]"
            >
              Trade with <span className="block text-accent">discipline.</span>
            </h1>
            <p className="mt-5 max-w-[460px] text-base leading-relaxed text-muted sm:mt-6 sm:text-lg">
              dashtrades is a trading platform focused on discipline. Set your limits, practice on
              live markets, and review each session to see whether you followed your plan.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-7">
              <a
                href="/trade"
                onClick={(e) => navigate(e, "/trade")}
                className={`${primary} group inline-flex min-h-12 items-center gap-2 px-4 shadow-[0_7px_20px_-9px_#ff6600] sm:px-5`}
              >
                Open trading workspace{" "}
                <span className="transition-transform group-hover:translate-x-0.5">
                  <Icon name="next" size={18} />
                </span>
              </a>
              <a
                href="#practice-lab"
                className={`${control} inline-flex min-h-12 items-center gap-2 px-4 font-semibold`}
              >
                <Icon name="sliders" size={16} /> Try the planner
              </a>
            </div>
            <p className="mt-4 flex items-center gap-2 text-muted">
              <Icon name="lock" size={15} /> Practice with simulated funds.
            </p>
          </div>
          <HomePreview stake={plan.stake} limit={plan.limit} />
        </section>
        <section
          id="the-process"
          aria-labelledby="process-title"
          className="mb-10 scroll-mt-24 border-t border-stroke pt-7 sm:mb-14 sm:pt-9"
        >
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:mb-5">
            <div>
              <p className="mb-2 font-mono text-xs font-semibold tracking-[.12em] text-accent uppercase">
                Session checklist
              </p>
              <h2
                id="process-title"
                className="text-2xl font-extrabold tracking-[-.045em] sm:text-4xl"
              >
                A routine for every session.
              </h2>
              <p className="mt-2 text-muted">
                Check off each step as you prepare for a practice session.
              </p>
            </div>
            <span
              role="status"
              className="inline-flex items-center gap-2 rounded-full border border-stroke bg-panel px-3 py-1.5 font-semibold text-muted"
            >
              <span className="flex gap-1" aria-hidden="true">
                {habits.map(({ title }, i) => (
                  <span
                    key={title}
                    className={`size-2 rounded-full ${i < ready ? "bg-brand" : "bg-stroke"}`}
                  />
                ))}
              </span>
              {ready} of 3 ready
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {habits.map(({ icon, title, description, check }, i) => (
              <article
                key={title}
                className={`flex flex-col gap-3 rounded-2xl border p-4 transition-colors sm:p-5 ${checked[i] ? "border-brand/55 bg-tint" : "border-stroke bg-panel hover:border-brand/50"}`}
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-brand/20 bg-tint text-accent">
                    <Icon name={icon} />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted">0{i + 1}</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold tracking-tight">{title}</h3>
                  <p className="mt-1 leading-relaxed text-muted">{description}</p>
                </div>
                <label className="mt-auto flex min-h-11 cursor-pointer items-center gap-2 border-t border-stroke pt-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={checked[i]}
                    onChange={(e) => {
                      const value = e.target.checked;
                      setChecked((prev) => prev.map((item, index) => (index === i ? value : item)));
                    }}
                    className="size-5 shrink-0 cursor-pointer accent-brand"
                  />{" "}
                  {check}
                </label>
              </article>
            ))}
          </div>
        </section>
        <PracticeLab
          stake={plan.stake}
          limit={plan.limit}
          update={(stake, limit) => setPlan({ stake, limit })}
        />
        <section
          id="home-faq"
          aria-labelledby="faq-title"
          className="my-11 grid scroll-mt-24 gap-4 sm:my-15 sm:gap-6 lg:grid-cols-[.7fr_1.3fr]"
        >
          <div>
            <p className="mb-2 font-mono text-xs font-semibold tracking-[.12em] text-accent uppercase">
              Good to know
            </p>
            <h2 id="faq-title" className="text-2xl font-extrabold tracking-[-.045em] sm:text-4xl">
              Before you trade
            </h2>
            <p className="mt-2 max-w-xs text-muted">
              What the practice tools can help you do, and where their limits are.
            </p>
          </div>
          <div className="space-y-2">
            {questions.map(({ question, answer }, i) => (
              <details
                key={question}
                name="homepage-faq"
                open={i === 0}
                className="group rounded-xl border border-stroke bg-panel open:border-brand/45"
              >
                <summary className="flex min-h-12 list-none items-center justify-between gap-3 rounded-xl px-4 py-3 font-semibold hover:bg-inset [&::-webkit-details-marker]:hidden">
                  {question}
                  <span className="text-accent transition-transform group-open:rotate-180">
                    <Icon name="chevron" size={17} />
                  </span>
                </summary>
                <p className="px-4 pt-1 pb-4 leading-relaxed text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section
          aria-labelledby="closing-title"
          className="relative isolate mb-8 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[24px] bg-[#181b21] p-5 text-white sm:mb-12 sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_0%,#713513,transparent_60%)]"
          />
          <div>
            <h2
              id="closing-title"
              className="text-2xl font-extrabold tracking-[-.045em] sm:text-3xl"
            >
              Start with a plan, not a prediction.
            </h2>
            <p className="mt-2 text-[#d8dbe2]">
              Open the workspace and switch to demo to practice with simulated funds.
            </p>
          </div>
          <a
            href="/trade"
            onClick={(e) => navigate(e, "/trade")}
            className={`${primary} inline-flex items-center gap-2`}
          >
            Open workspace <Icon name="next" size={17} />
          </a>
        </section>
      </main>
      <footer className="border-t border-stroke bg-panel">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-muted sm:px-8 lg:px-10">
          <Logo navigate={navigate} />
          <span>Simulated trading. No real funds are used.</span>
          <a
            href="#home-title"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-semibold hover:bg-inset"
          >
            Back to top{" "}
            <span className="rotate-180">
              <Icon name="chevron" size={16} />
            </span>
          </a>
        </div>
      </footer>
    </>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-28px)] max-w-[490px] rounded-2xl border border-stroke bg-panel p-0 text-ink shadow-2xl backdrop:bg-[#111827]/55"
    >
      <div className="max-h-[88dvh] overflow-auto p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="dialog-title" className="text-xl font-bold tracking-tight">
            {title}
          </h2>
          <IconButton name="cross" label="Close dialog" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
}

function MarketChart({
  market,
  setMarket,
  price,
  tick,
  history,
  feedStatus,
}: {
  market: number;
  setMarket: (n: number) => void;
  price: number;
  tick: number;
  history: LiveTick[];
  feedStatus: LiveFeedStatus;
}) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [candle, setCandle] = useState(false);
  const [interval, setIntervalValue] = useState(1);
  const [zoom, setZoom] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const selector = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!expanded) return;
    function dismiss(e: PointerEvent) {
      if (e.target instanceof Node && !selector.current?.contains(e.target)) setExpanded(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [expanded]);
  const source = history.length
    ? history.map((item) => item.quote)
    : sample.map((value) => 9451.36 + value);
  const zoomStart = Math.min(zoom * 12, Math.max(0, source.length - 2));
  const visibleSource = source.slice(zoomStart);
  const data = visibleSource.filter(
    (_, i) => interval === 1 || i % 3 === 0 || i === visibleSource.length - 1,
  );
  const minimum = Math.min(...data);
  const range = Math.max(...data) - minimum || 1;
  const points = data.map((v, i) => [
    data.length === 1 ? 1000 : (i * 1000) / (data.length - 1),
    213 - ((v - minimum) / range) * 170,
  ]);
  const line = points.map(([x, y]) => `${x},${y}`).join(" ");
  const lastY = points[points.length - 1][1];
  const time = (i: number) =>
    new Date(Date.now() - (6 - i) * (60 - zoom * 15) * interval * 1000).toLocaleTimeString(
      "en-GB",
      { hour: "2-digit", minute: "2-digit", hour12: false },
    );
  return (
    <section className={`${card} min-w-0`} aria-label="Market chart">
      <div className="flex min-h-[77px] items-center justify-between gap-2 border-b border-stroke px-3 sm:px-4">
        <div
          ref={selector}
          className="relative min-w-0"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setExpanded(false);
              selector.current?.querySelector("button")?.focus();
            }
          }}
        >
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls="markets"
            onClick={() => {
              setExpanded(!expanded);
              setQuery("");
            }}
            className="flex min-h-11 items-center gap-2 rounded-lg pr-1 text-left hover:bg-inset sm:gap-3"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-tint text-accent">
              <Icon name="pulse" size={19} />
            </span>
            <span className="min-w-0">
              <strong className="block text-sm tracking-tight sm:text-[15px]">
                {markets[market]}
              </strong>
              <span className="mt-0.5 hidden text-xs text-muted sm:block">
                {feedStatus === "live" ? "Live market" : feedStatus === "connecting" ? "Connecting…" : "Feed unavailable"}
              </span>
            </span>
            <Icon name="chevron" size={15} />
          </button>
          {expanded && (
            <div
              id="markets"
              className={`${card} absolute left-0 top-full z-20 mt-2 w-[min(310px,82vw)] p-2 shadow-xl`}
            >
              <label className="flex items-center gap-2 rounded-lg bg-inset px-3 text-muted">
                <Icon name="search" size={16} />
                <input
                  autoFocus
                  aria-label="Search markets"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search markets…"
                  className="min-h-11 w-full bg-transparent text-ink"
                />
              </label>
              <div className="mt-1 max-h-64 overflow-auto">
                {markets.map(
                  (m, i) =>
                    m.toLowerCase().includes(query.toLowerCase()) && (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={i === market}
                        onClick={() => {
                          setMarket(i);
                          setExpanded(false);
                          selector.current?.querySelector("button")?.focus();
                        }}
                        className={`block min-h-11 w-full rounded-md px-3 text-left hover:bg-inset ${i === market ? "bg-tint font-semibold text-accent" : ""}`}
                      >
                        {m}
                      </button>
                    ),
                )}
                {!markets.some((m) => m.toLowerCase().includes(query.toLowerCase())) && (
                  <p className="p-3 text-muted">No matching markets.</p>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[17px] font-bold tracking-tight sm:text-[22px]">{number(price)}</div>
          <div className="text-xs font-semibold text-good">
            ↗ +{(0.01 + market * 0.01).toFixed(2)}%
          </div>
        </div>
      </div>
      <div className="relative h-[223px] sm:h-[324px]">
        <div className="absolute top-3 left-2 z-10 flex flex-col rounded-lg border border-stroke bg-panel sm:left-3">
          <button
            type="button"
            title="Change tick interval"
            aria-label={`Change tick interval, currently ${interval} ticks`}
            onClick={() => setIntervalValue(interval === 1 ? 5 : 1)}
            className="min-h-11 w-11 rounded-t-lg border-b border-stroke text-sm font-semibold text-accent hover:bg-inset"
          >
            {interval}T
          </button>
          <IconButton
            name={candle ? "chart" : "candle"}
            label={candle ? "Show line chart" : "Show candle chart"}
            onClick={() => setCandle(!candle)}
          />
          <IconButton name="plus" label="Zoom in" onClick={() => setZoom(Math.min(zoom + 1, 4))} />
          <IconButton
            name="minus"
            label="Zoom out"
            onClick={() => setZoom(Math.max(zoom - 1, 0))}
          />
          <IconButton
            name="reset"
            label="Reset chart view"
            onClick={() => {
              setZoom(0);
              setIntervalValue(1);
              setCandle(false);
              setHover(null);
            }}
            className="hidden sm:inline-grid"
          />
        </div>
        <div className="absolute inset-y-4 right-[59px] left-[57px] mb-6 sm:right-[76px] sm:left-[67px]">
          <svg
            role="img"
            aria-label={`${markets[market]} live ${candle ? "candlestick" : "line"} chart`}
            viewBox="0 0 1000 260"
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setHover(
                Math.max(
                  0,
                  Math.min(
                    points.length - 1,
                    Math.round(((e.clientX - r.left) / r.width) * (points.length - 1)),
                  ),
                ),
              );
            }}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient
                id="area"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
                gradientUnits="objectBoundingBox"
              >
                <stop stopColor="#ff6600" stopOpacity=".2" />
                <stop offset="1" stopColor="#ff6600" stopOpacity=".015" />
              </linearGradient>
            </defs>
            {[0, 52, 104, 156, 208, 260].map((y) => (
              <line
                key={y}
                x2="1000"
                y1={y}
                y2={y}
                stroke="var(--ui-stroke)"
                strokeOpacity=".7"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {[0, 166.7, 333.3, 500, 666.7, 833.3, 1000].map((x) => (
              <line
                key={x}
                x1={x}
                x2={x}
                y2="260"
                stroke="var(--ui-stroke)"
                strokeOpacity=".65"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {!candle ? (
              <>
                <polygon points={`0,260 ${line} 1000,260`} fill="url(#area)" />
                <polyline
                  points={line}
                  fill="none"
                  stroke="#ff6600"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </>
            ) : (
              points.map(([x, y], i) => {
                const previous = points[Math.max(0, i - 1)][1];
                const color = y <= previous ? "var(--ui-good)" : "var(--ui-bad)";
                const width = Math.min(12, 590 / points.length);
                return (
                  <g key={i}>
                    <line
                      x1={x}
                      x2={x}
                      y1={Math.min(y, previous) - 5}
                      y2={Math.max(y, previous) + 5}
                      stroke={color}
                      vectorEffect="non-scaling-stroke"
                    />
                    <rect
                      x={x - width / 2}
                      y={Math.min(y, previous)}
                      width={width}
                      height={Math.max(3, Math.abs(y - previous))}
                      fill={color}
                    />
                  </g>
                );
              })
            )}
            <line
              x2="1005"
              y1={lastY}
              y2={lastY}
              stroke="#ff6600"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            {hover !== null && points[hover] && (
              <>
                <line
                  x1={points[hover][0]}
                  x2={points[hover][0]}
                  y2="260"
                  stroke="var(--ui-muted)"
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />
                <line
                  x2="1000"
                  y1={points[hover][1]}
                  y2={points[hover][1]}
                  stroke="var(--ui-muted)"
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}
          </svg>
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <span
              key={n}
              style={{ top: `${n * 20}%` }}
              className={`pointer-events-none absolute left-full ml-1.5 -translate-y-1/2 text-xs text-muted sm:ml-2 ${Math.abs(n * 52 - lastY) < 14 ? "invisible" : ""}`}
            >
              {number(Math.floor(price / 5) * 5 + 10 - n * 5)}
            </span>
          ))}
          <span
            style={{ top: `${lastY / 2.6}%` }}
            className="pointer-events-none absolute left-full z-[1] -translate-y-1/2 rounded-r bg-brand px-1 py-1 text-xs font-bold text-[#211308] sm:px-2"
          >
            {number(price)}
          </span>
          <div className="absolute top-full flex w-full justify-between pt-2 text-xs text-muted">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className={i % 2 === 1 ? "hidden lg:inline" : ""}>
                {time(i)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function DigitBias({
  market,
  last,
  history,
}: {
  market: number;
  last: number;
  history: LiveTick[];
}) {
  const liveBias = Array.from({ length: 10 }, (_, digit) =>
    history.length
      ? (history.filter((item) => Math.round(item.quote * 100) % 10 === digit).length /
          history.length) *
        100
      : baseBias[digit],
  );
  const bias = liveBias;
  const hot = bias.indexOf(Math.max(...bias));
  const cold = bias.indexOf(Math.min(...bias));
  const even = bias.reduce((sum, value, i) => sum + (i % 2 === 0 ? value : 0), 0);
  return (
    <section className={`${card} p-3 sm:p-4`} aria-labelledby="bias-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="hidden size-8 place-items-center rounded-lg bg-inset text-muted sm:grid">
            <Icon name="chart" size={17} />
          </span>
          <div>
            <h2 id="bias-title" className="font-bold">
              Digit Bias{" "}
              <span className="ml-1 text-xs font-medium text-muted">/ Even &amp; Odd</span>
            </h2>
            <p className="hidden text-xs text-muted sm:block">
              {markets[market]} · Live tick sample
            </p>
          </div>
        </div>
        <div className="flex gap-1.5">
          <span className={`${pill} bg-tint text-accent`}>HOT: {hot}</span>
          <span className={`${pill} bg-loss text-bad`}>COLD: {cold}</span>
          <span className={`${pill} bg-inset text-muted`}>LAST: {last}</span>
        </div>
      </div>
      <div className="grid grid-cols-10 gap-0.5 sm:gap-2">
        {bias.map((v, i) => (
          <div
            key={i}
            className={`flex min-w-0 flex-col items-center rounded-md border py-1.5 sm:py-2 ${i === hot ? "border-brand/50 bg-tint text-accent" : i === cold ? "border-bad/25 bg-loss text-bad" : "border-stroke bg-page text-muted"}`}
          >
            <span className="relative z-10 text-xs font-semibold tracking-[-.05em] sm:tracking-normal">
              {v.toFixed(1)}
              <span className="hidden min-[365px]:inline">%</span>
            </span>
            <div className="my-1.5 flex h-9 w-full items-end justify-center overflow-hidden sm:h-12">
              <div
                style={{ height: `${Math.max(12, Math.min(100, v * 5))}%` }}
                className={`w-1/2 max-w-6 rounded-t-[4px] ${i === hot ? "bg-brand" : i === cold ? "bg-[#cf222e]" : "bg-stroke"}`}
              />
            </div>
            <span className={`relative z-10 font-bold ${i !== hot && i !== cold ? "text-ink" : ""}`}>{i}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-between font-semibold">
        <span className="text-accent">Even {even.toFixed(1)}%</span>
        <span className="text-muted">Odd {(100 - even).toFixed(1)}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stroke">
        <div className="h-full rounded-full bg-brand" style={{ width: `${even}%` }} />
      </div>
    </section>
  );
}

function Positions({
  trades,
  tab,
  setTab,
}: {
  trades: Trade[];
  tab: number;
  setTab: (n: number) => void;
}) {
  const open = trades.filter((t) => t.pnl === undefined);
  const closed = trades.filter((t) => t.pnl !== undefined);
  const shown = tab === 0 ? open : tab === 1 ? closed : trades;
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0).length;
  const pnl = closed.reduce((s, t) => s + (t.pnl ?? 0), 0);
  return (
    <section className={`${card} flex min-h-[420px] min-w-0 flex-col`}>
      <div className="flex min-h-[57px] items-center gap-2 border-b border-stroke px-4 font-bold">
        <Icon name="case" size={17} /> Positions
      </div>
      <div className="grid grid-cols-3 border-b border-stroke px-2">
        {[`Open (${open.length})`, `Closed (${closed.length})`, "History"].map((s, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
            className={`min-h-11 border-b-2 font-semibold ${tab === i ? "border-brand text-accent" : "border-transparent text-muted hover:text-ink"}`}
          >
            {s}
          </button>
        ))}
      </div>
      {shown.length ? (
        <div className="max-h-[490px] flex-1 space-y-2 overflow-auto p-3">
          {shown.map((t) => (
            <article key={t.id} className="rounded-lg border border-stroke p-3">
              <strong>
                {t.side} · ${number(t.stake)}
              </strong>
              <p className="mt-1 text-muted">{t.market}</p>
              <p
                className={`mt-1 font-semibold ${t.pnl === undefined ? "text-accent" : t.pnl >= 0 ? "text-good" : "text-bad"}`}
              >
                {t.pnl === undefined
                  ? `${t.mode} · Open`
                  : `${t.pnl >= 0 ? "+" : "−"}$${number(Math.abs(t.pnl))}`}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-11 text-center lg:-translate-y-3">
          <div className="mb-4 grid size-[66px] place-items-center rounded-2xl border border-dashed border-stroke bg-page text-muted">
            <svg
              aria-hidden="true"
              viewBox="0 0 40 40"
              className="size-9"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <circle cx="19" cy="21" r="13" />
              <circle cx="19" cy="21" r="8" />
              <circle cx="19" cy="21" r="3" />
              <path
                d="m19 21 13-13m-6 6V8l6-5v5h5l-5 6h-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <strong>{["No open positions", "No closed positions", "No trade history"][tab]}</strong>
          <p className="mt-1.5 max-w-42 leading-relaxed text-muted">
            {
              [
                "Your active trades will appear here.",
                "Settled trades will appear here.",
                "Your session activity will appear here.",
              ][tab]
            }
          </p>
        </div>
      )}
      <div className="mt-auto rounded-b-xl border-t border-stroke bg-page/65 p-4">
        <div className="mb-2 flex items-center gap-1.5 font-semibold">
          <Icon name="pulse" size={15} /> Session summary
        </div>
        <p className="text-muted">
          {trades.length} trades ({wins}W / {closed.length - wins}L)
        </p>
        <div className="mt-2.5 flex flex-wrap justify-between gap-1 border-t border-stroke pt-2.5">
          <span className="text-muted">Session P/L</span>
          <strong className={pnl >= 0 ? "text-good" : "text-bad"}>
            {pnl >= 0 ? "+" : "−"}${number(Math.abs(pnl))} USD
          </strong>
        </div>
      </div>
    </section>
  );
}

function ContractTabs({
  selected,
  onChange,
  className = "",
}: {
  selected: number;
  onChange: (n: number) => void;
  className?: string;
}) {
  return (
    <div className={`grid grid-cols-3 rounded-lg bg-inset p-1 ${className}`}>
      {contracts.map((s, i) => (
        <button
          type="button"
          key={s}
          aria-pressed={i === selected}
          onClick={() => onChange(i)}
          className={`min-h-11 rounded-md px-1 font-semibold transition-colors ${i === selected ? "bg-panel text-accent shadow-sm" : "text-muted hover:text-ink"}`}
        >
          {s}
        </button>
      ))}
    </div>
  );
}

type AutoSettings = { target: number; stop: number; mult: number };
function Ticket({
  contract,
  setContract,
  onTrade,
  autoActive,
  stopAuto,
}: {
  contract: number;
  setContract: (n: number) => void;
  onTrade: (
    side: string,
    stake: number,
    digit: number,
    mode: string,
    contract: number,
    settings: AutoSettings,
  ) => void;
  autoActive: boolean;
  stopAuto: () => void;
}) {
  const [mode, setMode] = useState("AUTO");
  const [basis, setBasis] = useState("Stake");
  const [amount, setAmount] = useState("10");
  const [digit, setDigit] = useState(5);
  const [params, setParams] = useState(["200", "999", "2"]);
  const ratio = contract === 1 ? 1.09 : 1.952;
  const sides = [
    ["Even", "Odd"],
    ["Match", "Differ"],
    ["Over", "Under"],
  ][contract];
  const stakeFor = (i: number) =>
    basis === "Stake"
      ? Number(amount)
      : Number(amount) / (contract === 1 && i === 0 ? 9.52 : ratio);
  const payoutFor = (i: number) =>
    basis === "Payout"
      ? Number(amount)
      : Number(amount) * (contract === 1 && i === 0 ? 9.52 : ratio);
  const normalizedAmount = (value: number) => String(Number(Math.max(1, value).toFixed(2)));
  return (
    <section className={`${card} min-w-0 self-start`} aria-labelledby="ticket-title">
      <div className="flex min-h-[57px] items-center justify-between gap-2 border-b border-stroke px-4">
        <h2 id="ticket-title" className="flex items-center gap-2 font-bold">
          <Icon name="sliders" size={17} /> Trade Ticket
        </h2>
        <span className={`${pill} bg-inset text-muted`}>USD</span>
      </div>
      <div className="space-y-4 p-3 sm:p-4">
        <div className="flex items-start gap-2 rounded-lg border border-brand/20 bg-tint p-2.5 text-accent">
          <Icon name="info" size={16} />
          <div className="leading-relaxed">
            <strong>Min deposit: $4.00 USD</strong> (516 KES)<div>1 USD = 129 KES</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-inset p-1">
          {["AUTO", "MANUAL"].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-md font-bold ${m === mode ? "bg-brand text-[#211308]" : "text-muted hover:bg-panel"}`}
            >
              {m === "AUTO" && <Icon name="bolt" size={14} />} {m}
            </button>
          ))}
        </div>
        <ContractTabs selected={contract} onChange={setContract} className="hidden lg:grid" />
        {contract !== 0 && (
          <label className="flex items-center justify-between gap-3 font-semibold">
            Prediction digit
            <select
              className={`${field} max-w-24`}
              value={digit}
              onChange={(e) => setDigit(+e.target.value)}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
        )}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="trade-amount" className="font-bold">
              Amount
            </label>
            <div className="flex rounded-lg bg-inset p-0.5">
              {["Stake", "Payout"].map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === basis}
                  onClick={() => {
                    if (s !== basis)
                      setAmount(normalizedAmount(s === "Payout" ? payoutFor(0) : stakeFor(0)));
                    setBasis(s);
                  }}
                  className={`min-h-11 rounded-md px-2.5 font-semibold ${s === basis ? "bg-panel text-ink shadow-sm" : "text-muted"}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="flex rounded-lg border border-stroke bg-inset">
            <IconButton
              name="minus"
              label={`Decrease ${basis.toLowerCase()}`}
              onClick={() => setAmount(normalizedAmount(Number(amount) - 1))}
            />
            <div className="relative flex min-w-0 flex-1 items-center border-x border-stroke">
              <span className="pointer-events-none absolute left-3 text-muted">$</span>
              <input
                id="trade-amount"
                type="number"
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="min-h-11 w-full [appearance:textfield] bg-transparent px-7 text-center text-lg font-bold [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
            </div>
            <IconButton
              name="plus"
              label={`Increase ${basis.toLowerCase()}`}
              onClick={() => setAmount(normalizedAmount(Number(amount) + 1))}
            />
          </div>
          <div className="mt-2 grid grid-flow-col auto-cols-fr gap-1.5 overflow-x-auto">
            {[1, 5, 10, 25, 50, 100].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={Number(amount) === n}
                onClick={() => setAmount(String(n))}
                className={`min-h-11 min-w-10 rounded-md border px-0.5 text-sm font-semibold ${Number(amount) === n ? "border-brand bg-tint text-accent" : "border-stroke text-muted hover:bg-inset"}`}
              >
                ${n}
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-h-12 items-center justify-between gap-2 rounded-lg border border-stroke bg-page px-3">
          <span className="text-muted">{basis === "Stake" ? "Payout" : "Required stake"}</span>
          <strong className="text-base">
            {number(basis === "Stake" ? payoutFor(0) : stakeFor(0))} USD
          </strong>
        </div>
        {mode === "AUTO" && (
          <div>
            <div className="mb-2 flex items-center gap-2 font-bold">
              <Icon name="sliders" size={15} /> Auto settings
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["Target", "Stop loss", "Mult"].map((s, i) => (
                <label key={s} className="min-w-0">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted">
                    {s}
                  </span>
                  <span className="relative block">
                    <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted">
                      {i === 2 ? "×" : "$"}
                    </span>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={params[i]}
                      onChange={(e) =>
                        setParams(params.map((v, j) => (i === j ? e.target.value : v)))
                      }
                      className={`${field} pr-1 pl-6 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                    />
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(60px+env(safe-area-inset-bottom))] max-lg:z-20 max-lg:border-t max-lg:border-stroke max-lg:bg-panel max-lg:px-3 max-lg:py-2">
          {autoActive ? (
            <button
              type="button"
              onClick={stopAuto}
              className={`${control} col-span-2 min-h-[62px] font-bold text-accent`}
            >
              Stop auto trading
            </button>
          ) : (
            sides.map((s, i) => (
              <button
                key={s}
                type="button"
                disabled={
                  !Number.isFinite(stakeFor(i)) ||
                  stakeFor(i) <= 0 ||
                  (mode === "AUTO" &&
                    params.some((p) => Number(p) <= 0 || !Number.isFinite(Number(p))))
                }
                onClick={() =>
                  onTrade(s, stakeFor(i), digit, mode, contract, {
                    target: +params[0],
                    stop: +params[1],
                    mult: +params[2],
                  })
                }
                className={`min-h-[62px] rounded-lg border p-1.5 text-center transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-55 ${i === 0 ? "border-brand/45 bg-tint text-accent" : "border-bad/35 bg-loss text-bad"}`}
              >
                <strong className="block text-base">{s}</strong>
                <span className="block text-xs font-semibold">
                  {contract === 1 ? (i === 0 ? "852.00%" : "9.00%") : "95.20%"} Payout{" "}
                  <span aria-hidden="true">·</span> ${number(payoutFor(i))}
                </span>
              </button>
            ))
          )}
        </div>
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
          <Icon name="lock" size={13} /> Live or practice account · server-verified live trades
        </p>
      </div>
    </section>
  );
}

function ProfilePhoneForm({ phone, onSaved }: { phone: string; onSaved: (phone: string) => void }) {
  const [value, setValue] = useState(phone);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => setValue(phone), [phone]);

  const normalize = (input: string) => {
    const digits = input.replace(/[\s()+-]/g, "");
    if (digits.startsWith("0")) return `254${digits.slice(1)}`;
    if (digits.startsWith("254")) return digits;
    return `254${digits}`;
  };
  const valid = /^254[17]\d{8}$/.test(normalize(value));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) {
      setMessage("Enter a valid Kenyan M-Pesa mobile number.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await apiRequest("/api/profile/phone", {
        method: "PATCH",
        body: JSON.stringify({ phone: normalize(value) }),
      });
      onSaved(normalize(value));
      setMessage("M-Pesa withdrawal number saved.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Could not save the mobile number.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="rounded-lg border border-stroke p-3">
      <label className="grid gap-1.5 font-semibold">
        M-Pesa withdrawal number
        <input
          type="tel"
          required
          autoComplete="tel"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className={field}
          placeholder="2547XX XXX XXX"
        />
      </label>
      {message && (
        <p role="status" className="mt-2 text-sm text-muted">
          {message}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className={`${primary} mt-3 w-full disabled:opacity-60`}
      >
        {busy ? "Saving…" : "Save M-Pesa number"}
      </button>
    </form>
  );
}

function WithdrawalRequestForm({
  balance,
  phone,
  demo,
  onOpenProfile,
  onSwitchToReal,
  onSubmit,
}: {
  balance: number;
  phone: string;
  demo: boolean;
  onOpenProfile: () => void;
  onSwitchToReal: () => void;
  onSubmit: (amount: number) => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || value > balance) {
      setMessage("Enter an amount within your available real-account balance.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await onSubmit(value);
      setAmount("");
      setMessage(
        "Request sent to the admin. The requested funds are reserved while it is reviewed.",
      );
    } catch (reason) {
      setMessage(
        reason instanceof Error ? reason.message : "Withdrawal request could not be sent.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (demo) {
    return (
      <div className="space-y-3">
        <p className="text-muted">
          Withdrawals use real-account funds only. Demo funds and demo trades are never eligible.
        </p>
        <button type="button" onClick={onSwitchToReal} className={`${primary} w-full`}>
          Switch to real account
        </button>
      </div>
    );
  }

  if (!phone) {
    return (
      <div className="space-y-3">
        <p className="text-muted">Save an M-Pesa number before requesting a withdrawal.</p>
        <button type="button" onClick={onOpenProfile} className={`${primary} w-full`}>
          Add M-Pesa number
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-muted">
        Requests require at least one real-money trade. Demo trades do not count. An admin will
        review the request; no payout is sent automatically.
      </p>
      <div className="rounded-lg border border-stroke bg-inset p-3">
        <span className="text-xs font-bold uppercase text-muted">M-Pesa number</span>
        <strong className="mt-1 block">{phone}</strong>
        <span className="mt-2 block text-sm text-muted">
          Available real balance: ${number(balance)} USD
        </span>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <label className="grid gap-1.5 font-semibold">
          Amount (USD)
          <input
            type="number"
            required
            min="0.01"
            max={balance}
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className={field}
            placeholder="0.00"
          />
        </label>
        {amount && Number.isFinite(Number(amount)) && (
          <p className="text-sm text-muted">
            Approximately {number(Number(amount) * currencyRate, 0)} KES
          </p>
        )}
        {message && (
          <p
            role={message.startsWith("Request sent") ? "status" : "alert"}
            className="text-sm text-muted"
          >
            {message}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || balance <= 0}
          className={`${primary} w-full disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {busy ? "Sending request…" : "Send withdrawal request"}
        </button>
      </form>
    </div>
  );
}

function DepositForm({
  onSubmit,
  defaultPhone = "",
}: {
  onSubmit: (amount: number, phone: string) => Promise<void>;
  defaultPhone?: string;
}) {
  const [amount, setAmount] = useState("4.00");
  const [phone, setPhone] = useState(defaultPhone);
  const [attempt, setAttempt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const normalized = phone.replace(/[\s+-]/g, "");
  const validPhone = /^254[17]\d{8}$/.test(normalized);
  const validAmount = Number(amount) >= 4 && Number.isFinite(Number(amount));
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setAttempt(true);
        if (!validAmount || !validPhone) return;
        setSubmitting(true);
        setError("");
        void onSubmit(Number(amount), normalized)
          .catch((reason: unknown) => {
            setError(
              reason instanceof Error ? reason.message : "Could not start the M-Pesa prompt.",
            );
          })
          .finally(() => setSubmitting(false));
      }}
    >
      <div className="flex gap-2 rounded-lg border border-brand/25 bg-tint p-3 text-accent">
        <Icon name="info" />
        <div>
          <strong>1 USD = 129 KES</strong>
          <div>Minimum Deposit: $4.00 USD (516 KES)</div>
        </div>
      </div>
      <div>
        <div className="mb-1.5 font-semibold">Payment method</div>
        <div className="flex items-center gap-2 rounded-lg border border-stroke bg-inset p-3">
          <span className="text-good">
            <Icon name="bolt" />
          </span>
          <span className="flex-1 font-semibold">M-Pesa STK Push (Automatic)</span>
          <span className={`${pill} bg-panel text-good`}>SELECTED</span>
        </div>
      </div>
      <label className="block font-semibold">
        Phone number
        <input
          type="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="2547XX XXX XXX"
          aria-invalid={attempt && !validPhone}
          aria-describedby={attempt && !validPhone ? "phone-error" : undefined}
          className={`${field} mt-1.5 font-normal`}
        />
        {attempt && !validPhone && (
          <span id="phone-error" className="mt-1 block text-bad">
            Enter a valid Kenyan mobile number starting with 2547 or 2541.
          </span>
        )}
      </label>
      <label className="block font-semibold">
        Amount in USD
        <input
          type="number"
          min="4"
          step=".01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-invalid={!validAmount}
          aria-describedby={!validAmount ? "deposit-error" : undefined}
          className={`${field} mt-1.5 font-normal`}
        />
        {!validAmount && (
          <span id="deposit-error" className="mt-1 block text-bad">
            Minimum deposit is $4.00 USD.
          </span>
        )}
      </label>
      <div className="flex justify-between rounded-lg border border-stroke px-3 py-3">
        <span className="text-muted">You will pay</span>
        <output className="font-bold">
          KES {number(Math.max(0, Number(amount) || 0) * currencyRate, 2).replace(/\.00$/, "")}
        </output>
      </div>
      {error && <p className="rounded-lg border border-stroke bg-inset p-3 text-bad">{error}</p>}
      <p className="text-muted">
        Live M-Pesa prompt. Balance is credited only after a verified payment callback.
      </p>
      <button
        className={`${primary} w-full disabled:cursor-not-allowed disabled:opacity-60`}
        type="submit"
        disabled={submitting}
      >
        {submitting ? "Sending…" : "Send M-Pesa Prompt"}
      </button>
    </form>
  );
}

function Admin({
  authUser,
  openAuth,
  onSignOut,
  dark,
  toggleTheme,
  navigate,
}: {
  authUser: User | null;
  openAuth: () => void;
  onSignOut: () => void;
  dark: boolean;
  toggleTheme: () => void;
  navigate: Navigate;
}) {
  const [filter, setFilter] = useState("All");
  const [tier, setTier] = useState("All Users");
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [tx, setTx] = useState<Transaction[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawal[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    if (!authUser) {
      setLoading(false);
      setUsers([]);
      setTx([]);
      setWithdrawals([]);
      setAnalytics(null);
      return () => {
        active = false;
      };
    }

    void loadAdminData(authUser.id)
      .then((data) => {
        if (!active) return;
        setUsers(data.users);
        setWithdrawals(data.withdrawals);
        setAnalytics(data.analytics);
        setTx(
          data.deposits.map((deposit) => ({
            id: deposit.id,
            user: deposit.email || deposit.user_id,
            email: deposit.email || "",
            amount: Number(deposit.amount_usd),
            kind: deposit.method === "manual_admin" ? "Manual" : "STK Push",
            ref: deposit.phone_number || deposit.mpesa_receipt || deposit.reference_code,
            status:
              deposit.status === "completed"
                ? "Completed"
                : deposit.status === "failed"
                  ? "Failed"
                  : "Pending",
            at: Date.parse(deposit.created_at),
          })),
        );
      })
      .catch((reason: unknown) => {
        if (active) {
          setLoadError(
            reason instanceof Error ? reason.message : "Admin data could not be loaded.",
          );
          setUsers([]);
          setTx([]);
          setWithdrawals([]);
          setAnalytics(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authUser]);

  const filtered = tx.filter((t) => filter === "All" || filter === t.kind || filter === t.status);
  const completed = (value: number | string | undefined) => Number(value ?? 0);
  const visibleUsers = users.filter(
    (u) =>
      (tier === "All Users" || (tier === "Premium 70%") === (u.engine_tier === "premium")) &&
      `${u.id} ${u.email ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  async function refresh() {
    if (!authUser) return;
    const data = await loadAdminData(authUser.id);
    setUsers(data.users);
    setWithdrawals(data.withdrawals);
    setAnalytics(data.analytics);
    setTx(
      data.deposits.map((deposit) => ({
        id: deposit.id,
        user: deposit.email || deposit.user_id,
        email: deposit.email || "",
        amount: Number(deposit.amount_usd),
        kind: deposit.method === "manual_admin" ? "Manual" : "STK Push",
        ref: deposit.phone_number || deposit.mpesa_receipt || deposit.reference_code,
        status:
          deposit.status === "completed"
            ? "Completed"
            : deposit.status === "failed"
              ? "Failed"
              : "Pending",
        at: Date.parse(deposit.created_at),
      })),
    );
  }

  async function reviewWithdrawal(request: AdminWithdrawal, action: "paid" | "rejected") {
    setBusy(true);
    setMessage("");
    try {
      await apiRequest(`/api/admin/withdrawals/${request.request_id}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      setMessage(
        action === "paid"
          ? `Withdrawal for ${request.email || request.user_id} marked paid.`
          : `Withdrawal for ${request.email || request.user_id} rejected and refunded.`,
      );
      await refresh();
    } catch (reason) {
      setMessage(
        reason instanceof Error ? reason.message : "Withdrawal request could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    const user = users.find(
      (u) =>
        u.id.toLowerCase() === email.trim().toLowerCase() ||
        u.email?.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!user) {
      setMessage("Select a valid user ID or email from the loaded user list.");
      return;
    }
    if (!Number.isFinite(Number(amount)) || Number(amount) < 4) {
      setMessage("The minimum manual deposit is $4.00.");
      return;
    }
    if (!browserSupabase || !authUser) {
      setMessage("Sign in with an administrator account to record deposits.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await browserSupabase.rpc("admin_manual_deposit_atomic", {
        p_admin_id: authUser.id,
        p_user_id: user.id,
        p_amount_usd: Number(amount),
        p_reference_code: `ADM${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`,
      });
      if (error) throw new Error(error.message);
      setEmail("");
      setAmount("");
      setMessage(`Manual deposit recorded for ${user.email || user.id}.`);
      try {
        await refresh();
      } catch (reason) {
        setMessage(
          `Deposit recorded, but the dashboard could not refresh: ${reason instanceof Error ? reason.message : "unknown error"}`,
        );
      }
    } catch (reason) {
      setMessage(
        reason instanceof Error ? reason.message : "Manual deposit could not be recorded.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function changeTier(user: AdminUser) {
    if (!browserSupabase || !authUser) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await browserSupabase.rpc("admin_set_engine_tier", {
        p_admin_id: authUser.id,
        p_target_user_id: user.id,
        p_new_tier: user.engine_tier === "premium" ? "standard" : "premium",
      });
      if (error) throw new Error(error.message);
      setMessage(`Engine access updated for ${user.email || user.id}.`);
      try {
        await refresh();
      } catch (reason) {
        setMessage(
          `Engine access updated, but the dashboard could not refresh: ${reason instanceof Error ? reason.message : "unknown error"}`,
        );
      }
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Engine access could not be updated.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header className="border-b border-stroke bg-panel">
        <div className="mx-auto flex min-h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
          <Logo navigate={navigate} />
          <strong className="hidden text-muted sm:inline">// Admin Portal</strong>
          <span className={`${pill} bg-tint text-accent`}>RESTRICTED ACCESS</span>
          <div className="ml-auto flex items-center gap-2">
            <a
              href="/trade"
              onClick={(e) => navigate(e, "/trade")}
              className="hidden min-h-11 items-center rounded-lg px-2.5 font-semibold text-muted hover:bg-inset sm:flex"
            >
              Trading workspace
            </a>
            {authUser ? (
              <button type="button" onClick={onSignOut} className={`${control} px-3 font-semibold`}>
                Sign out
              </button>
            ) : (
              <button type="button" onClick={openAuth} className={`${control} px-3 font-semibold`}>
                Sign in
              </button>
            )}
            <IconButton
              name={dark ? "sun" : "moon"}
              label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={toggleTheme}
            />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1600px] space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 pb-1">
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 font-mono text-sm text-muted">
              <Icon name="lock" size={14} />
              <span className="break-all">dashtrades.site/admin_secret_portal</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Admin Portal</h1>
          </div>
          <span className={`${pill} border border-stroke bg-panel text-muted`}>
            {authUser ? "SUPABASE ADMIN DATA" : "ADMIN SIGN-IN REQUIRED"}
          </span>
        </div>
        {!authUser && (
          <section className={`${card} space-y-3 p-5`}>
            <h2 className="font-bold">Sign in to continue</h2>
            <p className="text-muted">
              Admin data is available only to accounts with the administrator role.
            </p>
            <button type="button" onClick={openAuth} className={primary}>
              Sign in
            </button>
          </section>
        )}
        {authUser && loading && <p role="status">Loading administrator data…</p>}
        {authUser && loadError && (
          <p role="alert" className="rounded-lg border border-stroke bg-inset p-4 text-bad">
            {loadError}
          </p>
        )}
        {authUser && message && (
          <p role="status" className="text-muted">
            {message}
          </p>
        )}
        {authUser && !loading && !loadError && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Total Deposits", completed(analytics?.total_deposits_usd), "case"],
                [
                  "Manual Deposits — Admin",
                  completed(analytics?.manual_deposits_total_usd),
                  "user",
                ],
                [
                  "Automatic Deposits — STK Push",
                  completed(analytics?.automatic_stk_deposits_total_usd),
                  "bolt",
                ],
                ["Exchange Rate Config", 0, "sliders"],
              ].map(([label, value, icon], i) => (
                <section key={label} className={`${card} p-4`}>
                  <div className="mb-3 flex items-center gap-2 font-semibold text-muted">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-tint text-accent">
                      <Icon name={String(icon)} size={16} />
                    </span>
                    {label}
                  </div>
                  <div className="text-2xl font-bold tracking-tight">
                    {i === 3 ? "$1 USD = 129 KES" : `$${number(Number(value))}`}
                  </div>
                  <div className="mt-1 text-muted">
                    {i === 3
                      ? "Min Deposit: $4 (516 KES)"
                      : `${number(Number(value) * currencyRate, 0)} KES · Completed`}
                  </div>
                </section>
              ))}
            </div>
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]">
              <section className={`${card} min-w-0`}>
                <div className="border-b border-stroke p-4">
                  <h2 className="text-base font-bold">Deposit Management</h2>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {["All", "STK Push", "Manual", "Pending", "Completed", "Failed"].map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={filter === s}
                        onClick={() => setFilter(s)}
                        className={`min-h-11 rounded-lg border px-3 font-semibold ${s === filter ? "border-brand/40 bg-tint text-accent" : "border-stroke text-muted hover:bg-inset"}`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  className="overflow-x-auto"
                  tabIndex={0}
                  aria-label="Scrollable deposit records"
                >
                  <table className="w-full min-w-[760px] text-left">
                    <thead className="bg-page text-muted">
                      <tr>
                        {[
                          "Tx ID",
                          "User",
                          "Amount (USD / KES)",
                          "Type",
                          "Phone / Ref ID",
                          "Status",
                          "Timestamp",
                        ].map((s) => (
                          <th scope="col" key={s} className="px-3 py-3 font-semibold">
                            {s}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((t) => (
                        <tr key={t.id} className="border-t border-stroke">
                          <td className="whitespace-nowrap px-3 py-3 font-semibold">{t.id}</td>
                          <td className="px-3 py-3">
                            {t.user}
                            <div className="text-muted">{t.email}</div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 font-semibold">
                            ${number(t.amount)}
                            <div className="font-normal text-muted">
                              {number(t.amount * currencyRate, 0)} KES
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">
                            <span
                              className={`${pill} ${t.kind === "Manual" ? "bg-tint text-accent" : "bg-inset text-good"}`}
                            >
                              {t.kind}
                            </span>
                          </td>
                          <td className="px-3 py-3">{t.ref}</td>
                          <td
                            className={`px-3 py-3 font-semibold ${t.status === "Pending" ? "text-accent" : t.status === "Failed" ? "text-bad" : "text-good"}`}
                          >
                            {t.status}
                          </td>
                          <td className="px-3 py-3 text-muted">
                            <time dateTime={new Date(t.at).toISOString()}>
                              {new Date(t.at).toLocaleString([], {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </time>
                          </td>
                        </tr>
                      ))}
                      {!filtered.length && (
                        <tr>
                          <td colSpan={7} className="p-6 text-center text-muted">
                            No matching deposits.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className={`${card} p-4`}>
                <h2 className="mb-3 text-base font-bold">Add Manual Deposit</h2>
                <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
                  <label className="font-semibold sm:col-span-2">
                    User ID / Email
                    <input
                      list="admin-users"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Search by ID or email"
                      className={`${field} mt-1 font-normal`}
                    />
                    <datalist id="admin-users">
                      {users.map((u) => (
                        <option key={u.id} value={u.email ?? ""}>
                          {u.id}
                        </option>
                      ))}
                    </datalist>
                  </label>
                  <label className="font-semibold">
                    Amount (USD)
                    <input
                      required
                      type="number"
                      min="4"
                      max="1000000"
                      step=".01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className={`${field} mt-1 font-normal`}
                    />
                  </label>
                  <label className="font-semibold">
                    Amount (KES)
                    <input
                      readOnly
                      value={number((Number(amount) || 0) * currencyRate)}
                      className={`${field} mt-1 font-normal`}
                    />
                  </label>
                  <p className="text-sm text-muted sm:col-span-2">
                    A unique audit reference is generated automatically. Deposits are credited
                    immediately.
                  </p>
                  <button className={`${primary} sm:col-span-2`} disabled={busy}>
                    {busy ? "Saving…" : "Record Manual Deposit"}
                  </button>
                </form>
              </section>
            </div>
            <section className={`${card} min-w-0`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke p-4">
                <div>
                  <h2 className="text-base font-bold">Withdrawal Requests</h2>
                  <p className="mt-1 text-sm text-muted">
                    Requested funds are reserved. Mark as paid only after sending the M-Pesa payout;
                    rejecting a request refunds the balance.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void refresh().catch((reason: unknown) =>
                      setMessage(
                        reason instanceof Error
                          ? reason.message
                          : "Admin data could not be refreshed.",
                      ),
                    )
                  }
                  className={`${control} px-3 font-semibold disabled:opacity-60`}
                >
                  Refresh requests
                </button>
              </div>
              <div className="overflow-x-auto" tabIndex={0} aria-label="Withdrawal requests">
                <table className="w-full min-w-[880px] text-left">
                  <thead className="bg-page text-muted">
                    <tr>
                      {[
                        "Request",
                        "User",
                        "Amount (USD / KES)",
                        "M-Pesa number",
                        "Status",
                        "Requested",
                        "Action",
                      ].map((label) => (
                        <th key={label} scope="col" className="px-3 py-3 font-semibold">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {withdrawals.map((request) => (
                      <tr key={request.request_id} className="border-t border-stroke">
                        <td className="whitespace-nowrap px-3 py-3 font-mono text-xs">
                          {request.request_id.slice(0, 8)}
                        </td>
                        <td className="px-3 py-3">
                          {request.email || request.user_id}
                          <div className="text-xs text-muted">{request.user_id}</div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 font-semibold">
                          ${number(Number(request.amount_usd))}
                          <div className="font-normal text-muted">
                            {number(Number(request.amount_kes), 0)} KES
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">{request.phone_number}</td>
                        <td
                          className={`px-3 py-3 font-semibold ${request.status === "pending" ? "text-accent" : request.status === "rejected" ? "text-bad" : "text-good"}`}
                        >
                          {request.status}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-muted">
                          {new Date(request.created_at).toLocaleString([], {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </td>
                        <td className="px-3 py-3">
                          {request.status === "pending" ? (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void reviewWithdrawal(request, "paid")}
                                className={`${control} px-2 font-semibold text-good disabled:opacity-60`}
                              >
                                Mark paid
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void reviewWithdrawal(request, "rejected")}
                                className={`${control} px-2 font-semibold text-bad disabled:opacity-60`}
                              >
                                Reject &amp; refund
                              </button>
                            </div>
                          ) : request.processed_at ? (
                            new Date(request.processed_at).toLocaleString([], {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                    {!withdrawals.length && (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-muted">
                          No withdrawal requests yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
            <section className={`${card} min-w-0`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke p-4">
                <h2 className="text-base font-bold">Trading Engine Access Control</h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    aria-label="Search users by ID or email"
                    placeholder="Search by ID or email"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className={`${field} w-auto max-w-full`}
                  />
                  <select
                    aria-label="Filter engine tier"
                    value={tier}
                    onChange={(e) => setTier(e.target.value)}
                    className={`${field} w-auto`}
                  >
                    {["All Users", "Standard 25%", "Premium 70%"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div
                className="overflow-x-auto"
                tabIndex={0}
                aria-label="Scrollable user engine access table"
              >
                <table className="w-full min-w-[650px] text-left">
                  <thead className="bg-page text-muted">
                    <tr>
                      {[
                        "User ID & Email",
                        "Balance (USD / KES)",
                        "Total Deposited",
                        "Current Engine Tier",
                        "Action",
                      ].map((s) => (
                        <th key={s} scope="col" className="px-4 py-3 font-semibold">
                          {s}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUsers.map((u) => (
                      <tr key={u.id} className="border-t border-stroke">
                        <td className="px-4 py-2">
                          <strong>{u.id}</strong>
                          <div className="text-muted">{u.email}</div>
                        </td>
                        <td className="px-4 py-2">
                          ${number(Number(u.balance_usd))} /{" "}
                          {number(Number(u.balance_usd) * currencyRate, 0)} KES
                        </td>
                        <td className="px-4 py-2">${number(Number(u.total_deposited_usd))}</td>
                        <td className="px-4 py-2">
                          <span
                            className={`${pill} ${u.engine_tier === "premium" ? "bg-tint text-accent" : "bg-inset text-muted"}`}
                          >
                            {u.engine_tier === "premium" ? "Premium • 70%" : "Standard • 25%"}
                          </span>
                        </td>
                        <td className="px-4 py-2">
                          <button
                            type="button"
                            aria-label={`${u.engine_tier === "premium" ? "Revert to 25%" : "Upgrade to 70%"} for ${u.email}`}
                            onClick={() => void changeTier(u)}
                            disabled={busy}
                            className={`${control} px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${u.engine_tier === "premium" ? "text-muted" : "text-accent"}`}
                          >
                            {u.engine_tier === "premium" ? "Revert to 25%" : "Upgrade to 70%"}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!visibleUsers.length && (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-muted">
                          No users match this search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-start gap-2 border-t border-stroke p-4 text-muted">
                <Icon name="info" size={17} />
                <p>
                  Tier changes are saved to Supabase and recorded in the engine access audit log.
                </p>
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}

export default function App() {
  const [dark, setDark] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [liveBalance, setLiveBalance] = useState(0);
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [market, setMarket] = useState(1);
  const [tick, setTick] = useState(0);
  const [liveHistory, setLiveHistory] = useState<LiveTick[]>([]);
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [liveFeedStatus, setLiveFeedStatus] = useState<LiveFeedStatus>("connecting");
  const [contract, setContract] = useState(0);
  const [positionTab, setPositionTab] = useState(0);
  const [demo, setDemo] = useState(false);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [tx, setTx] = useState(seedTransactions);
  const [panel, setPanel] = useState("");
  const [notice, setNotice] = useState("");
  const [chatDraft, setChatDraft] = useState("");
  const [messages, setMessages] = useState<string[]>([]);
  const [scan, setScan] = useState(false);
  const [autoActive, setAutoActive] = useState(false);
  const [path, setPath] = useState(getPath);
  const previousPath = useRef(path);
  const autoRun = useRef(0);
  const nextTrade = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const currentTick = useRef(0);
  useEffect(() => {
    const timer = setInterval(() => {
      currentTick.current += 1;
      setTick(currentTick.current);
    }, 2400);
    return () => {
      clearInterval(timer);
      timers.current.forEach(clearTimeout);
    };
  }, []);
  useEffect(() => {
    if (path !== "/trade" || !authReady || !authUser) {
      setLiveFeedStatus("connecting");
      setLiveHistory([]);
      setLivePrice(null);
      return;
    }

    let stopped = false;
    let timer: number | undefined;
    let queuedDigits: number[] = [];
    let retryDelay = 2400;
    let nextFeedRetry = 0;
    let simulatedQuote: number | null = null;
    let historyInitialized = false;
    const chartTickInterval = 1000;
    const basePrice = Math.round((9451.36 + (market - 1) * 229.17) * 10) / 10;

    const nextSimulatedQuote = () => {
      const previous = simulatedQuote ?? basePrice;
      const volatility = market % 2 === 0 ? 1.15 : 0.75;
      const movement = (Math.random() - 0.5) * volatility * 2;
      const meanReversion = (basePrice - previous) * 0.025;
      const quote = Math.max(
        basePrice - 12,
        Math.min(basePrice + 12, previous + movement + meanReversion),
      );
      simulatedQuote = Math.round(quote * 100) / 100;
      return simulatedQuote;
    };

    const seedSimulatedHistory = () => {
      const now = Date.now() / 1000;
      const history = Array.from({ length: 60 }, (_, index) => ({
        quote: nextSimulatedQuote(),
        epoch: now - (60 - index) * (chartTickInterval / 1000),
      }));
      setLiveHistory(history);
      setLivePrice(simulatedQuote);
      historyInitialized = true;
    };

    setLiveFeedStatus("connecting");
    setLiveHistory([]);
    setLivePrice(null);
    const emitNextTick = async () => {
      if (stopped) return;
      try {
        if (queuedDigits.length === 0 && Date.now() >= nextFeedRetry) {
          const feed = await apiRequest("/api/trade/feed?count=120", {}, false);
          if (stopped) return;
          if (
            !Array.isArray(feed.ticks) ||
            feed.ticks.length === 0 ||
            feed.ticks.some((digit: number) => !Number.isInteger(digit) || digit < 0 || digit > 9)
          ) {
            throw new Error("The engine returned an invalid chart tick batch.");
          }
          if (!historyInitialized) {
            const initialTicks = feed.ticks.slice(0, 60);
            const now = Date.now() / 1000;
            const history = initialTicks.map((digit: number, index: number) => ({
              quote: Math.round((basePrice + digit / 100) * 100) / 100,
              epoch: now - (initialTicks.length - index) * (chartTickInterval / 1000),
            }));
            if (history.length > 0) {
              setLiveHistory(history);
              simulatedQuote = history[history.length - 1].quote;
              setLivePrice(simulatedQuote);
              historyInitialized = true;
            }
            queuedDigits = feed.ticks.slice(initialTicks.length);
          } else {
            queuedDigits = [...feed.ticks];
          }
          retryDelay = 2400;
        }
      } catch (error) {
        if (stopped) return;
        console.error("Engine chart feed unavailable:", error);
        if (!historyInitialized) seedSimulatedHistory();
        nextFeedRetry = Date.now() + retryDelay * 2;
        retryDelay = Math.min(retryDelay * 2, 30000);
      }

      if (stopped) return;
      const digit = queuedDigits.shift();
      const quote =
        digit === undefined
          ? nextSimulatedQuote()
          : Math.round((basePrice + digit / 100) * 100) / 100;
      if (digit === undefined) setLiveFeedStatus("offline");
      else {
        simulatedQuote = quote;
        setLiveFeedStatus("live");
      }
      setLivePrice(quote);
      setLiveHistory((history) => [...history.slice(-119), { quote, epoch: Date.now() / 1000 }]);

      if (!stopped) timer = window.setTimeout(emitNextTick, chartTickInterval);
    };

    void emitNextTick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [market, path, authReady, authUser]);
  useEffect(() => {
    const pop = () => {
      setPath(getPath());
      setPanel("");
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    document.title =
      path === "/"
        ? "dashtrades — Trade with discipline"
        : path === "/trade"
          ? "dashtrades — Trading Workspace"
          : "dashtrades — Admin Portal";
    if (previousPath.current !== path) {
      previousPath.current = path;
      const heading = document.querySelector<HTMLElement>("main h1");
      heading?.setAttribute("tabindex", "-1");
      heading?.focus({ preventScroll: true });
    }
  }, [path]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (!browserSupabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    let sessionEventReceived = false;
    browserSupabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) console.error("Could not restore the authentication session:", error.message);
      if (!sessionEventReceived) setAuthUser(data.session?.user ?? null);
      setAuthReady(true);
    }).catch((error: unknown) => {
      if (!active) return;
      console.error("Could not restore the authentication session:", error);
      setAuthUser(null);
      setAuthReady(true);
    });
    const { data } = browserSupabase.auth.onAuthStateChange((event, session) => {
      sessionEventReceived = true;
      setAuthUser(session?.user ?? null);
      setAuthReady(true);
      if (event === "SIGNED_IN" && session && window.location.pathname !== "/trade") {
        window.history.pushState({}, "", "/trade");
        setPath("/trade");
        setPanel("");
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!authReady || authUser || path === "/") return;
    window.history.replaceState({}, "", "/");
    setPath("/");
    setPanel("");
  }, [authReady, authUser, path]);
  useEffect(() => {
    const client = browserSupabase;
    if (!authUser || !client) {
      setLiveBalance(0);
      setMpesaPhone("");
      return;
    }
    const refreshBalance = () => {
      void client
        .from("profiles")
        .select("balance_usd")
        .eq("id", authUser.id)
        .maybeSingle()
        .then(({ data }) => setLiveBalance(Number(data?.balance_usd ?? 0)));
    };
    refreshBalance();
    const timer = window.setInterval(refreshBalance, 5000);
    return () => window.clearInterval(timer);
  }, [authUser]);
  useEffect(() => {
    if (!authUser) return;
    void apiRequest("/api/profile")
      .then((profile) => setMpesaPhone(profile.phone ?? ""))
      .catch(() => setMpesaPhone(""));
  }, [authUser]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  const getPrice = (atTick: number) =>
    livePrice ??
    Math.round((9451.36 + (market - 1) * 229.17 + Math.sin(atTick * 1.51) * 0.22) * 100) / 100;
  const price = livePrice ?? getPrice(tick);
  const last = Math.round(price * 100) % 10;
  const balance = demo ? 1000 + trades.reduce((s, t) => s + (t.pnl ?? -t.stake), 0) : liveBalance;
  const navigate: Navigate = (e, destination) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (destination !== "/" && !authUser) {
      setPanel("Auth");
      return;
    }
    if (destination !== path || window.location.hash) window.history.pushState({}, "", destination);
    setPath(destination);
    setPanel("");
    window.scrollTo(0, 0);
  };
  const completeAuthentication = (user: User) => {
    setAuthUser(user);
    setPanel("");
    if (window.location.pathname !== "/trade") window.history.pushState({}, "", "/trade");
    setPath("/trade");
    window.scrollTo(0, 0);
  };
  const open = (name: string) => {
    if (name === "Deposit" && !authUser) {
      setPanel("Auth");
      return;
    }
    if (name === "Trader's Hub") {
      setPanel("");
      window.scrollTo({ top: 0 });
      return;
    }
    if (name === "History") {
      setPositionTab(2);
      if (!window.matchMedia("(min-width: 1024px)").matches) setPanel("Positions");
      else setPanel("");
      return;
    }
    if (name === "Positions") setPositionTab(0);
    if (name === "AI Scanner") setScan(false);
    setPanel(name);
  };
  function stopAuto() {
    autoRun.current += 1;
    setAutoActive(false);
    setNotice("Auto stopped. Any open trade will still settle.");
  }
  async function place(
    side: string,
    stake: number,
    digit: number,
    mode: string,
    type: number,
    settings: AutoSettings,
  ) {
    if (!demo) {
      if (!authUser) {
        setPanel("Auth");
        return;
      }
      if (mode === "AUTO") {
        setNotice("Automatic trading is not available for live trades.");
        return;
      }
      if (stake > liveBalance) {
        setNotice("Not enough live balance for this trade.");
        return;
      }

      const volatilityValues = ["10", "25", "50", "75", "100"];
      const volatility = volatilityValues[market] ?? "10";
      const contractType = type === 0 ? "even_odd" : type === 1 ? "match_differ" : "over_under";
      const prediction =
        type === 0
          ? side.toLowerCase()
          : type === 1
            ? `${side === "Match" ? "match" : "differ"}:${digit}`
            : side.toLowerCase();

      setPositionTab(0);
      setNotice("Executing live trade…");
      try {
        const result = await apiRequest("/api/trade/execute", {
          method: "POST",
          body: JSON.stringify({
            volatility,
            contract_type: contractType,
            prediction,
            stake_usd: stake,
          }),
        });
        const pnl = Number(result.profit_usd);
        setLiveBalance(Number(result.balance_usd));
        setTrades((trades) => [
          {
            id: result.trade_id,
            market: markets[market],
            side: type ? `${side} ${digit}` : side,
            stake,
            digit: Number(result.result_digit),
            mode,
            pnl,
          },
          ...trades,
        ]);
        setNotice(`Live trade settled: ${result.outcome}.`);
      } catch (reason) {
        setNotice(reason instanceof Error ? reason.message : "Live trade could not be completed.");
      }
      return;
    }
    if (stake > balance) {
      setNotice("Not enough demo balance for this trade.");
      return;
    }
    if (stake < 0.01) {
      setNotice("Minimum practice stake is $0.01.");
      return;
    }
    const run = ++autoRun.current;
    if (mode === "AUTO") setAutoActive(true);
    setPositionTab(0);
    setNotice(`${side} practice trade opened.`);
    function round(wager: number, total: number, index: number) {
      const id = ++nextTrade.current;
      setTrades((t) => [
        {
          id,
          market: markets[market],
          side: type ? `${side} ${digit}` : side,
          stake: wager,
          digit,
          mode,
        },
        ...t,
      ]);
      timers.current.push(
        setTimeout(
          () => {
            const value = Math.round(getPrice(currentTick.current) * 100) % 10;
            const won =
              type === 0
                ? (value % 2 === 0) === (side === "Even")
                : type === 1
                  ? (value === digit) === (side === "Match")
                  : side === "Over"
                    ? value > digit
                    : value < digit;
            const gain = type === 1 ? (side === "Match" ? 8.52 : 0.09) : 0.952;
            const pnl = Math.round((won ? wager * gain : -wager) * 100) / 100;
            const result = total + pnl;
            const next = Math.round((won ? stake : wager * settings.mult) * 100) / 100;
            setTrades((t) => t.map((item) => (item.id === id ? { ...item, pnl } : item)));
            if (mode === "AUTO" && autoRun.current === run) {
              if (
                index < 5 &&
                result < settings.target &&
                result > -settings.stop &&
                next >= 0.01 &&
                next <= balance + result &&
                result - next >= -settings.stop
              ) {
                setNotice(`Auto practice: round ${index} settled. Round ${index + 1} opened.`);
                round(next, result, index + 1);
              } else {
                setAutoActive(false);
                setNotice(
                  `Auto practice finished after ${index} ${index === 1 ? "round" : "rounds"}.`,
                );
              }
            } else if (autoRun.current === run)
              setNotice(`${side} practice trade settled: ${won ? "win" : "loss"}.`);
          },
          mode === "AUTO" ? 3200 : 4600,
        ),
      );
    }
    round(Math.round(stake * 100) / 100, 0, 1);
  }
  const theme = (
    <IconButton
      name={dark ? "sun" : "moon"}
      label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setDark(!dark)}
    />
  );
  if (path === "/" || !authReady || !authUser)
    return (
      <>
        <Home
          theme={theme}
          navigate={navigate}
          authUser={authUser}
          openAuth={() => setPanel("Auth")}
        />
        {panel === "Auth" && (
          <Modal title={authUser ? "Account" : "Log in or sign up"} onClose={() => setPanel("")}>
            {authUser ? (
              <div className="space-y-2">
                <p className="rounded-lg bg-inset p-3">
                  <strong>Signed in</strong>
                  <span className="block break-all text-muted">{authUser.email}</span>
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await browserSupabase?.auth.signOut();
                    setAuthUser(null);
                    setPanel("");
                  }}
                  className={`${primary} w-full`}
                >
                  Log out
                </button>
              </div>
            ) : (
              <AuthForm onSuccess={completeAuthentication} onClose={() => setPanel("")} />
            )}
          </Modal>
        )}
      </>
    );
  if (path === "/admin_secret_portal")
    return (
      <>
        <Admin
          authUser={authUser}
          openAuth={() => setPanel("Auth")}
          onSignOut={() => {
            void browserSupabase?.auth.signOut();
            setAuthUser(null);
          }}
          dark={dark}
          toggleTheme={() => setDark(!dark)}
          navigate={navigate}
        />
        {panel === "Auth" && (
          <Modal title={authUser ? "Account" : "Log in or sign up"} onClose={() => setPanel("")}>
            {authUser ? (
              <div className="space-y-2">
                <p className="rounded-lg bg-inset p-3">
                  <strong>Signed in</strong>
                  <span className="block break-all text-muted">{authUser.email}</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void browserSupabase?.auth.signOut();
                    setAuthUser(null);
                    setPanel("");
                  }}
                  className={`${primary} w-full`}
                >
                  Log out
                </button>
              </div>
            ) : (
              <AuthForm onSuccess={completeAuthentication} onClose={() => setPanel("")} />
            )}
          </Modal>
        )}
      </>
    );
  return (
    <>
      <header className="relative z-20 border-b border-stroke bg-panel">
        <div className="mx-auto flex min-h-16 max-w-[1600px] items-center gap-0.5 px-2 sm:gap-2 sm:px-4 xl:gap-3 xl:px-6">
          <IconButton
            name="menu"
            label="Open navigation"
            onClick={() => open("Menu")}
            className="xl:hidden"
          />
          <Logo navigate={navigate} />
          <nav
            aria-label="Main navigation"
            className="mx-auto hidden items-center gap-0.5 xl:flex 2xl:gap-2"
          >
            {nav.map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={() => open(s)}
                className={`flex min-h-11 items-center gap-1 whitespace-nowrap rounded-lg px-2 font-semibold 2xl:px-2.5 ${i === 0 ? "bg-tint text-accent" : "text-muted hover:bg-inset hover:text-ink"}`}
              >
                {s === "AI Scanner" && (
                  <span className="text-accent">
                    <Icon name="spark" size={14} />
                  </span>
                )}
                {s}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-1 xl:ml-0">
            <div className="hidden sm:block">{theme}</div>
            <button
              type="button"
              onClick={() => open("Account")}
              title={`KES ${number(balance * currencyRate, 0)} equivalent`}
              aria-label={`${demo ? "Demo" : "Real"} account, $${number(balance)} USD. Switch account`}
              className="flex min-h-11 items-center gap-1.5 rounded-lg border border-stroke bg-page px-1.5 font-bold hover:bg-inset sm:gap-2 sm:px-2.5"
            >
              <span
                className={`${pill} hidden sm:inline ${demo ? "bg-inset text-muted" : "bg-tint text-accent"}`}
              >
                {demo ? "DEMO" : "REAL"}
              </span>
              <span>${number(balance)}</span>
              <span className="hidden text-muted sm:block">
                <Icon name="chevron" size={13} />
              </span>
            </button>
            <div className="sm:hidden">{theme}</div>
            <button
              type="button"
              onClick={() => open("Deposit")}
              className={`${primary} px-2.5 sm:px-3.5`}
            >
              <span className="hidden sm:inline">+</span> Deposit
            </button>
            <IconButton
              name="bell"
              label="Notifications"
              onClick={() => open("Notifications")}
              className="hidden sm:inline-grid"
            />
            <button
              type="button"
              aria-label={authUser ? "Profile and settings" : "Log in or sign up"}
              onClick={() => open(authUser ? "Profile" : "Auth")}
              className="hidden min-h-11 min-w-11 place-items-center rounded-lg hover:bg-inset sm:grid"
            >
              <span className="grid size-8 place-items-center rounded-full border border-stroke bg-inset text-muted">
                <Icon name="user" size={16} />
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-3 pt-4 pb-40 sm:px-5 lg:pt-5 lg:pb-6 xl:px-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2 sm:mb-5">
          <div>
            <div className="mb-1 hidden items-center gap-1.5 text-xs font-bold tracking-[.13em] text-accent uppercase sm:flex">
              <Icon name="pulse" size={14} /> Trading desk
            </div>
            <h1 className="text-[22px] font-extrabold tracking-[-.045em] sm:text-[29px]">
              Trading Workspace
            </h1>
            <p className="mt-0.5 hidden text-muted sm:block">
              Monitor live markets and manage your positions.
            </p>
          </div>
          <div className="mb-0.5 inline-flex items-center gap-2 rounded-full border border-stroke bg-panel px-2.5 py-1.5 text-xs font-semibold text-muted sm:px-3 sm:py-2">
            <span
              className={`size-2 rounded-full ring-2 ${
                liveFeedStatus === "live"
                  ? "bg-good ring-good/15"
                  : liveFeedStatus === "connecting"
                    ? "bg-[#e3a008] ring-[#e3a008]/15"
                    : "bg-bad ring-bad/15"
              }`}
            />
            {liveFeedStatus === "live"
              ? "Live feed"
              : liveFeedStatus === "connecting"
                ? "Connecting feed"
                : "Feed unavailable"}
          </div>
        </div>
        <ContractTabs selected={contract} onChange={setContract} className="mb-3 lg:hidden" />
        <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(188px,.82fr)_minmax(355px,2.45fr)_minmax(295px,1fr)] xl:grid-cols-[252px_minmax(0,1fr)_320px] xl:gap-4">
          <aside className="hidden lg:grid">
            <Positions trades={trades} tab={positionTab} setTab={setPositionTab} />
          </aside>
          <div className="grid min-w-0 content-start gap-3 xl:gap-4">
            <MarketChart
              market={market}
              setMarket={setMarket}
              price={price}
              tick={tick}
              history={liveHistory}
              feedStatus={liveFeedStatus}
            />
            <DigitBias market={market} last={last} history={liveHistory} />
          </div>
          <Ticket
            contract={contract}
            setContract={setContract}
            onTrade={place}
            autoActive={autoActive}
            stopAuto={stopAuto}
          />
        </div>
        <footer className="mt-3 hidden justify-between gap-3 text-xs text-muted lg:flex">
          <span>dashtrades &nbsp; / &nbsp; Trading Workspace</span>
          <span>{demo ? "Practice account · no real funds" : "Live trading account"}</span>
        </footer>
      </main>

      <nav
        aria-label="Mobile utilities"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-stroke bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {[
          ["Live Chat", "chat"],
          ["AI Scanner", "spark"],
          ["Positions", "case"],
        ].map(([s, icon]) => (
          <button
            type="button"
            key={s}
            onClick={() => open(s)}
            className="flex min-h-[59px] flex-col items-center justify-center gap-0.5 font-semibold text-muted hover:bg-inset hover:text-accent"
          >
            <Icon name={icon} size={17} />
            {s}
          </button>
        ))}
      </nav>
      {notice && (
        <div
          role="status"
          className="fixed right-3 bottom-[calc(148px+env(safe-area-inset-bottom))] z-30 max-w-[calc(100%-24px)] rounded-lg border border-stroke bg-panel px-4 py-3 font-semibold shadow-lg lg:bottom-4"
        >
          {notice}
        </div>
      )}
      {panel && (
        <Modal
          title={
            panel === "Deposit"
              ? "Deposit Funds to dashtrades"
              : panel === "Menu"
                ? "Navigation"
                : panel
          }
          onClose={() => setPanel("")}
        >
          {panel === "Auth" && <AuthForm onSuccess={setAuthUser} onClose={() => setPanel("")} />}
          {panel === "Deposit" && (
            <DepositForm
              defaultPhone={mpesaPhone}
              onSubmit={async (amount, phone) => {
                const result = await apiRequest("/api/deposits/mpesa-push", {
                  method: "POST",
                  body: JSON.stringify({
                    amount_usd: amount,
                    phone_number: phone,
                  }),
                });
                setPanel("Deposit preview");
                setNotice(result.message);
              }}
            />
          )}
          {panel === "Deposit preview" && (
            <>
              <p className="mb-4 text-muted">
                The M-Pesa prompt was sent. Complete the prompt on your phone. Your balance changes
                only after the verified payment callback.
              </p>
              <button type="button" onClick={() => setPanel("")} className={`${primary} w-full`}>
                Done
              </button>
            </>
          )}
          {panel === "Positions" && (
            <Positions trades={trades} tab={positionTab} setTab={setPositionTab} />
          )}
          {panel === "Practice account" && (
            <>
              <p className="mb-4 text-muted">
                This is a trading preview. Switch to the demo account to place simulated trades
                without using real funds.
              </p>
              <button
                type="button"
                className={`${primary} w-full`}
                onClick={() => {
                  setDemo(true);
                  setPanel("");
                  setNotice("Demo account selected.");
                }}
              >
                Switch to demo
              </button>
            </>
          )}
          {panel === "Account" && (
            <div className="space-y-2">
              {[false, true].map((d) => (
                <button
                  type="button"
                  aria-pressed={demo === d}
                  key={String(d)}
                  className={`${control} flex w-full items-center justify-between px-3 font-semibold ${demo === d ? "text-accent" : ""}`}
                  onClick={() => {
                    if (!d && !authUser) {
                      setPanel("Auth");
                      return;
                    }
                    setDemo(d);
                    setPanel("");
                  }}
                >
                  <span>{d ? "Demo account" : "Real account"}</span>
                  <span>
                    $
                    {d
                      ? number(1000 + trades.reduce((s, t) => s + (t.pnl ?? -t.stake), 0))
                      : number(liveBalance)}
                  </span>
                </button>
              ))}
              <p className="pt-2 text-muted">
                Current balance: KES {number(balance * currencyRate, 0)} equivalent.
              </p>
            </div>
          )}
          {panel === "Menu" && (
            <div className="grid gap-2">
              {[...nav, "Account", "Notifications", "Profile"].map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => open(s)}
                  className={`${control} flex items-center justify-between px-3 text-left font-semibold`}
                >
                  {s}
                  <Icon name="arrow" size={16} />
                </button>
              ))}
            </div>
          )}
          {panel === "Profile" && (
            <div className="space-y-2">
              <p className="rounded-lg bg-inset p-3">
                <strong>Signed in</strong>
                <span className="block break-all text-muted">{authUser?.email}</span>
              </p>
              <ProfilePhoneForm phone={mpesaPhone} onSaved={setMpesaPhone} />
              <button
                type="button"
                onClick={() => open("Account")}
                className={`${control} w-full px-3 text-left font-semibold`}
              >
                Switch account
              </button>
              <button
                type="button"
                onClick={async () => {
                  await browserSupabase?.auth.signOut();
                  setAuthUser(null);
                  setPanel("");
                  setNotice("Logged out.");
                }}
                className={`${control} w-full px-3 font-semibold text-bad`}
              >
                Log out
              </button>
            </div>
          )}
          {panel === "Withdraw" && (
            <WithdrawalRequestForm
              balance={liveBalance}
              phone={mpesaPhone}
              demo={demo}
              onOpenProfile={() => open("Profile")}
              onSwitchToReal={() => setDemo(false)}
              onSubmit={async (amount) => {
                const result = await apiRequest("/api/withdrawals", {
                  method: "POST",
                  body: JSON.stringify({ amount_usd: amount }),
                });
                setLiveBalance(Number(result.balance_usd));
              }}
            />
          )}
          {panel === "Notifications" && (
            <div className="space-y-2">
              {tx
                .filter((t) => t.email === "demo@example.com")
                .map((t) => (
                  <p key={t.id} className={`${card} p-3`}>
                    Deposit preview {t.id} · ${number(t.amount)} · {t.status}
                  </p>
                ))}
              {!tx.some((t) => t.email === "demo@example.com") && (
                <p className="text-muted">You’re all caught up. No new notifications.</p>
              )}
            </div>
          )}
          {panel === "How to Trade" && (
            <ol className="list-decimal space-y-2 pl-5 text-muted">
              <li>Switch to the demo account to use practice funds.</li>
              <li>Choose a volatility index and a contract type.</li>
              <li>Set your stake and choose an outcome. Follow the result in Positions.</li>
              <li>
                Use the digit-bias panel to review live tick distribution. It does not predict
                future ticks.
              </li>
            </ol>
          )}
          {panel === "AI Scanner" && (
            <div className="space-y-3">
              <p className="text-muted">
                Inspect the selected market’s sample digit distribution. This preview does not use a
                live AI service.
              </p>
              <button type="button" className={`${primary} w-full`} onClick={() => setScan(true)}>
                Scan {markets[market]}
              </button>
              {scan && <DigitBias market={market} last={last} history={liveHistory} />}
            </div>
          )}
          {panel === "Live Chat" && (
            <div className="space-y-3">
              <p className="text-muted">
                Chat preview. Messages stay in this session and aren’t sent to support.
              </p>
              {messages.length > 0 && (
                <div className="max-h-48 space-y-2 overflow-auto" aria-live="polite">
                  {messages.map((m, i) => (
                    <p className="rounded-lg bg-inset p-3 break-words" key={i}>
                      {m}
                    </p>
                  ))}
                </div>
              )}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (chatDraft.trim()) {
                    setMessages([...messages, chatDraft.trim()]);
                    setChatDraft("");
                  }
                }}
              >
                <input
                  aria-label="Chat message"
                  className={field}
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Type a message"
                />
                <button className={primary}>Send</button>
              </form>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
