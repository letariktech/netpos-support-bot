import { Bot, Context, InlineKeyboard } from "grammy";
import type { Db } from "./db";
import { t } from "./i18n";
import type { Draft, Env, Lang, Role, User } from "./types";
import { esc } from "./util";
import { issueRowsForTopic, issuesTopicRow, registerIssues } from "./issues";

/**
 * Quick fixes: merchants pick a topic → a problem → follow the steps one at a time.
 * "Solved" ends it; "Not solved" opens the normal ticket wizard with the problem and the step reached
 * already filled in, so staff don't start from zero. Outcomes are counted for /faqstats.
 *
 * To add or change content: edit ARTICLES below. Articles with ready: false are hidden until filled in.
 */

type L = { am: string; en: string };

export interface Topic {
  id: string;
  icon: string;
  title: L;
}

export interface Article {
  id: string; // short, stable (used in buttons and stats)
  topic: string;
  title: L;
  steps: L[];
  category: string; // ticket category if not solved (see CATEGORIES in i18n.ts)
  queue?: Role; // override the category's default queue
  templateOnStep?: number; // show "📥 send my sector's template" on this step
  ready: boolean;
}

export const TOPICS: Topic[] = [
  { id: "rcpt", icon: "🧾", title: { am: "ደረሰኝ / EIMS", en: "Receipts / EIMS" } },
  { id: "cert", icon: "🔐", title: { am: "ሰርተፊኬት / ብራንች", en: "Certificate / branches" } },
  { id: "prn", icon: "🖨", title: { am: "ፕሪንተር", en: "Printer" } },
  { id: "acc", icon: "🔑", title: { am: "መግቢያ / ካሸሮች", en: "Login / cashiers" } },
  { id: "item", icon: "📦", title: { am: "ዕቃዎች / ስቶክ", en: "Items / stock" } },
  { id: "net", icon: "🌐", title: { am: "ኢንተርኔት", en: "Internet" } },
  { id: "rep", icon: "📊", title: { am: "ሪፖርት", en: "Reports" } },
];

export const ARTICLES: Article[] = [
  // ---------------- items / stock ----------------
  {
    id: "imp",
    topic: "item",
    category: "STOCK",
    templateOnStep: 1,
    ready: true,
    title: { am: "ዕቃዎችን በአንድ ጊዜ (Import) ማስገባት", en: "Import many items at once" },
    steps: [
      {
        am: "የዕቃዎቹን ዝርዝር በExcel ያዘጋጁ። ቢያንስ <b>የዕቃ ስም</b> እና <b>የሽያጭ ዋጋ</b> ያስፈልጋሉ፤ SKU፣ ባርኮድ፣ ምድብ፣ ብዛትና የግዢ ዋጋ አማራጭ ናቸው።\n\nለዘርፍዎ የተዘጋጀ፣ የተለመዱ ዕቃዎች የተሞሉበት template ከፈለጉ ከታች “📥” ይጫኑ።",
        en: "Prepare the item list in Excel. You need at least the <b>item name</b> and <b>sale price</b>; SKU, barcode, category, quantity and purchase price are optional.\n\nFor a ready-made template with common items for your sector, tap “📥” below.",
      },
      {
        am: "በExcel፦ <b>File → Save As</b> → ዓይነቱን <b>CSV UTF-8 (Comma delimited)</b> ይምረጡ። (ሌላ CSV ዓይነት ከመረጡ አማርኛው ይበላሻል።)",
        en: "In Excel: <b>File → Save As</b> → choose <b>CSV UTF-8 (Comma delimited)</b>. (Other CSV types break Amharic text.)",
      },
      {
        am: "mposmaster ውስጥ፦ <b>Inventory → Import Items</b>። ከላይ ያሉትን ምርጫዎች ይዩ፦\n• ምግብ፣ መጠጥ በብርጭቆ ወይም አገልግሎት ከሆኑ <b>“All products have inventory management enabled by default”</b> የሚለውን ምልክት ያንሱ (ስቶካቸው አይቆጠርም)\n• አዲስ ዕቃዎች ከሆኑ <b>“Do not overwrite products with the same SKU / Barcode”</b>፤ የነበሩትን ዋጋ ለማደስ <b>“Update products with the same SKU / Barcode”</b>",
        en: "In mposmaster: <b>Inventory → Import Items</b>. Check the options at the top:\n• For dishes, drinks by the glass or services, untick <b>“All products have inventory management enabled by default”</b> (stock isn't counted)\n• New items: <b>“Do not overwrite products with the same SKU / Barcode”</b>; to update prices of existing ones: <b>“Update products with the same SKU / Barcode”</b>",
      },
      {
        am: "<b>Add or Upload File(s)</b> ብለው CSV ፋይሉን ይምረጡ፤ <b>CSV separator</b> ላይ <b>“Separated with a comma”</b> ይምረጡ። የአምዶች ማዛመጃ ሲመጣ እያንዳንዱን አምድ ያዛምዱ (የዕቃ ስም → Item Name/DESIGN፣ የሽያጭ ዋጋ → Sale Price፣ ...)፤ ከዚያ <b>Import</b> ይጫኑ።",
        en: "Pick the CSV with <b>Add or Upload File(s)</b> and set <b>CSV separator</b> to <b>“Separated with a comma”</b>. When the column matching appears, match each column (item name → Item Name/DESIGN, sale price → Sale Price, …), then press <b>Import</b>.",
      },
      {
        am: "Import ታክስን አያስገባም። <b>Inventory → Items List</b> ውስጥ የገቡትን ዕቃዎች ከፍተው በ<b>Prix &amp; Taxe</b> ክፍል <b>Taxe (VAT / TOT)</b> ያረጋግጡ፦ VAT 15%፣ VAT0 ወይም VATEX። ምድቦቹ ቀድመው በ<b>Inventory → Categories List</b> ውስጥ መኖር አለባቸው።",
        en: "Import doesn't bring in the tax. Open the imported items in <b>Inventory → Items List</b> and check <b>Taxe (VAT / TOT)</b> in the <b>Prix &amp; Taxe</b> section: VAT 15%, VAT0 or VATEX. Categories must already exist in <b>Inventory → Categories List</b>.",
      },
    ],
  },
  {
    id: "nosale",
    topic: "item",
    category: "STOCK",
    ready: true,
    title: { am: "ዕቃው በሽያጭ ገጹ ላይ አይታይም", en: "Item doesn't show on the sales screen" },
    steps: [
      {
        am: "<b>Inventory → Items List</b> ውስጥ ዕቃውን ፈልገው ይክፈቱት። <b>State</b> <b>“On sale”</b> መሆኑን ያረጋግጡ (<b>“Not Available”</b> ከሆነ በሽያጭ ገጹ ላይ አይታይም)።",
        en: "Find and open the item in <b>Inventory → Items List</b>. Check <b>State</b> is <b>“On sale”</b> (items set to <b>“Not Available”</b> don't show on the sales screen).",
      },
      {
        am: "በ<b>Inventory</b> ክፍል፦ <b>Stock Management</b> “Enabled” ከሆነ <b>Quantity</b> ከ0 በላይ መሆኑን ይዩ። ስቶክ ለመጨመር <b>Inventory → New Supply</b> ወይም <b>Adjustment of quantities</b> ይጠቀሙ፤ ስቶኩ የማይቆጠር ዕቃ (ምግብ፣ አገልግሎት) ከሆነ <b>Stock Management</b>-ን “Disabled” ያድርጉት።",
        en: "In the <b>Inventory</b> section: if <b>Stock Management</b> is “Enabled”, check <b>Quantity</b> is above 0. Add stock with <b>Inventory → New Supply</b> or <b>Adjustment of quantities</b>; for items you don't count (dishes, services) set <b>Stock Management</b> to “Disabled”.",
      },
      {
        am: "ዕቃው <b>Category</b> እንዳለው ያረጋግጡ፤ በሽያጭ ገጹ ላይ በምድብ ሲፈልጉት ካልታየ ምድቡን ይስጡት።",
        en: "Make sure the item has a <b>Category</b>; if it doesn't appear when browsing categories on the sales screen, assign one.",
      },
      {
        am: "ለውጡን ያስቀምጡ (Save)፤ ከዚያ <b>Open POS</b> ገጹን ያድሱ (refresh)። አሁንም ካልታየ ዳሽቦርዱ ላይ ያለውን <b>Delete Cache</b> ተጭነው እንደገና ይሞክሩ።",
        en: "Save, then refresh the <b>Open POS</b> page. If it still doesn't show, press <b>Delete Cache</b> on the dashboard and try again.",
      },
    ],
  },
  // ---------------- receipts / EIMS ----------------
  {
    id: "vat",
    topic: "rcpt",
    category: "EIMS",
    queue: "L2_EIMS",
    ready: true,
    title: { am: "በዕቃ ላይ የተሳሳተ የVAT አይነት", en: "Wrong VAT type on an item" },
    steps: [
      {
        am: "<b>Inventory → Items List</b> ውስጥ ዕቃውን ይክፈቱ። በ<b>Prix &amp; Taxe</b> ክፍል <b>Taxe (VAT / TOT)</b> የሚለውን ያስተካክሉ፦\n• <b>VAT 15%</b> — አብዛኞቹ ዕቃዎችና አገልግሎቶች\n• <b>VAT0</b> — ዜሮ ምጣኔ (ለምሳሌ ወደ ውጭ የሚላክ)\n• <b>VATEX</b> — ከVAT ነጻ የሆኑ\nኤክሳይስ ያለበት ዕቃ ከሆነ <b>Excise Tax Rate (%)</b> እዚያው ነው። እርግጠኛ ካልሆኑ “❌ አልተፈታም” ይጫኑ፤ የEIMS ባለሙያችን ይወስንልዎታል።",
        en: "Open the item in <b>Inventory → Items List</b> and fix <b>Taxe (VAT / TOT)</b> in the <b>Prix &amp; Taxe</b> section:\n• <b>VAT 15%</b> — most goods and services\n• <b>VAT0</b> — zero-rated (e.g. exports)\n• <b>VATEX</b> — VAT-exempt\n<b>Excise Tax Rate (%)</b> is in the same section. If you're not sure, tap “❌ Not solved” and our EIMS specialist will decide.",
      },
      {
        am: "ያስቀምጡ (Save)። ከአሁን በኋላ የሚቆረጡ ደረሰኞች በአዲሱ ታክስ ይሰላሉ።",
        en: "Save. Receipts issued from now on use the new tax.",
      },
      {
        am: "<b>ቀደም ሲል በተሳሳተ ታክስ የተቆረጡ ደረሰኞች</b> ሊስተካከሉ አይችሉም፤ MoR ላይ የተመዘገበ ደረሰኝ አይቀየርም። በ<b>Credit / Debit Memo</b> ገጽ መመለስ አለባቸው። እንደዚህ ያሉ ደረሰኞች ካሉ “❌ አልተፈታም” ይጫኑ፤ የEIMS ባለሙያችን ያግዝዎታል።",
        en: "<b>Receipts already issued with the wrong tax</b> can't be edited — registered invoices are immutable at MoR. They're reversed from the <b>Credit / Debit Memo</b> page. If you have any, tap “❌ Not solved” and our EIMS specialist will help.",
      },
    ],
  },
  {
    id: "noirn",
    topic: "rcpt",
    category: "EIMS",
    queue: "L2_EIMS",
    ready: false, // waiting for Isaac: retry / resend behaviour
    title: { am: "ደረሰኝ IRN ወይም QR የለውም", en: "Receipt has no IRN / QR" },
    steps: [],
  },
  {
    id: "credit",
    topic: "rcpt",
    category: "EIMS",
    queue: "L2_EIMS",
    ready: false, // waiting for Isaac: credit / debit note steps
    title: { am: "በስህተት የተቆረጠ ደረሰኝ መመለስ (credit note)", en: "Reverse a wrong receipt (credit note)" },
    steps: [],
  },
  // ---------------- printer ----------------
  {
    id: "print",
    topic: "prn",
    category: "HW",
    ready: true,
    title: { am: "ፕሪንተሩ አያትምም", en: "Printer doesn't print" },
    steps: [
      {
        am: "ፕሪንተሩ መብራቱን፣ ወረቀቱ በትክክለኛው አቅጣጫ መግባቱን (የሚያትመው ጎን ወደ ውጭ) እና ክዳኑ በደንብ መዘጋቱን ያረጋግጡ። ቀይ መብራት ካለ ወረቀት አልቋል ወይም ክዳኑ ክፍት ነው።",
        en: "Check the printer is on, the paper roll is loaded the right way (print side facing out) and the cover is fully closed. A red light usually means no paper or an open cover.",
      },
      {
        am: "ገመዱ (USB) በሁለቱም በኩል በደንብ መሰካቱን ወይም ብሉቱዝ መገናኘቱን ያረጋግጡ። ፕሪንተሩን አጥፍተው፣ የወረቀት ማውጫ (FEED) ቁልፉን ይዘው መልሰው ሲያበሩት የሙከራ ገጽ ካተመ ፕሪንተሩ ጤነኛ ነው።",
        en: "Check the USB cable is firmly in on both ends, or that Bluetooth is connected. Switch the printer off, hold the FEED button and switch it on: if it prints a test page, the printer itself is fine.",
      },
      {
        am: "ደረሰኝ ሲያትሙ በሚወጣው የማተሚያ መስኮት (print dialog) ውስጥ፦ ትክክለኛው ፕሪንተር መመረጡን፣ የወረቀት መጠኑ 80mm (ወይም 58mm) መሆኑን እና margins “None” መሆኑን ያረጋግጡ።",
        en: "In the print dialog that opens when printing a receipt, check the right printer is selected, the paper size is 80mm (or 58mm) and margins are “None”.",
      },
      {
        am: "ፕሪንተሩንና browser-ኡን ዘግተው እንደገና ይክፈቱ፤ ከዚያ ደረሰኙን እንደገና ያትሙ።",
        en: "Close and reopen both the printer and the browser, then print the receipt again.",
      },
    ],
  },
];

export const ready = () => ARTICLES.filter((a) => a.ready && a.steps.length);
const article = (id: string) => ARTICLES.find((a) => a.id === id && a.ready && a.steps.length);
const tx = (l: L, lang: Lang) => l[lang] ?? l.am;

/** The whole fix in one message — what stays in the merchant's chat to come back to later */
export function fullSolution(a: Article, lang: Lang): string {
  const steps = a.steps.map((st, i) => `<b>${i + 1}.</b> ${tx(st, lang)}`).join("\n\n");
  return `📌 <b>${esc(tx(a.title, lang))}</b>\n\n${steps}`;
}

export function registerFaq(
  bot: Bot,
  _env: Env,
  db: Db,
  me: (ctx: Context) => Promise<User>,
  startTicket: (ctx: Context, u: User, draft: Draft) => Promise<void>,
  afterFix: (ctx: Context, u: User) => Promise<void>,
) {
  registerIssues(bot, _env, db, me, startTicket);

  const log = (a: string, u: number, outcome: string, step: number) =>
    db.faqEvent(a, u, outcome, step).catch((e) => console.log("faq log failed", String(e)));

  async function showTopics(ctx: Context, u: User) {
    const rows = TOPICS.map((tp) => [InlineKeyboard.text(`${tp.icon} ${tx(tp.title, u.lang)}`, `faq:t:${tp.id}`)]);
    const known = await issuesTopicRow(db, u.lang); // published known issues go first
    if (known) rows.unshift(known);
    rows.push([InlineKeyboard.text(t(u.lang, "faqNotListed"), "faq:other")]);
    rows.push([InlineKeyboard.text(t(u.lang, "btnBack"), "m:menu")]);
    await ctx.editMessageText(t(u.lang, "faqTopics"), { parse_mode: "HTML", reply_markup: InlineKeyboard.from(rows) });
  }

  bot.callbackQuery("m:faq", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    await showTopics(ctx, u);
  });

  bot.callbackQuery(/^faq:t:(\w+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const tp = TOPICS.find((x) => x.id === ctx.match[1]);
    if (!tp) return showTopics(ctx, u);
    const list = ready().filter((a) => a.topic === tp.id);
    const issues = await issueRowsForTopic(db, tp.id, u.lang);
    const rows = [...issues, ...list.map((a) => [InlineKeyboard.text(tx(a.title, u.lang), `faq:a:${a.id}`)])];
    rows.push([InlineKeyboard.text(t(u.lang, "faqNotListed"), `faq:other:${tp.id}`)]);
    rows.push([InlineKeyboard.text(t(u.lang, "btnBack"), "m:faq")]);
    const head = `${tp.icon} <b>${esc(tx(tp.title, u.lang))}</b>\n\n${t(u.lang, list.length || issues.length ? "faqPick" : "faqTopicSoon")}`;
    await ctx.editMessageText(head, { parse_mode: "HTML", reply_markup: InlineKeyboard.from(rows) });
  });

  async function showStep(ctx: Context, u: User, a: Article, n: number) {
    const total = a.steps.length;
    const last = n === total;
    const body = `<b>${esc(tx(a.title, u.lang))}</b>\n${t(u.lang, "faqStepOf", { n: String(n), total: String(total) })}\n\n${tx(a.steps[n - 1], u.lang)}`;
    const rows = [];
    if (a.templateOnStep === n) rows.push([InlineKeyboard.text(t(u.lang, "tplButton"), "tpl:me")]);
    if (!last) rows.push([InlineKeyboard.text(t(u.lang, "faqNext"), `faq:s:${a.id}:${n + 1}`)]);
    rows.push([InlineKeyboard.text(t(u.lang, "faqSolved"), `faq:ok:${a.id}:${n}`), InlineKeyboard.text(t(u.lang, "faqNotSolved"), `faq:no:${a.id}:${n}`)]);
    if (n > 1) rows.push([InlineKeyboard.text(t(u.lang, "faqPrev"), `faq:s:${a.id}:${n - 1}`)]);
    rows.push([InlineKeyboard.text(t(u.lang, "btnBack"), `faq:t:${a.topic}`)]);
    await ctx.editMessageText(body, { parse_mode: "HTML", reply_markup: InlineKeyboard.from(rows), link_preview_options: { is_disabled: true } });
  }

  bot.callbackQuery(/^faq:a:(\w+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const a = article(ctx.match[1]);
    if (!a) return showTopics(ctx, u);
    await log(a.id, u.tg_id, "opened", 1);
    await showStep(ctx, u, a, 1);
  });

  bot.callbackQuery(/^faq:s:(\w+):(\d+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const a = article(ctx.match[1]);
    const n = Number(ctx.match[2]);
    if (!a || n < 1 || n > a.steps.length) return showTopics(ctx, u);
    await showStep(ctx, u, a, n);
  });

  bot.callbackQuery(/^faq:ok:(\w+):(\d+)$/, async (ctx) => {
    const u = await me(ctx);
    const a = article(ctx.match[1]);
    await ctx.answerCallbackQuery({ text: "👍" });
    if (a) await log(a.id, u.tg_id, "solved", Number(ctx.match[2]));
    // the message becomes the complete solution and stays in the chat; a fresh menu follows
    await ctx.editMessageText(a ? `${fullSolution(a, u.lang)}\n\n✅ ${t(u.lang, "faqGlad")}` : t(u.lang, "faqGlad"), {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    });
    await afterFix(ctx, u);
  });

  bot.callbackQuery(/^faq:no:(\w+):(\d+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const a = article(ctx.match[1]);
    if (!a) return showTopics(ctx, u);
    const n = Number(ctx.match[2]);
    await log(a.id, u.tg_id, "not_solved", n);
    // keep the full solution in the chat; the ticket questions come as new messages below it
    await ctx.editMessageText(fullSolution(a, u.lang), { parse_mode: "HTML", link_preview_options: { is_disabled: true } }).catch(() => undefined);
    await startTicket(ctx, u, {
      category: a.category,
      queue: a.queue,
      faq: `${tx(a.title, "am")} — ደረጃ ${n}/${a.steps.length} ላይ አልተፈታም`,
      faqId: a.id,
    });
  });

  // problem not in the list → normal ticket, with the topic noted
  bot.callbackQuery(/^faq:other(?::(\w+))?$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const tp = TOPICS.find((x) => x.id === ctx.match[1]);
    if (tp) await log(`topic:${tp.id}`, u.tg_id, "not_listed", 0);
    await ctx.deleteMessage().catch(() => undefined); // the topic list; the ticket questions follow as new messages
    await startTicket(ctx, u, tp ? { category: topicCategory(tp.id), faq: `ርዕስ፦ ${tx(tp.title, "am")} — ችግሩ በፈጣን መፍትሄዎች ውስጥ የለም` } : {});
  });

  // staff: which quick fixes work
  bot.chatType("private").command("faqstats", async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!st || !["ADMIN", "LEAD"].includes(st.role)) return;
    const rows = await db.faqStats(30);
    if (!rows.length) return void (await ctx.reply("ባለፉት 30 ቀናት ፈጣን መፍትሄዎች ጥቅም ላይ አልዋሉም።"));
    const name = (id: string) => {
      if (id.startsWith("topic:")) return `${TOPICS.find((x) => `topic:${x.id}` === id)?.title.am ?? id} — (የለም)`;
      return ARTICLES.find((x) => x.id === id)?.title.am ?? id;
    };
    const lines = rows.map((r) => {
      const rate = r.opened ? Math.round((r.solved / r.opened) * 100) : 0;
      return `• ${esc(name(r.article))}\n   ተከፍቷል ${r.opened} · ✅ ${r.solved} · ❌ ${r.not_solved}${r.opened ? ` · ${rate}% ተፈቷል` : ""}${r.not_listed ? ` · የለም ${r.not_listed}` : ""}`;
    });
    await ctx.reply(`<b>📚 ፈጣን መፍትሄዎች — ያለፉት 30 ቀናት</b>\n\n${lines.join("\n")}`, { parse_mode: "HTML" });
  });
}

/** Ticket category for a topic, used when the problem isn't listed */
function topicCategory(topic: string): string {
  return { rcpt: "EIMS", cert: "CERT", prn: "HW", acc: "OTHER", item: "STOCK", net: "NET", rep: "OTHER" }[topic] ?? "OTHER";
}
