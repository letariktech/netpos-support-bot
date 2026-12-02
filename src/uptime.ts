import { Api } from "grammy";
import type { Db } from "./db";
import type { Env } from "./types";

/**
 * mposmaster monitor: every 5 minutes (from the cron) the merchant sign-in page is fetched.
 * Two failures in a row = down: staff group + admins are told, and the Help Center shows a banner.
 * The first success after that = back up, with how long it was down. Results kept 30 days for uptime %.
 */

export interface SiteState {
  down: boolean;
  since: string | null; // ISO time of the first failed check of the current outage
  fails: number; // consecutive failures
  last: string | null; // ISO time of the last check
  lastError: string | null;
}

const KEY = "site_state";
const FAILS_FOR_DOWN = 2;
const TIMEOUT_MS = 10_000;

export const siteUrl = (env: Env) => `${(env.WEBSITE_URL || "https://mposmaster.com").replace(/\/$/, "")}/sign-in`;

export async function siteState(db: Db): Promise<SiteState> {
  try {
    const raw = await db.setting(KEY);
    if (raw) return JSON.parse(raw) as SiteState;
  } catch {
    /* fall through */
  }
  return { down: false, since: null, fails: 0, last: null, lastError: null };
}

/** One check. Server errors (5xx), timeouts and network failures count as failed; 2xx–4xx mean the site answered. */
export async function probe(url: string, fetcher: typeof fetch = fetch): Promise<{ ok: boolean; code: number | null; ms: number; error: string | null }> {
  const t0 = Date.now();
  try {
    const r = await fetcher(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "NetPOS-Support-Monitor/1.0" } });
    const ms = Date.now() - t0;
    await r.body?.cancel().catch(() => undefined);
    return { ok: r.status < 500, code: r.status, ms, error: r.status >= 500 ? `HTTP ${r.status}` : null };
  } catch (e) {
    const msg = String((e as Error)?.name === "TimeoutError" ? "timeout (10s)" : ((e as Error)?.message ?? e)).slice(0, 120);
    return { ok: false, code: null, ms: Date.now() - t0, error: msg };
  }
}

const addis = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit" });
const duration = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m < 60 ? `${m} ደቂቃ` : `${Math.floor(m / 60)} ሰዓት ${m % 60} ደቂቃ`;
};

export async function checkSite(env: Env, api: Api, db: Db, now = Date.now(), fetcher: typeof fetch = fetch): Promise<SiteState> {
  const url = siteUrl(env);
  const r = await probe(url, fetcher);
  const at = new Date(now).toISOString();
  await db.raw.prepare("INSERT INTO uptime_checks (at, ok, code, ms, error) VALUES (datetime(?), ?, ?, ?, ?)").bind(at, r.ok ? 1 : 0, r.code, r.ms, r.error).run();
  await db.raw.prepare("DELETE FROM uptime_checks WHERE at < datetime(?, '-30 days')").bind(at).run();

  const st = await siteState(db);
  const gid = await db.groupId();
  const tell = async (text: string) => {
    if (gid) await api.sendMessage(gid, text, { parse_mode: "HTML" }).catch(() => undefined);
    for (const id of await db.approverIds()) await api.sendMessage(id, text, { parse_mode: "HTML" }).catch(() => undefined);
  };

  if (r.ok) {
    if (st.down && st.since) {
      await tell(`✅ <b>mposmaster ተመልሷል</b>\nከ${addis(st.since)} ጀምሮ ለ${duration(now - Date.parse(st.since))} አልተገኘም ነበር።`);
    }
    st.down = false;
    st.since = null;
    st.fails = 0;
    st.lastError = null;
  } else {
    if (st.fails === 0) st.since = at;
    st.fails += 1;
    st.lastError = r.error;
    if (!st.down && st.fails >= FAILS_FOR_DOWN) {
      st.down = true;
      await tell(`🔴 <b>mposmaster አይገኝም</b>\n${url}\nስህተት፦ ${r.error ?? "?"}\nከ${addis(st.since!)} ጀምሮ። ነጋዴዎች በHelp ገጹ ላይ ማስጠንቀቂያ ያያሉ። ሲመለስ እናሳውቃለን።`);
    }
  }
  st.last = at;
  await db.setSetting(KEY, JSON.stringify(st));
  return st;
}

/** Share of successful checks: last 24 hours and last 7 days (null when there are no checks yet) */
export async function uptimeStats(db: Db): Promise<{ pct24h: number | null; pct7d: number | null; checks7d: number }> {
  const q = async (since: string) =>
    (await db.raw.prepare(`SELECT COUNT(*) n, SUM(ok) up FROM uptime_checks WHERE at >= datetime('now', ?)`).bind(since).first<{ n: number; up: number | null }>()) ?? { n: 0, up: 0 };
  const d1 = await q("-1 day");
  const d7 = await q("-7 days");
  const pct = (x: { n: number; up: number | null }) => (x.n ? Math.round(((x.up ?? 0) / x.n) * 1000) / 10 : null);
  return { pct24h: pct(d1), pct7d: pct(d7), checks7d: d7.n };
}
