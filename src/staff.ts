import { Bot, InlineKeyboard } from "grammy";
import type { Db } from "./db";
import { ROLE_LABEL, prioLabel } from "./i18n";
import { scheduleDelete } from "./cleanup";
import { clearPing, closeTicket, escalateKeyboard, pingRole, refreshSummary, relayToMerchant, staffKeyboard } from "./tickets";
import { QUEUES, type Env, type Role } from "./types";
import { esc, nowDb, personLink, weekStart } from "./util";
import { SMS_REPLY_MAX, afroSend, normPhone, sendSms, smsEnabled, smsText } from "./sms";

const REQUESTABLE: Role[] = ["LEAD", "L1", "L2_EIMS", "L2_ONBOARD", "L2_HW", "L3", "SALES"];

export function registerStaff(bot: Bot, env: Env, db: Db) {
  // ---------- /smstest 09…: Admin/Lead check that AfroMessage SMS works ----------
  bot.command("smstest", async (ctx) => {
    if (!ctx.from) return;
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!s || !["ADMIN", "LEAD"].includes(s.role)) return;
    const set = (v?: string) => (v ? "✅" : "—");
    const head = `📱 SMS (AfroMessage)\nTOKEN ${set(env.AFROMESSAGE_TOKEN)} · FROM ${set(env.AFROMESSAGE_FROM)} · SENDER ${env.AFROMESSAGE_SENDER ? esc(env.AFROMESSAGE_SENDER) : "—"}`;
    const phone = (ctx.match ?? "").toString().trim();
    if (!phone) return void (await ctx.reply(`${head}\n\nአጠቃቀም፦ /smstest 09XXXXXXXX`, { parse_mode: "HTML" }));
    if (!smsEnabled(env)) return void (await ctx.reply(`${head}\n\n⚠️ AFROMESSAGE_TOKEN አልገባም — SMS ጠፍቷል።`, { parse_mode: "HTML" }));
    const to = normPhone(phone);
    if (!to) return void (await ctx.reply(`${head}\n\n⚠️ ስልክ ቁጥሩ ትክክል አይደለም (09… ወይም 07…)።`, { parse_mode: "HTML" }));
    // try the configured setup first, then simpler ones, and stop at the first that AfroMessage accepts
    const tries: { label: string; from?: string; sender?: string; method: "POST" | "GET" }[] = [
      { label: "POST · FROM + SENDER", from: env.AFROMESSAGE_FROM, sender: env.AFROMESSAGE_SENDER, method: "POST" },
      { label: "POST · FROM ብቻ", from: env.AFROMESSAGE_FROM, method: "POST" },
      { label: "POST · ያለ FROM/SENDER", method: "POST" },
      { label: "GET · FROM + SENDER", from: env.AFROMESSAGE_FROM, sender: env.AFROMESSAGE_SENDER, method: "GET" },
    ];
    const lines: string[] = [];
    for (const t of tries) {
      const r = await afroSend(env, { to, message: "NetPOS Support: SMS test", from: t.from, sender: t.sender }, t.method);
      lines.push(`${r.ok ? "✅" : "❌"} ${esc(t.label)}${r.ok ? (r.id ? ` (id ${esc(r.id)})` : "") : ` — <code>${esc(r.error ?? "")}</code>`}`);
      if (r.ok) break;
    }
    const res = lines.join("\n");
    await ctx.reply(`${head}\n\n${res}`, { parse_mode: "HTML" });
  });

  // ---------- /setup in the staff group ----------
  bot.chatType(["group", "supergroup"]).command("setup", async (ctx) => {
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!s || !["ADMIN", "LEAD"].includes(s.role)) return void (await ctx.reply("⛔ ይህን ማድረግ የሚችሉት Admin ወይም Team Lead ብቻ ናቸው።"));
    if (ctx.chat.type !== "supergroup" || !ctx.chat.is_forum) {
      return void (await ctx.reply("⚠️ ይህ group Topics የበራለት supergroup መሆን አለበት (Group settings → Topics)።"));
    }
    await db.setSetting("staff_group_id", String(ctx.chat.id));
    await ctx.deleteMessage().catch(() => undefined);
    await ctx.reply(
      "✅ ይህ group የNetPOS የሰፖርት group ሆኖ ተመዝግቧል።\nእያንዳንዱ ቲኬት እዚህ የራሱ topic ያገኛል። ቦቱ admin ሆኖ 'Manage topics'፣ 'Pin messages'፣ 'Delete messages' እና 'Invite users via link' ፈቃዶች ሊኖሩት ይገባል።",
    );
  });

  // ---------- staff self-registration ----------
  bot.chatType("private").command("staff", async (ctx) => {
    const active = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (active) {
      return void (await ctx.reply(`✅ እርስዎ ሰራተኛ ነዎት፦ <b>${ROLE_LABEL[active.role]}</b>`, { parse_mode: "HTML" }));
    }
    const kb = new InlineKeyboard();
    REQUESTABLE.forEach((r, i) => {
      if (i > 0 && i % 2 === 0) kb.row();
      kb.text(ROLE_LABEL[r], `s:req:${r}`);
    });
    await ctx.reply("👋 የNetPOS ሰራተኛ ምዝገባ\n\nሚናዎን ይምረጡ፦", { reply_markup: kb });
  });

  bot.callbackQuery(/^s:req:(\w+)$/, async (ctx) => {
    const role = ctx.match[1] as Role;
    if (!REQUESTABLE.includes(role)) return ctx.answerCallbackQuery();
    const name = [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" ");
    await db.requestStaff(ctx.from.id, name, ctx.from.username, role);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(`⏳ ጥያቄዎ (${ROLE_LABEL[role]}) ለAdmin ተልኳል። ሲጸድቅ እናሳውቅዎታለን።`);
    const kb = new InlineKeyboard().text("✅ አጽድቅ", `s:ok:${ctx.from.id}`).text("❌ አትቀበል", `s:no:${ctx.from.id}`);
    for (const a of await db.approverIds(role !== "LEAD")) {
      await ctx.api
        .sendMessage(
          a,
          `🆕 የሰራተኛ ምዝገባ ጥያቄ\n${personLink(ctx.from.id, name)}${ctx.from.username ? ` (@${esc(ctx.from.username)})` : ""}\nሚና፦ <b>${ROLE_LABEL[role]}</b>`,
          { parse_mode: "HTML", reply_markup: kb },
        )
        .catch(() => undefined);
    }
  });

  bot.callbackQuery(/^s:(ok|no):(\d+)$/, async (ctx) => {
    const approver = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    const id = Number(ctx.match[2]);
    const target = await db.staff(id);
    if (!target) return ctx.answerCallbackQuery();
    const canApprove = approver?.role === "ADMIN" || (approver?.role === "LEAD" && target.role !== "LEAD");
    if (!canApprove) return ctx.answerCallbackQuery({ text: "⛔ Admin ወይም Team Lead ብቻ", show_alert: true });
    const ok = ctx.match[1] === "ok";
    await db.setStaffStatus(id, ok ? "active" : "removed");
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(`${ok ? "✅ ጸድቋል" : "❌ አልተቀበለም"}፦ ${esc(target.name)} — ${ROLE_LABEL[target.role]}`, { parse_mode: "HTML" });
    await ctx.api
      .sendMessage(id, ok ? `✅ እንኳን ደህና መጡ! ሚናዎ፦ ${ROLE_LABEL[target.role]}። እባክዎ የሰፖርት group-ኡን ይቀላቀሉ።` : "❌ የምዝገባ ጥያቄዎ አልተቀበለም።")
      .catch(() => undefined);
  });

  bot.chatType("private").command("team", async (ctx) => {
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!s || !["ADMIN", "LEAD"].includes(s.role)) return;
    const all = await db.allStaff();
    const body = all.map((x) => `• ${esc(x.name)} — ${ROLE_LABEL[x.role]}${x.status !== "active" ? ` (${x.status})` : ""}`).join("\n");
    const oc = await db.onCall(weekStart(Date.now()));
    const ocName = oc ? (await db.staff(oc))?.name : null;
    await ctx.reply(`👥 <b>ቡድን</b> (${all.length})\n${body || "—"}\n\n🌙 የዚህ ሳምንት ተረኛ፦ ${ocName ? esc(ocName) : "—"}`, { parse_mode: "HTML" });
  });

  // ---------- on-call ----------
  bot.chatType("private").command("oncall", async (ctx) => {
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!s || !["ADMIN", "LEAD"].includes(s.role)) return;
    const people = await db.staffByRoles(["L1", "L2_EIMS", "L2_ONBOARD", "L2_HW"]);
    if (!people.length) return void (await ctx.reply("ገና የተመዘገቡ L1/L2 ሰራተኞች የሉም።"));
    const kb = InlineKeyboard.from(people.map((p) => [InlineKeyboard.text(p.name, `oc:${p.tg_id}`)]));
    await ctx.reply(`🌙 የዚህ ሳምንት (${weekStart(Date.now())}) ተረኛ ማን ይሁን?`, { reply_markup: kb });
  });

  bot.callbackQuery(/^oc:(\d+)$/, async (ctx) => {
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!s || !["ADMIN", "LEAD"].includes(s.role)) return ctx.answerCallbackQuery();
    const id = Number(ctx.match[1]);
    await db.setOnCall(weekStart(Date.now()), id);
    const p = await db.staff(id);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(`✅ የዚህ ሳምንት ተረኛ፦ ${esc(p?.name ?? String(id))}`);
    await ctx.api.sendMessage(id, "🌙 በዚህ ሳምንት እርስዎ ተረኛ ነዎት። ከስራ ሰዓት ውጭ የሚመጡ P1 ቲኬቶች ይደርስዎታል።").catch(() => undefined);
  });

  // ---------- ticket buttons in the staff group ----------
  bot.callbackQuery(/^t:(take|wait|esc|close|back):(\d+)$/, async (ctx) => {
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!s) return ctx.answerCallbackQuery({ text: "⛔ የተመዘገቡ ሰራተኞች ብቻ። ቦቱን ከፍተው /staff ይጻፉ።", show_alert: true });
    const [, action, idStr] = ctx.match;
    const tk = await db.ticket(Number(idStr));
    if (!tk) return ctx.answerCallbackQuery();
    const gid = await db.groupId();
    const say = (txt: string) =>
      gid && tk.topic_id ? ctx.api.sendMessage(gid, txt, { parse_mode: "HTML", message_thread_id: tk.topic_id }) : Promise.resolve();

    if (action === "take") {
      await db.update(tk.id, { assignee_id: s.tg_id, status: "taken" });
      await db.markFirstResponse(tk);
      await db.event(tk.id, s.tg_id, "taken");
      await clearPing(ctx.api, db, tk);
      await ctx.answerCallbackQuery("👤 ይዘውታል");
      await say(`👤 ${esc(s.name)} ቲኬቱን ይዞታል።`);
    } else if (action === "wait") {
      await db.update(tk.id, { status: "waiting", waiting_since: nowDb() });
      await db.markFirstResponse(tk);
      await db.event(tk.id, s.tg_id, "waiting");
      await ctx.answerCallbackQuery("⏳ ነጋዴውን እየጠበቅን");
      await say(`⏳ ነጋዴውን እየጠበቅን ነው (በ${esc(s.name)})። በ48 ሰዓት ካልመለሰ በራሱ ይዘጋል።`);
    } else if (action === "esc") {
      await ctx.answerCallbackQuery();
      await ctx.editMessageReplyMarkup({ reply_markup: escalateKeyboard(tk) });
      return;
    } else if (action === "back") {
      await ctx.answerCallbackQuery();
      await ctx.editMessageReplyMarkup({ reply_markup: staffKeyboard(tk) });
      return;
    } else if (action === "close") {
      await ctx.answerCallbackQuery("✅ ተዘግቷል");
      await say(`✅ በ${esc(s.name)} ተዘግቷል።`);
      await closeTicket(ctx.api, db, tk, s.tg_id);
      return;
    }
    await refreshSummary(ctx.api, db, (await db.ticket(tk.id))!);
  });

  bot.callbackQuery(/^t:to:(\d+):(\w+)$/, async (ctx) => {
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!s) return ctx.answerCallbackQuery({ text: "⛔", show_alert: true });
    const role = ctx.match[2] as Role;
    if (!QUEUES.includes(role)) return ctx.answerCallbackQuery();
    const tk = await db.ticket(Number(ctx.match[1]));
    if (!tk) return ctx.answerCallbackQuery();
    await db.update(tk.id, { queue: role, assignee_id: null, status: "new" });
    await db.event(tk.id, s.tg_id, "escalated", role);
    await ctx.answerCallbackQuery(`⬆️ ${ROLE_LABEL[role]}`);
    const fresh = (await db.ticket(tk.id))!;
    await refreshSummary(ctx.api, db, fresh);
    await pingRole(ctx.api, db, fresh, role, `⬆️ ${esc(s.name)} ቲኬቱን ወደ <b>${ROLE_LABEL[role]}</b> አስተላልፏል። ${prioLabel(fresh.priority)}`);
  });

  // ---------- messages inside ticket topics → merchant ----------
  bot.chatType("supergroup").on("message", async (ctx, next) => {
    const gid = await db.groupId();
    const threadId = ctx.message.message_thread_id;
    if (ctx.chat.id !== gid || !threadId || !ctx.message.is_topic_message) return next();
    if (ctx.from.is_bot) return;
    const text = ctx.message.text;
    if (text?.startsWith("/") || text?.startsWith("//")) return next(); // commands & internal notes
    if (ctx.message.forum_topic_created || ctx.message.forum_topic_closed || ctx.message.forum_topic_reopened) return;
    const tk = await db.ticketByTopic(threadId);
    if (!tk) return;
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!s) {
      const w = await ctx.reply("⚠️ መልእክቱ ለነጋዴው አልተላከም፤ መጀመሪያ ቦቱን ከፍተው /staff በማለት ይመዝገቡ።", {
        reply_parameters: { message_id: ctx.message.message_id },
      });
      await scheduleDelete(db, ctx.chat.id, w.message_id, 60);
      return;
    }
    if (tk.status === "closed") {
      const w = await ctx.reply("🔒 ቲኬቱ ተዘግቷል፤ መልእክቱ አልተላከም።", { reply_parameters: { message_id: ctx.message.message_id } });
      await scheduleDelete(db, ctx.chat.id, w.message_id, 60);
      return;
    }
    if (tk.kind === "web") {
      const m = await db.user(tk.merchant_id);
      const env = db.config;
      const note = async (msg: string, secs = 120) => {
        const w = await ctx.reply(msg, { reply_parameters: { message_id: ctx.message.message_id } });
        await scheduleDelete(db, ctx.chat.id, w.message_id, secs);
      };
      if (!smsEnabled(env)) return note(`🌐 ይህ ቲኬት ከድህረ ገጹ የመጣ ነው፤ ደንበኛው ቴሌግራም ላይ የለም — መልእክቱ አልተላከም። በስልክ ይደውሉ፦ ${m?.phone ?? "—"}`);
      if (!text) return note(`📱 በSMS መላክ የሚቻለው ጽሑፍ ብቻ ነው (ፎቶ/ፋይል አይሄድም)። በስልክ ይደውሉ፦ ${m?.phone ?? "—"}`);
      if (text.length > SMS_REPLY_MAX) return note(`📱 መልእክቱ ረጅም ነው (${text.length}/${SMS_REPLY_MAX} ፊደል)፤ አሳጥረው እንደገና ይላኩ ወይም ይደውሉ፦ ${m?.phone ?? "—"}`);
      const r = await sendSms(env, db, m?.phone, smsText(m?.lang ?? "am", "reply", { id: tk.id, phone: env.SUPPORT_PHONE, text }), "reply", tk.id);
      if (!r.ok) {
        const why = r.skipped === "phone" ? "ስልክ ቁጥሩ ትክክል አይደለም" : r.skipped === "limit" ? "የSMS ገደብ ደርሷል" : (r.error ?? "");
        return note(`⚠️ SMS አልተላከም (${why})። በስልክ ይደውሉ፦ ${m?.phone ?? "—"}`, 300);
      }
      await db.event(tk.id, s.tg_id, "staff_msg", "sms");
      const changes: Record<string, unknown> = {};
      if (!tk.first_response_at) changes.first_response_at = nowDb();
      if (tk.status === "new") {
        changes.status = "taken";
        changes.assignee_id = s.tg_id;
        await clearPing(ctx.api, db, tk);
      }
      if (Object.keys(changes).length) {
        await db.update(tk.id, changes);
        await refreshSummary(ctx.api, db, (await db.ticket(tk.id))!);
      }
      await ctx.react("👍").catch(() => undefined);
      return;
    }
    const hasMedia = !text;
    try {
      await relayToMerchant(ctx.api, db, tk, s, ctx.chat.id, ctx.message.message_id, text, ctx.message.caption, hasMedia);
    } catch (e) {
      await ctx.reply(`⚠️ ለነጋዴው መላክ አልተቻለም (${esc(String(e)).slice(0, 120)})`, {
        parse_mode: "HTML",
        reply_parameters: { message_id: ctx.message.message_id },
      });
      return;
    }
    await db.event(tk.id, s.tg_id, "staff_msg");
    const changes: Record<string, unknown> = {};
    if (!tk.first_response_at) changes.first_response_at = nowDb();
    if (tk.status === "new") {
      changes.status = "taken";
      changes.assignee_id = s.tg_id;
      await clearPing(ctx.api, db, tk);
    }
    if (Object.keys(changes).length) {
      await db.update(tk.id, changes);
      await refreshSummary(ctx.api, db, (await db.ticket(tk.id))!);
    }
    await ctx.react("👍").catch(() => undefined);
  });

  // /close typed inside a ticket topic
  bot.chatType("supergroup").command("close", async (ctx) => {
    const threadId = ctx.message?.message_thread_id;
    if (!threadId) return;
    const s = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    const tk = await db.ticketByTopic(threadId);
    if (!s || !tk || tk.status === "closed") return;
    await ctx.deleteMessage().catch(() => undefined);
    await ctx.reply(`✅ በ${esc(s.name)} ተዘግቷል።`, { parse_mode: "HTML" });
    await closeTicket(ctx.api, db, tk, s.tg_id);
  });

}
