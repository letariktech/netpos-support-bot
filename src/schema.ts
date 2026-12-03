import type { Env } from "./types";
import { seedIssues } from "./issues";

/** Same as migrations/0001_init.sql — applied automatically on first start, so no manual migration step is needed */
const SCHEMA_V1 = [
  `CREATE TABLE IF NOT EXISTS users ( tg_id INTEGER PRIMARY KEY, lang TEXT NOT NULL DEFAULT 'am', kind TEXT, first_name TEXT, username TEXT, phone TEXT, tin TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')) )`,
  `CREATE TABLE IF NOT EXISTS branches ( tg_id INTEGER NOT NULL, name TEXT NOT NULL, PRIMARY KEY (tg_id, name) )`,
  `CREATE TABLE IF NOT EXISTS staff ( tg_id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT, role TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now')) )`,
  `CREATE TABLE IF NOT EXISTS tickets ( id INTEGER PRIMARY KEY AUTOINCREMENT, merchant_id INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'support', tin TEXT, branch TEXT, category TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'P3', status TEXT NOT NULL DEFAULT 'new', queue TEXT NOT NULL DEFAULT 'L1', assignee_id INTEGER, topic_id INTEGER, summary_msg_id INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')), first_response_at TEXT, waiting_since TEXT, closed_at TEXT, sla_alert_level INTEGER NOT NULL DEFAULT 0, rating INTEGER )`,
  `INSERT INTO sqlite_sequence (name, seq) SELECT 'tickets', 1000 WHERE NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'tickets')`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_merchant ON tickets (merchant_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_topic ON tickets (topic_id)`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets (status)`,
  `CREATE TABLE IF NOT EXISTS ticket_events ( id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id INTEGER NOT NULL, actor_id INTEGER, event TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')) )`,
  `CREATE INDEX IF NOT EXISTS idx_events_ticket ON ticket_events (ticket_id)`,
  `CREATE TABLE IF NOT EXISTS sessions ( tg_id INTEGER PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')) )`,
  `CREATE TABLE IF NOT EXISTS settings ( key TEXT PRIMARY KEY, value TEXT NOT NULL )`,
  `CREATE TABLE IF NOT EXISTS oncall ( week_start TEXT PRIMARY KEY, tg_id INTEGER NOT NULL )`,
];

let ready = false;
/** tests only */
export function resetSchemaFlag() {
  ready = false;
}

/** Stage 2: onboarding (eTrade lookup, verification) */
async function migrateV2(env: Env) {
  const cols = async (table: string) =>
    ((await env.DB.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>()).results ?? []).map((c) => c.name);
  const stmts: string[] = [
    `CREATE TABLE IF NOT EXISTS etrade_cache ( tin TEXT PRIMARY KEY, data TEXT NOT NULL, fetched_at TEXT NOT NULL DEFAULT (datetime('now')) )`,
  ];
  if (!(await cols("users")).includes("verified")) stmts.push(`ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 0`);
  if (!(await cols("tickets")).includes("note")) stmts.push(`ALTER TABLE tickets ADD COLUMN note TEXT`);
  await env.DB.batch(stmts.map((q) => env.DB.prepare(q)));
}

/** Stage 3: quick fixes */
async function migrateV3(env: Env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS faq_events ( id INTEGER PRIMARY KEY AUTOINCREMENT, article TEXT NOT NULL, tg_id INTEGER, outcome TEXT NOT NULL, step INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')) )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_faq_events ON faq_events (article, created_at)`),
  ]);
}

/** Templates on demand: remember each merchant's sector */
async function migrateV4(env: Env) {
  const cols = ((await env.DB.prepare("PRAGMA table_info(users)").all<{ name: string }>()).results ?? []).map((c) => c.name);
  if (!cols.includes("family")) await env.DB.prepare("ALTER TABLE users ADD COLUMN family INTEGER").run();
}

/** Staff invite links from the Admin app */
async function migrateV5(env: Env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS staff_invites ( code TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, created_by INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), used_by INTEGER, used_at TEXT, revoked INTEGER NOT NULL DEFAULT 0 )`,
  ).run();
}

/** Tidy chats: delayed deletions, and the "new ticket" ping to remove once taken */
async function migrateV6(env: Env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS cleanup ( id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL, message_id INTEGER NOT NULL, delete_at TEXT NOT NULL )`,
  ).run();
  const cols = ((await env.DB.prepare("PRAGMA table_info(tickets)").all<{ name: string }>()).results ?? []).map((c) => c.name);
  if (!cols.includes("ping_msg_id")) await env.DB.prepare("ALTER TABLE tickets ADD COLUMN ping_msg_id INTEGER").run();
}

/** Stage 4: hypercare after go-live */
async function migrateV7(env: Env) {
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS hypercare ( id INTEGER PRIMARY KEY AUTOINCREMENT, merchant_id INTEGER NOT NULL, branch TEXT, tin TEXT, ticket_id INTEGER, started_by INTEGER, golive_at TEXT NOT NULL DEFAULT (datetime('now')), status TEXT NOT NULL DEFAULT 'active', checkins TEXT NOT NULL DEFAULT '', last_problem_at TEXT, problems INTEGER NOT NULL DEFAULT 0, ended_at TEXT )`,
    ),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_hypercare ON hypercare (status, merchant_id)`),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS hypercare_checkins ( id INTEGER PRIMARY KEY AUTOINCREMENT, hypercare_id INTEGER NOT NULL, day INTEGER NOT NULL, answer TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')) )`,
    ),
  ]);
}

/** Known issues: problems staff already know about, shown to merchants, with "tell me when fixed" */
async function migrateV8(env: Env) {
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS known_issues ( id INTEGER PRIMARY KEY AUTOINCREMENT, topic TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'OTHER', queue TEXT, title_am TEXT NOT NULL DEFAULT '', title_en TEXT NOT NULL DEFAULT '', body_am TEXT NOT NULL DEFAULT '', body_en TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft', fix_am TEXT, fix_en TEXT, created_by INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')), published_at TEXT, fixed_at TEXT, fixed_by INTEGER )`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS known_issue_subs ( issue_id INTEGER NOT NULL, merchant_id INTEGER NOT NULL, ticket_id INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')), notified_at TEXT, PRIMARY KEY (issue_id, merchant_id) )`,
    ),
  ]);
  await seedIssues(env);
}

/** mposmaster monitor results (kept 30 days) */
async function migrateV9(env: Env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS uptime_checks ( id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, ok INTEGER NOT NULL, code INTEGER, ms INTEGER, error TEXT )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_uptime_at ON uptime_checks (at)`),
  ]);
}

/** AfroMessage SMS log (web-form tickets) */
async function migrateV10(env: Env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS sms_log ( id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, ticket_id INTEGER, phone TEXT NOT NULL, kind TEXT NOT NULL, ok INTEGER NOT NULL, provider_id TEXT, error TEXT )`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_sms_at ON sms_log (at)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_sms_ticket ON sms_log (ticket_id)`),
  ]);
}

export const SCHEMA_VERSION = "10";

export async function ensureSchema(env: Env): Promise<void> {
  if (ready) return;
  let version: string | null = null;
  try {
    const r = await env.DB.prepare("SELECT value FROM settings WHERE key = 'schema_version'").first<{ value: string }>();
    version = r?.value ?? null;
  } catch {
    /* tables don't exist yet */
  }
  if (version === SCHEMA_VERSION) {
    ready = true;
    return;
  }
  if (version !== "1") await env.DB.batch(SCHEMA_V1.map((s) => env.DB.prepare(s)));
  if (version !== "2") await migrateV2(env);
  if (!["3", "4"].includes(version ?? "")) await migrateV3(env);
  if (version !== "4") await migrateV4(env);
  if (version !== "5") await migrateV5(env);
  if (version !== "6") await migrateV6(env);
  if (version !== "7") await migrateV7(env);
  if (version !== "8") await migrateV8(env);
  if (version !== "9") await migrateV9(env);
  await migrateV10(env);
  await env.DB.prepare(
    "INSERT INTO settings (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  )
    .bind(SCHEMA_VERSION)
    .run();
  ready = true;
}
