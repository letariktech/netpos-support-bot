import { Api, Bot, InlineKeyboard } from "grammy";
import type { Db } from "./db";
import { t } from "./i18n";
import { openTicketTopic } from "./tickets";
import type { Env, Lang, Staff, Ticket } from "./types";
import { esc, ticketNo } from "./util";

/**
 * Hypercare (Stage 4): extra care for each branch after it goes live.
 *  - Staff mark a branch live (/golive in its ticket topic, or 🚀 in the Admin app).
 *  - The bot checks in on days 1, 3, 7 and 30 at 10:00 Addis time: 👍 fine / 🤔 question / 🔴 problem.
 *    A question or problem opens a ticket for the registration/certificate team (L2) straight away.
 *  - It ends after 30 days, once the branch has also had 7 days without problems; otherwise it extends.
 *  - Any ticket a merchant opens while in hypercare is tagged with the day, so staff know.
 */

export const CHECKIN_DAYS = [1, 3, 7, 30];
export const MIN_DAYS = 30;
export const CLEAN_DAYS = 7;
const CHECKIN_HOUR = 10; // Addis Ababa local time
const QUEUE = "L2_ONBOARD" as const;

export interface Hypercare {
  id: number;
  merchant_id: number;
  branch: string | null;
  tin: string | null;
  ticket_id: number | null;
  started_by: number | null;
  golive_at: string;
  status: "active" | "done" | "cancelled";
  checkins: string; // days already sent, e.g. "1,3"
  last_problem_at: string | null;
  problems: number;
  ended_at: string | null;
}

const DAY = 86400000;
const parse = (s: string) => Date.parse(s.replace(" ", "T") + "Z");
/** Days since go-live, counted in Addis calendar days (go-live day = 0) */
export function hcDay(goliveAt: string, now = Date.now()): number {
  const addis = (ms: number) => Math.floor((ms + 3 * 3600000) / DAY);
  return addis(now) - addis(parse(goliveAt));
}

const L = (lang: Lang, am: string, en: string) => (lang === "en" ? en : am);

export async function activeHypercare(db: Db, merchantId: number): Promise<Hypercare | null> {
  return db.raw.prepare("SELECT * FROM hypercare WHERE merchant_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1").bind(merchantId).first<Hypercare>();
}

/** Starts hypercare for the merchant/branch of a ticket. Returns null when one is already running for that branch. */
export async function startHypercare(api: Api, db: Db, tk: Ticket, by: Staff): Promise<Hypercare | null> {
  const branch = tk.branch ?? null;
  const exists = await db.raw
    .prepare("SELECT id FROM hypercare WHERE merchant_id = ? AND status = 'active' AND IFNULL(branch,'') = IFNULL(?, '')")
    .bind(tk.merchant_id, branch)
    .first();
  if (exists) return null;
  const hc = await db.raw
    .prepare("INSERT INTO hypercare (merchant_id, branch, tin, ticket_id, started_by) VALUES (?, ?, ?, ?, ?) RETURNING *")
    .bind(tk.merchant_id, branch, tk.tin ?? null, tk.id, by.tg_id)
    .first<Hypercare>();
  await db.event(tk.id, by.tg_id, "golive", branch ?? undefined);
  const m = await db.user(tk.merchant_id);
  const lang = m?.lang ?? "am";
  await api
    .sendMessage(
      tk.merchant_id,
      L(
        lang,
        `🚀 <b>እንኳን ደስ አለዎት!</b>${branch ? ` ${esc(branch)}` : ""} በNetPOS ላይቭ ወጥቷል።\n\nለሚቀጥሉት ${MIN_DAYS} ቀናት ልዩ ክትትል (Hypercare) ያገኛሉ፦ በየጥቂት ቀናት እንዴት እንደሆነ እንጠይቅዎታለን፤ ችግር ካለ ቅድሚያ ይሰጠዋል። ጥያቄ ካለዎት በማንኛውም ጊዜ እዚሁ ይጻፉ።`,
        `🚀 <b>Congratulations!</b>${branch ? ` ${esc(branch)}` : ""} is now live on NetPOS.\n\nFor the next ${MIN_DAYS} days you get extra care (Hypercare): we'll check in every few days and anything that comes up gets priority. Write here any time.`,
      ),
      { parse_mode: "HTML" },
    )
    .catch(() => undefined);
  return hc;
}

/** A merchant in hypercare opened a ticket (or reported a problem): note it on the ticket and restart the clean-days count */
export async function markHypercareProblem(db: Db, hc: Hypercare, now = Date.now()): Promise<string> {
  await db.raw.prepare("UPDATE hypercare SET last_problem_at = datetime('now'), problems = problems + 1 WHERE id = ?").bind(hc.id).run();
  return `🚀 Hypercare ቀን ${hcDay(hc.golive_at, now)}/${MIN_DAYS}${hc.branch ? ` (${hc.branch})` : ""} — ላይቭ ከወጣ በኋላ`;
}

export async function endHypercare(api: Api, db: Db, hc: Hypercare, reason: "done" | "cancelled", by?: string) {
  await db.raw.prepare("UPDATE hypercare SET status = ?, ended_at = datetime('now') WHERE id = ?").bind(reason, hc.id).run();
  if (hc.ticket_id) await db.event(hc.ticket_id, null, "hypercare_end", reason + (by ? ` · ${by}` : ""));
  if (reason !== "done") return;
  const m = await db.user(hc.merchant_id);
  await api
    .sendMessage(
      hc.merchant_id,
      L(
        m?.lang ?? "am",
        `✅ የ${MIN_DAYS} ቀን ልዩ ክትትል${hc.branch ? ` (${esc(hc.branch)})` : ""} በተሳካ ሁኔታ ተጠናቋል። አሁንም እዚሁ ነን — ማንኛውም ጥያቄ ካለ ይጻፉልን። 🙏`,
        `✅ Your ${MIN_DAYS}-day Hypercare${hc.branch ? ` (${esc(hc.branch)})` : ""} is complete. We're still here — just write if you need anything. 🙏`,
      ),
      { parse_mode: "HTML" },
    )
    .catch(() => undefined);
}

function checkinText(lang: Lang, day: number, branch: string | null): string {
  const b = branch ? ` (${esc(branch)})` : "";
  if (day === 1) return L(lang, `👋 ላይቭ ከወጡ አንድ ቀን ሆነ${b}። ሽያጭ እንዴት እየሄደ ነው? ደረሰኞች በትክክል እየታተሙ ነው?`, `👋 It's been a day since you went live${b}. How are sales going? Are receipts printing correctly?`);
  if (day === MIN_DAYS) return L(lang, `🗓 ላይቭ ከወጡ አንድ ወር ሞላ${b}። ሁሉም እንዴት ነው?`, `🗓 One month since you went live${b}. How is everything?`);
  return L(lang, `👋 ላይቭ ከወጡ ${day} ቀን ሆነ${b}። ሁሉም እንዴት ነው?`, `👋 ${day} days since you went live${b}. How is everything going?`);
}
const checkinKb = (lang: Lang, id: number, day: number) =>
  new InlineKeyboard()
    .text(L(lang, "👍 ጥሩ ነው", "👍 All good"), `hc:ok:${id}:${day}`)
    .row()
    .text(L(lang, "🤔 ጥያቄ አለኝ", "🤔 I have a question"), `hc:q:${id}:${day}`)
    .row()
    .text(L(lang, "🔴 ችግር አለ", "🔴 Something's wrong"), `hc:bad:${id}:${day}`);

/** Cron: send due check-ins, finish completed hypercare. Runs every 5 minutes; acts from 10:00 Addis time. */
export async function runHypercare(api: Api, db: Db, now = Date.now()) {
  const hourAddis = new Date(now + 3 * 3600000).getUTCHours();
  const active = (await db.raw.prepare("SELECT * FROM hypercare WHERE status = 'active'").all<Hypercare>()).results;
  for (const hc of active) {
    try {
      const day = hcDay(hc.golive_at, now);
      // finished: at least 30 days and 7 days since the last problem
      const cleanFor = hc.last_problem_at ? (now - parse(hc.last_problem_at)) / DAY : Infinity;
      // (the day after the day-30 check-in, so the merchant has time to answer it)
      if (day > MIN_DAYS && cleanFor >= CLEAN_DAYS) {
        await endHypercare(api, db, hc, "done");
        continue;
      }
      if (hourAddis < CHECKIN_HOUR || hourAddis >= 19) continue;
      const sent = hc.checkins ? hc.checkins.split(",").map(Number) : [];
      const due = CHECKIN_DAYS.find((d) => d <= day && !sent.includes(d) && day - d < 3); // don't send stale ones
      if (due === undefined) continue;
      const m = await db.user(hc.merchant_id);
      const lang = m?.lang ?? "am";
      await api.sendMessage(hc.merchant_id, checkinText(lang, due, hc.branch), { parse_mode: "HTML", reply_markup: checkinKb(lang, hc.id, due) });
      // mark every check-in day up to now as handled, so a missed one isn't sent late
      const handled = [...new Set([...sent, ...CHECKIN_DAYS.filter((d) => d <= day)])].sort((a, b) => a - b);
      await db.raw.prepare("UPDATE hypercare SET checkins = ? WHERE id = ?").bind(handled.join(","), hc.id).run();
    } catch (e) {
      console.log("hypercare failed", hc.id, String(e));
    }
  }
}

export function registerHypercare(bot: Bot, env: Env, db: Db) {
  // staff: mark the branch of this ticket as live
  bot.chatType("supergroup").command("golive", async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    const topic = ctx.message.message_thread_id;
    if (!st || !topic) return;
    const tk = await db.ticketByTopic(topic);
    await ctx.deleteMessage().catch(() => undefined);
    if (!tk) return;
    const hc = await startHypercare(ctx.api, db, tk, st);
    await ctx.reply(
      hc
        ? `🚀 ${esc(st.name)}፦ ${esc(tk.branch ?? "ብራንቹ")} ላይቭ ወጥቷል። Hypercare ተጀምሯል — ቦቱ በቀን ${CHECKIN_DAYS.join("/")} ነጋዴውን ይጠይቃል።`
        : "ℹ️ ለዚህ ብራንች Hypercare ቀድሞ እየሄደ ነው።",
      { parse_mode: "HTML", message_thread_id: topic },
    );
  });

  bot.callbackQuery(/^hc:(ok|q|bad):(\d+):(\d+)$/, async (ctx) => {
    const [, kind, idStr, dayStr] = ctx.match;
    const hc = await db.raw.prepare("SELECT * FROM hypercare WHERE id = ?").bind(Number(idStr)).first<Hypercare>();
    if (!hc || hc.merchant_id !== ctx.from.id) return void (await ctx.answerCallbackQuery());
    const m = await db.upsertUser(ctx.from.id, ctx.from.first_name, ctx.from.username);
    const lang = m.lang;
    await db.raw.prepare("INSERT INTO hypercare_checkins (hypercare_id, day, answer) VALUES (?, ?, ?)").bind(hc.id, Number(dayStr), kind).run();
    await ctx.answerCallbackQuery();
    const label = { ok: L(lang, "👍 ጥሩ ነው", "👍 All good"), q: L(lang, "🤔 ጥያቄ አለኝ", "🤔 Question"), bad: L(lang, "🔴 ችግር አለ", "🔴 Problem") }[kind as "ok" | "q" | "bad"];
    const asked = checkinText(lang, Number(dayStr), hc.branch);
    if (kind === "ok") {
      await ctx.editMessageText(`${asked}\n\n${label} — ${L(lang, "በጣም ጥሩ! 🙏", "Great to hear! 🙏")}`, { parse_mode: "HTML" });
      if (hc.ticket_id) await db.event(hc.ticket_id, hc.merchant_id, "hypercare_checkin", `ቀን ${dayStr}: 👍`);
      return;
    }
    // question or problem → a ticket for the team that owns the merchant after go-live
    const note = await markHypercareProblem(db, hc);
    const tk = await db.createTicket({
      merchant_id: hc.merchant_id,
      tin: hc.tin,
      branch: hc.branch,
      category: "OTHER",
      priority: kind === "bad" ? "P2" : "P3",
      queue: QUEUE,
      note: `${note}\n${kind === "bad" ? "🔴 ነጋዴው በcheck-in ላይ \"ችግር አለ\" ብሏል" : "🤔 ነጋዴው በcheck-in ላይ \"ጥያቄ አለኝ\" ብሏል"}`,
    });
    await db.event(tk.id, hc.merchant_id, "created", `hypercare day ${dayStr}: ${kind}`);
    let ok = false;
    try {
      ok = await openTicketTopic(ctx.api, env, db, tk, m, []);
    } catch (e) {
      console.log("hypercare ticket failed", String(e));
    }
    await ctx.editMessageText(
      `${asked}\n\n${label}\n\n` +
        (ok
          ? L(lang, `🎫 <b>${ticketNo(tk.id)}</b> ተከፍቷል። ችግሩን ወይም ጥያቄዎን እዚሁ ይጻፉ (ፎቶ/ድምጽ መላክም ይቻላል)፤ ባለሙያችን በቅድሚያ ያነጋግርዎታል።`, `🎫 <b>${ticketNo(tk.id)}</b> opened. Describe it here (photos/voice welcome); a specialist will get back to you first.`)
          : t(lang, "serviceDown", { phone: env.SUPPORT_PHONE })),
      { parse_mode: "HTML" },
    );
    if (hc.ticket_id) await db.event(hc.ticket_id, hc.merchant_id, "hypercare_checkin", `ቀን ${dayStr}: ${kind === "bad" ? "🔴" : "🤔"} → ${ticketNo(tk.id)}`);
  });
}
