import { Bot, Context, InlineKeyboard, Keyboard } from "grammy";
import type { Db } from "./db";
import { CATEGORIES, SECTORS, catLabel, prioLabel, t } from "./i18n";
import { cbMsg, flush, rememberMenu, track } from "./cleanup";
import { registerFaq } from "./faq";
import { linkIssueTicket } from "./issues";
import { activeHypercare, markHypercareProblem } from "./hypercare";
import { registerOnboarding } from "./onboard";
import { onRemoteMessage } from "./remote";
import { openTicketTopic, refreshSummary, reopenTicket } from "./tickets";
import type { Env, Lang, Priority, Session, User } from "./types";
import { esc, isWorkingTime, ticketNo } from "./util";

function mainMenu(lang: Lang): InlineKeyboard {
  return new InlineKeyboard()
    .text(t(lang, "btnTicket"), "m:ticket")
    .row()
    .text(t(lang, "btnFaq"), "m:faq")
    .text(t(lang, "btnMyTickets"), "m:mine")
    .row()
    .text(t(lang, "btnContact"), "m:contact")
    .row()
    .text(t(lang, "btnSwitchLang"), lang === "am" ? "lang:en" : "lang:am")
    .text(t(lang, "btnChangeRole"), "m:role");
}

function roleMenu(lang: Lang): InlineKeyboard {
  return new InlineKeyboard()
    .text(t(lang, "roleMerchant"), "role:merchant")
    .row()
    .text(t(lang, "roleLead"), "role:lead")
    .row()
    .text(t(lang, "roleShopper"), "role:shopper");
}

const backKb = (lang: Lang) => new InlineKeyboard().text(t(lang, "btnBack"), "m:menu");
const cancelKb = (lang: Lang) => new InlineKeyboard().text(t(lang, "btnCancel"), "m:cancel");

export function registerMerchant(bot: Bot, env: Env, db: Db) {
  const priv = bot.chatType("private");
  const onboarding = registerOnboarding(bot, env, db);

  async function me(ctx: Context): Promise<User> {
    return db.upsertUser(ctx.from!.id, ctx.from!.first_name, ctx.from!.username);
  }

  /** Shows the main menu (or the role menu), editing the current message when possible. Only one menu stays in the chat. */
  async function showHome(ctx: Context, u: User, edit = false) {
    const opts = { parse_mode: "HTML" as const };
    const text = t(u.lang, u.kind === "merchant" ? "mainMenu" : "welcome");
    const kb = u.kind === "merchant" ? mainMenu(u.lang) : roleMenu(u.lang);
    const id = edit ? cbMsg(ctx) : undefined;
    if (id && (await ctx.editMessageText(text, { ...opts, reply_markup: kb }).then(() => true).catch(() => false))) {
      return rememberMenu(ctx.api, db, u.tg_id, id);
    }
    const sent = await ctx.reply(text, { ...opts, reply_markup: kb });
    await rememberMenu(ctx.api, db, u.tg_id, sent.message_id);
  }

  /** Ends the current flow: deletes its prompts and typed answers (except `keep`) and clears the session */
  async function endFlow(ctx: Context, u: User, keep?: number) {
    const s = await db.session(u.tg_id);
    await flush(ctx.api, u.tg_id, s, keep);
    await db.clearSession(u.tg_id);
  }

  priv.command("start", async (ctx) => {
    const u = await me(ctx);
    await endFlow(ctx, u);
    await ctx.deleteMessage().catch(() => undefined); // the "/start" itself
    const isNew = !u.kind;
    if (isNew) {
      await ctx.reply(t("am", "chooseLang"), {
        reply_markup: new InlineKeyboard().text("🇪🇹 አማርኛ", "lang:am").text("🇬🇧 English", "lang:en"),
      });
      return;
    }
    await showHome(ctx, u);
  });

  priv.command("myid", (ctx) => ctx.reply(`Your Telegram ID: <code>${ctx.from.id}</code>`, { parse_mode: "HTML" }));

  bot.callbackQuery(/^lang:(am|en)$/, async (ctx) => {
    const lang = ctx.match[1] as Lang;
    await me(ctx);
    await db.setLang(ctx.from.id, lang);
    const u = (await db.user(ctx.from.id))!;
    await ctx.answerCallbackQuery();
    await showHome(ctx, u, true);
  });

  bot.callbackQuery(/^role:(merchant|shopper)$/, async (ctx) => {
    const kind = ctx.match[1];
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    if (kind === "merchant") {
      await db.setKind(u.tg_id, "merchant");
      await showHome(ctx, { ...u, kind: "merchant" }, true);
    } else {
      await db.setKind(u.tg_id, "shopper");
      await ctx.editMessageText(
        t(u.lang, "shopper", { phone: env.SUPPORT_PHONE, email: env.SUPPORT_EMAIL }),
        { parse_mode: "HTML", reply_markup: new InlineKeyboard().text(t(u.lang, "btnChangeRole"), "m:role") },
      );
    }
  });

  bot.callbackQuery("m:role", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(t(u.lang, "welcome"), { parse_mode: "HTML", reply_markup: roleMenu(u.lang) });
  });

  bot.callbackQuery(["m:menu", "m:cancel"], async (ctx) => {
    const u = await me(ctx);
    await endFlow(ctx, u, cbMsg(ctx));
    await ctx.answerCallbackQuery(ctx.callbackQuery.data === "m:cancel" ? t(u.lang, "cancelled") : undefined);
    await showHome(ctx, u, true);
  });

  bot.callbackQuery("m:contact", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(t(u.lang, "contact", { phone: env.SUPPORT_PHONE, email: env.SUPPORT_EMAIL, web: env.WEBSITE_URL }), {
      parse_mode: "HTML",
      reply_markup: backKb(u.lang),
    });
  });

  bot.callbackQuery("m:mine", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const open = await db.openTickets(u.tg_id);
    const body = open.length
      ? open.map((x) => `• <b>${ticketNo(x.id)}</b> · ${prioLabel(x.priority)} · ${esc(catLabel(x.category, u.lang))} · ${x.status}`).join("\n")
      : t(u.lang, "noTickets");
    await ctx.editMessageText(`${t(u.lang, "myTickets")}\n\n${body}`, { parse_mode: "HTML", reply_markup: backKb(u.lang) });
  });

  // ---------- ticket wizard ----------
  bot.callbackQuery("m:ticket", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    if (u.kind !== "merchant") await db.setKind(u.tg_id, "merchant");
    const kb = new InlineKeyboard();
    CATEGORIES.forEach((c) => kb.text(c[u.lang], `tk:cat:${c.id}`).row());
    kb.text(t(u.lang, "btnCancel"), "m:cancel");
    await db.saveSession(u.tg_id, { draft: {}, trash: [cbMsg(ctx)!].filter(Boolean) });
    await ctx.editMessageText(t(u.lang, "ticketStep1"), { parse_mode: "HTML", reply_markup: kb });
  });

  /** Edits the wizard message (button press) or sends a new one (after typed input); either way it's tracked for cleanup */
  async function step(ctx: Context, u: User, s: Session, edit: boolean, text: string, kb: InlineKeyboard, html = true) {
    const opts = { reply_markup: kb, ...(html ? { parse_mode: "HTML" as const } : {}) };
    if (edit && cbMsg(ctx)) {
      await ctx.editMessageText(text, opts);
      track(s, cbMsg(ctx));
    } else {
      track(s, (await ctx.reply(text, opts)).message_id);
    }
    await db.saveSession(u.tg_id, s);
  }

  async function askTin(ctx: Context, u: User, s: Session, edit: boolean) {
    if (u.tin) {
      const kb = new InlineKeyboard().text(t(u.lang, "yes"), "tk:tinok").text(t(u.lang, "changeTin"), "tk:tinnew").row().text(t(u.lang, "btnCancel"), "m:cancel");
      await step(ctx, u, s, edit, t(u.lang, "useTin", { tin: esc(u.tin) }), kb);
    } else {
      s.step = "tin";
      await step(ctx, u, s, edit, t(u.lang, "askTin"), cancelKb(u.lang));
    }
  }

  async function askBranch(ctx: Context, u: User, s: Session, edit: boolean) {
    const list = await db.branches(u.tg_id);
    if (!list.length) {
      s.step = "branch_new";
      return step(ctx, u, s, edit, t(u.lang, "typeBranch"), cancelKb(u.lang), false);
    }
    if (list.length === 1) {
      s.draft = { ...s.draft, branch: list[0] };
      return askPriority(ctx, u, s, edit);
    }
    const kb = new InlineKeyboard();
    list.slice(0, 20).forEach((b, i) => kb.text(b, `tk:br:${i}`).row());
    kb.text(t(u.lang, "newBranch"), "tk:brnew").row().text(t(u.lang, "btnCancel"), "m:cancel");
    await step(ctx, u, s, edit, t(u.lang, "askBranch"), kb, false);
  }

  async function askPriority(ctx: Context, u: User, s: Session, edit: boolean) {
    const kb = new InlineKeyboard()
      .text(t(u.lang, "p1"), "tk:p:P1")
      .row()
      .text(t(u.lang, "p2"), "tk:p:P2")
      .row()
      .text(t(u.lang, "p3"), "tk:p:P3")
      .row()
      .text(t(u.lang, "btnCancel"), "m:cancel");
    await step(ctx, u, s, edit, t(u.lang, "askPriority"), kb);
  }

  // quick fixes: "not solved" continues into this wizard with the problem already filled in
  registerFaq(bot, env, db, me, async (ctx, u, draft) => {
    if (u.kind !== "merchant") await db.setKind(u.tg_id, "merchant");
    if (!draft.category) {
      const kb = new InlineKeyboard();
      CATEGORIES.forEach((c) => kb.text(c[u.lang], `tk:cat:${c.id}`).row());
      kb.text(t(u.lang, "btnCancel"), "m:cancel");
      const s0: Session = { draft };
      return step(ctx, u, s0, false, t(u.lang, "ticketStep1"), kb);
    }
    const s: Session = { draft };
    track(s, (await ctx.reply(t(u.lang, "faqTicketIntro"))).message_id);
    await askTin(ctx, u, s, false);
  }, (ctx, u) => showHome(ctx, u)); // after "solved": a fresh menu under the kept solution

  bot.callbackQuery(/^tk:cat:(\w+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    s.draft = { ...s.draft, category: ctx.match[1] };
    await db.saveSession(u.tg_id, s);
    await askTin(ctx, u, s, true);
  });

  bot.callbackQuery("tk:tinok", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    s.draft = { ...s.draft, tin: u.tin ?? undefined };
    await db.saveSession(u.tg_id, s);
    await askBranch(ctx, u, s, true);
  });

  bot.callbackQuery("tk:tinnew", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    await askTin(ctx, { ...u, tin: null }, await db.session(u.tg_id), true);
  });

  bot.callbackQuery(/^tk:br:(\d+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const list = await db.branches(u.tg_id);
    const s = await db.session(u.tg_id);
    s.draft = { ...s.draft, branch: list[Number(ctx.match[1])] };
    await askPriority(ctx, u, s, true);
  });

  bot.callbackQuery("tk:brnew", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    s.step = "branch_new";
    await step(ctx, u, s, true, t(u.lang, "typeBranch"), cancelKb(u.lang), false);
  });

  bot.callbackQuery(/^tk:p:(P[123])$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    s.draft = { ...s.draft, priority: ctx.match[1] as Priority, msgs: [] };
    s.step = "desc";
    await step(ctx, u, s, true, t(u.lang, "askDesc"), new InlineKeyboard().text(t(u.lang, "btnSend"), "tk:send").text(t(u.lang, "btnCancel"), "m:cancel"));
  });

  bot.callbackQuery("tk:send", async (ctx) => {
    const u = await me(ctx);
    const s = await db.session(u.tg_id);
    const d = s.draft;
    if (!d?.msgs?.length || !d.category) {
      await ctx.answerCallbackQuery({ text: t(u.lang, "descEmpty"), show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery();
    await endFlow(ctx, u); // the wizard's questions and typed answers go; the problem description stays
    const cat = CATEGORIES.find((c) => c.id === d.category);
    // a merchant in hypercare gets priority handling: tag the ticket and restart the problem-free count
    const hc = await activeHypercare(db, u.tg_id);
    const hcNote = hc ? await markHypercareProblem(db, hc) : null;
    // the same quick fix failed more than once → suggest remote help to the staff
    const repeated = d.faqId
      ? ((await env.DB.prepare("SELECT COUNT(*) n FROM faq_events WHERE tg_id = ? AND article = ? AND outcome = 'not_solved' AND created_at >= datetime('now','-7 days')").bind(u.tg_id, d.faqId).first<{ n: number }>())?.n ?? 0) >= 2
      : false;
    const tk = await db.createTicket({
      merchant_id: u.tg_id,
      tin: d.tin ?? null,
      branch: d.branch ?? null,
      category: d.category,
      priority: hc && (d.priority ?? "P3") === "P3" ? "P2" : (d.priority ?? "P3"),
      queue: d.queue ?? cat?.queue ?? "L1",
      note: [hcNote, d.faq ? `❓ ፈጣን መፍትሄ ተሞክሯል፦ ${d.faq}` : null, repeated ? "💡 ነጋዴው ይህን መፍትሄ ደጋግሞ ሞክሮ አልተፈታለትም — 🖥 የርቀት እገዛ ይመከራል" : null].filter(Boolean).join("\n") || null,
    });
    await db.event(tk.id, u.tg_id, "created", d.preview?.slice(0, 200));
    await linkIssueTicket(db, d.faqId, u.tg_id, tk.id); // opened from a known issue → hears about the fix
    let ok = false;
    try {
      ok = await openTicketTopic(ctx.api, env, db, tk, u, d.msgs);
    } catch (e) {
      console.log("openTicketTopic failed", String(e));
    }
    if (!ok) {
      await ctx.reply(t(u.lang, "serviceDown", { phone: env.SUPPORT_PHONE }));
      return;
    }
    let msg = t(u.lang, "created", { no: ticketNo(tk.id) });
    if (!isWorkingTime(Date.now())) msg += "\n\n" + t(u.lang, tk.priority === "P1" ? "afterHoursP1" : "afterHours");
    const done = await ctx.reply(msg, { parse_mode: "HTML", reply_markup: mainMenu(u.lang) });
    await rememberMenu(ctx.api, db, u.tg_id, done.message_id);
  });

  // ---------- lead (new business) ----------
  bot.callbackQuery(/^lead:sec:(\w+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    const sector = SECTORS.find((x) => x.id === ctx.match[1]);
    await endFlow(ctx, u, cbMsg(ctx));
    const tk = await db.createTicket({
      merchant_id: u.tg_id,
      kind: "lead",
      category: "SALES",
      branch: `${sector?.am ?? ctx.match[1]} — ${s.lead?.name ?? ""}`,
      priority: "P3",
      queue: "SALES",
    });
    await db.event(tk.id, u.tg_id, "created", `lead: ${s.lead?.name ?? ""}`);
    let ok = false;
    try {
      ok = await openTicketTopic(ctx.api, env, db, tk, (await db.user(u.tg_id))!, []);
    } catch (e) {
      console.log("lead topic failed", String(e));
    }
    await ctx.editMessageText(ok ? t(u.lang, "leadDone", { no: ticketNo(tk.id) }) : t(u.lang, "serviceDown", { phone: env.SUPPORT_PHONE }), {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(t(u.lang, "btnChangeRole"), "m:role"),
    });
  });

  // ---------- rating ----------
  bot.callbackQuery(/^r:(\d+):([1-5])$/, async (ctx) => {
    const id = Number(ctx.match[1]);
    const stars = Number(ctx.match[2]);
    const tk = await db.ticket(id);
    const u = await me(ctx);
    if (!tk || tk.merchant_id !== u.tg_id) return ctx.answerCallbackQuery();
    await db.update(id, { rating: stars });
    await db.event(id, u.tg_id, "rated", String(stars));
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(`${t(u.lang, "thanksRating")} ${"⭐".repeat(stars)}`);
    const gid = await db.groupId();
    if (gid && tk.topic_id) {
      await ctx.api.sendMessage(gid, `⭐ ግምገማ፦ ${"⭐".repeat(stars)} (${stars}/5)`, { message_thread_id: tk.topic_id }).catch(() => undefined);
    }
    if (stars <= 2) {
      const leads = await db.staffByRoles(["LEAD", "ADMIN"]);
      for (const l of leads) {
        await ctx.api
          .sendMessage(l.tg_id, `⚠️ ዝቅተኛ ግምገማ፦ ${ticketNo(id)} — ${stars}/5`, { parse_mode: "HTML" })
          .catch(() => undefined);
      }
    }
  });

  // ---------- free messages in private chat ----------
  priv.on("message", async (ctx, next) => {
    if (ctx.message.text?.startsWith("/")) return next();
    const u = await me(ctx);
    const s = await db.session(u.tg_id);
    const text = ctx.message.text?.trim();

    if (await onRemoteMessage(ctx, env, db, u, s)) return;
    if (await onboarding.onMessage(ctx, u, s)) return;
    if (s.step === "tin") {
      const tin = (text ?? "").replace(/\s/g, "");
      track(s, ctx.message.message_id);
      if (!/^\d{10}$/.test(tin)) {
        track(s, (await ctx.reply(t(u.lang, "badTin"), { reply_markup: cancelKb(u.lang) })).message_id);
        return void (await db.saveSession(u.tg_id, s));
      }
      await db.setTin(u.tg_id, tin);
      s.draft = { ...s.draft, tin };
      s.step = undefined;
      return askBranch(ctx, { ...u, tin }, s, false);
    }
    if (s.step === "branch_new") {
      if (!text) return;
      const name = text.slice(0, 60);
      track(s, ctx.message.message_id);
      await db.addBranch(u.tg_id, name);
      s.draft = { ...s.draft, branch: name };
      s.step = undefined;
      return askPriority(ctx, u, s, false);
    }
    if (s.step === "desc") {
      const msgs = s.draft?.msgs ?? [];
      msgs.push(ctx.message.message_id);
      s.draft = { ...s.draft, msgs, preview: s.draft?.preview ?? text ?? ctx.message.caption ?? "[media]" };
      await db.saveSession(u.tg_id, s);
      // one acknowledgement per message keeps albums quiet enough
      if (msgs.length === 1 || text) {
        const ack = await ctx.reply(t(u.lang, "descGot", { n: msgs.length }), {
          parse_mode: "HTML",
          reply_markup: new InlineKeyboard().text(t(u.lang, "btnSend"), "tk:send").text(t(u.lang, "btnCancel"), "m:cancel"),
        });
        track(s, ack.message_id);
        await db.saveSession(u.tg_id, s);
      }
      return;
    }
    if (s.step === "lead_name") {
      if (!text) return;
      s.lead = { ...s.lead, name: text.slice(0, 80) };
      s.step = "lead_phone";
      const q = await ctx.reply(t(u.lang, "leadPhone"), {
        reply_markup: new Keyboard().requestContact(t(u.lang, "sharePhone")).resized().oneTime(),
      });
      track(s, ctx.message.message_id, q.message_id);
      await db.saveSession(u.tg_id, s);
      return;
    }
    if (s.step === "lead_phone") {
      const phone = ctx.message.contact?.user_id === u.tg_id ? ctx.message.contact.phone_number : text;
      if (!phone) return;
      await db.setPhone(u.tg_id, phone.slice(0, 20));
      s.lead = { ...s.lead, phone };
      s.step = undefined;
      const kb = InlineKeyboard.from(SECTORS.map((x) => [InlineKeyboard.text(x[u.lang], `lead:sec:${x.id}`)]));
      const ok = await ctx.reply("✔️", { reply_markup: { remove_keyboard: true } });
      await ctx.reply(t(u.lang, "leadSector"), { reply_markup: kb });
      track(s, ctx.message.message_id, ok.message_id);
      await db.saveSession(u.tg_id, s);
      return;
    }

    // Not in a wizard: relay into the latest open ticket, reopen a recent one, or show the menu
    const open = await db.openTickets(u.tg_id);
    let tk = open[0] ?? null;
    if (!tk) {
      const recent = await db.lastClosedWithin(u.tg_id, 3);
      if (recent) {
        await reopenTicket(ctx.api, db, recent);
        tk = (await db.ticket(recent.id))!;
        await ctx.reply(t(u.lang, "reopened", { no: ticketNo(tk.id) }), { parse_mode: "HTML" });
      }
    }
    if (tk?.topic_id) {
      const gid = await db.groupId();
      if (gid) {
        await ctx.api.copyMessage(gid, u.tg_id, ctx.message.message_id, { message_thread_id: tk.topic_id });
        await db.event(tk.id, u.tg_id, "merchant_msg");
        if (tk.status === "waiting") {
          await db.update(tk.id, { status: tk.assignee_id ? "taken" : "new", waiting_since: null });
          await refreshSummary(ctx.api, db, (await db.ticket(tk.id))!);
        }
        await ctx.react("👍").catch(() => undefined);
        return;
      }
    }
    if (u.kind === "merchant") {
      const hint = await ctx.reply(t(u.lang, "noOpenHint"), { reply_markup: mainMenu(u.lang) });
      await rememberMenu(ctx.api, db, u.tg_id, hint.message_id);
    } else await showHome(ctx, u);
  });
}
