import { Api, Bot } from "grammy";
import type { Db } from "./db";
import { ARTICLES, TOPICS } from "./faq";
import { ROLE_LABEL, SLA_MINUTES, catLabel } from "./i18n";
import type { Env, Priority } from "./types";
import { esc, parseDb, weekStart, workingMinutesBetween } from "./util";

/**
 * Weekly report for admins and team leads: sent every Monday at 08:30 Addis time for the week that
 * just ended (Mon–Sun), compared with the week before. /report sends it on demand.
 */

const ADDIS = 3 * 3600000;
const DAY = 86400000;
const REPORT_HOUR = 8;
const REPORT_MINUTE = 30;

/** UTC "YYYY-MM-DD HH:MM:SS" bounds for the Addis week starting on `mondayKey` */
function weekBounds(mondayKey: string): { from: string; to: string; fromMs: number; toMs: number } {
  const fromMs = Date.parse(mondayKey + "T00:00:00Z") - ADDIS;
  const toMs = fromMs + 7 * DAY;
  const f = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
  return { from: f(fromMs), to: f(toMs), fromMs, toMs };
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
function trend(now: number, before: number, goodWhenUp = true): string {
  if (!before && !now) return "";
  if (now === before) return " (=)";
  const up = now > before;
  const arrow = up ? "▲" : "▼";
  const good = up === goodWhenUp;
  return ` ${good ? "🟢" : "🔴"}${arrow}${Math.abs(now - before)}`;
}
const mins = (m: number | null) => (m == null ? "—" : m < 60 ? `${Math.round(m)} ደቂቃ` : `${(m / 60).toFixed(1)} ሰዓት`);

interface WeekStats {
  opened: number;
  closed: number;
  answered: number;
  withinSla: number;
  avgFirstWorkMin: number | null;
  ratings: number;
  avgRating: number | null;
  low: number;
  byQueue: { k: string; n: number }[];
  byCat: { k: string; n: number }[];
  onboard: number;
  onboardVerified: number;
  leads: number;
  hcStarted: number;
  hcDone: number;
  hcProblems: number;
  faqOpened: number;
  faqSolved: number;
  faqWorst: { article: string; opened: number; solved: number; not_solved: number }[];
  notListed: { article: string; n: number }[];
  staff: { name: string; role: string; closed: number; rating: number | null }[];
}

async function stats(db: Db, mondayKey: string): Promise<WeekStats> {
  const D = db.raw;
  const { from, to } = weekBounds(mondayKey);
  const b = [from, to];
  const one = async <T>(q: string) => (await D.prepare(q).bind(...b).first<T>())!;
  const all = async <T>(q: string) => (await D.prepare(q).bind(...b).all<T>()).results;
  const c = await one<Record<string, number | null>>(
    `SELECT
      (SELECT COUNT(*) FROM tickets WHERE created_at >= ?1 AND created_at < ?2) AS opened,
      (SELECT COUNT(*) FROM tickets WHERE closed_at >= ?1 AND closed_at < ?2) AS closed,
      (SELECT COUNT(*) FROM tickets WHERE rating IS NOT NULL AND closed_at >= ?1 AND closed_at < ?2) AS ratings,
      (SELECT ROUND(AVG(rating), 1) FROM tickets WHERE rating IS NOT NULL AND closed_at >= ?1 AND closed_at < ?2) AS avgRating,
      (SELECT COUNT(*) FROM tickets WHERE rating <= 2 AND closed_at >= ?1 AND closed_at < ?2) AS low,
      (SELECT COUNT(*) FROM tickets WHERE kind = 'onboard' AND created_at >= ?1 AND created_at < ?2) AS onboard,
      (SELECT COUNT(*) FROM tickets WHERE kind = 'onboard' AND note LIKE '%✅ ተረጋግጧል%' AND created_at >= ?1 AND created_at < ?2) AS onboardVerified,
      (SELECT COUNT(*) FROM tickets WHERE kind = 'lead' AND created_at >= ?1 AND created_at < ?2) AS leads,
      (SELECT COUNT(*) FROM hypercare WHERE golive_at >= ?1 AND golive_at < ?2) AS hcStarted,
      (SELECT COUNT(*) FROM hypercare WHERE status = 'done' AND ended_at >= ?1 AND ended_at < ?2) AS hcDone,
      (SELECT COUNT(*) FROM hypercare_checkins WHERE answer = 'bad' AND created_at >= ?1 AND created_at < ?2) AS hcProblems,
      (SELECT COUNT(*) FROM faq_events WHERE outcome = 'opened' AND created_at >= ?1 AND created_at < ?2) AS faqOpened,
      (SELECT COUNT(*) FROM faq_events WHERE outcome = 'solved' AND created_at >= ?1 AND created_at < ?2) AS faqSolved`,
  );
  // first response measured in working minutes, against each ticket's SLA
  const answered = await all<{ created_at: string; first_response_at: string; priority: Priority }>(
    "SELECT created_at, first_response_at, priority FROM tickets WHERE first_response_at IS NOT NULL AND created_at >= ?1 AND created_at < ?2",
  );
  let within = 0;
  let total = 0;
  for (const r of answered) {
    const m = workingMinutesBetween(parseDb(r.created_at), parseDb(r.first_response_at));
    total += m;
    if (m <= SLA_MINUTES[r.priority]) within++;
  }
  return {
    opened: c.opened ?? 0,
    closed: c.closed ?? 0,
    answered: answered.length,
    withinSla: within,
    avgFirstWorkMin: answered.length ? total / answered.length : null,
    ratings: c.ratings ?? 0,
    avgRating: c.avgRating ?? null,
    low: c.low ?? 0,
    byQueue: await all("SELECT queue k, COUNT(*) n FROM tickets WHERE created_at >= ?1 AND created_at < ?2 GROUP BY queue ORDER BY n DESC"),
    byCat: await all("SELECT category k, COUNT(*) n FROM tickets WHERE kind = 'support' AND created_at >= ?1 AND created_at < ?2 GROUP BY category ORDER BY n DESC LIMIT 4"),
    onboard: c.onboard ?? 0,
    onboardVerified: c.onboardVerified ?? 0,
    leads: c.leads ?? 0,
    hcStarted: c.hcStarted ?? 0,
    hcDone: c.hcDone ?? 0,
    hcProblems: c.hcProblems ?? 0,
    faqOpened: c.faqOpened ?? 0,
    faqSolved: c.faqSolved ?? 0,
    faqWorst: await all(
      `SELECT article, SUM(outcome='opened') opened, SUM(outcome='solved') solved, SUM(outcome='not_solved') not_solved
       FROM faq_events WHERE created_at >= ?1 AND created_at < ?2 AND article NOT LIKE 'topic:%'
       GROUP BY article HAVING not_solved > 0 ORDER BY not_solved DESC LIMIT 3`,
    ),
    notListed: await all(
      "SELECT article, COUNT(*) n FROM faq_events WHERE outcome = 'not_listed' AND created_at >= ?1 AND created_at < ?2 GROUP BY article ORDER BY n DESC LIMIT 3",
    ),
    staff: await all(
      `SELECT s.name, s.role, COUNT(t.id) closed, ROUND(AVG(t.rating), 1) rating
       FROM staff s JOIN tickets t ON t.assignee_id = s.tg_id AND t.closed_at >= ?1 AND t.closed_at < ?2
       GROUP BY s.tg_id ORDER BY closed DESC LIMIT 6`,
    ),
  };
}

/** The report text (HTML) for the Addis week starting on `mondayKey` */
export async function buildWeeklyReport(db: Db, mondayKey: string): Promise<string> {
  const prevKey = new Date(Date.parse(mondayKey + "T00:00:00Z") - 7 * DAY).toISOString().slice(0, 10);
  const [w, p] = await Promise.all([stats(db, mondayKey), stats(db, prevKey)]);
  const open = (await db.raw.prepare("SELECT COUNT(*) n FROM tickets WHERE status != 'closed'").first<{ n: number }>())!.n;
  const unanswered = (await db.raw.prepare("SELECT COUNT(*) n FROM tickets WHERE status = 'new' AND first_response_at IS NULL AND sla_alert_level >= 1").first<{ n: number }>())!.n;
  const hcActive = (await db.raw.prepare("SELECT COUNT(*) n FROM hypercare WHERE status = 'active'").first<{ n: number }>())!.n;
  const end = new Date(Date.parse(mondayKey + "T00:00:00Z") + 6 * DAY).toISOString().slice(0, 10);
  const fmt = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
  const slaNow = w.answered ? w.withinSla / w.answered : 0;
  const slaPrev = p.answered ? p.withinSla / p.answered : 0;
  const faqName = (id: string) => ARTICLES.find((a) => a.id === id)?.title.am ?? id;
  const topicName = (id: string) => TOPICS.find((x) => `topic:${x.id}` === id)?.title.am ?? id;

  const L: string[] = [];
  L.push(`📊 <b>NetPOS ሰፖርት — ሳምንታዊ ሪፖርት</b>`);
  L.push(`<i>${fmt(mondayKey)} – ${fmt(end)} (ከቀደመው ሳምንት ጋር ሲነጻጸር)</i>`);
  L.push("");
  L.push(`🎫 <b>ቲኬቶች</b>`);
  L.push(`• ተከፍተዋል፦ <b>${w.opened}</b>${trend(w.opened, p.opened, false)} · ተዘግተዋል፦ <b>${w.closed}</b>${trend(w.closed, p.closed)}`);
  L.push(`• አሁን ክፍት፦ <b>${open}</b>${unanswered ? ` · ⚠️ SLA ያለፉ ያልተመለሱ፦ <b>${unanswered}</b>` : ""}`);
  if (w.byQueue.length) L.push(`• በቡድን፦ ${w.byQueue.map((x) => `${ROLE_LABEL[x.k as keyof typeof ROLE_LABEL] ?? x.k} ${x.n}`).join(" · ")}`);
  if (w.byCat.length) L.push(`• በብዛት የመጡ ችግሮች፦ ${w.byCat.map((x) => `${esc(catLabel(x.k, "am"))} ${x.n}`).join(" · ")}`);
  L.push("");
  L.push(`⏱ <b>ምላሽ</b>`);
  L.push(`• በSLA ውስጥ የተመለሱ፦ <b>${pct(w.withinSla, w.answered)}</b> (${w.withinSla}/${w.answered})${w.answered && p.answered ? ` ${slaNow >= slaPrev ? "🟢" : "🔴"} ቀደም ${pct(p.withinSla, p.answered)}` : ""}`);
  L.push(`• አማካይ የመጀመሪያ ምላሽ (የስራ ሰዓት)፦ <b>${mins(w.avgFirstWorkMin)}</b>${p.avgFirstWorkMin != null ? ` · ቀደም ${mins(p.avgFirstWorkMin)}` : ""}`);
  L.push("");
  L.push(`⭐ <b>የነጋዴዎች ግምገማ</b>`);
  L.push(`• አማካይ፦ <b>${w.avgRating ?? "—"}</b> (${w.ratings} ግምገማ)${p.avgRating != null ? ` · ቀደም ${p.avgRating}` : ""}${w.low ? ` · ⚠️ ዝቅተኛ (1–2⭐)፦ ${w.low}` : ""}`);
  L.push("");
  L.push(`🆕 <b>አዲስ ነጋዴዎች</b>`);
  L.push(`• የምዝገባ ጥያቄዎች፦ <b>${w.onboard}</b>${trend(w.onboard, p.onboard)} (✅ በራሱ የተረጋገጡ ${w.onboardVerified}) · TIN የሌላቸው (ሽያጭ)፦ ${w.leads}`);
  L.push(`• 🚀 ላይቭ የወጡ፦ <b>${w.hcStarted}</b> · Hypercare ያጠናቀቁ፦ ${w.hcDone} · አሁን በHypercare፦ ${hcActive}${w.hcProblems ? ` · 🔴 በcheck-in ችግር፦ ${w.hcProblems}` : ""}`);
  L.push("");
  L.push(`📚 <b>ፈጣን መፍትሄዎች</b>`);
  L.push(`• ተሞክረዋል፦ <b>${w.faqOpened}</b> · ቲኬት ሳያስፈልግ ተፈተዋል፦ <b>${pct(w.faqSolved, w.faqOpened)}</b>${w.faqSolved ? ` (${w.faqSolved})` : ""}`);
  if (w.faqWorst.length) L.push(`• ብዙ ጊዜ ያልፈቱ፦ ${w.faqWorst.map((x) => `${esc(faqName(x.article))} (❌${x.not_solved})`).join(" · ")} — መሻሻል አለባቸው`);
  if (w.notListed.length) L.push(`• "ችግሬ እዚህ የለም" የበዛባቸው፦ ${w.notListed.map((x) => `${esc(topicName(x.article))} (${x.n})`).join(" · ")} — አዲስ መፍትሄ ያስፈልጋቸዋል`);
  if (w.staff.length) {
    L.push("");
    L.push(`👥 <b>ሰራተኞች (የዘጓቸው ቲኬቶች)</b>`);
    for (const s of w.staff) L.push(`• ${esc(s.name)} (${ROLE_LABEL[s.role as keyof typeof ROLE_LABEL] ?? s.role})፦ ${s.closed}${s.rating ? ` · ⭐ ${s.rating}` : ""}`);
  }
  return L.join("\n");
}

/** Monday of the week before the one containing `now` (Addis time) */
export const lastWeekKey = (now: number) => weekStart(now - 7 * DAY);

/** Cron: Monday 08:30 Addis, once per week */
export async function maybeSendWeeklyReport(api: Api, db: Db, now = Date.now()) {
  const local = new Date(now + ADDIS);
  if (local.getUTCDay() !== 1) return;
  if (local.getUTCHours() * 60 + local.getUTCMinutes() < REPORT_HOUR * 60 + REPORT_MINUTE) return;
  const key = lastWeekKey(now);
  if ((await db.setting("weekly_report_sent")) === key) return;
  await db.setSetting("weekly_report_sent", key); // first, so a failure can't cause repeats every 5 minutes
  const text = await buildWeeklyReport(db, key);
  const to = new Set([...(await db.approverIds()), ...(await db.staffByRoles(["LEAD"])).map((s) => s.tg_id)]);
  for (const id of to) await api.sendMessage(id, text, { parse_mode: "HTML" }).catch(() => undefined);
}

export function registerReport(bot: Bot, _env: Env, db: Db) {
  // /report → last full week; /report now → this week so far
  bot.chatType("private").command("report", async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!st || !["ADMIN", "LEAD"].includes(st.role)) return;
    const thisWeek = ctx.match.trim() === "now";
    const key = thisWeek ? weekStart(Date.now()) : lastWeekKey(Date.now());
    await ctx.reply(await buildWeeklyReport(db, key), { parse_mode: "HTML" });
  });
}
