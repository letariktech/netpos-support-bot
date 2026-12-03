import { writeFileSync } from "node:fs";
import { makeBot } from "../src/index";
import { runScheduled } from "../src/cron";
import { makeD1 } from "./d1shim";
import { ensureSchema, resetSchemaFlag } from "../src/schema";
import { readFileSync } from "node:fs";
const ensureSchemaFresh = async (e: any) => { resetSchemaFlag(); await ensureSchema(e); };

const ADMIN = 1, STAFF = 2, MERCHANT = 10, GROUP = -100500;
let siteUp = true;
const D1 = makeD1();
const env: any = { DB: D1, BOT_TOKEN: "TEST", WEBHOOK_SECRET: "s", ADMIN_IDS: String(ADMIN), SUPPORT_PHONE: "+251", SUPPORT_EMAIL: "x@y", WEBSITE_URL: "https://mposmaster.com" };

const calls: { m: string; p: any }[] = [];
const allCalls: { m: string; p: any }[] = [];
let mid = 1000, topic = 50;
function fake(method: string, p: any): any {
  calls.push({ m: method, p });
  allCalls.push({ m: method, p });
  switch (method) {
    case "createForumTopic": return { message_thread_id: ++topic, name: p.name, icon_color: p.icon_color };
    case "sendMessage": return { message_id: ++mid, date: 0, chat: { id: p.chat_id, type: "private" }, text: p.text };
    case "copyMessage": return { message_id: ++mid };
    case "getMe": return { id: 999, is_bot: true, first_name: "NetPOS", username: "netpos_suport_bot" };
    case "createChatInviteLink": return { invite_link: "https://t.me/+groupInvite", name: p.name, creator: { id: 999 }, creates_join_request: false, is_primary: false, is_revoked: false };
    case "sendDocument": return { message_id: ++mid, date: 0, chat: { id: p.chat_id, type: "private" }, document: { file_id: "DOC1", file_unique_id: "d" } };
    default: return true;
  }
}
function wire(bot: any) {
  bot.botInfo = { id: 999, is_bot: true, first_name: "NetPOS Support", username: "netpos_support_bot", can_join_groups: true, can_read_all_group_messages: true, supports_inline_queries: false, can_connect_to_business: false, has_main_web_app: false };
  bot.api.config.use(async (_prev: any, method: string, payload: any) => ({ ok: true, result: fake(method, payload) }));
}
const bot: any = makeBot(env); wire(bot);
let uid = 1;
const user = (id: number, name: string) => ({ id, is_bot: false, first_name: name, username: name.toLowerCase() });
const priv = (id: number, name: string, extra: any) => ({ update_id: uid++, message: { message_id: uid + 5000, date: 0, chat: { id, type: "private", first_name: name }, from: user(id, name), ...extra } });
const cmd = (id: number, name: string, c: string) => priv(id, name, { text: c, entities: [{ type: "bot_command", offset: 0, length: c.split(" ")[0].length }] });
const cb = (id: number, name: string, data: string, chat: any = { id, type: "private" }) => ({ update_id: uid++, callback_query: { id: String(uid), from: user(id, name), chat_instance: "x", data, message: { message_id: 1, date: 0, chat, text: "x" } } });
const grp = (from: number, name: string, extra: any) => ({ update_id: uid++, message: { message_id: uid + 7000, date: 0, chat: { id: GROUP, type: "supergroup", title: "Staff", is_forum: true }, from: user(from, name), ...extra } });
const send = (u: any) => bot.handleUpdate(u);
const last = (m: string) => [...calls].reverse().find((c) => c.m === m);
const check = (cond: any, msg: string) => { console.log((cond ? "PASS " : "FAIL ") + msg); if (!cond) process.exitCode = 1; };

await send(cmd(ADMIN, "Admin", "/staff"));
check(/ሰራተኛ ነዎት/.test(last("sendMessage")!.p.text), "env admin auto-registered");
await send(grp(ADMIN, "Admin", { text: "/setup", entities: [{ type: "bot_command", offset: 0, length: 6 }] }));
check(D1.raw.prepare("SELECT value FROM settings WHERE key='staff_group_id'").get()?.value === String(GROUP), "/setup stores group id");

await send(cmd(STAFF, "Abebe", "/staff"));
await send(cb(STAFF, "Abebe", "s:req:L1"));
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === ADMIN && /ምዝገባ ጥያቄ/.test(c.p.text)), "staff request sent to admin");
await send(cb(ADMIN, "Admin", "s:ok:2"));
check((D1.raw.prepare("SELECT status FROM staff WHERE tg_id=2").get() as any).status === "active", "staff approved");

// merchant ticket flow
await send(cmd(MERCHANT, "Sara", "/start"));
await send(cb(MERCHANT, "Sara", "lang:am"));
await send(cb(MERCHANT, "Sara", "role:merchant"));
await send(cb(MERCHANT, "Sara", "m:ticket"));
await send(cb(MERCHANT, "Sara", "tk:cat:EIMS"));
await send(priv(MERCHANT, "Sara", { text: "12345" }));
check(/10 አሃዝ/.test(last("sendMessage")!.p.text), "bad TIN rejected");
await send(priv(MERCHANT, "Sara", { text: "0109313768" }));
await send(priv(MERCHANT, "Sara", { text: "Bole <Branch>" }));
await send(cb(MERCHANT, "Sara", "tk:p:P1"));
await send(priv(MERCHANT, "Sara", { text: "IRN አልመጣም" }));
await send(priv(MERCHANT, "Sara", { photo: [{ file_id: "f", file_unique_id: "u", width: 1, height: 1 }], caption: "screenshot" }));
calls.length = 0;
await send(cb(MERCHANT, "Sara", "tk:send"));
const topicCall = last("createForumTopic");
check(topicCall && /NP-1001 · P1 · Receipt \/ EIMS \/ Tax · Bole <Branch>/.test(topicCall.p.name), "topic created: " + topicCall?.p.name);
check(calls.filter((c) => c.m === "copyMessage" && c.p.chat_id === GROUP).length === 2, "both merchant messages copied into topic");
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && /&lt;Branch&gt;/.test(c.p.text)), "summary HTML-escaped");
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === MERCHANT && /NP-1001/.test(c.p.text)), "merchant gets ticket number");
const tk = D1.raw.prepare("SELECT * FROM tickets WHERE id=1001").get() as any;
check(tk.priority === "P1" && tk.queue === "L1" && tk.topic_id === topic, "ticket row ok");

// staff replies in topic
calls.length = 0;
await send(grp(STAFF, "Abebe", { text: "እባክዎ app-ኡን እንደገና ያስጀምሩ", message_thread_id: tk.topic_id, is_topic_message: true }));
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === MERCHANT && /NetPOS ሰፖርት/.test(c.p.text)), "staff reply relayed to merchant");
const t2 = D1.raw.prepare("SELECT * FROM tickets WHERE id=1001").get() as any;
check(t2.status === "taken" && t2.assignee_id === STAFF && t2.first_response_at, "first reply auto-takes ticket");

// internal note not relayed
calls.length = 0;
await send(grp(STAFF, "Abebe", { text: "// internal", message_thread_id: tk.topic_id, is_topic_message: true }));
check(!calls.some((c) => c.p.chat_id === MERCHANT), "// note not relayed");

// non-staff member in topic
calls.length = 0;
await send(grp(77, "Random", { text: "hi", message_thread_id: tk.topic_id, is_topic_message: true }));
check(!calls.some((c) => c.p.chat_id === MERCHANT) && /አልተላከም/.test(last("sendMessage")!.p.text), "non-staff message blocked");

// merchant follow-up relayed
calls.length = 0;
await send(priv(MERCHANT, "Sara", { text: "አሁን ሰራ" }));
check(calls.some((c) => c.m === "copyMessage" && c.p.chat_id === GROUP && c.p.message_thread_id === tk.topic_id), "merchant follow-up copied to topic");

// waiting + auto close
await send(cb(STAFF, "Abebe", "t:wait:1001", { id: GROUP, type: "supergroup" }));
D1.raw.exec("UPDATE tickets SET waiting_since = datetime('now','-49 hours') WHERE id=1001");
calls.length = 0;
const cronBot: any = null; void cronBot;
// run cron with intercepted API: patch global fetch for grammy Api used in cron
import("grammy");
const { Api } = await import("grammy");
const cronApi: any = new Api("TEST");
cronApi.config.use(async (_p: any, method: string, payload: any) => ({ ok: true, result: fake(method, payload) }));
await runScheduled(env, cronApi);
check((D1.raw.prepare("SELECT status FROM tickets WHERE id=1001").get() as any).status === "closed", "auto-closed after 48h waiting");
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === MERCHANT && /48/.test(c.p.text)), "merchant told about auto-close");

// reopen within 3 days
calls.length = 0;
await send(priv(MERCHANT, "Sara", { text: "ችግሩ ተመልሷል" }));
check((D1.raw.prepare("SELECT status FROM tickets WHERE id=1001").get() as any).status !== "closed", "reopened on merchant message");

await send(cb(STAFF, "Abebe", "t:esc:1001", { id: GROUP, type: "supergroup" }));
await send(cb(STAFF, "Abebe", "t:to:1001:L2_EIMS", { id: GROUP, type: "supergroup" }));
check((D1.raw.prepare("SELECT queue FROM tickets WHERE id=1001").get() as any).queue === "L2_EIMS", "escalated to L2_EIMS");
// close + rating
await send(cb(STAFF, "Abebe", "t:close:1001", { id: GROUP, type: "supergroup" }));
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === MERCHANT && JSON.parse(JSON.stringify(c.p.reply_markup ?? {})).inline_keyboard?.length === 5), "rating buttons sent");
calls.length = 0;
await send(cb(MERCHANT, "Sara", "r:1001:2"));
check((D1.raw.prepare("SELECT rating FROM tickets WHERE id=1001").get() as any).rating === 2, "rating saved");
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === ADMIN && /ዝቅተኛ/.test(c.p.text)), "low rating alerts admin/lead");

// SLA alert on an old unanswered ticket
D1.raw.exec("INSERT INTO tickets (merchant_id, category, priority, queue, topic_id, created_at) VALUES (10,'HW','P3','L1',999, datetime('now','-7 days'))");
calls.length = 0;
await runScheduled(env, cronApi);
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === ADMIN && /SLA/.test(c.p.text)), "SLA alert sent (no leads → admins)");
await runScheduled(env, cronApi);
check((D1.raw.prepare("SELECT sla_alert_level FROM tickets WHERE id=1002").get() as any).sla_alert_level === 2, "second-level SLA alert");

// lead flow
calls.length = 0;
await send(cmd(20, "Kebede", "/start"));
await send(cb(20, "Kebede", "lang:en"));
await send(cb(20, "Kebede", "role:lead"));
await send(cb(20, "Kebede", "ob:notin"));
await send(priv(20, "Kebede", { text: "Kebede Cafe" }));
await send(priv(20, "Kebede", { contact: { phone_number: "+251911000000", first_name: "Kebede", user_id: 20 } }));
await send(cb(20, "Kebede", "lead:sec:HOSP"));
check(calls.some((c) => c.m === "createForumTopic" && /Lead/.test(c.p.name)), "lead creates sales topic");
check((D1.raw.prepare("SELECT phone FROM users WHERE tg_id=20").get() as any).phone === "+251911000000", "lead phone stored");

// ---------- onboarding (Stage 2) with a mocked eTrade ----------
let etradeMode: "ok" | "down" = "ok";
const fetchLog: string[] = [];
(globalThis as any).fetch = async (url: string) => {
  fetchLog.push(String(url));
  if (String(url).includes("raw.githubusercontent.com") || String(url).includes("github.com/rustdesk")) return new Response(new Uint8Array([1, 2, 3]));
  if (etradeMode === "down") throw new Error("connect timeout");
  if (String(url).includes("GetRegistrationInfoByTin/0099887766")) {
    return new Response(JSON.stringify({
      Tin: "0099887766", BusinessName: "ጣዕም ካፌና ሬስቶራንት", ManagerName: "Almaz T", MobilePhone: "0911223344",
      Photo: "x".repeat(400),
      Businesses: [{ LicenceNumber: "AA/14/1/5555", Region: "አዲስ አበባ", SubCity: "ቦሌ", SubGroups: [{ Code: "64113", Description: "Restaurant" }] }],
    }));
  }
  return new Response("", { status: 404 });
};
const OB = 30;
calls.length = 0;
await send(cmd(OB, "Almaz", "/start"));
await send(cb(OB, "Almaz", "lang:am"));
await send(cb(OB, "Almaz", "role:lead"));
await send(priv(OB, "Almaz", { text: "0099887766" }));
const found = last("editMessageText");
check(found && /ጣዕም ካፌና ሬስቶራንት/.test(found.p.text) && /64113/.test(found.p.text), "eTrade data shown for confirmation");
const cached = D1.raw.prepare("SELECT data FROM etrade_cache WHERE tin='0099887766'").get() as any;
check(cached && !/xxxx/.test(cached.data), "eTrade cached without photo");
await send(cb(OB, "Almaz", "ob:yes"));
check(last("sendMessage")!.p.reply_markup?.keyboard?.[0]?.[0]?.request_contact, "asks to share Telegram phone");
await send(priv(OB, "Almaz", { text: "0911223344" }));
check(/ቁልፍ/.test(last("sendMessage")!.p.text), "typed phone not accepted, must use button");
calls.length = 0;
await send(priv(OB, "Almaz", { contact: { phone_number: "251911223344", first_name: "Almaz", user_id: OB } }));
check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === OB && /ተረጋግጧል/.test(c.p.text)), "phone matched → verified");
const obTopic = calls.find((c) => c.m === "createForumTopic");
check(obTopic && /Registration · ጣዕም/.test(obTopic.p.name), "registration topic: " + obTopic?.p.name);
const obTk = D1.raw.prepare("SELECT * FROM tickets WHERE kind='onboard' AND merchant_id=?").get(OB) as any;
check(obTk && obTk.queue === "L2_ONBOARD" && /✅ ተረጋግጧል/.test(obTk.note) && /ሬስቶራንት/.test(obTk.note), "onboard ticket → L2 registration, verified, sector");
check(!calls.some((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && /<pre>/.test(c.p.text)), "no raw eTrade JSON in the ticket topic");
check(calls.some((c) => c.m === "sendDocument" && c.p.chat_id === OB), "restaurant template sent");
check((D1.raw.prepare("SELECT verified, kind, tin FROM users WHERE tg_id=?").get(OB) as any).verified === 1, "user marked verified merchant");

// second account, same TIN, different phone → manual check
const OB2 = 31;
await send(cmd(OB2, "Imposter", "/start"));
await send(cb(OB2, "Imposter", "lang:am"));
await send(cb(OB2, "Imposter", "role:lead"));
await send(priv(OB2, "Imposter", { text: "0099887766" }));
await send(cb(OB2, "Imposter", "ob:yes"));
calls.length = 0;
await send(priv(OB2, "Imposter", { contact: { phone_number: "+251922000000", first_name: "I", user_id: OB2 } }));
const t2b = D1.raw.prepare("SELECT * FROM tickets WHERE kind='onboard' AND merchant_id=?").get(OB2) as any;
check(t2b && /በእጅ ያረጋግጡ/.test(t2b.note) && /በሌላ Telegram/.test(t2b.note), "mismatch + duplicate TIN flagged for manual check");
check((D1.raw.prepare("SELECT verified FROM users WHERE tg_id=?").get(OB2) as any).verified === 0, "not verified");

// eTrade answering with its own server error → treated as unavailable, not "not found"
(globalThis as any).fetch = ((orig) => async (url: string) =>
  String(url).includes("GetRegistrationInfoByTin/0055555555")
    ? new Response(JSON.stringify({ message: "Cannot open database", isError: true, data: null }))
    : orig(url))((globalThis as any).fetch);
await send(cmd(33, "Sami", "/start"));
await send(cb(33, "Sami", "lang:am"));
await send(cb(33, "Sami", "role:lead"));
calls.length = 0;
await send(priv(33, "Sami", { text: "0055555555" }));
check(calls.some((c) => /eTrade አሁን ምላሽ/.test(c.p.text ?? "")) && !calls.some((c) => /አልተገኘም/.test(c.p.text ?? "")), "eTrade server error → manual path, not 'TIN not found'");

// eTrade down → manual details, sector picked from list
etradeMode = "down";
const OB3 = 32;
await send(cmd(OB3, "Hana", "/start"));
await send(cb(OB3, "Hana", "lang:am"));
await send(cb(OB3, "Hana", "role:lead"));
await send(priv(OB3, "Hana", { text: "0011223344" }));
check(calls.some((c) => /eTrade አሁን ምላሽ/.test(c.p.text ?? "")), "eTrade down message");
await send(priv(OB3, "Hana", { text: "Hana Boutique" }));
await send(priv(OB3, "Hana", { contact: { phone_number: "+251933000000", first_name: "H", user_id: OB3 } }));
check(last("sendMessage")!.p.reply_markup?.inline_keyboard?.flat().some((b: any) => b.callback_data === "ob:fam:4"), "sector list offered");
calls.length = 0;
await send(cb(OB3, "Hana", "ob:fam:4"));
const t3 = D1.raw.prepare("SELECT * FROM tickets WHERE kind='onboard' AND merchant_id=?").get(OB3) as any;
check(t3 && t3.branch === "Hana Boutique" && /eTrade አልመለሰም/.test(t3.note), "manual onboarding ticket created");
check(calls.some((c) => c.m === "sendDocument" && c.p.chat_id === OB3), "fashion template sent");
check(Object.keys((await import("../src/sectors")).TEMPLATE_FILE).length === 22, "a template for every sector family");

// ---------- quick fixes (Stage 3) ----------
{
  const F = 40;
  await send(cmd(F, "Kidist", "/start"));
  await send(cb(F, "Kidist", "lang:am"));
  await send(cb(F, "Kidist", "role:merchant"));
  await send(cb(F, "Kidist", "m:faq"));
  check(last("editMessageText")!.p.reply_markup.inline_keyboard.flat().some((b: any) => b.callback_data === "faq:t:item"), "quick fix topics shown");
  await send(cb(F, "Kidist", "faq:t:item"));
  check(last("editMessageText")!.p.reply_markup.inline_keyboard.flat().some((b: any) => b.callback_data === "faq:a:imp"), "articles of a topic listed");
  await send(cb(F, "Kidist", "faq:t:cert"));
  check(/በቅርቡ/.test(last("editMessageText")!.p.text), "topic without ready articles says coming soon");
  await send(cb(F, "Kidist", "faq:a:imp"));
  check(/ደረጃ 1 ከ5/.test(last("editMessageText")!.p.text), "step 1 of 5 shown");
  await send(cb(F, "Kidist", "faq:s:imp:2"));
  check(/CSV UTF-8/.test(last("editMessageText")!.p.text), "next step shown");
  await send(cb(F, "Kidist", "faq:ok:imp:2"));
  check(/ደስ ብሎናል/.test(last("editMessageText")!.p.text), "solved → glad");
  // not solved → ticket wizard pre-filled, routed to L2 EIMS
  await send(cb(F, "Kidist", "faq:a:vat"));
  await send(cb(F, "Kidist", "faq:no:vat:3"));
  await send(priv(F, "Kidist", { text: "0012300000" }));
  await send(priv(F, "Kidist", { text: "Piassa" }));
  await send(cb(F, "Kidist", "tk:p:P2"));
  await send(priv(F, "Kidist", { text: "ያለፉ ደረሰኞች በ15% ተቆርጠዋል" }));
  calls.length = 0;
  await send(cb(F, "Kidist", "tk:send"));
  const ft = D1.raw.prepare("SELECT * FROM tickets WHERE merchant_id=? ORDER BY id DESC").get(F) as any;
  check(ft && ft.queue === "L2_EIMS" && ft.category === "EIMS" && /ፈጣን መፍትሄ ተሞክሯል.*ደረጃ 3\/3/.test(ft.note ?? ""), "not solved → ticket with the fix tried, queue L2 EIMS");
  check(calls.some((c) => c.m === "createForumTopic"), "ticket topic opened");
  // not listed
  await send(cb(F, "Kidist", "faq:other:prn"));
  const ev = D1.raw.prepare("SELECT article, outcome, COUNT(*) n FROM faq_events WHERE tg_id=? GROUP BY article, outcome").all(F) as any[];
  const has = (a: string, o: string) => ev.some((e) => e.article === a && e.outcome === o);
  check(has("imp", "opened") && has("imp", "solved") && has("vat", "not_solved") && has("topic:prn", "not_listed"), "quick fix outcomes counted");
  // templates on demand
  await send(cb(F, "Kidist", "faq:a:imp"));
  check(last("editMessageText")!.p.reply_markup.inline_keyboard.flat().some((b: any) => b.callback_data === "tpl:me"), "import fix offers the template button");
  calls.length = 0;
  await send(cb(F, "Kidist", "tpl:me"));
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === F && c.p.reply_markup?.inline_keyboard?.flat().some((b: any) => b.callback_data === "tpl:f:9")), "unknown sector → merchant picks it");
  calls.length = 0;
  await send(cb(F, "Kidist", "tpl:f:9"));
  check(calls.some((c) => c.m === "sendDocument" && c.p.chat_id === F), "picked sector template sent");
  check((D1.raw.prepare("SELECT family FROM users WHERE tg_id=?").get(F) as any).family === 9, "sector remembered");
  calls.length = 0;
  await send(cb(F, "Kidist", "tpl:me"));
  check(calls.some((c) => c.m === "sendDocument" && c.p.chat_id === F) && !calls.some((c) => c.p.reply_markup?.inline_keyboard?.flat().some((b: any) => String(b.callback_data).startsWith("tpl:f:"))), "known sector → sent at once");
  // staff, inside the ticket topic
  const ftk = D1.raw.prepare("SELECT * FROM tickets WHERE merchant_id=? AND topic_id IS NOT NULL ORDER BY id DESC").get(F) as any;
  calls.length = 0;
  await send(grp(STAFF, "Abebe", { text: "/template", entities: [{ type: "bot_command", offset: 0, length: 9 }], message_thread_id: ftk.topic_id, is_topic_message: true }));
  const pick = calls.find((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && /template/.test(c.p.text));
  check(pick && pick.p.message_thread_id === ftk.topic_id && /ሬስቶራንት/.test(pick.p.text), "/template in topic shows sectors (and the known one)");
  calls.length = 0;
  await send({ update_id: uid++, callback_query: { id: "cq" + uid, from: user(STAFF, "Abebe"), chat_instance: "x", data: `tpl:s:${ftk.id}:10`, message: { message_id: 999, date: 0, chat: { id: GROUP, type: "supergroup", title: "Staff", is_forum: true }, message_thread_id: ftk.topic_id } } });
  check(calls.some((c) => c.m === "sendDocument" && c.p.chat_id === F), "staff-picked template sent to the merchant");
  check(calls.some((c) => c.m === "editMessageText" && /ተልኳል/.test(c.p.text)), "topic confirms it was sent");
  await send(grp(77, "Random", { text: "/template", entities: [{ type: "bot_command", offset: 0, length: 9 }], message_thread_id: ftk.topic_id, is_topic_message: true }));
  await send(cmd(ADMIN, "Admin", "/faqstats"));
  check(/ዕቃዎችን በአንድ ጊዜ/.test(last("sendMessage")!.p.text), "/faqstats for leads/admins");
}

// ---------- Admin Mini App ----------
{
  const { handleWebApp, verifyInitData } = await import("../src/webapp");
  const { createHmac } = await import("node:crypto");
  const sign = (id: number, ageSec = 0) => {
    const fields: Record<string, string> = { auth_date: String(Math.floor(Date.now() / 1000) - ageSec), query_id: "q1", user: JSON.stringify({ id, first_name: "X" }) };
    const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
    const secret = createHmac("sha256", "WebAppData").update(env.BOT_TOKEN).digest();
    const hash = createHmac("sha256", secret).update(check).digest("hex");
    return new URLSearchParams({ ...fields, hash }).toString();
  };
  check((await verifyInitData(sign(ADMIN), env.BOT_TOKEN)) === ADMIN, "initData: valid signature accepted");
  check((await verifyInitData(sign(ADMIN).replace("q1", "q2"), env.BOT_TOKEN)) === null, "initData: tampered rejected");
  check((await verifyInitData(sign(ADMIN, 200000), env.BOT_TOKEN)) === null, "initData: too old rejected");
  const call = async (path: string, as: number | null, body?: unknown) => {
    const r = await handleWebApp(
      new Request("https://bot.example/" + path, { method: body ? "POST" : "GET", headers: as ? { "X-Init-Data": sign(as) } : {}, body: body ? JSON.stringify(body) : undefined }),
      env,
      cronApi,
    );
    return { status: r!.status, data: r!.headers.get("content-type")?.includes("json") ? await r!.json() : await r!.text() };
  };
  const page = await call("app", null);
  check(page.status === 200 && /NetPOS Admin/.test(page.data as string), "/app serves the Mini App page");
  writeFileSync(new URL("./.app_script.js", import.meta.url), ((page.data as string).match(/<script>([\s\S]*)<\/script>/) ?? [])[1] ?? "");
  check((await call("api/me", null)).status === 401, "API without Telegram sign-in → 401");
  check((await call("api/me", MERCHANT)).status === 403, "API for a merchant → 403");
  const meR = await call("api/me", ADMIN);
  check(meR.status === 200 && (meR.data as any).role === "ADMIN", "API for the admin → ok");
  const dsh = (await call("api/dashboard", ADMIN)).data as any;
  check(typeof dsh.week_created === "number" && Array.isArray(dsh.byQueue), "dashboard numbers");
  const list = (await call("api/tickets?status=all", ADMIN)).data as any;
  check(list.tickets.length > 3, "ticket list");
  const openT = (D1.raw.prepare("SELECT * FROM tickets WHERE status != 'closed' AND topic_id IS NOT NULL ORDER BY id DESC").get() as any);
  calls.length = 0;
  const esc1 = (await call(`api/ticket/${openT.id}`, ADMIN, { action: "escalate", role: "L2_HW" })).data as any;
  check(esc1.ticket.queue === "L2_HW" && calls.some((c) => c.m === "sendMessage" && c.p.message_thread_id === openT.topic_id), "escalate from the app pings the team in the topic");
  check(esc1.events.some((e: any) => e.event === "escalated"), "ticket history returned");
  calls.length = 0;
  const cl = (await call(`api/ticket/${openT.id}`, ADMIN, { action: "close" })).data as any;
  check(cl.ticket.status === "closed" && calls.some((c) => c.m === "sendMessage" && c.p.chat_id === openT.merchant_id), "close from the app notifies the merchant");
  // staff management
  D1.raw.exec("INSERT INTO staff (tg_id, name, role, status) VALUES (501, 'Hana', 'L1', 'pending'), (502, 'Lead2', 'LEAD', 'active'), (503, 'Lead3', 'LEAD', 'pending')");
  const st = (await call("api/staff", ADMIN)).data as any;
  check(st.staff.some((x: any) => x.tg_id === 501 && x.status === "pending"), "staff list includes pending requests");
  calls.length = 0;
  await call("api/staff/501", ADMIN, { action: "approve" });
  check((D1.raw.prepare("SELECT status FROM staff WHERE tg_id=501").get() as any).status === "active" && calls.some((c) => c.p.chat_id === 501), "approve from the app + staff member told");
  const leadTry = await call("api/staff/503", 502, { action: "approve" });
  check(leadTry.status === 403, "a team lead can't approve another lead");
  const leadOk = await call("api/staff/501", 502, { action: "role", role: "L2_EIMS" });
  check(leadOk.status === 200 && (D1.raw.prepare("SELECT role FROM staff WHERE tg_id=501").get() as any).role === "L2_EIMS", "a team lead can change an L1/L2 role");
  check((await call("api/staff/501", 502, { action: "role", role: "ADMIN" })).status === 403, "a team lead can't make admins");
  await call("api/oncall", ADMIN, { week: "this", tg_id: 501 });
  // invite links
  const inv = (await call("api/invites", ADMIN, { name: "Selam", role: "L2_HW" })).data as any;
  check(/^https:\/\/t\.me\/netpos_suport_bot\?start=inv_[A-Za-z0-9_-]{8,}$/.test(inv.link), "invite link created");
  check((await call("api/invites", 502, { name: "X", role: "LEAD" })).status === 403, "a team lead can't invite leads");
  check(((await call("api/invites", ADMIN)).data as any).invites.some((i: any) => i.code === inv.code), "open invites listed");
  calls.length = 0;
  await send(cmd(601, "Selam G", "/start inv_" + inv.code));
  const sel = D1.raw.prepare("SELECT role, status, name FROM staff WHERE tg_id=601").get() as any;
  check(sel && sel.role === "L2_HW" && sel.status === "active" && sel.name === "Selam", "invite opened → active staff with that role");
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === 601 && /እንኳን ደህና መጡ/.test(c.p.text) && c.p.reply_markup?.inline_keyboard?.[0]?.[0]?.url), "welcome with a group link");
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === ADMIN && /Selam/.test(c.p.text)), "inviter told");
  calls.length = 0;
  await send(cmd(602, "Other", "/start inv_" + inv.code));
  check(!D1.raw.prepare("SELECT 1 FROM staff WHERE tg_id=602").get() && /አይሰራም/.test(last("sendMessage")!.p.text), "used invite can't be reused");
  const inv2 = (await call("api/invites", ADMIN, { name: "Tomas", role: "L1" })).data as any;
  await call("api/invites/" + inv2.code, ADMIN, { action: "revoke" });
  await send(cmd(603, "Tomas", "/start inv_" + inv2.code));
  check(!D1.raw.prepare("SELECT 1 FROM staff WHERE tg_id=603").get(), "revoked invite doesn't work");
  await send(cmd(604, "Plain", "/start"));
  check(/ቋንቋ|Language/i.test(last("sendMessage")!.p.text), "normal /start unaffected");
  check(((await call("api/staff", ADMIN)).data as any).oncall.current === 501, "on-call set from the app");
  const liveT = D1.raw.prepare("SELECT * FROM tickets WHERE kind='onboard' ORDER BY id LIMIT 1").get() as any;
  const gl1 = (await call(`api/ticket/${liveT.id}`, ADMIN, { action: "golive" })).data as any;
  check(gl1.hypercare?.id, "🚀 from the app starts hypercare (even on a closed ticket)");
  const hl = (await call("api/hypercare", ADMIN)).data as any;
  check(hl.items.some((h: any) => h.id === gl1.hypercare.id && h.day === 0 && h.status === "active"), "hypercare list in the app");
  await call(`api/hypercare/${gl1.hypercare.id}`, ADMIN, { action: "cancel" });
  check((D1.raw.prepare("SELECT status FROM hypercare WHERE id=?").get(gl1.hypercare.id) as any).status === "cancelled", "hypercare cancelled from the app");
}

// ---------- tidy chats ----------
{
  const G = 45;
  const cbm = (data: string, msgId: number) => ({ update_id: uid++, callback_query: { id: String(uid), from: user(G, "Meron"), chat_instance: "x", data, message: { message_id: msgId, date: 0, chat: { id: G, type: "private" }, text: "x" } } });
  const deleted = () => allCalls.filter((c) => c.m === "deleteMessages" && c.p.chat_id === G).flatMap((c) => c.p.message_ids).concat(allCalls.filter((c) => c.m === "deleteMessage" && c.p.chat_id === G).map((c) => c.p.message_id));
  const start1 = cmd(G, "Meron", "/start");
  await send(start1);
  await send(cbm("lang:am", 300));
  await send(cbm("role:merchant", 300));
  check(deleted().includes(start1.message.message_id), "/start command removed from the chat");
  await send(cbm("m:ticket", 300));
  await send(cbm("tk:cat:HW", 300));
  const tinMsg = priv(G, "Meron", { text: "0011112222" }); await send(tinMsg);
  const brMsg = priv(G, "Meron", { text: "Merkato" }); await send(brMsg);
  const prioPrompt = last("sendMessage")!;
  await send(cbm("tk:p:P3", 900));
  const descMsg = priv(G, "Meron", { text: "ፕሪንተሩ አያትምም" }); await send(descMsg);
  await send(cbm("tk:send", 901));
  const del = deleted();
  check(del.includes(tinMsg.message.message_id) && del.includes(brMsg.message.message_id), "typed TIN and branch removed after the ticket is sent");
  check(del.includes(300) && del.includes(900), "wizard questions removed");
  check(!del.includes(descMsg.message.message_id), "the problem description stays");
  check(/NP-/.test(last("sendMessage")!.p.text), "ticket confirmation stays (sent after cleanup)");
  void prioPrompt;
  check(allCalls.some((c) => c.m === "deleteMessages" && c.p.chat_id === 30 && c.p.message_ids.length >= 4), "registration: questions, typed answers and the eTrade card removed at the end");
  check(allCalls.some((c) => c.m === "sendMessage" && c.p.chat_id === 30 && /ጣዕም ካፌና ሬስቶራንት/.test(c.p.text) && /NP-/.test(c.p.text)), "registration result keeps the business name and ticket number");
  // only one menu
  const before = deleted().length;
  await send(cmd(G, "Meron", "/start"));
  const menuMsg = allCalls.filter((c) => c.m === "sendMessage" && c.p.chat_id === G && /NP-/.test(c.p.text ?? "")).pop();
  check(deleted().length > before, "a new /start removes the previous menu");
  void menuMsg;
  // quick fix solved → full solution kept + fresh menu
  calls.length = 0;
  await send(cbm("faq:a:print", 700));
  await send(cbm("faq:ok:print:2", 700));
  const kept = calls.find((c) => c.m === "editMessageText" && c.p.message_id === 700 && /<b>1\.<\/b>/.test(c.p.text) && /<b>4\.<\/b>/.test(c.p.text));
  check(kept && !kept.p.reply_markup, "solved quick fix: the full solution stays in the chat");
  check(calls.some((c) => c.m === "sendMessage" && c.p.reply_markup?.inline_keyboard?.flat().some((b: any) => b.callback_data === "m:faq")), "…and a fresh menu follows");
  // not solved → solution kept, ticket questions as new messages
  calls.length = 0;
  await send(cbm("faq:a:nosale", 710));
  await send(cbm("faq:no:nosale:4", 710));
  check(calls.some((c) => c.m === "editMessageText" && c.p.message_id === 710 && /<b>4\.<\/b>/.test(c.p.text)), "not solved: solution kept");
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === G && /ሰራተኛ ያግዝዎታል/.test(c.p.text)), "…ticket questions come as new messages");
  await send(cbm("m:cancel", 711));
  // group: ping removed once taken, commands removed, warnings scheduled
  const pt = D1.raw.prepare("SELECT * FROM tickets WHERE merchant_id=? ORDER BY id DESC").get(G) as any;
  check(pt.ping_msg_id, "new-ticket ping remembered");
  calls.length = 0;
  await send(grp(STAFF, "Abebe", { text: "እያየሁት ነው", message_thread_id: pt.topic_id, is_topic_message: true }));
  check(calls.some((c) => c.m === "deleteMessage" && c.p.chat_id === GROUP && c.p.message_id === pt.ping_msg_id), "ping removed when a staff member replies (takes it)");
  calls.length = 0;
  const tplCmd = grp(STAFF, "Abebe", { text: "/template", entities: [{ type: "bot_command", offset: 0, length: 9 }], message_thread_id: pt.topic_id, is_topic_message: true });
  await send(tplCmd);
  check(calls.some((c) => c.m === "deleteMessage" && c.p.message_id === tplCmd.message.message_id), "/template command removed from the topic");
  await send(grp(77, "Random", { text: "hello", message_thread_id: pt.topic_id, is_topic_message: true }));
  const sched = D1.raw.prepare("SELECT * FROM cleanup").all() as any[];
  check(sched.length >= 1, "warning scheduled for deletion");
  D1.raw.exec("UPDATE cleanup SET delete_at = datetime('now','-1 minute')");
  calls.length = 0;
  await runScheduled(env, cronApi);
  check(calls.some((c) => c.m === "deleteMessage" && c.p.chat_id === GROUP) && !(D1.raw.prepare("SELECT 1 FROM cleanup").get()), "cron deletes due messages");
}

// ---------- Hypercare (Stage 4) ----------
{
  const { runHypercare, hcDay } = await import("../src/hypercare");
  const { Db } = await import("../src/db");
  const hdb = new Db(env);
  const H = 45;
  const htk = D1.raw.prepare("SELECT * FROM tickets WHERE merchant_id=? AND topic_id IS NOT NULL ORDER BY id DESC").get(H) as any;
  calls.length = 0;
  const gl = grp(STAFF, "Abebe", { text: "/golive", entities: [{ type: "bot_command", offset: 0, length: 7 }], message_thread_id: htk.topic_id, is_topic_message: true });
  await send(gl);
  const hc = D1.raw.prepare("SELECT * FROM hypercare WHERE merchant_id=?").get(H) as any;
  check(hc && hc.status === "active" && hc.branch === htk.branch, "/golive starts hypercare for the ticket's branch");
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === H && /ላይቭ ወጥቷል/.test(c.p.text)), "merchant congratulated");
  check(calls.some((c) => c.m === "deleteMessage" && c.p.message_id === gl.message.message_id), "/golive command removed");
  await send(grp(STAFF, "Abebe", { text: "/golive", entities: [{ type: "bot_command", offset: 0, length: 7 }], message_thread_id: htk.topic_id, is_topic_message: true }));
  check((D1.raw.prepare("SELECT COUNT(*) n FROM hypercare WHERE merchant_id=?").get(H) as any).n === 1, "no duplicate hypercare for the same branch");
  // day 1, 09:00 Addis → nothing; 10:05 → check-in
  const golive = Date.parse("2026-12-01T08:00:00Z");
  D1.raw.prepare("UPDATE hypercare SET golive_at = '2026-12-01 08:00:00' WHERE id = ?").run(hc.id);
  check(hcDay("2026-12-01 08:00:00", Date.parse("2026-12-02T07:05:00Z")) === 1, "day counting in Addis days");
  calls.length = 0;
  await runHypercare(cronApi, hdb, Date.parse("2026-12-02T06:00:00Z")); // 09:00 Addis
  check(!calls.some((c) => c.p.chat_id === H), "no check-in before 10:00");
  await runHypercare(cronApi, hdb, Date.parse("2026-12-02T07:05:00Z")); // 10:05 Addis
  const ci = calls.find((c) => c.m === "sendMessage" && c.p.chat_id === H);
  check(ci && /አንድ ቀን/.test(ci.p.text) && ci.p.reply_markup.inline_keyboard.flat().some((b: any) => b.callback_data === `hc:bad:${hc.id}:1`), "day-1 check-in sent with 👍/🤔/🔴");
  calls.length = 0;
  await runHypercare(cronApi, hdb, Date.parse("2026-12-02T07:10:00Z"));
  check(!calls.some((c) => c.p.chat_id === H), "check-in not repeated");
  await send(cb(H, "Meron", `hc:ok:${hc.id}:1`));
  check((D1.raw.prepare("SELECT answer FROM hypercare_checkins WHERE hypercare_id=?").get(hc.id) as any)?.answer === "ok", "👍 answer recorded");
  // day 3: problem → P2 ticket for L2 registration
  await runHypercare(cronApi, hdb, Date.parse("2026-12-04T08:00:00Z"));
  calls.length = 0;
  await send(cb(H, "Meron", `hc:bad:${hc.id}:3`));
  const ht = D1.raw.prepare("SELECT * FROM tickets WHERE merchant_id=? ORDER BY id DESC").get(H) as any;
  check(ht.priority === "P2" && ht.queue === "L2_ONBOARD" && /Hypercare ቀን/.test(ht.note) && /ችግር አለ/.test(ht.note), "🔴 opens a P2 hypercare ticket for L2");
  check(calls.some((c) => c.m === "createForumTopic"), "…with its own topic");
  const hc2 = D1.raw.prepare("SELECT * FROM hypercare WHERE id=?").get(hc.id) as any;
  check(hc2.problems === 1 && hc2.last_problem_at, "problem counted, clean-days restarted");
  // a normal ticket while in hypercare is tagged and gets priority
  await send(cb(H, "Meron", "m:cancel"));
  await send(cb(H, "Meron", "m:ticket"));
  await send(cb(H, "Meron", "tk:cat:STOCK"));
  await send(cb(H, "Meron", "tk:tinok"));
  await send(cb(H, "Meron", "tk:br:0"));
  await send(cb(H, "Meron", "tk:p:P3"));
  await send(priv(H, "Meron", { text: "ዕቃ አይታይም" }));
  await send(cb(H, "Meron", "tk:send"));
  const nt = D1.raw.prepare("SELECT * FROM tickets WHERE merchant_id=? ORDER BY id DESC").get(H) as any;
  check(/Hypercare ቀን/.test(nt.note ?? "") && nt.priority === "P2", "ticket during hypercare is tagged and raised to P2");
  // ending: day 31 but a problem 2 days ago → extended; problem 8 days ago → done
  D1.raw.prepare("UPDATE hypercare SET golive_at = datetime('now','-31 days'), last_problem_at = datetime('now','-2 days'), checkins='1,3,7,30' WHERE id = ?").run(hc.id);
  await runHypercare(cronApi, hdb, Date.now());
  check((D1.raw.prepare("SELECT status FROM hypercare WHERE id=?").get(hc.id) as any).status === "active", "a recent problem extends hypercare past 30 days");
  D1.raw.prepare("UPDATE hypercare SET last_problem_at = datetime('now','-8 days') WHERE id = ?").run(hc.id);
  calls.length = 0;
  await runHypercare(cronApi, hdb, Date.now());
  check((D1.raw.prepare("SELECT status FROM hypercare WHERE id=?").get(hc.id) as any).status === "done" && calls.some((c) => c.p.chat_id === H && /ተጠናቋል/.test(c.p.text)), "30+ days and 7 clean days → done, merchant told");
  void golive;
}

// ---------- weekly report ----------
{
  const { buildWeeklyReport, maybeSendWeeklyReport } = await import("../src/report");
  const { Db } = await import("../src/db");
  const { weekStart } = await import("../src/util");
  const rdb = new Db(env);
  const txt = await buildWeeklyReport(rdb, weekStart(Date.now()));
  check(/ሳምንታዊ ሪፖርት/.test(txt) && /ተከፍተዋል፦ <b>[1-9]/.test(txt) && /በSLA ውስጥ/.test(txt) && /ፈጣን መፍትሄዎች/.test(txt), "report built with this week's numbers");
  calls.length = 0;
  await send(cmd(ADMIN, "Admin", "/report now"));
  check(/ሳምንታዊ ሪፖርት/.test(last("sendMessage")?.p.text ?? ""), "/report on demand");
  await send(cmd(MERCHANT, "Kebede", "/report"));
  check(!calls.some((c) => c.p.chat_id === MERCHANT && /ሪፖርት/.test(c.p.text ?? "")), "merchants can't get the report");
  calls.length = 0;
  await maybeSendWeeklyReport(cronApi, rdb, Date.parse("2026-12-06T06:00:00Z")); // Sunday
  await maybeSendWeeklyReport(cronApi, rdb, Date.parse("2026-12-07T05:20:00Z")); // Monday 08:20
  check(!calls.some((c) => /ሳምንታዊ/.test(c.p.text ?? "")), "not sent before Monday 08:30");
  await maybeSendWeeklyReport(cronApi, rdb, Date.parse("2026-12-07T05:35:00Z")); // Monday 08:35
  const sentTo = calls.filter((c) => /ሳምንታዊ/.test(c.p.text ?? "")).map((c) => c.p.chat_id);
  check(sentTo.includes(ADMIN), "sent Monday 08:30 to admins and leads");
  calls.length = 0;
  await maybeSendWeeklyReport(cronApi, rdb, Date.parse("2026-12-07T05:40:00Z"));
  check(!calls.length, "sent once per week");
}

// ---------- remote help (RustDesk) ----------
{
  const R = 45;
  const rt = D1.raw.prepare("SELECT * FROM tickets WHERE merchant_id=? AND status != 'closed' AND topic_id IS NOT NULL ORDER BY id DESC").get(R) as any;
  const sum = allCalls.filter((c) => (c.m === "sendMessage" || c.m === "editMessageText") && c.p.reply_markup?.inline_keyboard).map((c) => c.p.reply_markup.inline_keyboard.flat()).flat();
  check(sum.some((b: any) => b.callback_data === `t:remote:${rt.id}`), "🖥 remote-help button on ticket summaries");
  calls.length = 0;
  await send(cb(STAFF, "Abebe", `t:remote:${rt.id}`, { id: GROUP, type: "supergroup", is_forum: true }));
  const ask = calls.find((c) => c.m === "sendMessage" && c.p.chat_id === R);
  check(ask && /ይፈቅዳሉ/.test(ask.p.text) && ask.p.reply_markup.inline_keyboard.flat().some((b: any) => b.callback_data === `rm:yes:${rt.id}`), "merchant asked for consent first");
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && /ፈቃድ እየጠበቅን/.test(c.p.text)), "topic shows we're waiting for consent");
  await send(cb(77, "Random", `rm:yes:${rt.id}`));
  check((D1.raw.prepare("SELECT value FROM settings WHERE key=?").get("remote:" + rt.id) as any).value.includes('"consent"'), "someone else can't consent for the merchant");
  await send(cb(R, "Meron", `rm:yes:${rt.id}`));
  check(/ኮምፒውተር/.test(last("editMessageText")!.p.text) || last("editMessageText")!.p.reply_markup.inline_keyboard.flat().some((b: any) => b.callback_data === `rm:dev:${rt.id}:win`), "device choice after consent");
  calls.length = 0;
  await send(cb(R, "Meron", `rm:dev:${rt.id}:android`));
  check(calls.some((c) => c.m === "sendDocument" && c.p.chat_id === R), "RustDesk file sent in the chat for the chosen device");
  check(/\.apk/.test(last("editMessageText")!.p.text) && /Password/.test(last("editMessageText")!.p.text), "Android steps ask for ID and password");
  check(last("editMessageText")!.p.reply_markup.inline_keyboard.flat().some((b: any) => b.callback_data === `rm:alt:${rt.id}:android_old`), "older-tablet build offered");
  await send(priv(R, "Meron", { text: "hello" }));
  check(/ቁጥሮች ብቻ/.test(last("sendMessage")!.p.text), "non-ID text → asks for the number");
  const idMsg = priv(R, "Meron", { text: "123 456 789" }); await send(idMsg);
  check(/Password/.test(last("sendMessage")!.p.text), "ID alone → asks for the password");
  calls.length = 0;
  await send(priv(R, "Meron", { text: "ab12cd" }));
  const dm = calls.find((c) => c.m === "sendMessage" && c.p.chat_id === STAFF && /123 456 789/.test(c.p.text) && /ab12cd/.test(c.p.text));
  check(dm && dm.p.reply_markup.inline_keyboard[0][0].callback_data === `rm:done:${rt.id}`, "ID sent privately to the staff member, with a done button");
  check(!calls.some((c) => c.p.chat_id === GROUP && /123|ab12cd/.test(c.p.text ?? "")), "ID and password never appear in the group");
  check((D1.raw.prepare("SELECT COUNT(*) n FROM cleanup WHERE message_id IN (?, ?)").get(idMsg.message.message_id, (dm as any) ? 0 : -1) as any).n >= 1 && (D1.raw.prepare("SELECT COUNT(*) n FROM cleanup WHERE chat_id=?").get(STAFF) as any).n >= 1, "ID messages scheduled for deletion (merchant + staff)");
  calls.length = 0;
  await send(cb(STAFF, "Abebe", `rm:done:${rt.id}`));
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === R && /ተጠናቋል/.test(c.p.text)), "done → merchant told to close RustDesk");
  const evs = (D1.raw.prepare("SELECT event FROM ticket_events WHERE ticket_id=?").all(rt.id) as any[]).map((e) => e.event);
  check(["remote_requested", "remote_consent", "remote_id_sent", "remote_done"].every((e) => evs.includes(e)), "every step in the ticket history");
  // declined
  await send(cb(STAFF, "Abebe", `t:remote:${rt.id}`, { id: GROUP, type: "supergroup", is_forum: true }));
  calls.length = 0;
  await send(cb(R, "Meron", `rm:no:${rt.id}`));
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && /አልፈለገም/.test(c.p.text)), "declined → staff told to continue in chat");
  // own server configured → instructions include it
  const { registerRemote } = await import("../src/remote");
  void registerRemote;
  (env as any).RUSTDESK_ID_SERVER = "remote.mposmaster.com"; (env as any).RUSTDESK_KEY = "ABCKEY=";
  await send(cb(STAFF, "Abebe", `t:remote:${rt.id}`, { id: GROUP, type: "supergroup", is_forum: true }));
  await send(cb(R, "Meron", `rm:yes:${rt.id}`));
  calls.length = 0;
  await send(cb(R, "Meron", `rm:dev:${rt.id}:win`));
  check(calls.some((c) => c.m === "sendDocument" && c.p.chat_id === R), "Windows file sent");
  check(!/ID server/.test(last("editMessageText")!.p.text), "own server: Windows needs no manual setup (built into the file name)");
  // one message with both
  calls.length = 0;
  await send(priv(R, "Meron", { text: "987 654 321 Zx9q2w" }));
  check(calls.some((c) => c.p.chat_id === STAFF && /987 654 321/.test(c.p.text ?? "") && /Zx9q2w/.test(c.p.text ?? "")), "ID and password in one message also work");
  await send(cb(STAFF, "Abebe", `rm:done:${rt.id}`));
  await send(cb(STAFF, "Abebe", `t:remote:${rt.id}`, { id: GROUP, type: "supergroup", is_forum: true }));
  await send(cb(R, "Meron", `rm:yes:${rt.id}`));
  await send(cb(R, "Meron", `rm:dev:${rt.id}:android`));
  check(/remote\.mposmaster\.com/.test(last("editMessageText")!.p.text) && /ABCKEY=/.test(last("editMessageText")!.p.text), "own server: Android steps include it");
  (env as any).RUSTDESK_ID_SERVER = ""; (env as any).RUSTDESK_KEY = "";
  await send(cmd(R, "Meron", "/start"));
  // the same quick fix failing twice → remote help suggested on the ticket
  await send(cb(40, "Kidist", "faq:a:vat"));
  await send(cb(40, "Kidist", "faq:no:vat:2"));
  await send(cb(40, "Kidist", "tk:tinok"));
  await send(cb(40, "Kidist", "tk:br:0"));
  await send(cb(40, "Kidist", "tk:p:P3"));
  await send(priv(40, "Kidist", { text: "አሁንም አልሰራም" }));
  await send(cb(40, "Kidist", "tk:send"));
  const kt = D1.raw.prepare("SELECT note FROM tickets WHERE merchant_id=40 ORDER BY id DESC").get() as any;
  check(/የርቀት እገዛ ይመከራል/.test(kt.note ?? ""), "repeated failed quick fix → remote help suggested to staff");
}

// parsing a real eTrade record shape (2026-11-29, photo removed)
{
  const { parseEtrade } = await import("../src/etrade");
  const real = { registration: { Tin: "0098579349", BusinessName: "MATRIX HOSPITALITY PLC", BusinessNameAmh: "ሜትሪክስ ሆቴል ኃላ የተ የግ ማህበር",
    AssociateShortInfos: [{ Position: null, ManagerName: "ዳንኤል  ይስሐቅ ", ManagerNameEng: "DANIEL  YISHAK ", MobilePhone: "+251 911 22 33 44", RegularPhone: null }],
    Businesses: [{ OwnerTIN: "0098579349", TradeNameAmh: "ሜትሪክስ ሆቴል ኃላ የተ የግ ማህበር", TradesName: "MATRIX HOSPITALITY PLC",
      LicenceNumber: "AACATB/14/670/50469393/2018", RenewedFrom: "13/11/2018", RenewedTo: "30/10/2019", SubGroups: [{ Code: 64112, Description: "የሆቴል አገልግሎት" }] }] } };
  const p = parseEtrade(real);
  check(p.name === "ሜትሪክስ ሆቴል ኃላ የተ የግ ማህበር" && p.manager === "ዳንኤል  ይስሐቅ", "real eTrade: Amharic name, manager");
  check(p.licenses[0]?.code === "64112" && p.licenseNos[0] === "AACATB/14/670/50469393/2018" && p.licenseValidTo === "30/10/2019", "real eTrade: license code, number, expiry");
  check(p.phones.includes("911223344"), "real eTrade: manager phone");
}

// ---------- known issues ----------
{
  const { handleWebApp } = await import("../src/webapp");
  const { linkIssueTicket, seedIssues } = await import("../src/issues");
  await seedIssues(env);
  const { createHmac } = await import("node:crypto");
  const sign = (id: number) => {
    const fields: Record<string, string> = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: "q1", user: JSON.stringify({ id, first_name: "X" }) };
    const c = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
    const secret = createHmac("sha256", "WebAppData").update(env.BOT_TOKEN).digest();
    return new URLSearchParams({ ...fields, hash: createHmac("sha256", secret).update(c).digest("hex") }).toString();
  };
  const call = async (path: string, as: number, body?: unknown) => {
    const r = await handleWebApp(new Request("https://bot.example/" + path, { method: body ? "POST" : "GET", headers: { "X-Init-Data": sign(as) }, body: body ? JSON.stringify(body) : undefined }), env, cronApi);
    return { status: r!.status, data: (await r!.json()) as any };
  };
  const seeded = D1.raw.prepare("SELECT COUNT(*) n FROM known_issues WHERE status='draft'").get() as any;
  check(seeded.n === 5, "known issues: 5 drafts seeded from the review");
  const kbText = (p: any) => JSON.stringify(p?.reply_markup ?? {});
  calls.length = 0;
  await send(cb(MERCHANT, "Sara", "m:faq"));
  check(!/ki:list/.test(kbText(last("editMessageText")?.p)), "known issues: drafts are hidden from merchants");
  const lst = await call("api/issues", ADMIN);
  check(lst.status === 200 && lst.data.issues.length === 5 && lst.data.topics.length >= 7, "known issues: admin list + form options");
  check((await call("api/issues", MERCHANT)).status === 403, "known issues: merchants can't use the API");
  const vat = lst.data.issues.find((i: any) => /5%|ቫት/.test(i.title_am) && i.topic === "rcpt");
  check((await call("api/issues/" + vat.id, ADMIN, { action: "publish" })).status === 200, "known issues: publish");
  calls.length = 0;
  await send(cb(MERCHANT, "Sara", "m:faq"));
  check(/ki:list/.test(kbText(last("editMessageText")?.p)) && /\(1\)/.test(kbText(last("editMessageText")?.p)), "known issues: '⚠️ Known issues (1)' at the top of quick fixes");
  await send(cb(MERCHANT, "Sara", "faq:t:rcpt"));
  check(new RegExp("ki:v:" + vat.id).test(kbText(last("editMessageText")?.p)), "known issues: shown above the receipt topic's fixes");
  await send(cb(MERCHANT, "Sara", "ki:v:" + vat.id));
  const v1m = last("editMessageText")!.p;
  check(/Sales/.test(v1m.text) && /ki:me:/.test(kbText(v1m)) && /ki:tk:/.test(kbText(v1m)), "known issues: merchant sees explanation, 🔔 and ticket buttons");
  await send(cb(MERCHANT, "Sara", "ki:me:" + vat.id));
  check(!!D1.raw.prepare("SELECT 1 FROM known_issue_subs WHERE issue_id=? AND merchant_id=?").get(vat.id, MERCHANT), "known issues: '🔔 I have this' subscribes the merchant");
  check(/ሲስተካከል እናሳውቅዎታለን/.test(kbText(last("editMessageText")?.p)), "known issues: button changes to 'we'll tell you'");
  calls.length = 0;
  await send(cb(MERCHANT, "Sara", "ki:tk:" + vat.id));
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === MERCHANT), "known issues: 'open a ticket' starts the ticket questions");
  const sess = JSON.parse((D1.raw.prepare("SELECT data FROM sessions WHERE tg_id=?").get(MERCHANT) as any).data);
  check(sess.draft?.faqId === "ki:" + vat.id && sess.draft?.category === "EIMS" && sess.draft?.queue === "L2_EIMS", "known issues: ticket draft carries the issue, category and team");
  await send(cb(MERCHANT, "Sara", "m:cancel"));
  // a ticket opened from the issue gets linked, so its topic hears about the fix
  const tkRow = D1.raw.prepare("SELECT id FROM tickets WHERE merchant_id=? AND status != 'closed' AND topic_id IS NOT NULL ORDER BY id DESC").get(MERCHANT) as any;
  if (tkRow) await linkIssueTicket(new (await import("../src/db")).Db(env), "ki:" + vat.id, MERCHANT, tkRow.id);
  // staff list + fix
  calls.length = 0;
  await send(cmd(STAFF, "Abebe", "/issues"));
  check(/የታወቁ ችግሮች/.test(last("sendMessage")!.p.text) && /🔔 1 ነጋዴ/.test(last("sendMessage")!.p.text), "known issues: /issues shows counts to staff");
  calls.length = 0;
  await send(cmd(STAFF, "Abebe", "/fixed " + vat.id + " ok"));
  check(!calls.some((c) => c.m === "sendMessage" && c.p.chat_id === MERCHANT), "known issues: only Admin/Lead can mark fixed");
  calls.length = 0;
  await send(cmd(ADMIN, "Admin", "/fixed " + vat.id + " ደረሰኞች አሁን ቫትን በትክክል ያሰላሉ"));
  const told = calls.find((c) => c.m === "sendMessage" && c.p.chat_id === MERCHANT);
  check(!!told && /ተስተካክሏል/.test(told.p.text) && /በትክክል ያሰላሉ/.test(told.p.text), "known issues: /fixed tells the subscribed merchant, with the note");
  check(!tkRow || calls.some((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && c.p.message_thread_id && /የታወቀው ችግር ተስተካክሏል/.test(c.p.text)), "known issues: linked ticket topic gets a note");
  check((D1.raw.prepare("SELECT status FROM known_issues WHERE id=?").get(vat.id) as any).status === "fixed" && !!(D1.raw.prepare("SELECT notified_at FROM known_issue_subs WHERE issue_id=? AND merchant_id=?").get(vat.id, MERCHANT) as any).notified_at, "known issues: status fixed, merchant marked notified");
  calls.length = 0;
  await send(cb(MERCHANT, "Sara", "m:faq"));
  check(!/ki:list/.test(kbText(last("editMessageText")?.p)), "known issues: fixed issues leave the merchant list");
  // reopen then fix again: already-told merchants aren't messaged twice
  await call("api/issues/" + vat.id, ADMIN, { action: "reopen" });
  const again = await call("api/issues/" + vat.id, ADMIN, { action: "fix", fix_am: "x" });
  check(again.status === 200 && again.data.notified === 0, "known issues: no duplicate message after reopen + fix");
  // create / edit / validation
  check((await call("api/issues", ADMIN, { topic: "nope", title_am: "x", body_am: "y" })).status === 400, "known issues: bad topic rejected");
  const made = await call("api/issues", ADMIN, { topic: "prn", title_am: "ፕሪንተር ሙከራ", body_am: "ማብራሪያ", category: "HW" });
  check(made.status === 200 && made.data.id > 0, "known issues: create a new one (draft)");
  await call("api/issues/" + made.data.id, ADMIN, { action: "edit", topic: "prn", title_am: "ፕሪንተር ተቀይሯል", body_am: "ማብራሪያ 2", category: "HW" });
  check((D1.raw.prepare("SELECT title_am, status FROM known_issues WHERE id=?").get(made.data.id) as any).title_am === "ፕሪንተር ተቀይሯል", "known issues: edit");
  check((await call("api/issues/" + made.data.id, ADMIN, { action: "fix" })).status === 400, "known issues: a draft can't be marked fixed");
}

// ---------- public help center ----------
{
  const idx = (await import("../src/index")).default;
  const r = await idx.fetch(new Request("https://bot.example/help"), env);
  const html = await r.text();
  check(r.status === 200 && /text\/html/.test(r.headers.get("content-type") ?? ""), "/help serves a page");
  check(html.includes("ፕሪንተሩ አያትምም") && html.includes("Printer doesn&#39;t print"), "/help lists quick fixes in both languages");
  const draft = D1.raw.prepare("SELECT title_am FROM known_issues WHERE status='draft' LIMIT 1").get() as any;
  check(!draft || !html.includes(draft.title_am), "/help hides draft known issues");
  check(/support@|mailto:/.test(html) && /t\.me\//.test(html), "/help shows contacts and the Telegram link");
  const { safeRich } = await import("../src/help");
  check(safeRich("<b>ok</b><script>x</script>") === "<b>ok</b>&lt;script&gt;x&lt;/script&gt;", "/help escapes staff text except <b>");
  const st = await idx.fetch(new Request("https://bot.example/status"), env);
  check(st.status === 200, "/status serves the same page");
}

// ---------- mposmaster monitor ----------
{
  const { checkSite, siteState, uptimeStats } = await import("../src/uptime");
  const { Db } = await import("../src/db");
  const db = new Db(env);
  D1.raw.exec("DELETE FROM uptime_checks"); D1.raw.exec("DELETE FROM settings WHERE key='site_state'");
  const t0 = Date.parse("2026-12-02T12:00:00Z");
  const stub: any = async () => (siteUp ? new Response("ok", { status: 200 }) : new Response("bad gateway", { status: 502 }));
  siteUp = true;
  await checkSite(env, cronApi, db, t0, stub);
  check(!(await siteState(db)).down, "monitor: site up → not down");
  siteUp = false;
  calls.length = 0;
  await checkSite(env, cronApi, db, t0 + 300_000, stub);
  check(!(await siteState(db)).down && !calls.some((c) => /አይገኝም/.test(c.p?.text ?? "")), "monitor: one failure isn't an outage yet");
  await checkSite(env, cronApi, db, t0 + 600_000, stub);
  const st = await siteState(db);
  check(st.down && st.since === new Date(t0 + 300_000).toISOString(), "monitor: two failures → down, since the first failure");
  check(calls.some((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && /mposmaster አይገኝም/.test(c.p.text)) && calls.some((c) => c.m === "sendMessage" && c.p.chat_id === ADMIN), "monitor: staff group and admins alerted");
  calls.length = 0;
  await checkSite(env, cronApi, db, t0 + 900_000, stub);
  check(!calls.some((c) => /አይገኝም/.test(c.p?.text ?? "")), "monitor: no repeated alert while still down");
  const idx = (await import("../src/index")).default;
  const html = await (await idx.fetch(new Request("https://bot.example/help"), env)).text();
  check(/status down/.test(html) && /ለጊዜው አይገኝም/.test(html), "monitor: Help Center shows the outage banner");
  siteUp = true;
  calls.length = 0;
  await checkSite(env, cronApi, db, t0 + 1_200_000, stub);
  check(!(await siteState(db)).down && calls.some((c) => c.m === "sendMessage" && /mposmaster ተመልሷል/.test(c.p.text) && /15 ደቂቃ/.test(c.p.text)), "monitor: back up → told, with the outage length");
  const up = await uptimeStats(db);
  check(up.checks7d === 5 && up.pct7d === 40, "monitor: uptime % from the checks");
  const html2 = await (await idx.fetch(new Request("https://bot.example/help"), env)).text();
  check(!/status down/.test(html2) && /ባለፉት 7 ቀናት/.test(html2), "monitor: banner gone, uptime shown");
}

// ---------- web ticket (Help Center form) ----------
{
  const { webTicket } = await import("../src/help");
  const post = async (body: any) => {
    const r = await webTicket(new Request("https://bot.example/help/ticket", { method: "POST", body: JSON.stringify(body) }), env, cronApi);
    return { status: r.status, data: (await r.json()) as any };
  };
  check((await post({ name: "Hana", phone: "12345", text: "ፕሪንተሩ አያትምም ዛሬ ጠዋት ጀምሮ" })).data.error === "phone", "web ticket: bad phone rejected");
  check((await post({ name: "Hana", phone: "0911000111", text: "short" })).data.error === "text", "web ticket: too-short description rejected");
  const hp = await post({ name: "Bot", phone: "0911000111", text: "spam spam spam spam", website: "http://x" });
  check(hp.data.ok && !D1.raw.prepare("SELECT 1 FROM tickets WHERE kind='web'").get(), "web ticket: honeypot quietly dropped");
  calls.length = 0;
  const ok = await post({ name: "Hana Tesfaye", phone: "0911 000 111", tin: "0012345678", category: "HW", text: "ፕሪንተሩ አያትምም ዛሬ ጠዋት ጀምሮ" });
  check(ok.status === 200 && /^NP-\d+$/.test(ok.data.no), "web ticket: created with a ticket number");
  const wt = D1.raw.prepare("SELECT * FROM tickets WHERE kind='web' ORDER BY id DESC").get() as any;
  check(wt && wt.merchant_id < 0 && wt.category === "HW" && wt.tin === "0012345678" && /\+251911000111/.test(wt.note), "web ticket: stored with phone, TIN and category");
  check(calls.some((c) => c.m === "createForumTopic" && /Web/.test(c.p.name)) && calls.some((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && /ፕሪንተሩ አያትምም/.test(c.p.text)), "web ticket: topic opened in the staff group with the description");
  const sk = calls.find((c) => c.m === "sendMessage" && c.p.chat_id === GROUP && c.p.reply_markup && /t:take/.test(JSON.stringify(c.p.reply_markup)));
  check(sk && !/t:remote/.test(JSON.stringify(sk.p.reply_markup)), "web ticket: no remote-help button");
  calls.length = 0;
  await send({ update_id: uid++, message: { message_id: 99001, date: 0, message_thread_id: wt.topic_id, is_topic_message: true, chat: { id: GROUP, type: "supergroup", title: "Staff", is_forum: true }, from: user(STAFF, "Abebe"), text: "ሰላም" } });
  check(!calls.some((c) => c.p?.chat_id === wt.merchant_id) && calls.some((c) => c.m === "sendMessage" && /በስልክ ይደውሉ/.test(c.p.text ?? "")), "web ticket: staff reply isn't sent, staff told to call");
  await post({ name: "Hana", phone: "0911000111", text: "ሌላ ችግር ደግሞ አለ እባካችሁ" });
  await post({ name: "Hana", phone: "0911000111", text: "ሶስተኛ ጥያቄ ነው ይሄ" });
  check((await post({ name: "Hana", phone: "0911000111", text: "አራተኛ ጥያቄ ነው ይሄ" })).status === 429, "web ticket: 3 per phone per day");
}

// ---------- SMS (AfroMessage) for web tickets ----------
{
  const { webTicket } = await import("../src/help");
  const { setSmsFetcher, normPhone } = await import("../src/sms");
  const sms: { url: string; auth: string; body: any }[] = [];
  let smsFail = false;
  setSmsFetcher((async (url: any, init: any) => {
    sms.push({ url: String(url), auth: init.headers.Authorization, body: JSON.parse(init.body) });
    const j = smsFail ? { acknowledge: "error", response: { errors: ["insufficient balance"] } } : { acknowledge: "success", response: { status: "Send", message_id: "m" + sms.length } };
    return new Response(JSON.stringify(j), { status: 200 });
  }) as any);
  check(normPhone("0911 22 33 44") === "+251911223344" && normPhone("251711223344") === "+251711223344" && normPhone("12345") === null, "sms: phone numbers normalised");
  env.AFROMESSAGE_TOKEN = "AFRO-T";
  env.AFROMESSAGE_FROM = "ID1";
  calls.length = 0;
  const r = await webTicket(new Request("https://bot.example/help/ticket", { method: "POST", body: JSON.stringify({ name: "Kebede", phone: "0922000222", category: "EIMS", text: "ደረሰኝ ወደ ገቢዎች አይሄድም" }) }), env, cronApi);
  const no = ((await r.json()) as any).no;
  const wt = D1.raw.prepare("SELECT * FROM tickets WHERE kind='web' ORDER BY id DESC").get() as any;
  check(sms.length === 1 && sms[0].url === "https://api.afromessage.com/api/send" && sms[0].auth === "Bearer AFRO-T" && sms[0].body.to === "+251922000222" && sms[0].body.from === "ID1" && sms[0].body.message.includes(no), "sms: confirmation sent to the web merchant with the ticket number");
  check(calls.some((c) => c.m === "sendMessage" && c.p.message_thread_id === wt.topic_id && /የማረጋገጫ SMS ለደንበኛው ተልኳል/.test(c.p.text)) && /በSMS ይደርሰዋል/.test(wt.note), "sms: staff see the confirmation went out and that replies go by SMS");
  const topicMsg = (id: number, extra: any) => send({ update_id: uid++, message: { message_id: id, date: 0, message_thread_id: wt.topic_id, is_topic_message: true, chat: { id: GROUP, type: "supergroup", title: "Staff", is_forum: true }, from: user(STAFF, "Abebe"), ...extra } });
  calls.length = 0;
  await topicMsg(99101, { text: "ሰላም፤ ኢንተርኔቱን አጥፍተው ያብሩት፣ ከዛ እንደገና ይሞክሩ።" });
  const t1 = D1.raw.prepare("SELECT * FROM tickets WHERE id = ?").get(wt.id) as any;
  check(sms.length === 2 && sms[1].body.message.includes("ኢንተርኔቱን አጥፍተው") && sms[1].body.message.includes(no) && t1.status === "taken" && !!t1.first_response_at && calls.some((c) => c.m === "setMessageReaction"), "sms: staff reply in the topic goes to the merchant by SMS and counts as the first response");
  await topicMsg(99102, { text: "ረ".repeat(301) });
  check(sms.length === 2 && calls.some((c) => c.m === "sendMessage" && /መልእክቱ ረጅም ነው \(301\/300/.test(c.p.text)), "sms: a reply over 300 characters is refused, staff told to shorten it");
  await topicMsg(99103, { photo: [{ file_id: "f", file_unique_id: "u", width: 1, height: 1 }] });
  check(sms.length === 2 && calls.some((c) => c.m === "sendMessage" && /ጽሑፍ ብቻ ነው/.test(c.p.text)), "sms: photos can't go by SMS, staff told");
  smsFail = true;
  await topicMsg(99104, { text: "ሌላ መልእክት" });
  check(calls.some((c) => c.m === "sendMessage" && /SMS አልተላከም \(HTTP 200: insufficient balance\)/.test(c.p.text)), "sms: AfroMessage error shown to staff with the reason");
  smsFail = false;
  await topicMsg(99105, { text: "/close", entities: [{ type: "bot_command", offset: 0, length: 6 }] });
  const last = sms[sms.length - 1];
  check(last.body.message.includes(no) && /ተዘግቷል/.test(last.body.message) && !calls.some((c) => c.p?.chat_id === wt.merchant_id), "sms: closing the ticket texts the merchant (no Telegram attempt)");
  const logged = D1.raw.prepare("SELECT kind, ok FROM sms_log WHERE ticket_id = ? ORDER BY id").all(wt.id) as any[];
  check(logged.map((l) => l.kind + l.ok).join(",") === "confirm1,reply1,reply0,closed1", "sms: every send logged with its result");
  D1.raw.exec(`INSERT INTO sms_log (at, ticket_id, phone, kind, ok) SELECT datetime('now'), NULL, '+251900000000', 'reply', 1 FROM (WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x < 300) SELECT x FROM n)`);
  const before = sms.length;
  await webTicket(new Request("https://bot.example/help/ticket", { method: "POST", body: JSON.stringify({ name: "Almaz", phone: "0933000333", text: "ማሽኑ አይበራም ዛሬ" }) }), env, cronApi);
  check(sms.length === before && (D1.raw.prepare("SELECT error FROM sms_log ORDER BY id DESC").get() as any).error === "limit", "sms: daily cap stops sending");
  D1.raw.exec("DELETE FROM sms_log WHERE ticket_id IS NULL");
  // a non-JSON reply (HTML block page) is shown with its HTTP status, not as "null"
  setSmsFetcher((async () => new Response("<html><body><h1>403 Forbidden</h1></body></html>", { status: 403 })) as any);
  calls.length = 0;
  await send(priv(ADMIN, "Admin", { text: "/smstest 0911223344", entities: [{ type: "bot_command", offset: 0, length: 8 }] }));
  check(calls.some((c) => c.m === "sendMessage" && /HTTP 403: 403 Forbidden/.test(c.p.text) && /TOKEN ✅/.test(c.p.text) && (c.p.text.match(/❌/g) ?? []).length === 4), "sms: /smstest shows the HTTP status and body of a failed send");

  delete env.AFROMESSAGE_TOKEN;
  delete env.AFROMESSAGE_FROM;
  setSmsFetcher(null);
}

// self-migration on an empty database
const fresh = makeD1(false);
await ensureSchemaFresh({ DB: fresh } as any);
const tables = (fresh.raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as any[]).map((r) => r.name);
check(["users", "staff", "tickets", "sessions", "settings", "oncall", "branches", "ticket_events", "etrade_cache"].every((t) => tables.includes(t)), "ensureSchema creates all tables");
fresh.raw.exec("INSERT INTO tickets (merchant_id, category) VALUES (1,'X')");
check((fresh.raw.prepare("SELECT value FROM settings WHERE key='schema_version'").get() as any).value === "10", "schema version 10");
// upgrade from a v1 database
const v1 = makeD1(false);
v1.raw.exec(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
v1.raw.exec("INSERT INTO settings (key, value) VALUES ('schema_version','1')");
await ensureSchemaFresh({ DB: v1 } as any);
check((v1.raw.prepare("PRAGMA table_info(users)").all() as any[]).some((c) => c.name === "verified") && !!v1.raw.prepare("SELECT 1 FROM faq_events LIMIT 1").all(), "v1 → v3 upgrade adds columns and tables");
check((fresh.raw.prepare("SELECT max(id) AS m FROM tickets").get() as any).m === 1001, "ticket numbering starts at 1001 after self-migration");

// no keyboard sent anywhere may contain an empty row
const bad = allCalls.filter((c) => JSON.parse(JSON.stringify(c.p?.reply_markup ?? {})).inline_keyboard?.some((r: any[]) => r.length === 0));
check(bad.length === 0, "no empty keyboard rows (" + bad.map((b) => b.m).join(",") + ")");
console.log(process.exitCode ? "SOME TESTS FAILED" : "ALL PASSED");
