import { Api } from "grammy";
import { ARTICLES, TOPICS } from "./faq";
import { Db } from "./db";
import { CATEGORIES } from "./i18n";
import { openTicketTopic } from "./tickets";
import { ticketNo } from "./util";
import { sendSms, smsEnabled, smsText } from "./sms";
import type { KnownIssue } from "./issues";
import type { Env, User } from "./types";
import { siteState, uptimeStats, type SiteState } from "./uptime";

/**
 * Public Help Center at /help (and /status): a searchable copy of the bot's quick fixes, the published
 * known issues as a status page, and how to reach support. Same content as the bot, so staff edit it
 * once (faq.ts / Admin app) and both update. Covers MoR's support-center checklist items: support/FAQ
 * page, searchable knowledge base, status page, ticketing entry point.
 */

let cachedBot: string | null = null;
async function botUsername(env: Env): Promise<string> {
  if (!cachedBot) {
    try {
      cachedBot = (await new Api(env.BOT_TOKEN).getMe()).username ?? null;
    } catch {
      /* fall back below */
    }
  }
  return cachedBot ?? "netpos_suport_bot";
}

const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Staff-written text: escape everything, then allow back only <b>, <i>, <code> and line breaks */
export function safeRich(s: string): string {
  return escHtml(s)
    .replace(/&lt;(\/?)(b|i|code)&gt;/g, "<$1$2>")
    .replace(/\n/g, "<br>");
}
/** Our own article text (trusted, Telegram HTML subset) → page HTML */
const rich = (s: string) => s.replace(/\n/g, "<br>");

type Issue = Pick<KnownIssue, "id" | "topic" | "title_am" | "title_en" | "body_am" | "body_en" | "status" | "fix_am" | "fix_en" | "published_at" | "fixed_at">;

export async function helpPage(env: Env): Promise<Response> {
  const db = new Db(env);
  let issues: Issue[] = [];
  try {
    issues =
      (
        await db.raw
          .prepare(
            `SELECT id, topic, title_am, title_en, body_am, body_en, status, fix_am, fix_en, published_at, fixed_at FROM known_issues
             WHERE status = 'open' OR (status = 'fixed' AND published_at IS NOT NULL AND fixed_at >= datetime('now','-14 days'))
             ORDER BY status = 'open' DESC, COALESCE(fixed_at, published_at) DESC`,
          )
          .all<Issue>()
      ).results ?? [];
  } catch (e) {
    console.log("help: issues unavailable", String(e));
  }
  const bot = await botUsername(env);
  let site: SiteState | null = null;
  let uptime: { pct24h: number | null; pct7d: number | null } | null = null;
  try {
    site = await siteState(db);
    uptime = await uptimeStats(db);
  } catch (e) {
    console.log("help: uptime unavailable", String(e));
  }
  const html = renderHelp({ issues, bot, phone: env.SUPPORT_PHONE, email: env.SUPPORT_EMAIL, website: env.WEBSITE_URL, site, uptime });
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" },
  });
}

/**
 * Web ticket (for merchants without Telegram): name, phone, problem → a normal ticket in the staff group,
 * marked 🌐 so staff know to call back. Spam guards: hidden honeypot field, 3 per phone per day,
 * 30 per hour overall.
 */
export async function webTicket(request: Request, env: Env, apiOverride?: Api): Promise<Response> {
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const str = (k: string, max: number) => String(b[k] ?? "").trim().slice(0, max);
  if (str("website", 100)) return json({ ok: true, no: "NP-0" }); // honeypot: bots fill every field
  const name = str("name", 60);
  const phoneRaw = str("phone", 20).replace(/[\s-]/g, "");
  const tin = str("tin", 10).replace(/\D/g, "");
  const category = CATEGORIES.some((c) => c.id === str("category", 10)) ? str("category", 10) : "OTHER";
  const text = str("text", 1000);
  const m = phoneRaw.match(/^(?:\+?251|0)?([79]\d{8})$/);
  if (name.length < 2) return json({ error: "name" }, 400);
  if (!m) return json({ error: "phone" }, 400);
  if (tin && tin.length !== 10) return json({ error: "tin" }, 400);
  if (text.length < 10) return json({ error: "text" }, 400);
  const phone = "+251" + m[1];
  const db = new Db(env);
  const perPhone = await db.raw
    .prepare("SELECT COUNT(*) n FROM tickets t JOIN users u ON u.tg_id = t.merchant_id WHERE t.kind = 'web' AND u.phone = ? AND t.created_at >= datetime('now','-1 day')")
    .bind(phone)
    .first<{ n: number }>();
  const lastHour = await db.raw.prepare("SELECT COUNT(*) n FROM tickets WHERE kind = 'web' AND created_at >= datetime('now','-1 hour')").first<{ n: number }>();
  if ((perPhone?.n ?? 0) >= 3 || (lastHour?.n ?? 0) >= 30) return json({ error: "limit" }, 429);

  // a web visitor has no Telegram account: a negative id keeps them apart from real users
  const uid = -(Date.now() * 1000 + Math.floor(Math.random() * 1000)); // unique even for two forms in the same millisecond
  await db.raw.prepare("INSERT INTO users (tg_id, lang, kind, first_name, phone, tin) VALUES (?, ?, 'web', ?, ?, ?)").bind(uid, str("lang", 2) === "en" ? "en" : "am", name, phone, tin || null).run();
  const user = (await db.user(uid)) as User;
  const tk = await db.createTicket({
    merchant_id: uid,
    kind: "web",
    tin: tin || null,
    category,
    priority: "P3",
    queue: CATEGORIES.find((c) => c.id === category)?.queue ?? "L1",
    note: smsEnabled(env)
      ? `🌐 ከድህረ ገጹ (Help Center) የመጣ — ደንበኛው ቴሌግራም ላይ የለም። እዚህ የሚጽፉት መልእክት በSMS ይደርሰዋል (እስከ 300 ፊደል)፤ ወይም ይደውሉ፦ ${phone}`
      : `🌐 ከድህረ ገጹ (Help Center) የመጣ — ደንበኛው ቴሌግራም ላይ የለም፤ በስልክ ይደውሉ፦ ${phone}`,
  });
  await db.event(tk.id, null, "created", text.slice(0, 200));
  const api = apiOverride ?? new Api(env.BOT_TOKEN);
  let ok = false;
  try {
    ok = await openTicketTopic(api, env, db, tk, user, []);
    const gid = await db.groupId();
    if (ok && gid && tk.topic_id) {
      await api.sendMessage(gid, `🌐 <b>${escHtml(name)}</b> · 📱 ${escHtml(phone)}${tin ? ` · TIN ${tin}` : ""}\n\n${escHtml(text)}`, {
        parse_mode: "HTML",
        message_thread_id: tk.topic_id,
      });
    }
  } catch (e) {
    console.log("web ticket topic failed", String(e));
  }
  if (!ok) return json({ error: "down" }, 503);
  if (smsEnabled(env)) {
    const r = await sendSms(env, db, phone, smsText(user.lang, "confirm", { id: tk.id, phone: env.SUPPORT_PHONE }), "confirm", tk.id);
    const gid = await db.groupId();
    if (gid && tk.topic_id) {
      await api
        .sendMessage(gid, r.ok ? "📱 የማረጋገጫ SMS ለደንበኛው ተልኳል።" : `⚠️ የማረጋገጫ SMS አልተላከም (${r.error ?? r.skipped ?? ""})።`, { message_thread_id: tk.topic_id })
        .catch(() => undefined);
    }
  }
  return json({ ok: true, no: ticketNo(tk.id) });
}

const dateOf = (s: string | null) => {
  if (!s) return "";
  const d = new Date(s.replace(" ", "T") + "Z");
  return d.toLocaleDateString("en-GB", { timeZone: "Africa/Addis_Ababa", day: "numeric", month: "short", year: "numeric" });
};

/** Both languages are in the page; the toggle shows one. Text pairs render as two spans. */
const both = (am: string, en: string) => `<span lang="am">${am}</span><span lang="en">${en || am}</span>`;

export function renderHelp(o: {
  issues: Issue[];
  bot: string;
  phone: string;
  email: string;
  website: string;
  site?: SiteState | null;
  uptime?: { pct24h: number | null; pct7d: number | null } | null;
}): string {
  const down = !!o.site?.down;
  const downSince = o.site?.since
    ? new Date(o.site.since).toLocaleTimeString("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit" })
    : "";
  const open = o.issues.filter((i) => i.status === "open");
  const fixed = o.issues.filter((i) => i.status === "fixed");
  const telegram = `https://t.me/${encodeURIComponent(o.bot)}`;
  const tel = o.phone.replace(/[^\d+]/g, "");
  const articles = ARTICLES.filter((a) => a.ready && a.steps.length);
  const topics = TOPICS.filter((t) => articles.some((a) => a.topic === t.id));

  const issueCard = (i: Issue) =>
    `<article class="issue ${i.status}" id="issue-${i.id}">
      <div class="ihead"><span class="dot"></span><h3>${both(escHtml(i.title_am || i.title_en), escHtml(i.title_en || i.title_am))}</h3></div>
      <div class="meta">${
        i.status === "open"
          ? both("እየተስተካከለ ነው · ከ" + dateOf(i.published_at), "Being fixed · since " + dateOf(i.published_at))
          : both("ተስተካክሏል · " + dateOf(i.fixed_at), "Fixed · " + dateOf(i.fixed_at))
      }</div>
      <div class="body">${both(safeRich(i.body_am || i.body_en), safeRich(i.body_en || i.body_am))}</div>
      ${i.status === "fixed" && (i.fix_am || i.fix_en) ? `<div class="fix">${both(safeRich(i.fix_am || i.fix_en || ""), safeRich(i.fix_en || i.fix_am || ""))}</div>` : ""}
      ${i.status === "open" ? `<p class="still" style="margin-left:19px">${both("ይህ ችግር አለብዎ? ", "Affected? ")}<a href="${telegram}" target="_blank" rel="noopener">${both("በቴሌግራም ይንገሩን፤ ሲስተካከል እናሳውቅዎታለን", "Tell us on Telegram and we'll let you know when it's fixed")}</a></p>` : ""}
    </article>`;

  const articleCard = (a: (typeof articles)[number]) => {
    const t = TOPICS.find((x) => x.id === a.topic)!;
    const steps = (lang: "am" | "en") => `<ol>${a.steps.map((s) => `<li>${rich(s[lang] || s.am)}</li>`).join("")}</ol>`;
    return `<details class="art" data-topic="${a.topic}" id="fix-${a.id}">
      <summary><span class="ticon" aria-hidden="true">${t.icon}</span><span class="atitle">${both(escHtml(a.title.am), escHtml(a.title.en))}</span><span class="chev" aria-hidden="true"></span></summary>
      <div class="steps">${both(steps("am"), steps("en"))}
        <p class="still">${both("አልተፈታም? ", "Still stuck? ")}<a href="${telegram}" target="_blank" rel="noopener">${both("በቴሌግራም ቲኬት ይክፈቱ", "Open a ticket on Telegram")}</a></p>
      </div>
    </details>`;
  };

  const statusLine = down
    ? both(`mposmaster.com ለጊዜው አይገኝም (ከ${downSince} ጀምሮ)፤ እየሰራንበት ነው`, `mposmaster.com is currently unavailable (since ${downSince}); we're working on it`)
    : open.length
    ? both(`${open.length} የታወቀ ችግር እየተስተካከለ ነው`, `${open.length} known issue${open.length > 1 ? "s" : ""} being fixed`)
    : both("ሁሉም አገልግሎቶች በመደበኛ ሁኔታ እየሰሩ ናቸው", "All services are running normally");

  return `<!doctype html>
<html lang="am">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>NetPOS Support</title>
<meta name="description" content="mposmaster help: quick fixes, system status and how to reach NetPOS support.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Ethiopic:wght@400;600;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:#f6f7f9;--card:#fff;--fg:#14171c;--muted:#5d6673;--line:#e3e6eb;--brand:#0b7a6f;--brand-ink:#fff;--ok:#1d8a4e;--ok-bg:#e8f6ee;--warn:#b45309;--warn-bg:#fff4e5;--down:#b42318;--down-bg:#fdecea;--focus:#0b7a6f55}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0f1216;--card:#171b21;--fg:#e8ebef;--muted:#9aa4b2;--line:#262c35;--brand:#2bb3a3;--brand-ink:#06201d;--ok:#4ade80;--ok-bg:#12301f;--warn:#fbbf24;--warn-bg:#33270c;--down:#f87171;--down-bg:#3a1414;--focus:#2bb3a355}}
:root[data-theme="dark"]{--bg:#0f1216;--card:#171b21;--fg:#e8ebef;--muted:#9aa4b2;--line:#262c35;--brand:#2bb3a3;--brand-ink:#06201d;--ok:#4ade80;--ok-bg:#12301f;--warn:#fbbf24;--warn-bg:#33270c;--down:#f87171;--down-bg:#3a1414;--focus:#2bb3a355}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 "Inter","Noto Sans Ethiopic",system-ui,sans-serif}
html[data-lang="am"] [lang="en"],html[data-lang="en"] [lang="am"]{display:none}
html[data-lang="am"] body{font-family:"Noto Sans Ethiopic","Inter",system-ui,sans-serif}
a{color:var(--brand)}
.wrap{max-width:820px;margin:0 auto;padding:0 16px}
header{background:var(--card);border-bottom:1px solid var(--line)}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:14px;padding-bottom:14px}
.logo{font-weight:700;font-size:18px;letter-spacing:-.01em}.logo small{display:block;font-weight:400;font-size:12.5px;color:var(--muted)}
.lang{display:flex;border:1px solid var(--line);border-radius:999px;overflow:hidden}
.lang button{border:0;background:none;color:var(--muted);font:inherit;font-size:13.5px;padding:6px 12px;cursor:pointer}
.lang button[aria-pressed="true"]{background:var(--brand);color:var(--brand-ink)}
.hero{padding:26px 0 8px}
.hero h1{margin:0 0 6px;font-size:26px;line-height:1.25;letter-spacing:-.015em}
.hero p{margin:0;color:var(--muted)}
.status{display:flex;align-items:center;gap:10px;margin:18px 0 6px;padding:12px 14px;border-radius:12px;font-weight:600;background:var(--ok-bg);color:var(--ok)}
.status.warn{background:var(--warn-bg);color:var(--warn)}
.status.down{background:var(--down-bg);color:var(--down)}
.uptime{display:flex;gap:16px;flex-wrap:wrap;color:var(--muted);font-size:14px;margin:0 0 12px}.uptime b{color:var(--fg)}
.status .dot{width:10px;height:10px;border-radius:50%;background:currentColor;flex:none}
.status a{margin-left:auto;font-weight:400;font-size:14px;color:inherit}
.search{position:relative;margin:18px 0 10px}
.search input{width:100%;font:inherit;padding:13px 14px 13px 42px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--fg)}
.search input:focus{outline:3px solid var(--focus);border-color:var(--brand)}
.search svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--muted)}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.chips button{font:inherit;font-size:14px;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:999px;padding:6px 12px;cursor:pointer}
.chips button[aria-pressed="true"]{border-color:var(--brand);color:var(--brand);font-weight:600}
section{margin:26px 0}
h2{font-size:18px;margin:0 0 10px;letter-spacing:-.01em}
.art{background:var(--card);border:1px solid var(--line);border-radius:12px;margin:0 0 8px}
.art summary{display:flex;align-items:center;gap:10px;padding:13px 14px;cursor:pointer;list-style:none;font-weight:600}
.art summary::-webkit-details-marker{display:none}
.art summary:focus-visible{outline:3px solid var(--focus);border-radius:12px}
.ticon{width:28px;text-align:center;flex:none}.atitle{flex:1}
.chev{width:9px;height:9px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg);transition:transform .15s;flex:none;margin-right:4px}
.art[open] .chev{transform:rotate(-135deg)}
.steps{padding:0 16px 14px 52px}
.steps ol{margin:0;padding-left:18px}.steps li{margin:0 0 10px}
.steps code,.issue code{background:var(--bg);padding:1px 5px;border-radius:5px;font-size:.92em}
.still{margin:6px 0 0;color:var(--muted);font-size:14.5px}
.none{color:var(--muted);padding:12px 2px}
.issue{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--warn);border-radius:12px;padding:13px 14px;margin:0 0 8px}
.issue.fixed{border-left-color:var(--ok)}
.ihead{display:flex;gap:10px;align-items:baseline}.ihead h3{margin:0;font-size:16px}
.issue .dot{width:9px;height:9px;border-radius:50%;background:var(--warn);flex:none;transform:translateY(-1px)}
.issue.fixed .dot{background:var(--ok)}
.meta{color:var(--muted);font-size:13.5px;margin:2px 0 8px 19px}
.body,.fix{margin-left:19px;font-size:15px}
.fix{margin-top:8px;color:var(--ok)}
.contact{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
.cbox{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:4px}
.cbox b{font-size:15px}.cbox span{color:var(--muted);font-size:14px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-top:8px;padding:10px 14px;border-radius:10px;background:var(--brand);color:var(--brand-ink);text-decoration:none;font-weight:600}
.tform{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;display:grid;gap:10px}
.tform label{display:grid;gap:4px;font-size:14px;color:var(--muted)}
.tform input,.tform select,.tform textarea{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px 12px;width:100%}
.tform input:focus,.tform select:focus,.tform textarea:focus{outline:3px solid var(--focus);border-color:var(--brand)}
.tform .btn{border:0;cursor:pointer;font:inherit;font-weight:600;justify-self:start;margin-top:0}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media (max-width:560px){.row2{grid-template-columns:1fr}}
.hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.tmsg{margin:0;font-weight:600}.tmsg.ok{color:var(--ok)}.tmsg.err{color:var(--down)}
footer{color:var(--muted);font-size:13px;padding:24px 0 40px;border-top:1px solid var(--line);margin-top:30px}
.hidden{display:none!important}
</style>
</head>
<body>
<header><div class="wrap top">
  <div class="logo">NetPOS Support<small>${both("ለmposmaster ነጋዴዎች", "for mposmaster merchants")}</small></div>
  <div class="lang" role="group" aria-label="Language"><button data-l="am" aria-pressed="true">አማ</button><button data-l="en" aria-pressed="false">EN</button></div>
</div></header>
<main class="wrap">
  <div class="hero">
    <h1>${both("እንዴት ልንረዳዎ እንችላለን?", "How can we help?")}</h1>
    <p>${both("ችግርዎን ይፈልጉ፤ መፍትሄው ከሌለ በቴሌግራም ቲኬት ይክፈቱ።", "Search for your problem. If the fix isn't here, open a ticket on Telegram.")}</p>
    <a class="status${down ? " down" : open.length ? " warn" : ""}" href="#status" style="text-decoration:none"><span class="dot"></span><span>${statusLine}</span><span style="margin-left:auto;font-weight:400;font-size:14px">${both("ሁኔታ →", "Status →")}</span></a>
  </div>

  <div class="search">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input id="q" type="search" autocomplete="off" aria-label="Search" data-ph-am="ችግርዎን ይጻፉ… (ለምሳሌ ፕሪንተር፣ ቫት፣ Import)" data-ph-en="Describe your problem… (e.g. printer, VAT, import)">
  </div>
  <div class="chips" id="chips">
    <button data-t="" aria-pressed="true">${both("ሁሉም", "All")}</button>
    ${topics.map((t) => `<button data-t="${t.id}" aria-pressed="false">${t.icon} ${both(escHtml(t.title.am), escHtml(t.title.en))}</button>`).join("")}
  </div>

  <section id="fixes" aria-labelledby="h-fixes">
    <h2 id="h-fixes">${both("ፈጣን መፍትሄዎች", "Quick fixes")}</h2>
    ${articles.map(articleCard).join("")}
    <p class="none hidden" id="nores">${both("ምንም አልተገኘም። ", "Nothing found. ")}<a href="${telegram}" target="_blank" rel="noopener">${both("በቴሌግራም ይጠይቁን", "Ask us on Telegram")}</a></p>
  </section>

  <section id="status" aria-labelledby="h-status">
    <h2 id="h-status">${both("የሲስተም ሁኔታ", "System status")}</h2>
    ${
      o.uptime && o.uptime.pct7d != null
        ? `<div class="uptime"><span>mposmaster.com: <b>${down ? both("አይገኝም", "Down") : both("እየሰራ ነው", "Up")}</b></span><span>${both("ባለፉት 24 ሰዓታት", "Last 24 hours")}: <b>${o.uptime.pct24h ?? "—"}%</b></span><span>${both("ባለፉት 7 ቀናት", "Last 7 days")}: <b>${o.uptime.pct7d}%</b></span></div>`
        : ""
    }
    ${open.length ? open.map(issueCard).join("") : `<p class="none">${both("አሁን የሚታወቅ ችግር የለም።", "No known issues right now.")}</p>`}
    ${fixed.length ? `<h2 style="margin-top:18px;font-size:15px;color:var(--muted)">${both("በቅርቡ የተስተካከሉ", "Recently fixed")}</h2>${fixed.map(issueCard).join("")}` : ""}
  </section>

  <section id="ticket" aria-labelledby="h-ticket">
    <h2 id="h-ticket">${both("ቴሌግራም የለዎትም? ቅጹን ይሙሉ፤ እንደውልልዎታለን", "No Telegram? Fill in the form and we'll call you")}</h2>
    <form class="tform" id="tform" novalidate>
      <div class="row2">
        <label>${both("ስም", "Name")}<input name="name" required autocomplete="name" maxlength="60"></label>
        <label>${both("ስልክ", "Phone")}<input name="phone" required inputmode="tel" autocomplete="tel" placeholder="09…" maxlength="20"></label>
      </div>
      <div class="row2">
        <label>${both("TIN (ካለ)", "TIN (optional)")}<input name="tin" inputmode="numeric" maxlength="10"></label>
        <label>${both("የችግሩ አይነት", "Problem type")}<select name="category">${CATEGORIES.map((c) => `<option value="${c.id}">${escHtml(c.am)}</option>`).join("")}</select></label>
      </div>
      <label>${both("ችግሩን ይግለጹ", "Describe the problem")}<textarea name="text" rows="4" required maxlength="1000"></textarea></label>
      <input name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
      <button class="btn" type="submit">${both("ላክ", "Send")}</button>
      <p class="tmsg" id="tmsg" role="status" aria-live="polite"></p>
    </form>
  </section>
  <section id="contact" aria-labelledby="h-contact">
    <h2 id="h-contact">${both("ያግኙን", "Contact us")}</h2>
    <div class="contact">
      <div class="cbox"><b>${both("ቴሌግራም (ቲኬት)", "Telegram (tickets)")}</b><span>${both("ቲኬት ቁጥር ይሰጥዎታል፤ ሂደቱን መከታተል ይችላሉ።", "You get a ticket number and can follow progress.")}</span><a class="btn" href="${telegram}" target="_blank" rel="noopener">@${escHtml(o.bot)}</a></div>
      <div class="cbox"><b>${both("ስልክ", "Phone")}</b><span>${both("ሰኞ–ቅዳሜ፣ 8:00–19:00", "Mon–Sat, 8:00–19:00")}</span><a class="btn" href="tel:${escHtml(tel)}">${escHtml(o.phone)}</a></div>
      <div class="cbox"><b>${both("ኢሜይል", "Email")}</b><span>${both("በስራ ሰዓት ውስጥ እንመልሳለን።", "We reply during working hours.")}</span><a class="btn" href="mailto:${escHtml(o.email)}">${escHtml(o.email)}</a></div>
    </div>
  </section>
</main>
<footer><div class="wrap">NetPOS Technology PLC · <a href="${escHtml(o.website)}">${escHtml(o.website.replace(/^https?:\/\//, ""))}</a></div></footer>
<script>
(function () {
  var root = document.documentElement, q = document.getElementById("q");
  var cards = Array.prototype.slice.call(document.querySelectorAll(".art"));
  var topic = "";
  function setLang(l) {
    root.setAttribute("data-lang", l); root.setAttribute("lang", l);
    document.querySelectorAll(".lang button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-l") === l)); });
    q.placeholder = q.getAttribute("data-ph-" + l);
    try { localStorage.setItem("np-lang", l); } catch (e) {}
  }
  var saved = null; try { saved = localStorage.getItem("np-lang"); } catch (e) {}
  setLang(saved === "en" ? "en" : "am");
  document.querySelectorAll(".lang button").forEach(function (b) { b.onclick = function () { setLang(b.getAttribute("data-l")); filter(); }; });
  function norm(s) { return (s || "").toLowerCase(); }
  function filter() {
    var words = norm(q.value).split(/\\s+/).filter(Boolean), shown = 0;
    cards.forEach(function (c) {
      var text = norm(c.textContent);
      var ok = (!topic || c.getAttribute("data-topic") === topic) && words.every(function (w) { return text.indexOf(w) >= 0; });
      c.classList.toggle("hidden", !ok);
      if (ok) shown++;
      if (words.length && ok && shown <= 2) c.open = true;
    });
    document.getElementById("nores").classList.toggle("hidden", shown > 0);
  }
  q.addEventListener("input", filter);
  document.querySelectorAll("#chips button").forEach(function (b) {
    b.onclick = function () {
      topic = b.getAttribute("data-t");
      document.querySelectorAll("#chips button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      filter();
    };
  });
  var form = document.getElementById("tform"), tmsg = document.getElementById("tmsg");
  var MSG = {
    am: { name: "ስምዎን ያስገቡ።", phone: "ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (09… ወይም 07…)።", tin: "TIN 10 አሃዝ ነው።", text: "ችግሩን በጥቂት ቃላት ይግለጹ።", limit: "ብዙ ጥያቄ ተልኳል፤ እባክዎ ቆይተው ይሞክሩ ወይም ይደውሉልን።", down: "አሁን መላክ አልተቻለም፤ እባክዎ ይደውሉልን።", ok: "✅ ተልኳል። የቲኬት ቁጥርዎ፦ ", ok2: "። በስራ ሰዓት በSMS ወይም በስልክ እናገኝዎታለን።", sending: "በመላክ ላይ…" },
    en: { name: "Please enter your name.", phone: "Enter a valid Ethiopian phone number (09… or 07…).", tin: "TIN has 10 digits.", text: "Please describe the problem in a few words.", limit: "Too many requests; please try later or call us.", down: "Couldn't send right now; please call us.", ok: "✅ Sent. Your ticket number: ", ok2: ". We'll text or call you during working hours.", sending: "Sending…" }
  };
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var l = root.getAttribute("data-lang") || "am", fd = new FormData(form), body = { lang: l };
    fd.forEach(function (v, k) { body[k] = v; });
    tmsg.className = "tmsg"; tmsg.textContent = MSG[l].sending;
    var btn = form.querySelector("button"); btn.disabled = true;
    fetch("/help/ticket", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { return { s: r.status, d: d }; }); })
      .then(function (x) {
        if (x.d && x.d.ok) { tmsg.className = "tmsg ok"; tmsg.textContent = MSG[l].ok + x.d.no + MSG[l].ok2; form.reset(); }
        else { tmsg.className = "tmsg err"; tmsg.textContent = MSG[l][(x.d && x.d.error) || "down"] || MSG[l].down; btn.disabled = false; }
      })
      .catch(function () { tmsg.className = "tmsg err"; tmsg.textContent = MSG[l].down; btn.disabled = false; });
  });
  if (location.hash && location.hash.indexOf("#fix-") === 0) { var d = document.querySelector(location.hash); if (d) d.open = true; }
})();
</script>
</body>
</html>`;
}
