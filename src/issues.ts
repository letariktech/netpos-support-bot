import { Api, Bot, Context, InlineKeyboard } from "grammy";
import type { Db } from "./db";
import { t } from "./i18n";
import type { Draft, Env, Lang, Role, User } from "./types";
import { QUEUES } from "./types";
import { esc } from "./util";

/**
 * Known issues: problems in mposmaster that we already know about and are fixing.
 *
 * - Staff add them (Admin app → ⚠️ ችግሮች, or the seeded drafts) and publish them.
 * - Merchants see published ones at the top of Quick fixes: what's happening, what to do meanwhile,
 *   and "🔔 I have this too — tell me when it's fixed". They can still open a ticket.
 * - When staff mark an issue fixed, everyone who said "I have this" gets a message, and the
 *   tickets opened from it get a note in their topic.
 *
 * Status: draft (staff only) → open (merchants see it) → fixed.
 */

export type IssueStatus = "draft" | "open" | "fixed";

export interface KnownIssue {
  id: number;
  topic: string; // quick-fix topic id (rcpt, cert, prn, acc, item, net, rep)
  category: string; // ticket category if the merchant opens a ticket
  queue: Role | null;
  title_am: string;
  title_en: string;
  body_am: string;
  body_en: string;
  status: IssueStatus;
  fix_am: string | null;
  fix_en: string | null;
  created_by: number | null;
  created_at: string;
  published_at: string | null;
  fixed_at: string | null;
  fixed_by: number | null;
}

/** Starting drafts from the 2 Dec 2026 review. Staff check the wording and publish them in the Admin app. */
export const SEED_ISSUES: Omit<KnownIssue, "id" | "status" | "fix_am" | "fix_en" | "created_by" | "created_at" | "published_at" | "fixed_at" | "fixed_by">[] = [
  {
    topic: "rcpt",
    category: "EIMS",
    queue: "L2_EIMS",
    title_am: "ደረሰኙ ላይ ያለው ቫት ወይም ጠቅላላ ብር ከሽያጩ ይለያል",
    title_en: "Receipt shows a different VAT or total than the sale",
    body_am:
      "በአንዳንድ ዕቃዎች የታተመው ደረሰኝ ቫትን 5% አድርጎ ያሳያል፤ በሽያጭ ዝርዝሩ (Sales) ላይ ግን ትክክለኛው 15% ይታያል። ችግሩን አውቀነዋል፤ እያስተካከልነው ነው።\n\n<b>እስከዚያው፦</b> ሽያጭዎን እንደተለመደው ይቀጥሉ። ትክክለኛው የሽያጭ መጠን በ<b>Sales</b> ዝርዝሩ ላይ ያለው ነው።",
    body_en:
      "On some items the printed receipt shows VAT as 5%, while the <b>Sales</b> list shows the correct 15%. We know about it and are fixing it.\n\n<b>Meanwhile:</b> keep selling as usual. The correct sale amount is the one in the <b>Sales</b> list.",
  },
  {
    topic: "rep",
    category: "OTHER",
    queue: null,
    title_am: "የታክስ ሪፖርቱ (Product Taxes) 0 ያሳያል",
    title_en: "The tax report (Product Taxes) shows 0",
    body_am:
      "<b>Reports → Product Taxes</b> ለሁሉም ቀናት ቫትን 0 ያሳያል። ችግሩን አውቀነዋል፤ እያስተካከልነው ነው።\n\n<b>እስከዚያው፦</b> <b>Sales</b> ገጽ ላይ <b>Export as CSV</b> ብለው የ<b>VAT</b> አምዱን በExcel ይደምሩ።",
    body_en:
      "<b>Reports → Product Taxes</b> shows VAT as 0 for every day. We know about it and are fixing it.\n\n<b>Meanwhile:</b> on the <b>Sales</b> page press <b>Export as CSV</b> and add up the <b>VAT</b> column in Excel.",
  },
  {
    topic: "rcpt",
    category: "EIMS",
    queue: "L2_EIMS",
    title_am: "የዱቤ (Pay Later) ሽያጭ ክፍያ መቀበል አልቻልኩም",
    title_en: "Can't record payment for a Pay Later sale",
    body_am:
      "የዱቤ ሽያጭ ክፍያ ሲሰበሰብ የሚወጣው ደረሰኝ (CRV) ስህተት ያሳያል። ችግሩን አውቀነዋል፤ እያስተካከልነው ነው።\n\n<b>እስከዚያው፦</b> ክፍያውን ይቀበሉ፤ የደረሰኙን ቁጥር፣ ቀኑን እና መጠኑን ይያዙ። ሲስተካከል በሲስተሙ ውስጥ እንዲመዘገብ ከታች \"🔔\" ይጫኑ።",
    body_en:
      "The receipt for collecting a Pay Later payment (CRV) shows an error. We know about it and are fixing it.\n\n<b>Meanwhile:</b> take the payment and note the receipt number, date and amount. Tap \"🔔\" below so it's recorded in the system once fixed.",
  },
  {
    topic: "cert",
    category: "CERT",
    queue: "L2_ONBOARD",
    title_am: "አዲሱ ቅርንጫፌ \"Pending Approval\" ላይ ቆሟል",
    title_en: "My new branch is stuck at \"Pending Approval\"",
    body_am:
      "አዲስ ቅርንጫፍ የሚጸድቀው በNetPOS ቡድን ነው፤ የማጽደቂያ ገጹ ገና እየተሰራ ነው። ቅርንጫፍዎ እንዲጸድቅ ከታች \"🎫 ቲኬት ክፈት\" ይጫኑ፤ የቅርንጫፉን ስም ይጻፉ።",
    body_en:
      "New branches are approved by the NetPOS team, and the approval page is still being built. To get your branch approved, tap \"🎫 Open a ticket\" below and write the branch name.",
  },
  {
    topic: "rcpt",
    category: "EIMS",
    queue: "L2_EIMS",
    title_am: "ደረሰኙ ላይ ያለው QR በMoR መተግበሪያ አይነበብም",
    title_en: "The receipt QR doesn't open in the MoR app",
    body_am:
      "መደብርዎ ከገቢዎች ሚኒስቴር (MoR) ጋር የሚገናኝበት ሰርተፊኬት ገና በሂደት ላይ ነው። እስከዚያው የሚወጡ ደረሰኞች በMoR አልተመዘገቡም፤ QR-ውም በMoR መተግበሪያ አይከፈትም።\n\nግንኙነቱ ሲጠናቀቅ እናሳውቅዎታለን፤ ከታች \"🔔\" ይጫኑ።",
    body_en:
      "The certificate that connects your store to the Ministry of Revenues (MoR) is still in progress. Until then, receipts aren't registered with MoR and the QR won't open in the MoR app.\n\nWe'll tell you when the connection is done; tap \"🔔\" below.",
  },
];

const S = {
  listHead: { am: "⚠️ <b>የታወቁ ችግሮች</b>\n\nእነዚህን ችግሮች አውቀናቸዋል፤ እያስተካከልናቸው ነው። የእርስዎ ችግር ከነዚህ አንዱ ከሆነ ይምረጡት።", en: "⚠️ <b>Known issues</b>\n\nWe know about these and are fixing them. If your problem is one of them, pick it." },
  topicsButton: { am: "⚠️ የታወቁ ችግሮች ({n})", en: "⚠️ Known issues ({n})" },
  working: { am: "🛠 <i>እየተስተካከለ ነው</i>", en: "🛠 <i>Being fixed</i>" },
  fixedTag: { am: "✅ <i>ተስተካክሏል</i>", en: "✅ <i>Fixed</i>" },
  btnMe: { am: "🔔 ይህ ችግር አለብኝ — ሲስተካከል አሳውቁኝ", en: "🔔 I have this — tell me when it's fixed" },
  btnMeDone: { am: "✅ ሲስተካከል እናሳውቅዎታለን", en: "✅ We'll tell you when it's fixed" },
  btnTicket: { am: "🎫 ቲኬት ክፈት", en: "🎫 Open a ticket" },
  subscribed: { am: "✅ ተመዝግበዋል። ችግሩ ሲስተካከል እዚሁ መልእክት ይደርስዎታል።", en: "✅ Done. You'll get a message here when it's fixed." },
  notifyHead: { am: "✅ <b>ተስተካክሏል፦</b> {title}", en: "✅ <b>Fixed:</b> {title}" },
  notifyTail: { am: "አሁንም ችግሩ ካለ እዚሁ ይጻፉልን ወይም ቲኬት ይክፈቱ።", en: "If you still have the problem, write to us here or open a ticket." },
};
const s = (k: keyof typeof S, lang: Lang, vars: Record<string, string> = {}) =>
  Object.entries(vars).reduce((acc, [k2, v]) => acc.replaceAll(`{${k2}}`, v), S[k][lang] ?? S[k].am);

export const issueTitle = (i: KnownIssue, lang: Lang) => (lang === "en" ? i.title_en || i.title_am : i.title_am || i.title_en);
const issueBody = (i: KnownIssue, lang: Lang) => (lang === "en" ? i.body_en || i.body_am : i.body_am || i.body_en);
const issueFix = (i: KnownIssue, lang: Lang) => (lang === "en" ? i.fix_en || i.fix_am : i.fix_am || i.fix_en) ?? "";

// ---------------- data ----------------

export async function seedIssues(env: Env) {
  const n = (await env.DB.prepare("SELECT COUNT(*) n FROM known_issues").first<{ n: number }>())?.n ?? 0;
  if (n) return;
  await env.DB.batch(
    SEED_ISSUES.map((i) =>
      env.DB.prepare(
        "INSERT INTO known_issues (topic, category, queue, title_am, title_en, body_am, body_en, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft')",
      ).bind(i.topic, i.category, i.queue, i.title_am, i.title_en, i.body_am, i.body_en),
    ),
  );
}

export async function openIssues(db: Db, topic?: string): Promise<KnownIssue[]> {
  const q = topic
    ? db.raw.prepare("SELECT * FROM known_issues WHERE status = 'open' AND topic = ? ORDER BY id").bind(topic)
    : db.raw.prepare("SELECT * FROM known_issues WHERE status = 'open' ORDER BY id");
  return (await q.all<KnownIssue>()).results ?? [];
}

export async function getIssue(db: Db, id: number): Promise<KnownIssue | null> {
  return db.raw.prepare("SELECT * FROM known_issues WHERE id = ?").bind(id).first<KnownIssue>();
}

export async function listIssues(db: Db) {
  return (
    (
      await db.raw
        .prepare(
          `SELECT i.*, (SELECT COUNT(*) FROM known_issue_subs s WHERE s.issue_id = i.id) AS subs,
             (SELECT COUNT(*) FROM known_issue_subs s WHERE s.issue_id = i.id AND s.ticket_id IS NOT NULL) AS tickets
           FROM known_issues i
           WHERE i.status != 'fixed' OR i.fixed_at >= datetime('now','-30 days')
           ORDER BY CASE i.status WHEN 'open' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END, i.id DESC`,
        )
        .all<KnownIssue & { subs: number; tickets: number }>()
    ).results ?? []
  );
}

async function subscribe(db: Db, issueId: number, merchantId: number, ticketId?: number) {
  await db.raw
    .prepare(
      `INSERT INTO known_issue_subs (issue_id, merchant_id, ticket_id) VALUES (?, ?, ?)
       ON CONFLICT(issue_id, merchant_id) DO UPDATE SET ticket_id = COALESCE(excluded.ticket_id, known_issue_subs.ticket_id)`,
    )
    .bind(issueId, merchantId, ticketId ?? null)
    .run();
}
async function isSubscribed(db: Db, issueId: number, merchantId: number) {
  return !!(await db.raw.prepare("SELECT 1 x FROM known_issue_subs WHERE issue_id = ? AND merchant_id = ?").bind(issueId, merchantId).first());
}

/** Called after a ticket is created from a known issue: link it so the topic hears about the fix */
export async function linkIssueTicket(db: Db, faqId: string | undefined, merchantId: number, ticketId: number) {
  const m = faqId?.match(/^ki:(\d+)$/);
  if (m) await subscribe(db, Number(m[1]), merchantId, ticketId);
}

export interface IssueInput {
  topic: string;
  category: string;
  queue: Role | null;
  title_am: string;
  title_en: string;
  body_am: string;
  body_en: string;
}

export function validateIssue(b: Record<string, unknown>): IssueInput | string {
  const str = (k: string, max: number) => String(b[k] ?? "").trim().slice(0, max);
  const v: IssueInput = {
    topic: str("topic", 10),
    category: str("category", 10) || "OTHER",
    queue: (str("queue", 12) || null) as Role | null,
    title_am: str("title_am", 120),
    title_en: str("title_en", 120),
    body_am: str("body_am", 1500),
    body_en: str("body_en", 1500),
  };
  if (!["rcpt", "cert", "prn", "acc", "item", "net", "rep"].includes(v.topic)) return "ርዕስ (topic) ይምረጡ";
  if (v.queue && !QUEUES.includes(v.queue)) return "bad queue";
  if (!v.title_am && !v.title_en) return "ርዕስ ያስገቡ";
  if (!v.body_am && !v.body_en) return "ማብራሪያ ያስገቡ";
  return v;
}

export async function createIssue(db: Db, v: IssueInput, by: number): Promise<number> {
  const r = await db.raw
    .prepare(
      "INSERT INTO known_issues (topic, category, queue, title_am, title_en, body_am, body_en, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?) RETURNING id",
    )
    .bind(v.topic, v.category, v.queue, v.title_am, v.title_en, v.body_am, v.body_en, by)
    .first<{ id: number }>();
  return r!.id;
}

export async function updateIssue(db: Db, id: number, v: IssueInput) {
  await db.raw
    .prepare("UPDATE known_issues SET topic = ?, category = ?, queue = ?, title_am = ?, title_en = ?, body_am = ?, body_en = ? WHERE id = ?")
    .bind(v.topic, v.category, v.queue, v.title_am, v.title_en, v.body_am, v.body_en, id)
    .run();
}

export async function publishIssue(db: Db, id: number) {
  await db.raw.prepare("UPDATE known_issues SET status = 'open', published_at = COALESCE(published_at, datetime('now')) WHERE id = ? AND status = 'draft'").bind(id).run();
}
export async function unpublishIssue(db: Db, id: number) {
  await db.raw.prepare("UPDATE known_issues SET status = 'draft' WHERE id = ? AND status = 'open'").bind(id).run();
}

/**
 * Mark fixed and tell everyone who said "I have this". Returns how many merchants were told.
 * Each merchant is told once (notified_at), so a second call after a reopen only tells new ones.
 */
export async function fixIssue(api: Api, db: Db, id: number, fixAm: string, fixEn: string, by: number, byName: string): Promise<{ notified: number; failed: number }> {
  const i = await getIssue(db, id);
  if (!i || i.status === "fixed") return { notified: 0, failed: 0 };
  await db.raw
    .prepare("UPDATE known_issues SET status = 'fixed', fix_am = ?, fix_en = ?, fixed_at = datetime('now'), fixed_by = ? WHERE id = ?")
    .bind(fixAm.slice(0, 1000) || null, fixEn.slice(0, 1000) || null, by, id)
    .run();
  const fixed = (await getIssue(db, id))!;
  const subs =
    (
      await db.raw
        .prepare(
          `SELECT s.merchant_id, s.ticket_id, u.lang FROM known_issue_subs s LEFT JOIN users u ON u.tg_id = s.merchant_id
           WHERE s.issue_id = ? AND s.notified_at IS NULL`,
        )
        .bind(id)
        .all<{ merchant_id: number; ticket_id: number | null; lang: Lang | null }>()
    ).results ?? [];
  let notified = 0,
    failed = 0;
  const gid = await db.groupId();
  for (const sub of subs) {
    const lang: Lang = sub.lang === "en" ? "en" : "am";
    const fix = issueFix(fixed, lang);
    const text = `${s("notifyHead", lang, { title: esc(issueTitle(fixed, lang)) })}${fix ? `\n\n${esc(fix)}` : ""}\n\n${s("notifyTail", lang)}`;
    try {
      await api.sendMessage(sub.merchant_id, text, { parse_mode: "HTML" });
      await db.raw.prepare("UPDATE known_issue_subs SET notified_at = datetime('now') WHERE issue_id = ? AND merchant_id = ?").bind(id, sub.merchant_id).run();
      notified++;
    } catch (e) {
      console.log("issue notify failed", sub.merchant_id, String(e));
      failed++;
    }
    if (sub.ticket_id && gid) {
      const tk = await db.ticket(sub.ticket_id);
      if (tk?.topic_id && tk.status !== "closed") {
        await api
          .sendMessage(gid, `✅ የታወቀው ችግር ተስተካክሏል፦ <b>${esc(fixed.title_am || fixed.title_en)}</b> (${esc(byName)})። ነጋዴው መልእክት ደርሶታል፤ ካረጋገጠ ቲኬቱን ይዝጉት።`, {
            parse_mode: "HTML",
            message_thread_id: tk.topic_id,
          })
          .catch(() => undefined);
        await db.event(tk.id, by, "note", `known issue #${id} fixed`).catch(() => undefined);
      }
    }
  }
  return { notified, failed };
}

export async function reopenIssue(db: Db, id: number) {
  await db.raw.prepare("UPDATE known_issues SET status = 'open', fixed_at = NULL, fixed_by = NULL WHERE id = ? AND status = 'fixed'").bind(id).run();
}

// ---------------- merchant side ----------------

/** The "⚠️ Known issues (n)" row for the quick-fix topic list, if any are published */
export async function issuesTopicRow(db: Db, lang: Lang) {
  const n = (await openIssues(db)).length;
  return n ? [InlineKeyboard.text(s("topicsButton", lang, { n: String(n) }), "ki:list")] : null;
}

/** Published issues for one quick-fix topic, shown above its articles */
export async function issueRowsForTopic(db: Db, topic: string, lang: Lang) {
  return (await openIssues(db, topic)).map((i) => [InlineKeyboard.text(`⚠️ ${issueTitle(i, lang)}`, `ki:v:${i.id}`)]);
}

export function registerIssues(
  bot: Bot,
  _env: Env,
  db: Db,
  me: (ctx: Context) => Promise<User>,
  startTicket: (ctx: Context, u: User, draft: Draft) => Promise<void>,
) {
  const log = (id: number, u: number, outcome: string) => db.faqEvent(`ki:${id}`, u, outcome, 0).catch(() => undefined);

  async function view(ctx: Context, u: User, i: KnownIssue) {
    const subbed = await isSubscribed(db, i.id, u.tg_id);
    const body = `⚠️ <b>${esc(issueTitle(i, u.lang))}</b>\n${s(i.status === "fixed" ? "fixedTag" : "working", u.lang)}\n\n${issueBody(i, u.lang)}`;
    const kb = new InlineKeyboard();
    if (i.status === "open") kb.text(subbed ? s("btnMeDone", u.lang) : s("btnMe", u.lang), `ki:me:${i.id}`).row();
    kb.text(s("btnTicket", u.lang), `ki:tk:${i.id}`).row();
    kb.text(t(u.lang, "btnBack"), "ki:list");
    await ctx.editMessageText(body, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
  }

  bot.callbackQuery("ki:list", async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const list = await openIssues(db);
    const rows = list.map((i) => [InlineKeyboard.text(`⚠️ ${issueTitle(i, u.lang)}`, `ki:v:${i.id}`)]);
    rows.push([InlineKeyboard.text(t(u.lang, "btnBack"), "m:faq")]);
    await ctx.editMessageText(s("listHead", u.lang), { parse_mode: "HTML", reply_markup: InlineKeyboard.from(rows) });
  });

  bot.callbackQuery(/^ki:v:(\d+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const i = await getIssue(db, Number(ctx.match[1]));
    if (!i || i.status === "draft") {
      await ctx.editMessageText(t(u.lang, "faqTopics"), { reply_markup: new InlineKeyboard().text(t(u.lang, "btnBack"), "m:faq") });
      return;
    }
    await log(i.id, u.tg_id, "opened");
    await view(ctx, u, i);
  });

  bot.callbackQuery(/^ki:me:(\d+)$/, async (ctx) => {
    const u = await me(ctx);
    const i = await getIssue(db, Number(ctx.match[1]));
    if (!i || i.status !== "open") return void (await ctx.answerCallbackQuery());
    if (!(await isSubscribed(db, i.id, u.tg_id))) {
      await subscribe(db, i.id, u.tg_id);
      await log(i.id, u.tg_id, "subscribed");
    }
    await ctx.answerCallbackQuery({ text: s("subscribed", u.lang), show_alert: true });
    await view(ctx, u, i).catch(() => undefined); // button turns into "✅ we'll tell you"
  });

  bot.callbackQuery(/^ki:tk:(\d+)$/, async (ctx) => {
    const u = await me(ctx);
    await ctx.answerCallbackQuery();
    const i = await getIssue(db, Number(ctx.match[1]));
    if (!i || i.status === "draft") return;
    await log(i.id, u.tg_id, "ticket");
    // the issue text stays in the chat; the ticket questions follow below it
    await ctx
      .editMessageText(`⚠️ <b>${esc(issueTitle(i, u.lang))}</b>\n\n${issueBody(i, u.lang)}`, { parse_mode: "HTML", link_preview_options: { is_disabled: true } })
      .catch(() => undefined);
    await startTicket(ctx, u, {
      category: i.category,
      queue: i.queue ?? undefined,
      faq: `⚠️ የታወቀ ችግር #${i.id}፦ ${i.title_am || i.title_en}`,
      faqId: `ki:${i.id}`,
    });
  });

  // staff: /issues lists them, with how many merchants are waiting
  bot.chatType("private").command("issues", async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!st) return;
    const rows = await listIssues(db);
    if (!rows.length) return void (await ctx.reply("የታወቀ ችግር አልተመዘገበም። ለመጨመር፦ /admin → ⚠️ ችግሮች"));
    const tag = { open: "🟠 ታትሟል", draft: "📝 ረቂቅ", fixed: "✅ ተስተካክሏል" } as const;
    const lines = rows.map((r) => `#${r.id} ${tag[r.status]} — ${esc(r.title_am || r.title_en)}\n   🔔 ${r.subs} ነጋዴ · 🎫 ${r.tickets} ቲኬት`);
    await ctx.reply(`<b>⚠️ የታወቁ ችግሮች</b>\n\n${lines.join("\n")}\n\nማስተካከያ ሲደርስ፦ /fixed &lt;ቁጥር&gt; &lt;ማብራሪያ&gt; ወይም /admin → ⚠️ ችግሮች`, { parse_mode: "HTML" });
  });

  // staff: /fixed 3 The VAT is now correct on all receipts
  bot.chatType("private").command("fixed", async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!st || !["ADMIN", "LEAD"].includes(st.role)) return;
    const m = (ctx.match ?? "").trim().match(/^#?(\d+)\s*([\s\S]*)$/);
    if (!m) return void (await ctx.reply("አጠቃቀም፦ /fixed <ቁጥር> <ለነጋዴው የሚላክ ማብራሪያ>\nቁጥሮቹን ለማየት፦ /issues"));
    const i = await getIssue(db, Number(m[1]));
    if (!i) return void (await ctx.reply("እንደዚህ ያለ ቁጥር የለም። /issues ይመልከቱ።"));
    if (i.status === "fixed") return void (await ctx.reply("ይህ ችግር ቀድሞ ተስተካክሏል ተብሏል።"));
    const r = await fixIssue(ctx.api, db, i.id, m[2].trim(), "", st.tg_id, st.name);
    await ctx.reply(`✅ #${i.id} ተስተካክሏል ተብሏል። ${r.notified} ነጋዴ መልእክት ደርሶታል${r.failed ? `፤ ${r.failed} አልደረሰም (ቦቱን አግደውት ሊሆን ይችላል)` : ""}።`);
  });
}

