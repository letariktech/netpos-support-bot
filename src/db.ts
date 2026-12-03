import type { Env, Lang, Role, Session, Staff, Ticket, User } from "./types";
import { adminIds, nowDb } from "./util";

export class Db {
  constructor(private env: Env) {}
  /** direct access for modules with their own tables (hypercare) */
  get raw() {
    return this.env.DB;
  }
  /** the Worker's settings (for modules that need a variable, e.g. SMS) */
  get config(): Env {
    return this.env;
  }
  private get d() {
    return this.env.DB;
  }

  // ---------- users ----------
  async user(id: number): Promise<User | null> {
    return this.d.prepare("SELECT * FROM users WHERE tg_id = ?").bind(id).first<User>();
  }
  async upsertUser(id: number, first: string | undefined, username: string | undefined): Promise<User> {
    await this.d
      .prepare(
        `INSERT INTO users (tg_id, first_name, username) VALUES (?, ?, ?)
         ON CONFLICT(tg_id) DO UPDATE SET first_name = excluded.first_name, username = excluded.username`,
      )
      .bind(id, first ?? null, username ?? null)
      .run();
    return (await this.user(id))!;
  }
  async setLang(id: number, lang: Lang) {
    await this.d.prepare("UPDATE users SET lang = ? WHERE tg_id = ?").bind(lang, id).run();
  }
  async setKind(id: number, kind: string | null) {
    await this.d.prepare("UPDATE users SET kind = ? WHERE tg_id = ?").bind(kind, id).run();
  }
  async setTin(id: number, tin: string) {
    await this.d.prepare("UPDATE users SET tin = ? WHERE tg_id = ?").bind(tin, id).run();
  }
  async setPhone(id: number, phone: string) {
    await this.d.prepare("UPDATE users SET phone = ? WHERE tg_id = ?").bind(phone, id).run();
  }
  async setFamily(id: number, family: number) {
    await this.d.prepare("UPDATE users SET family = ? WHERE tg_id = ?").bind(family, id).run();
  }
  async setVerified(id: number, v: boolean) {
    await this.d.prepare("UPDATE users SET verified = ? WHERE tg_id = ?").bind(v ? 1 : 0, id).run();
  }
  /** Another Telegram account already registered (verified or onboarding ticket) with this TIN */
  async tinTakenByOther(tin: string, id: number): Promise<boolean> {
    const r = await this.d
      .prepare(
        `SELECT 1 AS x FROM users WHERE tin = ? AND tg_id != ? AND verified = 1
         UNION SELECT 1 FROM tickets WHERE tin = ? AND merchant_id != ? AND kind = 'onboard' LIMIT 1`,
      )
      .bind(tin, id, tin, id)
      .first<{ x: number }>();
    return !!r;
  }
  async branches(id: number): Promise<string[]> {
    const r = await this.d.prepare("SELECT name FROM branches WHERE tg_id = ? ORDER BY name").bind(id).all<{ name: string }>();
    return r.results.map((x) => x.name);
  }
  async addBranch(id: number, name: string) {
    await this.d.prepare("INSERT OR IGNORE INTO branches (tg_id, name) VALUES (?, ?)").bind(id, name).run();
  }

  // ---------- sessions ----------
  async session(id: number): Promise<Session> {
    const r = await this.d.prepare("SELECT data FROM sessions WHERE tg_id = ?").bind(id).first<{ data: string }>();
    return r ? (JSON.parse(r.data) as Session) : {};
  }
  async saveSession(id: number, s: Session) {
    await this.d
      .prepare(
        `INSERT INTO sessions (tg_id, data, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(tg_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
      )
      .bind(id, JSON.stringify(s))
      .run();
  }
  async clearSession(id: number) {
    await this.d.prepare("DELETE FROM sessions WHERE tg_id = ?").bind(id).run();
  }

  // ---------- settings ----------
  async setting(key: string): Promise<string | null> {
    const r = await this.d.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first<{ value: string }>();
    return r?.value ?? null;
  }
  async setSetting(key: string, value: string) {
    await this.d
      .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(key, value)
      .run();
  }
  async groupId(): Promise<number | null> {
    const v = await this.setting("staff_group_id");
    return v ? Number(v) : null;
  }

  // ---------- staff ----------
  async staff(id: number): Promise<Staff | null> {
    return this.d.prepare("SELECT * FROM staff WHERE tg_id = ?").bind(id).first<Staff>();
  }
  /** Active staff member, or an admin listed in ADMIN_IDS (auto-registered) */
  async activeStaff(id: number, name?: string, username?: string): Promise<Staff | null> {
    const s = await this.staff(id);
    if (s?.status === "active") return s;
    if (adminIds(this.env.ADMIN_IDS).includes(id)) {
      await this.d
        .prepare(
          `INSERT INTO staff (tg_id, name, username, role, status) VALUES (?, ?, ?, 'ADMIN', 'active')
           ON CONFLICT(tg_id) DO UPDATE SET role = 'ADMIN', status = 'active'`,
        )
        .bind(id, name ?? "Admin", username ?? null)
        .run();
      return this.staff(id);
    }
    return null;
  }
  async requestStaff(id: number, name: string, username: string | undefined, role: Role) {
    await this.d
      .prepare(
        `INSERT INTO staff (tg_id, name, username, role, status) VALUES (?, ?, ?, ?, 'pending')
         ON CONFLICT(tg_id) DO UPDATE SET name = excluded.name, username = excluded.username, role = excluded.role, status = 'pending'`,
      )
      .bind(id, name, username ?? null, role)
      .run();
  }
  async setStaffStatus(id: number, status: string) {
    await this.d.prepare("UPDATE staff SET status = ? WHERE tg_id = ?").bind(status, id).run();
  }
  async staffByRoles(roles: Role[]): Promise<Staff[]> {
    const q = `SELECT * FROM staff WHERE status = 'active' AND role IN (${roles.map(() => "?").join(",")}) ORDER BY name`;
    return (await this.d.prepare(q).bind(...roles).all<Staff>()).results;
  }
  async allStaff(): Promise<Staff[]> {
    return (await this.d.prepare("SELECT * FROM staff WHERE status != 'removed' ORDER BY role, name").all<Staff>()).results;
  }
  /** Who receives staff requests: admins always; team leads too unless the request is for LEAD/ADMIN */
  async approverIds(includeLeads = false): Promise<number[]> {
    const fromDb = (await this.staffByRoles(includeLeads ? ["ADMIN", "LEAD"] : ["ADMIN"])).map((s) => s.tg_id);
    return [...new Set([...adminIds(this.env.ADMIN_IDS), ...fromDb])];
  }

  // ---------- on-call ----------
  async onCall(week: string): Promise<number | null> {
    const r = await this.d.prepare("SELECT tg_id FROM oncall WHERE week_start = ?").bind(week).first<{ tg_id: number }>();
    return r?.tg_id ?? null;
  }
  async setOnCall(week: string, id: number) {
    await this.d
      .prepare("INSERT INTO oncall (week_start, tg_id) VALUES (?, ?) ON CONFLICT(week_start) DO UPDATE SET tg_id = excluded.tg_id")
      .bind(week, id)
      .run();
  }

  // ---------- tickets ----------
  async createTicket(t: Partial<Ticket> & { merchant_id: number; category: string }): Promise<Ticket> {
    const r = await this.d
      .prepare(
        `INSERT INTO tickets (merchant_id, kind, tin, branch, category, priority, queue, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      )
      .bind(t.merchant_id, t.kind ?? "support", t.tin ?? null, t.branch ?? null, t.category, t.priority ?? "P3", t.queue ?? "L1", t.note ?? null)
      .first<Ticket>();
    return r!;
  }
  async ticket(id: number): Promise<Ticket | null> {
    return this.d.prepare("SELECT * FROM tickets WHERE id = ?").bind(id).first<Ticket>();
  }
  async ticketByTopic(topicId: number): Promise<Ticket | null> {
    return this.d.prepare("SELECT * FROM tickets WHERE topic_id = ?").bind(topicId).first<Ticket>();
  }
  async openTickets(merchantId: number): Promise<Ticket[]> {
    return (
      await this.d
        .prepare("SELECT * FROM tickets WHERE merchant_id = ? AND status != 'closed' ORDER BY id DESC")
        .bind(merchantId)
        .all<Ticket>()
    ).results;
  }
  async lastClosedWithin(merchantId: number, days: number): Promise<Ticket | null> {
    return this.d
      .prepare(
        `SELECT * FROM tickets WHERE merchant_id = ? AND status = 'closed'
         AND closed_at >= datetime('now', ?) ORDER BY closed_at DESC LIMIT 1`,
      )
      .bind(merchantId, `-${days} days`)
      .first<Ticket>();
  }
  async update(id: number, fields: Partial<Ticket>) {
    const keys = Object.keys(fields);
    if (!keys.length) return;
    const q = `UPDATE tickets SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`;
    await this.d.prepare(q).bind(...keys.map((k) => (fields as Record<string, unknown>)[k] ?? null), id).run();
  }
  async event(ticketId: number, actor: number | null, event: string, detail?: string) {
    await this.d
      .prepare("INSERT INTO ticket_events (ticket_id, actor_id, event, detail) VALUES (?, ?, ?, ?)")
      .bind(ticketId, actor, event, detail ?? null)
      .run();
  }
  async markFirstResponse(t: Ticket) {
    if (!t.first_response_at) await this.update(t.id, { first_response_at: nowDb() });
  }
  async unansweredTickets(): Promise<Ticket[]> {
    return (
      await this.d
        .prepare("SELECT * FROM tickets WHERE status = 'new' AND first_response_at IS NULL AND sla_alert_level < 2")
        .all<Ticket>()
    ).results;
  }
  async staleWaiting(hours: number): Promise<Ticket[]> {
    return (
      await this.d
        .prepare("SELECT * FROM tickets WHERE status = 'waiting' AND waiting_since <= datetime('now', ?)")
        .bind(`-${hours} hours`)
        .all<Ticket>()
    ).results;
  }
  // ---------- quick fixes ----------
  async faqEvent(article: string, tgId: number, outcome: string, step: number) {
    await this.d
      .prepare("INSERT INTO faq_events (article, tg_id, outcome, step) VALUES (?, ?, ?, ?)")
      .bind(article, tgId, outcome, step)
      .run();
  }
  async faqStats(days: number) {
    return (
      await this.d
        .prepare(
          `SELECT article,
             SUM(outcome = 'opened') AS opened, SUM(outcome = 'solved') AS solved,
             SUM(outcome = 'not_solved') AS not_solved, SUM(outcome = 'not_listed') AS not_listed
           FROM faq_events WHERE created_at >= datetime('now', ?) GROUP BY article ORDER BY opened DESC, not_listed DESC`,
        )
        .bind(`-${days} days`)
        .all<{ article: string; opened: number; solved: number; not_solved: number; not_listed: number }>()
    ).results;
  }

  // ---------- delayed message deletion ----------
  async scheduleCleanup(chatId: number, messageId: number, afterSeconds: number) {
    await this.d
      .prepare("INSERT INTO cleanup (chat_id, message_id, delete_at) VALUES (?, ?, datetime('now', ?))")
      .bind(chatId, messageId, `+${afterSeconds} seconds`)
      .run();
  }
  async dueCleanup(): Promise<{ id: number; chat_id: number; message_id: number }[]> {
    return (await this.d.prepare("SELECT id, chat_id, message_id FROM cleanup WHERE delete_at <= datetime('now') LIMIT 200").all<{ id: number; chat_id: number; message_id: number }>()).results;
  }
  async doneCleanup(ids: number[]) {
    if (!ids.length) return;
    await this.d.prepare(`DELETE FROM cleanup WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).run();
  }

  async cleanupSessions(days: number) {
    await this.d.prepare("DELETE FROM sessions WHERE updated_at <= datetime('now', ?)").bind(`-${days} days`).run();
  }
}
