import { Bot, Context, InlineKeyboard, Keyboard } from "grammy";
import type { Db } from "./db";
import { CATEGORIES, SECTORS, catLabel, prioLabel, t } from "./i18n";
import { registerFaq } from "./faq";
import { registerOnboarding } from "./onboard";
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

  async function showHome(ctx: Context, u: User, edit = false) {
    const opts = { parse_mode: "HTML" as const };
    if (u.kind === "merchant") {
      const text = t(u.lang, "mainMenu");
      if (edit) await ctx.editMessageText(text, { ...opts, reply_markup: mainMenu(u.lang) }).catch(() => ctx.reply(text, { ...opts, reply_markup: mainMenu(u.lang) }));
      else await ctx.reply(text, { ...opts, reply_markup: mainMenu(u.lang) });
    } else {
      const text = t(u.lang, "welcome");
      if (edit) await ctx.editMessageText(text, { ...opts, reply_markup: roleMenu(u.lang) }).catch(() => ctx.reply(text, { ...opts, reply_markup: roleMenu(u.lang) }));
      else await ctx.reply(text, { ...opts, reply_markup: roleMenu(u.lang) });
    }
  }

  priv.command("start", async (ctx) => {
    const u = await me(ctx);
    await db.clearSession(u.tg_id);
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
    await db.clearSession(u.tg_id);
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
    await db.saveSession(u.tg_id, { draft: {} });
    await ctx.editMessageText(t(u.lang, "ticketStep1"), { parse_mode: "HTML", reply_markup: kb });
  });

  async function askTin(ctx: Context, u: User, s: Session, edit: boolean) {
    if (u.tin) {
      const kb = new InlineKeyboard().text(t(u.lang, "yes"), "tk:tinok").text(t(u.lang, "changeTin"), "tk:tinnew").row().text(t(u.lang, "btnCancel"), "m:cancel");
      const text = t(u.lang, "useTin", { tin: esc(u.tin) });
      edit ? await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb }) : await ctx.reply(text, { parse_mode: "HTML", reply_markup: kb });
    } else {
      s.step = "tin";
      await db.saveSession(u.tg_id, s);
      edit
        ? await ctx.editMessageText(t(u.lang, "askTin"), { parse_mode: "HTML", reply_markup: cancelKb(u.lang) })
        : await ctx.reply(t(u.lang, "askTin"), { parse_mode: "HTML", reply_markup: cancelKb(u.lang) });
    }
  }

  async function askBranch(ctx: Context, u: User, s: Session, edit: boolean) {
    const list = await db.branches(u.tg_id);
    if (!list.length) {
      s.step = "branch_new";
      await db.saveSession(u.tg_id, s);
      const text = t(u.lang, "typeBranch");
      edit ? await ctx.editMessageText(text, { reply_markup: cancelKb(u.lang) }) : await ctx.reply(text, { reply_markup: cancelKb(u.lang) });
      return;
    }
    if (list.length === 1) {
      s.draft = { ...s.draft, branch: list[0] };
      await db.saveSession(u.tg_id, s);
      return askPriority(ctx, u, edit);
    }
    const kb = new InlineKeyboard();
    list.slice(0, 20).forEach((b, i) => kb.text(b, `tk:br:${i}`).row());
    kb.text(t(u.lang, "newBranch"), "tk:brnew").row().text(t(u.lang, "btnCancel"), "m:cancel");
    edit ? await ctx.editMessageText(t(u.lang, "askBranch"), { reply_markup: kb }) : await ctx.reply(t(u.lang, "askBranch"), { reply_markup: kb });
  }

  async function askPriority(ctx: Context, u: User, edit: boolean) {
    const kb = new InlineKeyboard()
      .text(t(u.lang, "p1"), "tk:p:P1")
      .row()
      .text(t(u.lang, "p2"), "tk:p:P2")
      .row()
      .text(t(u.lang, "p3"), "tk:p:P3")
      .row()
      .text(t(u.lang, "btnCancel"), "m:cancel");
    edit
      ? await ctx.editMessageText(t(u.lang, "askPriority"), { parse_mode: "HTML", reply_markup: kb })
      : await ctx.reply(t(u.lang, "askPriority"), { parse_mode: "HTML", reply_markup: kb });
  }

  // quick fixes: "not solved" continues into this wizard with the problem already filled in
  registerFaq(bot, env, db, me, async (ctx, u, draft) => {
    if (u.kind !== "merchant") await db.setKind(u.tg_id, "merchant");
    if (!draft.category) {
      const kb = new InlineKeyboard();
      CATEGORIES.forEach((c) => kb.text(c[u.lang], `tk:cat:${c.id}`).row());
      kb.text(t(u.lang, "btnCancel"), "m:cancel");
      await db.saveSession(u.tg_id, { draft });
      return void (await ctx.editMessageText(t(u.lang, "ticketStep1"), { parse_mode: "HTML", reply_markup: kb }));
    }
    const s: Session = { draft };
    await db.saveSession(u.tg_id, s);
    await ctx.editMessageText(t(u.lang, "faqTicketIntro"));
    await askTin(ctx, u, s, false);
  });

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
    await db.saveSession(u.tg_id, s);
    await askPriority(ctx, u, true);
  });

  bot.callbackQuery("tk:brnew", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    s.step = "branch_new";
    await db.saveSession(u.tg_id, s);
    await ctx.editMessageText(t(u.lang, "typeBranch"), { reply_markup: cancelKb(u.lang) });
  });

  bot.callbackQuery(/^tk:p:(P[123])$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    s.draft = { ...s.draft, priority: ctx.match[1] as Priority, msgs: [] };
    s.step = "desc";
    await db.saveSession(u.tg_id, s);
    await ctx.editMessageText(t(u.lang, "askDesc"), {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(t(u.lang, "btnSend"), "tk:send").text(t(u.lang, "btnCancel"), "m:cancel"),
    });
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
    await db.clearSession(u.tg_id);
    const cat = CATEGORIES.find((c) => c.id === d.category);
    const tk = await db.createTicket({
      merchant_id: u.tg_id,
      tin: d.tin ?? null,
      branch: d.branch ?? null,
      category: d.category,
      priority: d.priority ?? "P3",
      queue: d.queue ?? cat?.queue ?? "L1",
      note: d.faq ? `❓ ፈጣን መፍትሄ ተሞክሯል፦ ${d.faq}` : null,
    });
    await db.event(tk.id, u.tg_id, "created", d.preview?.slice(0, 200));
    let ok = false;
    try {
      ok = await openTicketTopic(ctx.api, env, db, tk, u, d.msgs);
    } catch (e) {
      console.log("openTicketTopic failed", String(e));
    }
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined);
    if (!ok) {
      await ctx.reply(t(u.lang, "serviceDown", { phone: env.SUPPORT_PHONE }));
      return;
    }
    let msg = t(u.lang, "created", { no: ticketNo(tk.id) });
    if (!isWorkingTime(Date.now())) msg += "\n\n" + t(u.lang, tk.priority === "P1" ? "afterHoursP1" : "afterHours");
    await ctx.reply(msg, { parse_mode: "HTML", reply_markup: mainMenu(u.lang) });
  });

  // ---------- lead (new business) ----------
  bot.callbackQuery(/^lead:sec:(\w+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    const sector = SECTORS.find((x) => x.id === ctx.match[1]);
    await db.clearSession(u.tg_id);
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

    if (await onboarding.onMessage(ctx, u, s)) return;
    if (s.step === "tin") {
      const tin = (text ?? "").replace(/\s/g, "");
      if (!/^\d{10}$/.test(tin)) return void (await ctx.reply(t(u.lang, "badTin"), { reply_markup: cancelKb(u.lang) }));
      await db.setTin(u.tg_id, tin);
      s.draft = { ...s.draft, tin };
      s.step = undefined;
      await db.saveSession(u.tg_id, s);
      return askBranch(ctx, { ...u, tin }, s, false);
    }
    if (s.step === "branch_new") {
      if (!text) return;
      const name = text.slice(0, 60);
      await db.addBranch(u.tg_id, name);
      s.draft = { ...s.draft, branch: name };
      s.step = undefined;
      await db.saveSession(u.tg_id, s);
      return askPriority(ctx, u, false);
    }
    if (s.step === "desc") {
      const msgs = s.draft?.msgs ?? [];
      msgs.push(ctx.message.message_id);
      s.draft = { ...s.draft, msgs, preview: s.draft?.preview ?? text ?? ctx.message.caption ?? "[media]" };
      await db.saveSession(u.tg_id, s);
      // one acknowledgement per message keeps albums quiet enough
      if (msgs.length === 1 || text) {
        await ctx.reply(t(u.lang, "descGot", { n: msgs.length }), {
          parse_mode: "HTML",
          reply_markup: new InlineKeyboard().text(t(u.lang, "btnSend"), "tk:send").text(t(u.lang, "btnCancel"), "m:cancel"),
        });
      }
      return;
    }
    if (s.step === "lead_name") {
      if (!text) return;
      s.lead = { ...s.lead, name: text.slice(0, 80) };
      s.step = "lead_phone";
      await db.saveSession(u.tg_id, s);
      await ctx.reply(t(u.lang, "leadPhone"), {
        reply_markup: new Keyboard().requestContact(t(u.lang, "sharePhone")).resized().oneTime(),
      });
      return;
    }
    if (s.step === "lead_phone") {
      const phone = ctx.message.contact?.user_id === u.tg_id ? ctx.message.contact.phone_number : text;
      if (!phone) return;
      await db.setPhone(u.tg_id, phone.slice(0, 20));
      s.lead = { ...s.lead, phone };
      s.step = undefined;
      await db.saveSession(u.tg_id, s);
      const kb = InlineKeyboard.from(SECTORS.map((x) => [InlineKeyboard.text(x[u.lang], `lead:sec:${x.id}`)]));
      await ctx.reply("✔️", { reply_markup: { remove_keyboard: true } });
      await ctx.reply(t(u.lang, "leadSector"), { reply_markup: kb });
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
    if (u.kind === "merchant") await ctx.reply(t(u.lang, "noOpenHint"), { reply_markup: mainMenu(u.lang) });
    else await showHome(ctx, u);
  });
}
