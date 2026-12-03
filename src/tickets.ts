import { Api, InlineKeyboard } from "grammy";
import type { Db } from "./db";
import { CATEGORIES, ROLE_LABEL, catLabel, prioLabel, t } from "./i18n";
import type { Env, Role, Staff, Ticket, User } from "./types";
import { esc, isWorkingTime, nowDb, personLink, ticketNo, weekStart } from "./util";
import { sendSms, smsEnabled, smsText } from "./sms";

const TOPIC_COLOR = { P1: 0xfb6f5f, P2: 0xffd67e, P3: 0x6fb9f0, LEAD: 0x8eee98 } as const;

const STATUS_LABEL: Record<Ticket["status"], string> = {
  new: "🆕 አዲስ",
  taken: "👤 ተይዟል",
  waiting: "⏳ ነጋዴውን እየጠበቅን",
  resolved: "✅ ተፈቷል",
  closed: "🔒 ተዘግቷል",
};

/** Buttons under the ticket summary; none once the ticket is closed */
export function staffKeyboard(tk: Ticket): InlineKeyboard | undefined {
  if (tk.status === "closed") return undefined;
  const kb = new InlineKeyboard();
  kb.text("👤 ይዤዋለሁ", `t:take:${tk.id}`).text("⏳ እየጠበቅን", `t:wait:${tk.id}`).row();
  kb.text("⬆️ አስተላልፍ", `t:esc:${tk.id}`).text("✅ ዝጋ", `t:close:${tk.id}`);
  if (tk.kind !== "lead" && tk.kind !== "web") kb.row().text("🖥 የርቀት እገዛ", `t:remote:${tk.id}`);
  return kb;
}

export function escalateKeyboard(tk: Ticket): InlineKeyboard {
  const kb = new InlineKeyboard();
  const targets: Role[] = ["L1", "L2_EIMS", "L2_ONBOARD", "L2_HW", "L3", "SALES"];
  targets.forEach((r, i) => {
    if (i > 0 && i % 2 === 0) kb.row();
    kb.text(ROLE_LABEL[r], `t:to:${tk.id}:${r}`);
  });
  return kb.row().text("⬅️ ተመለስ", `t:back:${tk.id}`);
}

export async function summaryText(db: Db, tk: Ticket): Promise<string> {
  const m = await db.user(tk.merchant_id);
  const assignee = tk.assignee_id ? await db.staff(tk.assignee_id) : null;
  const who = m
    ? `${personLink(m.tg_id, m.first_name ?? "Merchant")}${m.username ? ` (@${esc(m.username)})` : ""}`
    : String(tk.merchant_id);
  const lines = [
    `🎫 <b>${ticketNo(tk.id)}</b> · ${prioLabel(tk.priority)} · ${STATUS_LABEL[tk.status]}`,
    `━━━━━━━━━━━━━━`,
    `👤 ${who}`,
    tk.kind !== "support" && m?.phone ? `📱 ${esc(m.phone)}` : "",
    tk.tin ? `🏢 TIN: <code>${esc(tk.tin)}</code>` : "",
    tk.branch ? `🏬 ${tk.kind === "lead" ? "ዘርፍ" : tk.kind === "onboard" ? "ድርጅት" : "ብራንች"}: ${esc(tk.branch)}` : "",
    tk.note ? `\n${esc(tk.note)}\n` : "",
    `📂 ${esc(catLabel(tk.category, "am"))}`,
    `📥 ወረፋ: ${ROLE_LABEL[tk.queue]}`,
    `🧑‍💼 የያዘው: ${assignee ? esc(assignee.name) : "—"}`,
    "",
    `<i>እዚህ topic ውስጥ የሚጽፉት ለነጋዴው ይደርሳል። በ // የሚጀምር መልእክት የውስጥ ማስታወሻ ነው፤ አይላክም።</i>`,
  ];
  const hint = lines.length - 2;
  return lines.filter((l, i) => l !== "" || i === hint).join("\n");
}

export async function refreshSummary(api: Api, db: Db, tk: Ticket) {
  const gid = await db.groupId();
  if (!gid || !tk.summary_msg_id) return;
  try {
    await api.editMessageText(gid, tk.summary_msg_id, await summaryText(db, tk), {
      parse_mode: "HTML",
      reply_markup: staffKeyboard(tk),
    });
  } catch (e) {
    // "message is not modified" and similar are harmless
    console.log("refreshSummary", String(e));
  }
}

/** Mention everyone in the given roles inside the ticket topic */
export async function pingRole(api: Api, db: Db, tk: Ticket, role: Role, text: string) {
  const gid = await db.groupId();
  if (!gid || !tk.topic_id) return;
  const people = await db.staffByRoles([role]);
  let mentions = people.map((s) => personLink(s.tg_id, s.name)).join(" ");
  if (!mentions) {
    // nobody registered in this team yet: call the team leads, or the admins, so the ticket isn't missed
    const leads = await db.staffByRoles(["LEAD"]);
    const backup = leads.length ? leads : await db.staffByRoles(["ADMIN"]);
    const ids = backup.length ? backup.map((s) => ({ id: s.tg_id, name: s.name })) : (await db.approverIds()).map((id) => ({ id, name: "Admin" }));
    mentions = `<i>(${ROLE_LABEL[role]} ገና ሰራተኛ የለውም)</i> ${ids.map((x) => personLink(x.id, x.name)).join(" ")}`;
  }
  const sent = await api.sendMessage(gid, `${text}\n${mentions}`, {
    parse_mode: "HTML",
    message_thread_id: tk.topic_id,
  });
  // one live ping per ticket: the previous one goes, this one goes once someone takes the ticket
  if (tk.ping_msg_id) await api.deleteMessage(gid, tk.ping_msg_id).catch(() => undefined);
  await db.update(tk.id, { ping_msg_id: sent.message_id });
  tk.ping_msg_id = sent.message_id;
}

/** Someone took the ticket: the "new ticket" ping has done its job */
export async function clearPing(api: Api, db: Db, tk: Ticket) {
  if (!tk.ping_msg_id) return;
  const gid = await db.groupId();
  if (gid) await api.deleteMessage(gid, tk.ping_msg_id).catch(() => undefined);
  await db.update(tk.id, { ping_msg_id: null });
}

/** Creates the forum topic and summary for a new ticket, copies the merchant's messages, notifies people */
export async function openTicketTopic(
  api: Api,
  env: Env,
  db: Db,
  tk: Ticket,
  merchant: User,
  merchantMsgIds: number[],
): Promise<boolean> {
  const gid = await db.groupId();
  if (!gid) return false;
  const label = tk.kind === "lead" ? "Lead" : tk.kind === "onboard" ? "Registration" : tk.kind === "web" ? "🌐 Web" : (CATEGORIES.find((c) => c.id === tk.category)?.en ?? tk.category).replace(/^\S+\s/, "");
  const place = tk.branch || tk.tin || merchant.first_name || "";
  const name = `${ticketNo(tk.id)} · ${tk.kind === "lead" ? "" : tk.priority + " · "}${label} · ${place}`.slice(0, 128);
  const topic = await api.createForumTopic(gid, name, {
    icon_color: tk.kind !== "support" ? TOPIC_COLOR.LEAD : TOPIC_COLOR[tk.priority],
  });
  await db.update(tk.id, { topic_id: topic.message_thread_id });
  tk.topic_id = topic.message_thread_id;

  const sum = await api.sendMessage(gid, await summaryText(db, tk), {
    parse_mode: "HTML",
    message_thread_id: topic.message_thread_id,
    reply_markup: staffKeyboard(tk),
  });
  await db.update(tk.id, { summary_msg_id: sum.message_id });
  tk.summary_msg_id = sum.message_id;
  try {
    await api.pinChatMessage(gid, sum.message_id, { disable_notification: true });
  } catch {
    /* needs pin permission; optional */
  }

  for (const mid of merchantMsgIds) {
    try {
      await api.copyMessage(gid, merchant.tg_id, mid, { message_thread_id: topic.message_thread_id });
    } catch (e) {
      console.log("copy failed", String(e));
    }
  }

  const working = isWorkingTime(Date.now());
  await pingRole(api, db, tk, tk.queue, `📣 አዲስ ${prioLabel(tk.priority)} ቲኬት — ${ROLE_LABEL[tk.queue]}`);

  if (!working && tk.priority === "P1") {
    const oc = await db.onCall(weekStart(Date.now()));
    if (oc) {
      const sAt = await db.staff(oc);
      await api.sendMessage(
        oc,
        `🚨 <b>ተረኛ ማሳወቂያ</b>\n${ticketNo(tk.id)} · ${prioLabel(tk.priority)} — ነጋዴው መሸጥ አልቻለም።\nበstaff group ውስጥ topic-ኡን ይክፈቱ።`,
        { parse_mode: "HTML" },
      );
      await db.event(tk.id, null, "oncall_alert", sAt?.name);
    }
  }
  return true;
}

/** Staff → merchant relay (text or media) */
export async function relayToMerchant(api: Api, db: Db, tk: Ticket, staff: Staff, fromChat: number, msgId: number, text?: string, caption?: string, hasMedia?: boolean) {
  const m = await db.user(tk.merchant_id);
  const lang = m?.lang ?? "am";
  const head = t(lang, "staffPrefix", { name: esc(staff.name.split(" ")[0]) });
  if (!hasMedia && text) {
    await api.sendMessage(tk.merchant_id, `${head}\n${esc(text)}`, { parse_mode: "HTML" });
  } else {
    const cap = `${head}${caption ? "\n" + esc(caption) : ""}`.slice(0, 1000);
    await api.copyMessage(tk.merchant_id, fromChat, msgId, { caption: cap, parse_mode: "HTML" });
  }
}

export async function closeTicket(api: Api, db: Db, tk: Ticket, actor: number | null, auto = false) {
  await db.update(tk.id, { status: "closed", closed_at: nowDb() });
  await db.event(tk.id, actor, "closed", auto ? "auto" : undefined);
  const fresh = (await db.ticket(tk.id))!;
  await refreshSummary(api, db, fresh);
  const gid = await db.groupId();
  if (gid && tk.topic_id) {
    try {
      await api.closeForumTopic(gid, tk.topic_id);
    } catch {
      /* ignore */
    }
  }
  const m = await db.user(tk.merchant_id);
  const lang = m?.lang ?? "am";
  const no = ticketNo(tk.id);
  if (tk.kind === "web") {
    // not on Telegram: tell them by SMS (when AfroMessage is set up)
    const env = db.config;
    if (smsEnabled(env)) await sendSms(env, db, m?.phone, smsText(lang, "closed", { id: tk.id, phone: env.SUPPORT_PHONE, auto }), "closed", tk.id);
    return;
  }
  try {
    if (auto) {
      await api.sendMessage(tk.merchant_id, t(lang, "autoClosed", { no }), { parse_mode: "HTML" });
    } else {
      const kb = InlineKeyboard.from([1, 2, 3, 4, 5].map((i) => [InlineKeyboard.text("⭐".repeat(i), `r:${tk.id}:${i}`)]));
      await api.sendMessage(tk.merchant_id, t(lang, "closedMsg", { no }), { parse_mode: "HTML", reply_markup: kb });
    }
  } catch (e) {
    console.log("could not notify merchant", tk.merchant_id, String(e));
  }
}

export async function reopenTicket(api: Api, db: Db, tk: Ticket) {
  await db.update(tk.id, { status: tk.assignee_id ? "taken" : "new", closed_at: null, waiting_since: null });
  await db.event(tk.id, tk.merchant_id, "reopened");
  const gid = await db.groupId();
  if (gid && tk.topic_id) {
    try {
      await api.reopenForumTopic(gid, tk.topic_id);
    } catch {
      /* ignore */
    }
    await api.sendMessage(gid, `🔄 ${ticketNo(tk.id)} — ነጋዴው ስለጻፈ እንደገና ተከፍቷል።`, { message_thread_id: tk.topic_id });
  }
  await refreshSummary(api, db, (await db.ticket(tk.id))!);
}
