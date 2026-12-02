import { Api, Bot, InlineKeyboard } from "grammy";
import { Db } from "./db";
import { CATEGORIES, ROLE_LABEL, prioLabel } from "./i18n";
import { TOPICS } from "./faq";
import { createIssue, fixIssue, getIssue, listIssues, publishIssue, reopenIssue, unpublishIssue, updateIssue, validateIssue } from "./issues";
import { closeTicket, pingRole, refreshSummary } from "./tickets";
import type { Env, Role, Staff } from "./types";
import { QUEUES, ROLES } from "./types";
import { esc, weekStart } from "./util";
import { ADMIN_HTML } from "./webapp_html";
import { siteState, uptimeStats } from "./uptime";
import { CHECKIN_DAYS, CLEAN_DAYS, MIN_DAYS, endHypercare, hcDay, startHypercare, type Hypercare } from "./hypercare";

/**
 * Admin Mini App: a Telegram Web App served by this Worker at /app, with a JSON API under /api/.
 * Sign-in is Telegram's signed initData (no passwords). Admins have full access; team leads can do
 * everything except manage leads/admins.
 */

const enc = new TextEncoder();

async function hmac(key: ArrayBuffer | Uint8Array, msg: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(msg));
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

/** Validates Telegram WebApp initData; returns the Telegram user id, or null */
export async function verifyInitData(initData: string, botToken: string, maxAgeSec = 86400): Promise<number | null> {
  if (!initData) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  if (!hash) return null;
  p.delete("hash");
  const check = [...p.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = await hmac(enc.encode("WebAppData"), botToken);
  const calc = hex(await hmac(secret, check));
  if (calc.length !== hash.length) return null;
  let diff = 0;
  for (let i = 0; i < calc.length; i++) diff |= calc.charCodeAt(i) ^ hash.charCodeAt(i);
  if (diff !== 0) return null;
  const authDate = Number(p.get("auth_date") ?? 0);
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return null;
  try {
    const user = JSON.parse(p.get("user") ?? "{}") as { id?: number };
    return user.id ?? null;
  } catch {
    return null;
  }
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

const PRIVILEGED: Role[] = ["ADMIN", "LEAD"];
/** Can `me` manage staff member `target` (and give them `newRole`)? */
function canManage(me: Staff, target: Staff | null, newRole?: Role): boolean {
  if (me.role === "ADMIN") return true;
  if (me.role !== "LEAD") return false;
  if (target && PRIVILEGED.includes(target.role)) return false;
  if (newRole && PRIVILEGED.includes(newRole)) return false;
  return true;
}

const INVITE_DAYS = 7;
function randomCode(): string {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
let cachedBotUsername: string | null = null;
async function botUsername(api: Api): Promise<string> {
  if (!cachedBotUsername) cachedBotUsername = (await api.getMe()).username ?? "netpos_suport_bot";
  return cachedBotUsername;
}
const inviteLink = (bot: string, code: string) => `https://t.me/${bot}?start=inv_${code}`;

// Addis Ababa is UTC+3 with no DST: "today" starts at 21:00 UTC the day before
const TODAY = "datetime('now','+3 hours','start of day','-3 hours')";

export async function handleWebApp(request: Request, env: Env, apiOverride?: Api): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname === "/app") {
    return new Response(ADMIN_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
  if (!url.pathname.startsWith("/api/")) return null;

  const uid = await verifyInitData(request.headers.get("X-Init-Data") ?? "", env.BOT_TOKEN);
  if (!uid) return json({ error: "unauthorized" }, 401);
  const db = new Db(env);
  const me = await db.activeStaff(uid);
  if (!me || !PRIVILEGED.includes(me.role)) return json({ error: "forbidden" }, 403);
  const api = apiOverride ?? new Api(env.BOT_TOKEN);
  const D = env.DB;
  const path = url.pathname.slice(5); // after /api/
  const body = request.method === "POST" ? ((await request.json().catch(() => ({}))) as Record<string, unknown>) : {};

  try {
    // ---------------- who am I ----------------
    if (path === "me") return json({ id: me.tg_id, name: me.name, role: me.role, roleLabel: ROLE_LABEL[me.role], roleLabels: ROLE_LABEL });

    // ---------------- dashboard ----------------
    if (path === "dashboard") {
      const one = async <T>(q: string, ...b: unknown[]) => (await D.prepare(q).bind(...b).first<T>())!;
      const all = async <T>(q: string) => (await D.prepare(q).all<T>()).results;
      const [byStatus, byQueue, byPrio] = await Promise.all([
        all<{ k: string; n: number }>("SELECT status k, COUNT(*) n FROM tickets WHERE status != 'closed' GROUP BY status"),
        all<{ k: string; n: number }>("SELECT queue k, COUNT(*) n FROM tickets WHERE status != 'closed' GROUP BY queue"),
        all<{ k: string; n: number }>("SELECT priority k, COUNT(*) n FROM tickets WHERE status != 'closed' GROUP BY priority"),
      ]);
      const c = await one<Record<string, number | null>>(
        `SELECT
          (SELECT COUNT(*) FROM tickets WHERE status = 'new' AND first_response_at IS NULL AND sla_alert_level >= 1) AS sla_breached,
          (SELECT COUNT(*) FROM tickets WHERE created_at >= ${TODAY}) AS today_created,
          (SELECT COUNT(*) FROM tickets WHERE closed_at >= ${TODAY}) AS today_closed,
          (SELECT COUNT(*) FROM tickets WHERE created_at >= datetime('now','-7 days')) AS week_created,
          (SELECT COUNT(*) FROM tickets WHERE closed_at >= datetime('now','-7 days')) AS week_closed,
          (SELECT ROUND(AVG((julianday(first_response_at) - julianday(created_at)) * 1440)) FROM tickets
             WHERE first_response_at IS NOT NULL AND created_at >= datetime('now','-7 days')) AS avg_first_response_min,
          (SELECT ROUND(AVG(rating), 1) FROM tickets WHERE rating IS NOT NULL AND closed_at >= datetime('now','-30 days')) AS avg_rating,
          (SELECT COUNT(*) FROM tickets WHERE rating IS NOT NULL AND closed_at >= datetime('now','-30 days')) AS ratings,
          (SELECT COUNT(*) FROM tickets WHERE kind = 'onboard' AND status != 'closed') AS onboarding_open,
          (SELECT COUNT(*) FROM staff WHERE status = 'pending') AS staff_pending,
          (SELECT COUNT(*) FROM staff WHERE status = 'active') AS staff_active,
          (SELECT COUNT(*) FROM faq_events WHERE outcome = 'opened' AND created_at >= datetime('now','-30 days')) AS faq_opened,
          (SELECT COUNT(*) FROM faq_events WHERE outcome = 'solved' AND created_at >= datetime('now','-30 days')) AS faq_solved,
          (SELECT COUNT(*) FROM hypercare WHERE status = 'active') AS hypercare_active`,
      );
      const oncall = await db.onCall(weekStart(Date.now()));
      const oc = oncall ? await db.staff(oncall) : null;
      const site = await siteState(db);
      const up = await uptimeStats(db);
      return json({ byStatus, byQueue, byPrio, ...c, oncall: oc ? oc.name : null, roleLabels: ROLE_LABEL, site: { down: site.down, since: site.since, last: site.last, error: site.lastError, ...up } });
    }

    // ---------------- tickets ----------------
    if (path === "tickets") {
      const where: string[] = [];
      const b: unknown[] = [];
      const status = url.searchParams.get("status") ?? "open";
      if (status === "open") where.push("t.status != 'closed'");
      else if (status !== "all") (where.push("t.status = ?"), b.push(status));
      const queue = url.searchParams.get("queue");
      if (queue) (where.push("t.queue = ?"), b.push(queue));
      const prio = url.searchParams.get("priority");
      if (prio) (where.push("t.priority = ?"), b.push(prio));
      const q = (url.searchParams.get("q") ?? "").trim();
      if (q) {
        const no = q.replace(/^NP-?/i, "");
        if (/^\d{1,9}$/.test(no)) (where.push("t.id = ?"), b.push(Number(no)));
        else (where.push("(t.tin LIKE ? OR t.branch LIKE ? OR u.first_name LIKE ?)"), b.push(`%${q}%`, `%${q}%`, `%${q}%`));
      }
      const rows = await D.prepare(
        `SELECT t.id, t.kind, t.status, t.priority, t.queue, t.category, t.branch, t.tin, t.created_at, t.first_response_at,
                t.sla_alert_level, t.rating, u.first_name AS merchant, s.name AS assignee
         FROM tickets t LEFT JOIN users u ON u.tg_id = t.merchant_id LEFT JOIN staff s ON s.tg_id = t.assignee_id
         ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY t.id DESC LIMIT 100`,
      )
        .bind(...b)
        .all();
      return json({ tickets: rows.results });
    }

    const tm = path.match(/^ticket\/(\d+)$/);
    if (tm) {
      const tk = await db.ticket(Number(tm[1]));
      if (!tk) return json({ error: "not found" }, 404);
      if (request.method === "POST") {
        const action = String(body.action ?? "");
        if (tk.status === "closed" && action !== "golive") return json({ error: "ቲኬቱ ተዘግቷል" }, 400);
        if (action === "close") {
          await closeTicket(api, db, tk, me.tg_id);
          await db.event(tk.id, me.tg_id, "note", "closed from Admin app");
        } else if (action === "escalate") {
          const role = String(body.role ?? "") as Role;
          if (!QUEUES.includes(role)) return json({ error: "bad role" }, 400);
          await db.update(tk.id, { queue: role, assignee_id: null, status: "new" });
          await db.event(tk.id, me.tg_id, "escalated", role);
          const fresh = (await db.ticket(tk.id))!;
          await refreshSummary(api, db, fresh);
          await pingRole(api, db, fresh, role, `⬆️ ${esc(me.name)} ቲኬቱን ወደ <b>${ROLE_LABEL[role]}</b> አስተላልፏል (Admin app)። ${prioLabel(fresh.priority)}`);
        } else if (action === "golive") {
          const hc = await startHypercare(api, db, tk, me);
          if (!hc) return json({ error: "ለዚህ ብራንች Hypercare ቀድሞ እየሄደ ነው" }, 400);
          const gid = await db.groupId();
          if (gid && tk.topic_id) {
            await api
              .sendMessage(gid, `🚀 ${esc(me.name)}፦ ${esc(tk.branch ?? "ብራንቹ")} ላይቭ ወጥቷል (Admin app)። Hypercare ተጀምሯል።`, { parse_mode: "HTML", message_thread_id: tk.topic_id })
              .catch(() => undefined);
          }
        } else return json({ error: "bad action" }, 400);
      }
      const t = (await db.ticket(tk.id))!;
      const merchant = await db.user(t.merchant_id);
      const assignee = t.assignee_id ? await db.staff(t.assignee_id) : null;
      const events = (
        await D.prepare(
          `SELECT e.event, e.detail, e.created_at, COALESCE(s.name, u.first_name) AS actor
           FROM ticket_events e LEFT JOIN staff s ON s.tg_id = e.actor_id LEFT JOIN users u ON u.tg_id = e.actor_id
           WHERE e.ticket_id = ? ORDER BY e.id`,
        )
          .bind(t.id)
          .all()
      ).results;
      return json({
        ticket: t,
        merchant: merchant ? { name: merchant.first_name, username: merchant.username, phone: merchant.phone, tin: merchant.tin, verified: merchant.verified } : null,
        assignee: assignee?.name ?? null,
        hypercare: await D.prepare("SELECT id, golive_at FROM hypercare WHERE merchant_id = ? AND status = 'active' AND IFNULL(branch,'') = IFNULL(?, '')").bind(t.merchant_id, t.branch).first(),
        events,
        queues: QUEUES.map((q) => ({ id: q, label: ROLE_LABEL[q] })),
      });
    }

    // ---------------- staff ----------------
    if (path === "staff" && request.method === "GET") {
      const rows = (
        await D.prepare(
          `SELECT s.tg_id, s.name, s.username, s.role, s.status, s.created_at,
             (SELECT COUNT(*) FROM tickets t WHERE t.assignee_id = s.tg_id AND t.status != 'closed') AS open_assigned,
             (SELECT COUNT(*) FROM tickets t WHERE t.assignee_id = s.tg_id AND t.closed_at >= datetime('now','-30 days')) AS closed_30d,
             (SELECT ROUND(AVG(t.rating), 1) FROM tickets t WHERE t.assignee_id = s.tg_id AND t.rating IS NOT NULL AND t.closed_at >= datetime('now','-30 days')) AS rating_30d
           FROM staff s WHERE s.status != 'removed' ORDER BY s.status DESC, s.role, s.name`,
        ).all()
      ).results;
      const thisWeek = weekStart(Date.now());
      const nextWeek = weekStart(Date.now() + 7 * 86400000);
      return json({
        staff: rows,
        me: me.tg_id,
        myRole: me.role,
        roles: ROLES.map((r) => ({ id: r, label: ROLE_LABEL[r] })),
        oncall: { thisWeek, nextWeek, current: await db.onCall(thisWeek), next: await db.onCall(nextWeek) },
      });
    }

    const sm = path.match(/^staff\/(\d+)$/);
    if (sm && request.method === "POST") {
      const id = Number(sm[1]);
      const target = await db.staff(id);
      if (!target) return json({ error: "not found" }, 404);
      const action = String(body.action ?? "");
      const newRole = body.role ? (String(body.role) as Role) : undefined;
      if (newRole && !ROLES.includes(newRole)) return json({ error: "bad role" }, 400);
      if (!canManage(me, target, newRole)) return json({ error: "Team Lead እና Admin-ን የሚያስተዳድረው Admin ብቻ ነው" }, 403);
      if (id === me.tg_id && action !== "role") return json({ error: "ራስዎን መቀየር አይችሉም" }, 400);
      const notify = (text: string) => api.sendMessage(id, text).catch(() => undefined);
      if (action === "approve") {
        await db.setStaffStatus(id, "active");
        await notify(`✅ እንኳን ደህና መጡ! ሚናዎ፦ ${ROLE_LABEL[target.role]}። እባክዎ የሰፖርት group-ኡን ይቀላቀሉ።`);
      } else if (action === "reject") {
        await db.setStaffStatus(id, "removed");
        await notify("❌ የምዝገባ ጥያቄዎ አልተቀበለም።");
      } else if (action === "remove") {
        await db.setStaffStatus(id, "removed");
        await notify("ℹ️ ከNetPOS የሰፖርት ቡድን ተወግደዋል።");
      } else if (action === "role" && newRole) {
        if (id === me.tg_id && me.role === "ADMIN" && newRole !== "ADMIN") return json({ error: "የራስዎን Admin ሚና መቀየር አይችሉም" }, 400);
        await D.prepare("UPDATE staff SET role = ? WHERE tg_id = ?").bind(newRole, id).run();
        await notify(`ℹ️ ሚናዎ ተቀይሯል፦ ${ROLE_LABEL[newRole]}`);
      } else return json({ error: "bad action" }, 400);
      return json({ ok: true });
    }

    if (path === "oncall" && request.method === "POST") {
      const week = body.week === "next" ? weekStart(Date.now() + 7 * 86400000) : weekStart(Date.now());
      const id = Number(body.tg_id);
      const s = await db.staff(id);
      if (!s || s.status !== "active") return json({ error: "ሰራተኛው አልተገኘም" }, 400);
      await db.setOnCall(week, id);
      await api.sendMessage(id, `📟 ለሳምንቱ (${week}) ተረኛ ሆነው ተመድበዋል። ከስራ ሰዓት ውጭ የሚመጡ P1 ቲኬቶች ለእርስዎ ይደርሳሉ።`).catch(() => undefined);
      return json({ ok: true });
    }

    // ---------------- hypercare ----------------
    if (path === "hypercare" && request.method === "GET") {
      const rows = (
        await D.prepare(
          `SELECT h.*, u.first_name AS merchant, u.username, s.name AS started_by_name,
             (SELECT GROUP_CONCAT(c.day || ':' || c.answer) FROM hypercare_checkins c WHERE c.hypercare_id = h.id) AS answers
           FROM hypercare h LEFT JOIN users u ON u.tg_id = h.merchant_id LEFT JOIN staff s ON s.tg_id = h.started_by
           WHERE h.status = 'active' OR h.ended_at >= datetime('now','-14 days') ORDER BY h.status = 'active' DESC, h.golive_at DESC LIMIT 200`,
        ).all<Hypercare & { answers: string | null }>()
      ).results;
      const now = Date.now();
      return json({
        minDays: MIN_DAYS,
        cleanDays: CLEAN_DAYS,
        checkinDays: CHECKIN_DAYS,
        items: rows.map((h) => {
          const day = hcDay(h.golive_at, now);
          const clean = h.last_problem_at ? Math.floor((now - Date.parse(h.last_problem_at.replace(" ", "T") + "Z")) / 86400000) : null;
          return { ...h, day, cleanDays: clean, extended: h.status === "active" && day > MIN_DAYS };
        }),
      });
    }
    const hm = path.match(/^hypercare\/(\d+)$/);
    if (hm && request.method === "POST") {
      const hc = await D.prepare("SELECT * FROM hypercare WHERE id = ? AND status = 'active'").bind(Number(hm[1])).first<Hypercare>();
      if (!hc) return json({ error: "not found" }, 404);
      const action = String(body.action ?? "");
      if (action !== "done" && action !== "cancel") return json({ error: "bad action" }, 400);
      await endHypercare(api, db, hc, action === "done" ? "done" : "cancelled", me.name);
      return json({ ok: true });
    }

    // ---------------- known issues ----------------
    if (path === "issues" && request.method === "GET") {
      return json({ issues: await listIssues(db), topics: TOPICS.map((t) => ({ id: t.id, label: `${t.icon} ${t.title.am}` })), categories: CATEGORIES.map((c) => ({ id: c.id, label: c.am })), queues: QUEUES.map((q) => ({ id: q, label: ROLE_LABEL[q] })) });
    }
    if (path === "issues" && request.method === "POST") {
      const v = validateIssue(body);
      if (typeof v === "string") return json({ error: v }, 400);
      return json({ id: await createIssue(db, v, me.tg_id) });
    }
    const km = path.match(/^issues\/(\d+)$/);
    if (km && request.method === "POST") {
      const id = Number(km[1]);
      const issue = await getIssue(db, id);
      if (!issue) return json({ error: "not found" }, 404);
      const action = String(body.action ?? "");
      if (action === "edit") {
        const v = validateIssue(body);
        if (typeof v === "string") return json({ error: v }, 400);
        await updateIssue(db, id, v);
      } else if (action === "publish") await publishIssue(db, id);
      else if (action === "unpublish") await unpublishIssue(db, id);
      else if (action === "reopen") await reopenIssue(db, id);
      else if (action === "fix") {
        if (issue.status !== "open") return json({ error: "የታተመ ችግር ብቻ ነው ተስተካክሏል የሚባለው" }, 400);
        const r = await fixIssue(api, db, id, String(body.fix_am ?? "").trim(), String(body.fix_en ?? "").trim(), me.tg_id, me.name);
        return json({ ok: true, ...r });
      } else return json({ error: "bad action" }, 400);
      return json({ ok: true });
    }

    // ---------------- invite links ----------------
    if (path === "invites" && request.method === "GET") {
      const rows = (
        await D.prepare(
          `SELECT i.code, i.name, i.role, i.created_at, s.name AS created_by_name FROM staff_invites i LEFT JOIN staff s ON s.tg_id = i.created_by
           WHERE i.used_by IS NULL AND i.revoked = 0 AND i.created_at >= datetime('now', '-${INVITE_DAYS} days') ORDER BY i.created_at DESC`,
        ).all<{ code: string }>()
      ).results;
      const bot = await botUsername(api);
      return json({ invites: rows.map((r) => ({ ...r, link: inviteLink(bot, r.code) })) });
    }
    if (path === "invites" && request.method === "POST") {
      const name = String(body.name ?? "").trim().slice(0, 60);
      const role = String(body.role ?? "") as Role;
      if (!name) return json({ error: "ስም ያስገቡ" }, 400);
      if (!ROLES.includes(role)) return json({ error: "ሚና ይምረጡ" }, 400);
      if (!canManage(me, null, role)) return json({ error: "Team Lead እና Admin የሚጋብዘው Admin ብቻ ነው" }, 403);
      const code = randomCode();
      await D.prepare("INSERT INTO staff_invites (code, name, role, created_by) VALUES (?, ?, ?, ?)").bind(code, name, role, me.tg_id).run();
      return json({ code, link: inviteLink(await botUsername(api), code), name, role, roleLabel: ROLE_LABEL[role] });
    }
    const im = path.match(/^invites\/([A-Za-z0-9_-]+)$/);
    if (im && request.method === "POST" && body.action === "revoke") {
      const inv = await D.prepare("SELECT * FROM staff_invites WHERE code = ?").bind(im[1]).first<{ role: Role }>();
      if (!inv) return json({ error: "not found" }, 404);
      if (!canManage(me, null, inv.role)) return json({ error: "forbidden" }, 403);
      await D.prepare("UPDATE staff_invites SET revoked = 1 WHERE code = ?").bind(im[1]).run();
      return json({ ok: true });
    }

    return json({ error: "not found" }, 404);
  } catch (e) {
    console.error("webapp api error", path, e);
    return json({ error: String(e).slice(0, 200) }, 500);
  }
}

/** /admin in the bot: opens the Mini App (admins and team leads) */
export function registerAdminCommand(bot: Bot, env: Env, db: Db, origin: () => Promise<string | null>) {
  // invite link opened: t.me/<bot>?start=inv_<code> → registered as active staff with the invited role
  bot.chatType("private").command("start", async (ctx, next) => {
    const m = ctx.match.match(/^inv_([A-Za-z0-9_-]{8,40})$/);
    if (!m) return next();
    const inv = await env.DB.prepare(
      `SELECT * FROM staff_invites WHERE code = ? AND revoked = 0 AND used_by IS NULL AND created_at >= datetime('now', '-${INVITE_DAYS} days')`,
    )
      .bind(m[1])
      .first<{ code: string; name: string; role: Role; created_by: number }>();
    if (!inv) return void (await ctx.reply("⚠️ ይህ የግብዣ ሊንክ አይሰራም (ጥቅም ላይ ውሏል፣ ተሰርዟል ወይም ጊዜው አልፏል)። የጋበዝዎትን ሰው አዲስ ሊንክ ይጠይቁ።"));
    // claim it first so the same link can't be used twice
    const claimed = await env.DB.prepare("UPDATE staff_invites SET used_by = ?, used_at = datetime('now') WHERE code = ? AND used_by IS NULL")
      .bind(ctx.from.id, inv.code)
      .run();
    if (!claimed.meta.changes) return void (await ctx.reply("⚠️ ይህ የግብዣ ሊንክ ቀድሞ ጥቅም ላይ ውሏል።"));
    await db.upsertUser(ctx.from.id, ctx.from.first_name, ctx.from.username);
    await env.DB.prepare(
      `INSERT INTO staff (tg_id, name, username, role, status) VALUES (?, ?, ?, ?, 'active')
       ON CONFLICT(tg_id) DO UPDATE SET name = excluded.name, username = excluded.username, role = excluded.role, status = 'active'`,
    )
      .bind(ctx.from.id, inv.name, ctx.from.username ?? null, inv.role)
      .run();
    // a personal one-time link to the staff group, when the bot is allowed to create one
    let groupLink: string | null = null;
    const gid = await db.groupId();
    if (gid) {
      try {
        groupLink = (await ctx.api.createChatInviteLink(gid, { name: inv.name.slice(0, 32), member_limit: 1 })).invite_link;
      } catch {
        /* bot may lack the "invite users" right */
      }
    }
    await ctx.reply(
      `✅ <b>እንኳን ደህና መጡ፣ ${esc(inv.name)}!</b>\nበNetPOS የሰፖርት ቡድን ውስጥ ተመዝግበዋል።\nሚናዎ፦ <b>${ROLE_LABEL[inv.role]}</b>\n\n` +
        (groupLink ? "ቲኬቶች የሚደርሱበትን የሰፖርት group ከታች ባለው ቁልፍ ይቀላቀሉ።" : "የሰፖርት group-ኡን እንዲጨምሩዎ የጋበዝዎትን ሰው ይጠይቁ።") +
        "\n\nለነጋዴ ለመመለስ በቲኬቱ topic ውስጥ ይጻፉ፤ የውስጥ ማስታወሻ በ // ይጀምሩ።",
      { parse_mode: "HTML", reply_markup: groupLink ? new InlineKeyboard().url("👥 የሰፖርት group-ኡን ተቀላቀል", groupLink) : undefined },
    );
    await ctx.api
      .sendMessage(inv.created_by, `✅ ${inv.name} (${ROLE_LABEL[inv.role]}) በግብዣ ሊንኩ ተመዝግቧል${ctx.from.username ? ` — @${ctx.from.username}` : ""}።`)
      .catch(() => undefined);
  });

  bot.chatType("private").command("admin", async (ctx) => {
    const st = await db.activeStaff(ctx.from.id, ctx.from.first_name, ctx.from.username);
    if (!st || !PRIVILEGED.includes(st.role)) return;
    const o = await origin();
    if (!o) return void (await ctx.reply("የWorker አድራሻው ገና አልታወቀም፤ የWorker አድራሻውን አንድ ጊዜ በbrowser ይክፈቱ።"));
    const url = `${o}/app`;
    await ctx.reply("📊 <b>NetPOS Admin</b>\nዳሽቦርድ፣ ቲኬቶችና ሰራተኞች፦", {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().webApp("📊 Admin ክፈት", url),
    });
    // also put it on the chat's menu button for quick access
    await ctx.api.setChatMenuButton({ chat_id: ctx.chat.id, menu_button: { type: "web_app", text: "📊 Admin", web_app: { url } } }).catch(() => undefined);
  });
  void env;
}

