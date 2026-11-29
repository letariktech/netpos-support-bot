import { Api, Bot, Context, InlineKeyboard } from "grammy";
import { scheduleDelete } from "./cleanup";
import type { Db } from "./db";
import type { Env, Lang, Session, Staff, Ticket, User } from "./types";
import { esc, ticketNo } from "./util";

/**
 * Remote help with RustDesk, for when a merchant can't describe the problem.
 *  1. Staff press 🖥 on the ticket (or /remote in its topic).
 *  2. The merchant is asked for consent; nothing happens without ✅.
 *  3. The merchant picks the device and gets install steps, then sends the RustDesk ID.
 *  4. The ID goes privately to the staff member handling the ticket only — never to the group —
 *     and both copies are deleted after 10 minutes.
 *  5. The merchant must press "Accept" in RustDesk, and can disconnect at any time.
 *  6. Staff press ✅ when done; every step is recorded in the ticket history.
 *
 * Server: RustDesk's free public servers by default. To use our own (e.g. on AletCloud), set
 * RUSTDESK_ID_SERVER (host or IP) and RUSTDESK_KEY (the server's public key) — the instructions adapt.
 */

const ID_TTL = 600; // seconds before the ID messages are deleted
const L = (lang: Lang, am: string, en: string) => (lang === "en" ? en : am);

interface RemoteState {
  ticket: number;
  staff: number;
  staffName: string;
  stage: "consent" | "device" | "id" | "connected" | "done";
}
const key = (ticketId: number) => `remote:${ticketId}`;
async function getState(db: Db, ticketId: number): Promise<RemoteState | null> {
  const v = await db.setting(key(ticketId));
  return v ? (JSON.parse(v) as RemoteState) : null;
}
const setState = (db: Db, st: RemoteState) => db.setSetting(key(st.ticket), JSON.stringify(st));

function serverSetup(env: Env, lang: Lang, device: "win" | "android" | "mac"): string {
  if (!env.RUSTDESK_ID_SERVER) return "";
  const host = esc(env.RUSTDESK_ID_SERVER);
  const k = env.RUSTDESK_KEY ? esc(env.RUSTDESK_KEY) : "";
  const where = device === "android" ? L(lang, "⚙️ Settings → <b>ID/Relay server</b>", "⚙️ Settings → <b>ID/Relay server</b>") : L(lang, "<b>⋮</b> (ከID አጠገብ) → <b>Network</b> → <b>ID/Relay server</b>", "<b>⋮</b> (next to the ID) → <b>Network</b> → <b>ID/Relay server</b>");
  return L(
    lang,
    `\n\n<b>የእኛ ሰርቨር (አንድ ጊዜ ብቻ)፦</b> ${where} ውስጥ\n• ID server፦ <code>${host}</code>\n${k ? `• Key፦ <code>${k}</code>\n` : ""}አስገብተው OK ይበሉ።`,
    `\n\n<b>Our server (once only):</b> in ${where} set\n• ID server: <code>${host}</code>\n${k ? `• Key: <code>${k}</code>\n` : ""}then OK.`,
  );
}

function instructions(env: Env, lang: Lang, device: "win" | "android" | "mac"): string {
  const end = L(lang, "\n\nከዚያ <b>ID</b>-ኡን (ቁጥሩን) እዚሁ ይጻፉልኝ። ሰራተኛችን ሲገናኝ ስክሪንዎ ላይ ጥያቄ ይመጣል — <b>Accept</b> ይጫኑ። በፈለጉ ጊዜ መዝጋት ይችላሉ።", "\n\nThen type the <b>ID</b> (the number) here. When our specialist connects, a request appears on your screen — press <b>Accept</b>. You can end it at any time.");
  if (device === "android")
    return (
      L(
        lang,
        "📱 <b>ታብሌት (Android)</b>\n1. Play Store ላይ <b>RustDesk Remote Desktop</b> ይጫኑ፦ https://play.google.com/store/apps/details?id=com.carriez.flutter_hbb\n2. ይክፈቱት → ከታች <b>Share screen</b> → <b>Start service</b> → ስክሪኑን ለማጋራት <b>Start now / Allow</b> ይበሉ።\n3. ሰራተኛው ስክሪኑን እንዲነካ፦ <b>Input control</b> ሲጠየቁ Accessibility ውስጥ <b>RustDesk Input</b>-ን ያብሩ።\n4. ከላይ የሚታየው <b>ID</b> ቁጥር ነው።",
        "📱 <b>Tablet (Android)</b>\n1. Install <b>RustDesk Remote Desktop</b> from Play Store: https://play.google.com/store/apps/details?id=com.carriez.flutter_hbb\n2. Open it → <b>Share screen</b> tab → <b>Start service</b> → allow screen sharing (<b>Start now</b>).\n3. So our specialist can tap for you: when asked for <b>Input control</b>, turn on <b>RustDesk Input</b> in Accessibility.\n4. The <b>ID</b> is the number shown at the top.",
      ) +
      serverSetup(env, lang, "android") +
      end
    );
  if (device === "mac")
    return (
      L(
        lang,
        "🍎 <b>Mac</b>\n1. ያውርዱ፦ https://rustdesk.com/download (macOS)\n2. ይክፈቱት፤ ሲጠየቁ <b>Screen Recording</b> እና <b>Accessibility</b> ፈቃዶችን ይስጡት (System Settings → Privacy & Security)።\n3. በግራ በኩል <b>Your Desktop</b> ስር የሚታየው <b>ID</b> ቁጥር ነው።",
        "🍎 <b>Mac</b>\n1. Download: https://rustdesk.com/download (macOS)\n2. Open it and grant <b>Screen Recording</b> and <b>Accessibility</b> when asked (System Settings → Privacy & Security).\n3. The <b>ID</b> is the number under <b>Your Desktop</b> on the left.",
      ) +
      serverSetup(env, lang, "mac") +
      end
    );
  return (
    L(
      lang,
      "💻 <b>ኮምፒውተር (Windows)</b>\n1. ያውርዱ፦ https://rustdesk.com/download (Windows, 64-bit)\n2. የወረደውን ፋይል ይክፈቱ — መጫን (install) አያስፈልግም፣ በቀጥታ ይሰራል።\n3. በግራ በኩል <b>Your Desktop</b> ስር የሚታየው <b>ID</b> ቁጥር ነው።",
      "💻 <b>Computer (Windows)</b>\n1. Download: https://rustdesk.com/download (Windows, 64-bit)\n2. Open the downloaded file — no installation needed, it runs directly.\n3. The <b>ID</b> is the number under <b>Your Desktop</b> on the left.",
    ) +
    serverSetup(env, lang, "win") +
    end
  );
}

async function topicNote(api: Api, db: Db, tk: Ticket, text: string) {
  const gid = await db.groupId();
  if (gid && tk.topic_id) await api.sendMessage(gid, text, { parse_mode: "HTML", message_thread_id: tk.topic_id }).catch(() => undefined);
}

/** Staff asked for remote help on a ticket */
export async function requestRemote(api: Api, env: Env, db: Db, tk: Ticket, st: Staff): Promise<string | null> {
  if (tk.status === "closed") return "ቲኬቱ ተዘግቷል";
  if (tk.kind === "lead") return "ለዚህ ቲኬት አይሰራም";
  // whoever starts remote help handles the ticket
  if (!tk.assignee_id || tk.status === "new") {
    await db.update(tk.id, { assignee_id: st.tg_id, status: "taken" });
    await db.markFirstResponse(tk);
  }
  const m = await db.user(tk.merchant_id);
  const lang = m?.lang ?? "am";
  await setState(db, { ticket: tk.id, staff: st.tg_id, staffName: st.name, stage: "consent" });
  await db.event(tk.id, st.tg_id, "remote_requested");
  await api.sendMessage(
    tk.merchant_id,
    L(
      lang,
      `🖥 <b>የርቀት እገዛ — ${ticketNo(tk.id)}</b>\n\nሰራተኛችን <b>${esc(st.name)}</b> ችግሩን በቀላሉ ለመፍታት ስክሪንዎን አይቶ ሊያግዝዎ ይፈልጋል (RustDesk በሚባል ነጻ ፕሮግራም)።\n\n• እርስዎ <b>Accept</b> እስኪሉ ድረስ መግባት አይችልም\n• በፈለጉ ጊዜ ማቋረጥ ይችላሉ\n• የሚነካው የmposmaster ጉዳዩን ብቻ ነው፤ password ወይም የባንክ መረጃ አይጠየቁም\n\nይፈቅዳሉ?`,
      `🖥 <b>Remote help — ${ticketNo(tk.id)}</b>\n\nOur specialist <b>${esc(st.name)}</b> would like to see your screen to fix this faster (with the free RustDesk app).\n\n• They can't connect until you press <b>Accept</b>\n• You can disconnect at any time\n• They only work on mposmaster; you'll never be asked for passwords or bank details\n\nDo you agree?`,
    ),
    {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(L(lang, "✅ እፈቅዳለሁ", "✅ I agree"), `rm:yes:${tk.id}`).text(L(lang, "❌ አልፈልግም", "❌ No thanks"), `rm:no:${tk.id}`),
    },
  );
  await topicNote(api, db, tk, `🖥 ${esc(st.name)} የርቀት እገዛ ጠይቋል — የነጋዴውን ፈቃድ እየጠበቅን ነው።`);
  return null;
}

export function registerRemote(bot: Bot, env: Env, db: Db) {
  const staffOnly = async (ctx: Context) => db.activeStaff(ctx.from!.id, ctx.from!.first_name, ctx.from!.username);

  // staff: 🖥 button on the ticket summary, or /remote in the topic
  bot.callbackQuery(/^t:remote:(\d+)$/, async (ctx) => {
    const st = await staffOnly(ctx);
    if (!st) return void (await ctx.answerCallbackQuery({ text: "ለሰራተኞች ብቻ", show_alert: true }));
    const tk = await db.ticket(Number(ctx.match[1]));
    if (!tk) return void (await ctx.answerCallbackQuery());
    const err = await requestRemote(ctx.api, env, db, tk, st);
    await ctx.answerCallbackQuery({ text: err ?? "🖥 ለነጋዴው ተልኳል", show_alert: !!err });
  });
  bot.chatType("supergroup").command("remote", async (ctx) => {
    const st = await staffOnly(ctx);
    const topic = ctx.message.message_thread_id;
    if (!st || !topic) return;
    await ctx.deleteMessage().catch(() => undefined);
    const tk = await db.ticketByTopic(topic);
    if (!tk) return;
    const err = await requestRemote(ctx.api, env, db, tk, st);
    if (err) {
      const w = await ctx.reply(`⚠️ ${err}`, { message_thread_id: topic });
      await scheduleDelete(db, ctx.chat.id, w.message_id, 60);
    }
  });

  // merchant: consent
  bot.callbackQuery(/^rm:(yes|no):(\d+)$/, async (ctx) => {
    const tk = await db.ticket(Number(ctx.match[2]));
    const st = tk ? await getState(db, tk.id) : null;
    if (!tk || !st || tk.merchant_id !== ctx.from.id || st.stage !== "consent") return void (await ctx.answerCallbackQuery());
    const u = (await db.user(ctx.from.id))!;
    await ctx.answerCallbackQuery();
    if (ctx.match[1] === "no") {
      await db.setSetting(key(tk.id), JSON.stringify({ ...st, stage: "done" }));
      await db.event(tk.id, u.tg_id, "remote_declined");
      await ctx.editMessageText(L(u.lang, "እሺ፤ ችግር የለም። በዚሁ chat መነጋገራችንን እንቀጥላለን።", "OK, no problem. We'll keep going here in the chat."));
      await topicNote(ctx.api, db, tk, "🖥 ነጋዴው የርቀት እገዛን አልፈለገም — በchat ይቀጥሉ።");
      return;
    }
    await setState(db, { ...st, stage: "device" });
    await db.event(tk.id, u.tg_id, "remote_consent");
    await ctx.editMessageText(L(u.lang, "🙏 እናመሰግናለን። በምን ላይ ነው mposmaster የሚጠቀሙት?", "🙏 Thank you. What do you use mposmaster on?"), {
      reply_markup: new InlineKeyboard()
        .text(L(u.lang, "💻 ኮምፒውተር (Windows)", "💻 Computer (Windows)"), `rm:dev:${tk.id}:win`)
        .row()
        .text(L(u.lang, "📱 ታብሌት (Android)", "📱 Tablet (Android)"), `rm:dev:${tk.id}:android`)
        .row()
        .text("🍎 Mac", `rm:dev:${tk.id}:mac`),
    });
  });

  // merchant: device → instructions, then wait for the ID
  bot.callbackQuery(/^rm:dev:(\d+):(win|android|mac)$/, async (ctx) => {
    const tk = await db.ticket(Number(ctx.match[1]));
    const st = tk ? await getState(db, tk.id) : null;
    if (!tk || !st || tk.merchant_id !== ctx.from.id || !["device", "id"].includes(st.stage)) return void (await ctx.answerCallbackQuery());
    const u = (await db.user(ctx.from.id))!;
    await ctx.answerCallbackQuery();
    await setState(db, { ...st, stage: "id" });
    const s = await db.session(u.tg_id);
    await db.saveSession(u.tg_id, { ...s, step: "rm_id", rm: tk.id });
    await ctx.editMessageText(instructions(env, u.lang, ctx.match[2] as "win" | "android" | "mac"), {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    });
  });

  // staff: finished
  bot.callbackQuery(/^rm:done:(\d+)$/, async (ctx) => {
    const st = await staffOnly(ctx);
    const tk = await db.ticket(Number(ctx.match[1]));
    if (!st || !tk) return void (await ctx.answerCallbackQuery());
    const state = await getState(db, tk.id);
    await db.setSetting(key(tk.id), JSON.stringify({ ...(state ?? {}), ticket: tk.id, stage: "done" }));
    await db.event(tk.id, st.tg_id, "remote_done");
    await ctx.answerCallbackQuery({ text: "✅" });
    await ctx.editMessageText(`🖥 ${ticketNo(tk.id)} — ✅ የርቀት እገዛው ተጠናቋል።`).catch(() => undefined);
    const m = await db.user(tk.merchant_id);
    await ctx.api
      .sendMessage(tk.merchant_id, L(m?.lang ?? "am", "✅ የርቀት እገዛው ተጠናቋል። RustDesk-ን መዝጋት ይችላሉ። 🙏", "✅ Remote help is finished. You can close RustDesk now. 🙏"))
      .catch(() => undefined);
    await topicNote(ctx.api, db, tk, `🖥 ${esc(st.name)}፦ የርቀት እገዛው ተጠናቋል።`);
  });
}

/** Merchant typed while we wait for their RustDesk ID. Returns true when handled. */
export async function onRemoteMessage(ctx: Context, env: Env, db: Db, u: User, s: Session): Promise<boolean> {
  if (s.step !== "rm_id" || !s.rm) return false;
  const tk = await db.ticket(s.rm);
  const st = tk ? await getState(db, tk.id) : null;
  if (!tk || !st || st.stage !== "id") {
    await db.saveSession(u.tg_id, { ...s, step: undefined, rm: undefined });
    return false;
  }
  const raw = (ctx.message?.text ?? "").replace(/[\s-]/g, "");
  if (!/^\d{6,12}$/.test(raw)) {
    await ctx.reply(L(u.lang, "ID ቁጥሮች ብቻ ነው (ለምሳሌ 123 456 789)። እባክዎ በRustDesk ላይ የሚታየውን ቁጥር ይጻፉ።", "The ID is digits only (e.g. 123 456 789). Please type the number shown in RustDesk."));
    return true;
  }
  const pretty = raw.replace(/(\d{3})(?=\d)/g, "$1 ");
  await db.saveSession(u.tg_id, { ...s, step: undefined, rm: undefined });
  // the ID goes only to the staff member handling the ticket, and disappears after 10 minutes
  const dm = await ctx.api
    .sendMessage(
      st.staff,
      `🖥 <b>${ticketNo(tk.id)}</b> — RustDesk ID፦ <code>${pretty}</code>\n\nRustDesk ይክፈቱ → ID-ኡን ያስገቡ → <b>Connect</b>። ነጋዴው <b>Accept</b> ሲል ይገባሉ።\n\n⚠️ የmposmaster ጉዳዩን ብቻ ይንኩ፤ ሌሎች ፋይሎችን አይክፈቱ፤ password ወይም የባንክ መረጃ አይጠይቁ። ሲጨርሱ ነጋዴው እንዲዘጋው ይንገሩት።\n<i>ይህ መልእክት በ10 ደቂቃ ውስጥ ይጠፋል።</i>`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("✅ የርቀት እገዛ ተጠናቋል", `rm:done:${tk.id}`) },
    )
    .catch(() => null);
  if (ctx.message) await scheduleDelete(db, u.tg_id, ctx.message.message_id, ID_TTL);
  if (!dm) {
    await topicNote(ctx.api, db, tk, `⚠️ ${esc(st.staffName)}፦ የRustDesk ID ልልክልዎ አልቻልኩም — ቦቱን በግል ከፍተው /start ይበሉ፣ ከዚያ ነጋዴውን ID-ኡን እንደገና እንዲልክ ይጠይቁ።`);
    await ctx.reply(L(u.lang, "⚠️ ለሰራተኛችን ማድረስ አልቻልኩም፤ ትንሽ ቆይተው ID-ኡን እንደገና ይላኩ።", "⚠️ I couldn't reach our specialist; please send the ID again shortly."));
    await db.saveSession(u.tg_id, { ...s, step: "rm_id", rm: tk.id });
    return true;
  }
  await scheduleDelete(db, st.staff, dm.message_id, ID_TTL);
  await setState(db, { ...st, stage: "connected" });
  await db.event(tk.id, u.tg_id, "remote_id_sent", `to ${st.staffName}`);
  await ctx.reply(L(u.lang, `✅ ደርሷል። <b>${esc(st.staffName)}</b> አሁን ይገናኛል — ጥያቄው ስክሪንዎ ላይ ሲመጣ <b>Accept</b> ይጫኑ።`, `✅ Got it. <b>${esc(st.staffName)}</b> will connect now — press <b>Accept</b> when the request appears.`), {
    parse_mode: "HTML",
  });
  await topicNote(ctx.api, db, tk, `🖥 የRustDesk ID ለ${esc(st.staffName)} በግል ተልኳል (በgroup ውስጥ አይታይም)።`);
  return true;
}
