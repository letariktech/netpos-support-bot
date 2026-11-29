import { Bot, Context, InlineKeyboard, InputFile, Keyboard } from "grammy";
import type { Db } from "./db";
import { lastAttempts, licenseFamilies, lookupTin, phoneKey, type EtradeResult } from "./etrade";
import { t } from "./i18n";
import { FAMILIES, TEMPLATE_FILE, familyOf, type Family } from "./sectors";
import { openTicketTopic } from "./tickets";
import type { Env, Session, User } from "./types";
import { esc, ticketNo } from "./util";

/** dd/mm/yyyy (Gregorian, as eTrade returns it) is before today */
function licenseExpired(d: string): boolean {
  const [dd, mm, yyyy] = d.split("/").map(Number);
  if (!dd || !mm || !yyyy) return false;
  return new Date(Date.UTC(yyyy, mm - 1, dd)).getTime() < Date.now();
}

const TEMPLATE_BASE = "https://raw.githubusercontent.com/letariktech/netpos-support-bot/main/templates/";

/**
 * Stage 2 — onboarding assistant for new merchants:
 * TIN → eTrade lookup → "is this yours?" → share Telegram phone → match with eTrade phones
 * → pick license/sector → registration ticket for L2 (registration/certificate) + sector item template.
 * Anything that can't be checked automatically (eTrade down, not found, phone mismatch, TIN used by another
 * account) still creates the ticket, flagged for manual verification.
 */
export function registerOnboarding(bot: Bot, env: Env, db: Db) {
  const cancelKb = (u: User) => new InlineKeyboard().text(t(u.lang, "btnCancel"), "m:cancel");
  const me = (ctx: Context) => db.upsertUser(ctx.from!.id, ctx.from!.first_name, ctx.from!.username);

  bot.callbackQuery("role:lead", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    await db.setKind(u.tg_id, "lead");
    await db.saveSession(u.tg_id, { step: "ob_tin", ob: {} });
    await ctx.editMessageText(t(u.lang, "obAskTin"), {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(t(u.lang, "obNoTin"), "ob:notin").row().text(t(u.lang, "btnCancel"), "m:cancel"),
    });
  });

  // No TIN yet → the simple sales lead flow (name, phone, sector)
  bot.callbackQuery("ob:notin", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    await db.saveSession(u.tg_id, { step: "lead_name", lead: {} });
    await ctx.editMessageText(t(u.lang, "leadName"), { parse_mode: "HTML", reply_markup: cancelKb(u) });
  });

  bot.callbackQuery("ob:no", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    await db.saveSession(u.tg_id, { step: "ob_tin", ob: {} });
    await ctx.editMessageText(t(u.lang, "obRetypeTin"), { reply_markup: cancelKb(u) });
  });

  bot.callbackQuery("ob:yes", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    if (!s.ob?.tin) return;
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined);
    await askPhone(ctx, u, s);
  });

  bot.callbackQuery("ob:manual", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const s = await db.session(u.tg_id);
    if (!s.ob?.tin) return;
    s.ob.source = "manual";
    s.step = "ob_name";
    await db.saveSession(u.tg_id, s);
    await ctx.editMessageText(t(u.lang, "obAskName"), { reply_markup: cancelKb(u) });
  });

  bot.callbackQuery(/^ob:lic:(\d{5})$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const f = familyOf(ctx.match[1]);
    const s = await db.session(u.tg_id);
    if (!f || !s.ob?.tin) return;
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined);
    await finish(ctx, u, s, f, ctx.match[1]);
  });

  bot.callbackQuery(/^ob:fam:(\d+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const f = FAMILIES.find((x) => x.id === Number(ctx.match[1]));
    const s = await db.session(u.tg_id);
    if (!f || !s.ob?.tin) return;
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined);
    await finish(ctx, u, s, f);
  });

  // Staff diagnostic: is eTrade reachable from Cloudflare, and what does the bot read from it?
  bot.chatType("private").command("etrade", async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!st) return;
    const tin = ctx.match.trim();
    if (!/^\d{10}$/.test(tin)) return void (await ctx.reply("አጠቃቀም፦ /etrade 0012345678"));
    const r = await lookupTin(env, tin, false);
    const lines = [
      `eTrade: <b>${r.status}</b>${r.error ? ` (${esc(r.error)})` : ""}`,
      `ስም: ${esc(r.name ?? "—")}`,
      `ሥራ አስኪያጅ: ${esc(r.manager ?? "—")}`,
      `ፈቃድ እስከ: ${esc(r.licenseValidTo ?? "—")}${r.licenseValidTo && licenseExpired(r.licenseValidTo) ? " ⚠️ አልፏል" : ""}`,
      `ስልኮች: ${r.phones.map((p) => "0" + p).join(", ") || "—"}`,
      `ፈቃዶች: ${r.licenses.map((l) => `${l.code} ${esc(l.name)}`).join("; ") || "—"}`,
      `የፈቃድ ቁጥሮች: ${esc(r.licenseNos.join(", ") || "—")}`,
      `አድራሻ: ${esc(r.address ?? "—")}`,
      "",
      "<b>ሙከራዎች:</b>",
      ...lastAttempts.map((x) => esc(x)),
    ];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
    if (r.raw) {
      let pretty = r.raw;
      try {
        pretty = JSON.stringify(JSON.parse(r.raw), null, 1);
      } catch {
        /* truncated: show as is */
      }
      await ctx.reply(`<pre>${esc(pretty.slice(0, 3800))}</pre>`, { parse_mode: "HTML" });
    }
  });

  async function askPhone(ctx: Context, u: User, s: Session) {
    s.step = "ob_phone";
    await db.saveSession(u.tg_id, s);
    await ctx.reply(t(u.lang, "obAskPhone"), {
      parse_mode: "HTML",
      reply_markup: new Keyboard().requestContact(t(u.lang, "sharePhone")).resized().oneTime(),
    });
  }

  async function askSector(ctx: Context, u: User, s: Session) {
    const fams = licenseFamilies(s.ob?.licenses ?? []);
    if (fams.length === 1) return finish(ctx, u, s, fams[0].family, fams[0].license.code);
    if (fams.length > 1) {
      const kb = InlineKeyboard.from(fams.slice(0, 10).map((x) => [InlineKeyboard.text(`${x.license.name}`.slice(0, 60), `ob:lic:${x.license.code}`)]));
      return void (await ctx.reply(t(u.lang, "obPickLicense"), { reply_markup: kb }));
    }
    const rows = [];
    for (let i = 0; i < FAMILIES.length; i += 2) {
      rows.push(FAMILIES.slice(i, i + 2).map((f) => InlineKeyboard.text((u.lang === "am" ? f.am : f.en).slice(0, 40), `ob:fam:${f.id}`)));
    }
    await ctx.reply(t(u.lang, "obPickFamily"), { reply_markup: InlineKeyboard.from(rows) });
  }

  function licenseLines(r: EtradeResult): string {
    if (!r.licenses.length) return r.licenseNos.length ? `📜 ${r.licenseNos.slice(0, 5).map(esc).join(", ")}\n` : "";
    return r.licenses.slice(0, 6).map((l) => `📜 ${esc(l.name)} <code>${l.code}</code>`).join("\n") + "\n";
  }

  /** Called from the private-chat message handler; returns true when the message belonged to onboarding */
  async function onMessage(ctx: Context, u: User, s: Session): Promise<boolean> {
    const msg = ctx.message!;
    const text = msg.text?.trim();

    if (s.step === "ob_tin") {
      const tin = (text ?? "").replace(/\s/g, "");
      if (!/^\d{10}$/.test(tin)) {
        await ctx.reply(t(u.lang, "badTin"), {
          reply_markup: new InlineKeyboard().text(t(u.lang, "obNoTin"), "ob:notin").row().text(t(u.lang, "btnCancel"), "m:cancel"),
        });
        return true;
      }
      const wait = await ctx.reply(t(u.lang, "obSearching"));
      const r = await lookupTin(env, tin);
      const dup = await db.tinTakenByOther(tin, u.tg_id);
      s.ob = { tin, dup, phones: r.phones, licenses: r.licenses.map((l) => ({ code: l.code, name: l.name })) };
      s.step = undefined;
      const edit = (txt: string, kb: InlineKeyboard, html = false) =>
        ctx.api.editMessageText(u.tg_id, wait.message_id, txt, { reply_markup: kb, ...(html ? { parse_mode: "HTML" as const } : {}) });

      if (r.status === "found") {
        s.ob = { ...s.ob, source: "etrade", name: r.name ?? tin, manager: r.manager, address: r.address, licenseValidTo: r.licenseValidTo };
        await db.saveSession(u.tg_id, s);
        const body = t(u.lang, "obFound", {
          name: esc(r.name ?? "—"),
          tin,
          licenses: licenseLines(r),
          address: r.address ? `📍 ${esc(r.address)}` : "",
        });
        await edit(body, new InlineKeyboard().text(t(u.lang, "obYesMine"), "ob:yes").text(t(u.lang, "obNotMine"), "ob:no"), true);
      } else {
        s.ob.etradeNote = r.status === "notfound" ? "eTrade ላይ አልተገኘም" : `eTrade አልመለሰም (${r.error ?? ""})`;
        s.step = r.status === "notfound" ? "ob_tin" : "ob_name";
        if (r.status === "unavailable") s.ob.source = "manual";
        await db.saveSession(u.tg_id, s);
        if (r.status === "notfound") {
          await edit(t(u.lang, "obNotFound"), new InlineKeyboard().text(t(u.lang, "obManualBtn"), "ob:manual").row().text(t(u.lang, "btnCancel"), "m:cancel"));
        } else {
          await edit(t(u.lang, "obUnavailable"), cancelKb(u));
          await ctx.reply(t(u.lang, "obAskName"), { reply_markup: cancelKb(u) });
        }
      }
      return true;
    }

    if (s.step === "ob_name") {
      if (!text) return true;
      s.ob = { ...s.ob, name: text.slice(0, 100) };
      await askPhone(ctx, u, s);
      return true;
    }

    if (s.step === "ob_phone") {
      const c = msg.contact;
      if (!c || c.user_id !== u.tg_id) {
        await ctx.reply(t(u.lang, "obUseButton"), {
          reply_markup: new Keyboard().requestContact(t(u.lang, "sharePhone")).resized().oneTime(),
        });
        return true;
      }
      const key = phoneKey(c.phone_number);
      const matched = !!key && (s.ob?.phones ?? []).includes(key);
      const verified = matched && s.ob?.source === "etrade" && !s.ob?.dup;
      s.ob = { ...s.ob, phone: c.phone_number, verified };
      s.step = undefined;
      await db.saveSession(u.tg_id, s);
      await db.setPhone(u.tg_id, c.phone_number.slice(0, 20));
      const note = s.ob.dup ? t(u.lang, "obDup") : verified ? t(u.lang, "obVerified") : t(u.lang, "obNotVerified");
      await ctx.reply(note, { reply_markup: { remove_keyboard: true } });
      await askSector(ctx, u, s);
      return true;
    }
    return false;
  }

  async function finish(ctx: Context, u: User, s: Session, fam: Family, licenseCode?: string) {
    const ob = s.ob!;
    await db.clearSession(u.tg_id);
    await db.setTin(u.tg_id, ob.tin!);
    await db.setVerified(u.tg_id, !!ob.verified);
    await db.setKind(u.tg_id, "merchant");
    if (ob.name) await db.addBranch(u.tg_id, ob.name.slice(0, 60));

    const status = ob.verified
      ? "✅ ተረጋግጧል — Telegram ስልኩ eTrade ላይ ካለው ጋር ተመሳስሏል"
      : ob.source !== "etrade"
        ? `⚠️ በእጅ ያረጋግጡ — ${ob.etradeNote ?? "eTrade መረጃ የለም"}`
        : "⚠️ በእጅ ያረጋግጡ — Telegram ስልኩ eTrade ላይ ካሉት ቁጥሮች ጋር አልተመሳሰለም";
    const lic = (ob.licenses ?? []).map((l) => `${l.code} ${l.name}`).slice(0, 6);
    const note = [
      `🆕 የነጋዴ ምዝገባ ጥያቄ`,
      `🔐 ${status}`,
      ob.dup ? "⚠️ ይህ TIN ቀደም ሲል በሌላ Telegram አካውንት ተመዝግቧል" : "",
      ob.manager ? `👔 ሥራ አስኪያጅ (eTrade): ${ob.manager}` : "",
      ob.licenseValidTo ? `📅 ፈቃድ የታደሰው እስከ: ${ob.licenseValidTo}${licenseExpired(ob.licenseValidTo) ? " ⚠️ ጊዜው አልፏል — ፈቃዱን ያረጋግጡ" : ""}` : "",
      `📱 Telegram ስልክ: ${ob.phone ?? "—"}`,
      ob.phones?.length ? `☎️ eTrade ስልኮች: ${ob.phones.map((p) => "0" + p).join(", ")}` : "",
      lic.length ? `📜 ፈቃዶች: ${lic.join("; ")}` : "",
      `🗂 ዘርፍ: ${fam.am}${licenseCode ? ` (${licenseCode})` : ""} · template ${fam.template}`,
      ob.address ? `📍 ${ob.address}` : "",
      "",
      "ቀጣይ: ስቶር መክፈት → EIMS ሰርተፊኬት → ዕቃዎች ማስገባት → ስልጠና",
    ]
      .filter((x) => x !== "")
      .join("\n");

    const tk = await db.createTicket({
      merchant_id: u.tg_id,
      kind: "onboard",
      tin: ob.tin,
      branch: ob.name ?? null,
      category: "ONBOARD",
      priority: "P2",
      queue: "L2_ONBOARD",
      note,
    });
    await db.event(tk.id, u.tg_id, "created", `onboard ${ob.verified ? "verified" : "manual"}`);
    let ok = false;
    try {
      ok = await openTicketTopic(ctx.api, env, db, tk, (await db.user(u.tg_id))!, []);
      // the raw eTrade record helps staff check what the bot couldn't
      const raw = (await env.DB.prepare("SELECT data FROM etrade_cache WHERE tin = ?").bind(ob.tin).first<{ data: string }>())?.data;
      const gid = await db.groupId();
      const fresh = await db.ticket(tk.id);
      if (ok && raw && gid && fresh?.topic_id) {
        const pretty = JSON.stringify(JSON.parse(raw), null, 1).slice(0, 3500);
        await ctx.api.sendMessage(gid, `// eTrade መረጃ (ለሰራተኞች)\n<pre>${esc(pretty)}</pre>`, {
          parse_mode: "HTML",
          message_thread_id: fresh.topic_id,
        });
      }
    } catch (e) {
      console.log("onboard topic failed", String(e));
    }
    const home = new InlineKeyboard().text(t(u.lang, "btnBack"), "m:menu");
    if (!ok) return void (await ctx.reply(t(u.lang, "serviceDown", { phone: env.SUPPORT_PHONE })));
    await ctx.reply(t(u.lang, "obDone", { no: ticketNo(tk.id) }), { parse_mode: "HTML", reply_markup: home });
    await sendTemplate(ctx, u, fam);
  }

  async function sendTemplate(ctx: Context, u: User, fam: Family) {
    const famName = u.lang === "am" ? fam.am : fam.en;
    const file = TEMPLATE_FILE[fam.id];
    if (!file) return void (await ctx.reply(t(u.lang, "obTemplateSoon", { family: famName })));
    const caption = t(u.lang, "obTemplate", { family: esc(famName) });
    const key = `tpl_file_id_${file}`; // new file name → fresh upload
    const cached = await db.setting(key);
    try {
      if (cached) {
        await ctx.replyWithDocument(cached, { caption, parse_mode: "HTML" });
        return;
      }
    } catch {
      /* file id no longer valid: upload again */
    }
    try {
      const r = await fetch(TEMPLATE_BASE + file);
      if (!r.ok) throw new Error(`template HTTP ${r.status}`);
      const sent = await ctx.replyWithDocument(new InputFile(new Uint8Array(await r.arrayBuffer()), file), { caption, parse_mode: "HTML" });
      if (sent.document?.file_id) await db.setSetting(key, sent.document.file_id);
    } catch (e) {
      console.log("template send failed", String(e));
      await ctx.reply(t(u.lang, "obTemplateSoon", { family: famName }));
    }
  }

  return { onMessage };
}
