// Minimal D1 shim over node:sqlite for local tests
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

class Stmt {
  constructor(private db: DatabaseSync, private sql: string, private args: unknown[] = []) {}
  bind(...a: unknown[]) { return new Stmt(this.db, this.sql, a); }
  private p() { return this.db.prepare(this.sql); }
  async first<T>() { return (this.p().get(...(this.args as any[])) ?? null) as T | null; }
  async all<T>() { return { results: this.p().all(...(this.args as any[])) as T[] }; }
  async run() { const r = this.p().run(...(this.args as any[])); return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; }
}
export function makeD1(migrate = true): any {
  const db = new DatabaseSync(":memory:");
  if (migrate) {
    for (const f of ["0001_init.sql", "0002_onboarding.sql", "0003_faq.sql", "0004_family.sql", "0005_invites.sql", "0006_cleanup.sql", "0007_hypercare.sql", "0008_known_issues.sql", "0009_uptime.sql", "0010_sms.sql"]) db.exec(readFileSync(new URL("../migrations/" + f, import.meta.url), "utf8"));
  }
  return {
    prepare: (sql: string) => new Stmt(db, sql),
    batch: async (stmts: Stmt[]) => { for (const st of stmts) await st.run(); return []; },
    raw: db,
  };
}
