import { Api } from "grammy";
import { Db } from "./db";
import { ROLE_LABEL, SLA_MINUTES, prioLabel } from "./i18n";
import { runHypercare } from "./hypercare";
import { maybeSendWeeklyReport } from "./report";
import { closeTicket } from "./tickets";
import { checkSite } from "./uptime";
import type { Env, Ticket } from "./types";
import { isWorkingTime, parseDb, ticketNo, weekStart, workingMinutesBetween } from "./util";

/** Runs every 5 minutes: SLA alerts, P1 after-hours escalation, auto-close, cleanup */
export async function runScheduled(env: Env, apiOverride?: Api, fetcherOverride?: typeof fetch): Promise<void> {
  const api = apiOverride ?? new Api(env.BOT_TOKEN);
  const db = new Db(env);
  const now = Date.now();
  const gid = await db.groupId();

  const notify = async (ids: number[], text: string) => {
    for (const id of new Set(ids)) await api.sendMessage(id, text, { parse_mode: "HTML" }).catch(() => undefined);
  };
  const inTopic = async (tk: Ticket, text: string) => {
    if (gid && tk.topic_id) await api.sendMessage(gid, text, { parse_mode: "HTML", message_thread_id: tk.topic_id }).catch(() => undefined);
  };

  // 1. SLA: tickets nobody has answered yet
  const leads = (await db.staffByRoles(["LEAD"])).map((s) => s.tg_id);
  const admins = await db.approverIds();
  for (const tk of await db.unansweredTickets()) {
    try {
    const created = parseDb(tk.created_at);
    const sla = SLA_MINUTES[tk.priority];
    const working = workingMinutesBetween(created, now);
    // P1 outside working hours: the on-call person was alerted at creation; escalate to leads after 15 min
    const wallMinutes = (now - created) / 60_000;
    const p1AfterHours = tk.priority === "P1" && !isWorkingTime(now) && wallMinutes >= 15;
    const late = working >= sla || p1AfterHours;
    const veryLate = working >= sla * 2;
    const label = `${ticketNo(tk.id)} · ${prioLabel(tk.priority)} · ${ROLE_LABEL[tk.queue]}`;

    if (tk.sla_alert_level === 0 && late) {
      await db.update(tk.id, { sla_alert_level: 1 });
      await db.event(tk.id, null, "sla_alert", "lead");
      await inTopic(tk, `⏰ ማንም አልመለሰም (${sla} ደቂቃ አልፏል)። Team Lead ተነግሮታል።`);
      await notify(leads.length ? leads : admins, `⏰ <b>SLA አልፏል</b>\n${label}\nገና ማንም አልመለሰም።`);
    } else if (tk.sla_alert_level === 1 && veryLate) {
      await db.update(tk.id, { sla_alert_level: 2 });
      await db.event(tk.id, null, "sla_alert", "admin");
      await notify(admins, `🚨 <b>SLA በእጥፍ አልፏል</b>\n${label}\nTeam Lead ከተነገረው በኋላም ማንም አልመለሰም።`);
    }
    } catch (e) {
      console.error("sla check failed", tk.id, String(e));
    }
  }

  // 2. Auto-close tickets waiting on the merchant for 48 hours
  for (const tk of await db.staleWaiting(48)) {
    try {
      await inTopic(tk, "🔒 ነጋዴው ለ48 ሰዓት ስላልመለሰ በራሱ ተዘግቷል።");
      await closeTicket(api, db, tk, null, true);
    } catch (e) {
      console.error("auto-close failed", tk.id, String(e));
    }
  }

  // 3. Is mposmaster up? (alerts staff on down / back up; feeds the Help Center status)
  try {
    await checkSite(env, api, db, now, fetcherOverride);
  } catch (e) {
    console.log("site check failed", String(e));
  }

  // 4. Housekeeping
  // hypercare check-ins and completions
  try {
    await runHypercare(api, db, now);
  } catch (e) {
    console.log("hypercare run failed", String(e));
  }
  // weekly report, Monday 08:30
  try {
    await maybeSendWeeklyReport(api, db, now);
  } catch (e) {
    console.log("weekly report failed", String(e));
  }
  // delayed deletions (warnings etc.); Telegram only allows deleting for 48 hours, so old rows are dropped too
  try {
    const due = await db.dueCleanup();
    for (const d of due) await api.deleteMessage(d.chat_id, d.message_id).catch(() => undefined);
    await db.doneCleanup(due.map((d) => d.id));
  } catch (e) {
    console.log("cleanup failed", String(e));
  }
  await db.cleanupSessions(7);

  // Weekly reminder (Monday 08:00–08:05) to set the on-call person if none is set
  const addis = new Date(now + 3 * 3600_000);
  if (addis.getUTCDay() === 1 && addis.getUTCHours() === 8 && addis.getUTCMinutes() < 5) {
    if (!(await db.onCall(weekStart(now)))) await notify(leads.length ? leads : admins, "🌙 የዚህ ሳምንት ተረኛ ገና አልተመደበም። /oncall ይጻፉ።");
  }
}
