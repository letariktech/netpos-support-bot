import { Api, Bot, InlineKeyboard, InputFile } from "grammy";
import type { Db } from "./db";
import { t } from "./i18n";
import { FAMILIES, TEMPLATE_FILE, type Family } from "./sectors";
import type { Env, Lang } from "./types";
import { esc, ticketNo } from "./util";

const TEMPLATE_BASE = "https://raw.githubusercontent.com/letariktech/netpos-support-bot/main/templates/";

/** Sends a sector's item template to a chat. Uploads once, then reuses Telegram's file id. Returns false on failure. */
export async function sendTemplate(api: Api, db: Db, chatId: number, lang: Lang, fam: Family): Promise<boolean> {
  const famName = lang === "am" ? fam.am : fam.en;
  const file = TEMPLATE_FILE[fam.id];
  if (!file) {
    await api.sendMessage(chatId, t(lang, "obTemplateSoon", { family: famName }));
    return false;
  }
  const caption = t(lang, "obTemplate", { family: esc(famName) });
  const key = `tpl_file_id_${file}`; // new file name → fresh upload
  const cached = await db.setting(key);
  if (cached) {
    try {
      await api.sendDocument(chatId, cached, { caption, parse_mode: "HTML" });
      return true;
    } catch {
      /* file id no longer valid: upload again */
    }
  }
  try {
    const r = await fetch(TEMPLATE_BASE + file);
    if (!r.ok) throw new Error(`template HTTP ${r.status}`);
    const sent = await api.sendDocument(chatId, new InputFile(new Uint8Array(await r.arrayBuffer()), file), { caption, parse_mode: "HTML" });
    if (sent.document?.file_id) await db.setSetting(key, sent.document.file_id);
    return true;
  } catch (e) {
    console.log("template send failed", String(e));
    await api.sendMessage(chatId, t(lang, "obTemplateSoon", { family: famName }));
    return false;
  }
}

/** Two buttons per row, one per sector family */
function familyKeyboard(lang: Lang, prefix: string): InlineKeyboard {
  const rows = [];
  for (let i = 0; i < FAMILIES.length; i += 2) {
    rows.push(FAMILIES.slice(i, i + 2).map((f) => InlineKeyboard.text((lang === "am" ? f.am : f.en).slice(0, 40), `${prefix}${f.id}`)));
  }
  return InlineKeyboard.from(rows);
}

/**
 * Item templates on demand:
 *  - merchants: "📥 Send my sector's template" (from the import quick fix) → sent at once if the sector is known,
 *    otherwise the merchant picks it (and it's remembered)
 *  - staff: /template inside a ticket topic → pick the sector → sent straight to that ticket's merchant
 */
export function registerTemplates(bot: Bot, _env: Env, db: Db) {
  const famById = (id: number) => FAMILIES.find((f) => f.id === id);

  bot.callbackQuery("tpl:me", async (ctx) => {
    const u = await db.upsertUser(ctx.from.id, ctx.from.first_name, ctx.from.username);
    await ctx.answerCallbackQuery();
    const known = u.family ? famById(u.family) : undefined;
    if (known) return void (await sendTemplate(ctx.api, db, u.tg_id, u.lang, known));
    await ctx.reply(t(u.lang, "tplPickSector"), { reply_markup: familyKeyboard(u.lang, "tpl:f:") });
  });

  bot.callbackQuery(/^tpl:f:(\d+)$/, async (ctx) => {
    const u = await db.upsertUser(ctx.from.id, ctx.from.first_name, ctx.from.username);
    const fam = famById(Number(ctx.match[1]));
    await ctx.answerCallbackQuery();
    if (!fam) return;
    await db.setFamily(u.tg_id, fam.id);
    await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => undefined);
    await sendTemplate(ctx.api, db, u.tg_id, u.lang, fam);
  });

  // ---- staff, inside a ticket topic ----
  bot.chatType("supergroup").command("template", async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    const topic = ctx.message.message_thread_id;
    if (!st || !topic) return;
    const tk = await db.ticketByTopic(topic);
    if (!tk) return void (await ctx.reply("ይህን በቲኬት topic ውስጥ ይጠቀሙ።"));
    await ctx.deleteMessage().catch(() => undefined);
    const m = await db.user(tk.merchant_id);
    const known = m?.family ? famById(m.family) : undefined;
    const kb = familyKeyboard("am", `tpl:s:${tk.id}:`);
    await ctx.reply(
      `📦 ለ${ticketNo(tk.id)} ነጋዴ የትኛውን template ልላክ?${known ? `\n(የተመዘገበው ዘርፍ፦ <b>${esc(known.am)}</b>)` : ""}`,
      { parse_mode: "HTML", reply_markup: kb, message_thread_id: topic },
    );
  });

  bot.callbackQuery(/^tpl:s:(\d+):(\d+)$/, async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!st) return void (await ctx.answerCallbackQuery({ text: "ለሰራተኞች ብቻ", show_alert: true }));
    const tk = await db.ticket(Number(ctx.match[1]));
    const fam = famById(Number(ctx.match[2]));
    if (!tk || !fam) return void (await ctx.answerCallbackQuery());
    const m = await db.user(tk.merchant_id);
    const ok = await sendTemplate(ctx.api, db, tk.merchant_id, m?.lang ?? "am", fam);
    if (ok) await db.setFamily(tk.merchant_id, fam.id);
    await db.event(tk.id, ctx.from.id, "template_sent", `F${fam.id}`);
    await ctx.answerCallbackQuery({ text: ok ? "✅ ተልኳል" : "⚠️ አልተላከም" });
    await ctx.editMessageText(`📦 ${ok ? "✅" : "⚠️"} የ“${esc(fam.am)}” template ${ok ? "ለነጋዴው ተልኳል" : "መላክ አልተቻለም"} (${esc(st.name)})`, {
      parse_mode: "HTML",
    });
  });
}

