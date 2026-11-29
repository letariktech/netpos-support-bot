import { Api, Bot, Context, InlineKeyboard, InputFile } from "grammy";
import { scheduleDelete } from "./cleanup";
import type { Db } from "./db";
import type { Env, Lang, Session, Staff, Ticket, User } from "./types";
import { esc, ticketNo } from "./util";

/**
 * Remote help with RustDesk, for when a merchant can't describe the problem.
 *  1. Staff press 🖥 on the ticket (or /remote in its topic).
 *  2. The merchant is asked for consent; nothing happens without ✅.
 *  3. The merchant picks the device, gets the RustDesk file straight in the chat with short steps, then
 *     sends the RustDesk ID and one-time password.
 *  4. They go privately to the staff member handling the ticket only — never to the group —
 *     and both copies are deleted after 10 minutes.
 *  5. The merchant must press "Accept" in RustDesk, and can disconnect at any time.
 *  6. Staff press ✅ when done; every step is recorded in the ticket history.
 *
 * Server: RustDesk's free public servers by default. To use our own (e.g. on AletCloud), set
 * RUSTDESK_ID_SERVER (host or IP) and RUSTDESK_KEY (the server's public key) — the instructions adapt.
 */

const ID_TTL = 600; // seconds before the ID/password messages are deleted

/** RustDesk builds sent to merchants (all under Telegram's 50 MB bot upload limit) */
const RD_VERSION = "1.4.9";
const RD_FILES = {
  win: `rustdesk-${RD_VERSION}-x86_64.exe`,
  android: `rustdesk-${RD_VERSION}-aarch64-signed.apk`,
  android_old: `rustdesk-${RD_VERSION}-armv7-signed.apk`,
  mac: `rustdesk-${RD_VERSION}-aarch64.dmg`,
  mac_intel: `rustdesk-${RD_VERSION}-x86_64.dmg`,
} as const;
type RdFile = keyof typeof RD_FILES;
const rdUrl = (f: RdFile) => `https://github.com/rustdesk/rustdesk/releases/download/${RD_VERSION}/${RD_FILES[f]}`;

/**
 * Sends the RustDesk installer as a Telegram file: downloaded once from GitHub, then reused by file id.
 * With our own server, the Windows file is named rustdesk-host=<server>,key=<key>.exe — RustDesk reads its
 * server settings from that name, so the merchant has nothing to configure.
 */
async function sendInstaller(api: Api, env: Env, db: Db, chatId: number, f: RdFile, caption: string): Promise<boolean> {
  const name =
    f === "win" && env.RUSTDESK_ID_SERVER
      ? `rustdesk-host=${env.RUSTDESK_ID_SERVER}${env.RUSTDESK_KEY ? `,key=${env.RUSTDESK_KEY}` : ""}.exe`
      : RD_FILES[f];
  const cacheKey = `rd_file:${name}`;
  const cached = await db.setting(cacheKey);
  if (cached) {
    try {
      await api.sendDocument(chatId, cached, { caption, parse_mode: "HTML" });
      return true;
    } catch {
      /* stale file id: upload again */
    }
  }
  try {
    const r = await fetch(rdUrl(f));
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    // streamed from GitHub to Telegram, not held in memory (the Worker only pipes it through)
    const sent = await api.sendDocument(chatId, new InputFile(r.body ?? new Uint8Array(await r.arrayBuffer()), name), { caption, parse_mode: "HTML" });
    if (sent.document?.file_id) await db.setSetting(cacheKey, sent.document.file_id);
    return true;
  } catch (e) {
    console.log("rustdesk installer send failed", f, String(e));
    return false;
  }
}
const L = (lang: Lang, am: string, en: string) => (lang === "en" ? en : am);

interface RemoteState {
  ticket: number;
  staff: number;
  staffName: string;
  stage: "consent" | "device" | "id" | "connected" | "done";
  rdId?: string; // received ID while we wait for the password
  idMsg?: number;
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

/** What to do with the file we just sent, per device */
function instructions(env: Env, lang: Lang, device: "win" | "android" | "mac"): string {
  const end = L(
    lang,
    "\n\nከዚያ የሚታዩትን <b>ID</b> እና <b>Password</b> (One-time password) እዚሁ ይጻፉልኝ፤ ለምሳሌ፦ <code>123 456 789 ab12cd</code>። ሰራተኛችን ሲገናኝ ስክሪንዎ ላይ ጥያቄ ከመጣ <b>Accept</b> ይጫኑ። በፈለጉ ጊዜ መዝጋት ይችላሉ።",
    "\n\nThen type the <b>ID</b> and <b>Password</b> (one-time password) shown, e.g. <code>123 456 789 ab12cd</code>. If a request appears when our specialist connects, press <b>Accept</b>. You can end it at any time.",
  );
  if (device === "android")
    return (
      L(
        lang,
        "📱 <b>ታብሌት (Android)</b>\n1. ከላይ የተላከውን <b>.apk</b> ፋይል ይጫኑ → <b>Install</b>። “ካልታወቁ ምንጮች መጫን” ፈቃድ ከተጠየቁ ያብሩት (Settings → Install unknown apps)።\n2. RustDesk ይክፈቱ → ከታች <b>Share screen</b> → <b>Start service</b> → ስክሪኑን ለማጋራት <b>Start now / Allow</b> ይበሉ።\n3. ሰራተኛው ስክሪኑን እንዲነካ፦ <b>Input control</b> ሲጠየቁ Accessibility ውስጥ <b>RustDesk Input</b>-ን ያብሩ።\n4. <b>ID</b> እና <b>Password</b> በዚያው ገጽ ላይ ይታያሉ።",
        "📱 <b>Tablet (Android)</b>\n1. Tap the <b>.apk</b> file sent above → <b>Install</b>. If asked, allow installing from this source (Settings → Install unknown apps).\n2. Open RustDesk → <b>Share screen</b> tab → <b>Start service</b> → allow screen sharing (<b>Start now</b>).\n3. So our specialist can tap for you: when asked for <b>Input control</b>, turn on <b>RustDesk Input</b> in Accessibility.\n4. The <b>ID</b> and <b>Password</b> are shown on that page.",
      ) +
      serverSetup(env, lang, "android") +
      end
    );
  if (device === "mac")
    return (
      L(
        lang,
        "🍎 <b>Mac</b>\n1. ከላይ የተላከውን <b>.dmg</b> ፋይል ይክፈቱ → RustDesk-ን ወደ Applications ይጎትቱ → ይክፈቱት።\n2. ሲጠየቁ <b>Screen Recording</b> እና <b>Accessibility</b> ፈቃዶችን ይስጡት (System Settings → Privacy & Security)።\n3. በግራ በኩል <b>Your Desktop</b> ስር <b>ID</b> እና <b>Password</b> ይታያሉ።",
        "🍎 <b>Mac</b>\n1. Open the <b>.dmg</b> sent above → drag RustDesk to Applications → open it.\n2. Grant <b>Screen Recording</b> and <b>Accessibility</b> when asked (System Settings → Privacy & Security).\n3. The <b>ID</b> and <b>Password</b> are under <b>Your Desktop</b> on the left.",
      ) +
      serverSetup(env, lang, "mac") +
      end
    );
  return (
    L(
      lang,
      "💻 <b>ኮምፒውተር (Windows)</b>\n1. ከላይ የተላከውን <b>.exe</b> ፋይል አውርደው ይክፈቱ — መጫን (install) አያስፈልግም፣ በቀጥታ ይሰራል። Windows “Run anyway” ብሎ ከጠየቀ ይፍቀዱ።\n2. በግራ በኩል <b>Your Desktop</b> ስር <b>ID</b> እና <b>Password</b> ይታያሉ (password-ኡ ካልታየ 👁 ይጫኑ)።",
      "💻 <b>Computer (Windows)</b>\n1. Download and open the <b>.exe</b> sent above — no installation needed, it runs directly. If Windows asks, choose “Run anyway”.\n2. The <b>ID</b> and <b>Password</b> are under <b>Your Desktop</b> on the left (tap 👁 if the password is hidden).",
    ) +
    (env.RUSTDESK_ID_SERVER ? "" : serverSetup(env, lang, "win")) + // our own server is built into the Windows file name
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
    const device = ctx.match[2] as "win" | "android" | "mac";
    await ctx.editMessageText(L(u.lang, "⏳ RustDesk ፋይሉን እየላክሁልዎ ነው…", "⏳ Sending you the RustDesk file…"));
    const file: RdFile = device === "win" ? "win" : device === "android" ? "android" : "mac";
    const ok = await sendInstaller(ctx.api, env, db, u.tg_id, file, "📦 RustDesk");
    const alt =
      device === "android"
        ? new InlineKeyboard().text(L(u.lang, "📦 ካልተጫነ (የቆየ ታብሌት)", "📦 Didn't install (older tablet)"), `rm:alt:${tk.id}:android_old`)
        : device === "mac"
          ? new InlineKeyboard().text(L(u.lang, "📦 የቆየ (Intel) Mac ከሆነ", "📦 Older (Intel) Mac"), `rm:alt:${tk.id}:mac_intel`)
          : undefined;
    const fallback = ok ? "" : L(u.lang, `\n\n⚠️ ፋይሉን መላክ አልቻልኩም፤ ከዚህ ያውርዱ፦ https://rustdesk.com/download`, `\n\n⚠️ I couldn't send the file; download it here: https://rustdesk.com/download`);
    await ctx.editMessageText(instructions(env, u.lang, device) + fallback, {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: alt,
    });
  });

  // merchant: the other build (older Android tablet / Intel Mac)
  bot.callbackQuery(/^rm:alt:(\d+):(android_old|mac_intel)$/, async (ctx) => {
    const tk = await db.ticket(Number(ctx.match[1]));
    if (!tk || tk.merchant_id !== ctx.from.id) return void (await ctx.answerCallbackQuery());
    await ctx.answerCallbackQuery({ text: "⏳" });
    const ok = await sendInstaller(ctx.api, env, db, ctx.from.id, ctx.match[2] as RdFile, "📦 RustDesk");
    if (!ok) await ctx.reply("⚠️ https://rustdesk.com/download");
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
  // accept "ID password" in one message, or the ID first and the password next
  const text = (ctx.message?.text ?? "").trim();
  if (ctx.message) await scheduleDelete(db, u.tg_id, ctx.message.message_id, ID_TTL);
  let rdId = st.rdId;
  let password: string | undefined;
  const m = text.match(/^([\d\s-]{6,20}?)\s+(\S{4,})$/);
  if (!rdId) {
    const idOnly = text.replace(/[\s-]/g, "");
    if (m && /^\d{6,12}$/.test(m[1].replace(/[\s-]/g, ""))) {
      rdId = m[1].replace(/[\s-]/g, "");
      password = m[2];
    } else if (/^\d{6,12}$/.test(idOnly)) {
      rdId = idOnly;
    } else {
      await ctx.reply(L(u.lang, "ID ቁጥሮች ብቻ ነው (ለምሳሌ 123 456 789)። እባክዎ በRustDesk ላይ የሚታየውን ID እና Password ይጻፉ።", "The ID is digits only (e.g. 123 456 789). Please type the ID and Password shown in RustDesk."));
      return true;
    }
    if (!password) {
      await setState(db, { ...st, rdId });
      await ctx.reply(L(u.lang, "👍 ID ደርሷል። አሁን ከID በታች የሚታየውን <b>Password</b> ይጻፉ።", "👍 Got the ID. Now type the <b>Password</b> shown below it."), { parse_mode: "HTML" });
      return true;
    }
  } else {
    password = text.split(/\s+/).pop();
  }
  const raw = rdId;
  const pretty = raw.replace(/(\d{3})(?=\d)/g, "$1 ");
  await db.saveSession(u.tg_id, { ...s, step: undefined, rm: undefined });
  // the ID goes only to the staff member handling the ticket, and disappears after 10 minutes
  const dm = await ctx.api
    .sendMessage(
      st.staff,
      `🖥 <b>${ticketNo(tk.id)}</b> — RustDesk\nID፦ <code>${pretty}</code>\nPassword፦ <code>${esc(password ?? "")}</code>\n\nRustDesk ይክፈቱ → ID-ኡን ያስገቡ → <b>Connect</b> → password-ኡን ያስገቡ። ጥያቄ ከመጣ ነጋዴው <b>Accept</b> ይላል።\n\n⚠️ የmposmaster ጉዳዩን ብቻ ይንኩ፤ ሌሎች ፋይሎችን አይክፈቱ፤ password ወይም የባንክ መረጃ አይጠይቁ። ሲጨርሱ ነጋዴው እንዲዘጋው ይንገሩት።\n<i>ይህ መልእክት በ10 ደቂቃ ውስጥ ይጠፋል።</i>`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("✅ የርቀት እገዛ ተጠናቋል", `rm:done:${tk.id}`) },
    )
    .catch(() => null);
  if (!dm) {
    await topicNote(ctx.api, db, tk, `⚠️ ${esc(st.staffName)}፦ የRustDesk ID ልልክልዎ አልቻልኩም — ቦቱን በግል ከፍተው /start ይበሉ፣ ከዚያ ነጋዴውን ID-ኡን እንደገና እንዲልክ ይጠይቁ።`);
    await setState(db, { ...st, rdId: undefined });
    await ctx.reply(L(u.lang, "⚠️ ለሰራተኛችን ማድረስ አልቻልኩም፤ ትንሽ ቆይተው ID እና Password-ኡን እንደገና ይላኩ።", "⚠️ I couldn't reach our specialist; please send the ID and password again shortly."));
    await db.saveSession(u.tg_id, { ...s, step: "rm_id", rm: tk.id });
    return true;
  }
  await scheduleDelete(db, st.staff, dm.message_id, ID_TTL);
  await setState(db, { ...st, stage: "connected", rdId: undefined });
  await db.event(tk.id, u.tg_id, "remote_id_sent", `to ${st.staffName}`);
  await ctx.reply(L(u.lang, `✅ ደርሷል። <b>${esc(st.staffName)}</b> አሁን ይገናኛል — ጥያቄው ስክሪንዎ ላይ ሲመጣ <b>Accept</b> ይጫኑ።`, `✅ Got it. <b>${esc(st.staffName)}</b> will connect now — press <b>Accept</b> when the request appears.`), {
    parse_mode: "HTML",
  });
  await topicNote(ctx.api, db, tk, `🖥 የRustDesk ID እና password ለ${esc(st.staffName)} በግል ተልከዋል (በgroup ውስጥ አይታዩም)።`);
  return true;
}
