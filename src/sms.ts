import type { Db } from "./db";
import type { Env, Lang } from "./types";
import { ticketNo } from "./util";

/**
 * SMS through AfroMessage (https://afromessage.com), for merchants who opened a ticket from the
 * Help Center web form and are not on Telegram.
 *
 *   POST https://api.afromessage.com/api/send   Authorization: Bearer <token>
 *   { from?, sender?, to, message }  →  { acknowledge: "success" | "error", response: {...} }
 *
 * Off until the Cloudflare secret AFROMESSAGE_TOKEN is set. Every send is logged in sms_log.
 */

const API = "https://api.afromessage.com/api/send";
/** one SMS part is 70 characters in Amharic (Unicode); staff replies are capped to keep the cost down */
export const SMS_REPLY_MAX = 300;
const PER_TICKET_MAX = 15;
const DAILY_MAX_DEFAULT = 300;

export type SmsKind = "confirm" | "reply" | "closed" | "test";
export interface SmsResult {
  ok: boolean;
  skipped?: "off" | "phone" | "limit";
  id?: string;
  error?: string;
}

let fetcherOverride: typeof fetch | null = null;
/** tests only */
export function setSmsFetcher(f: typeof fetch | null) {
  fetcherOverride = f;
}

export const smsEnabled = (env: Env) => !!env.AFROMESSAGE_TOKEN;

/** +2519XXXXXXXX / +2517XXXXXXXX, or null */
export function normPhone(p: string | null | undefined): string | null {
  const m = (p ?? "").replace(/[\s-]/g, "").match(/^(?:\+?251|0)?([79]\d{8})$/);
  return m ? "+251" + m[1] : null;
}

export async function sendSms(env: Env, db: Db, to: string | null | undefined, message: string, kind: SmsKind, ticketId: number | null): Promise<SmsResult> {
  if (!smsEnabled(env)) return { ok: false, skipped: "off" };
  const phone = normPhone(to);
  if (!phone) return { ok: false, skipped: "phone" };

  const dailyMax = Number(env.SMS_DAILY_MAX) > 0 ? Number(env.SMS_DAILY_MAX) : DAILY_MAX_DEFAULT;
  const today = await db.raw.prepare("SELECT COUNT(*) n FROM sms_log WHERE ok = 1 AND at >= datetime('now','-1 day')").first<{ n: number }>();
  const perTicket = ticketId
    ? await db.raw.prepare("SELECT COUNT(*) n FROM sms_log WHERE ok = 1 AND ticket_id = ?").bind(ticketId).first<{ n: number }>()
    : null;
  if ((today?.n ?? 0) >= dailyMax || (perTicket?.n ?? 0) >= PER_TICKET_MAX) {
    await log(db, ticketId, phone, kind, false, null, "limit");
    return { ok: false, skipped: "limit", error: "limit" };
  }

  const res = await afroSend(env, { to: phone, message, from: env.AFROMESSAGE_FROM, sender: env.AFROMESSAGE_SENDER }, "POST");
  await log(db, ticketId, phone, kind, res.ok, res.id ?? null, res.error ?? null);
  return res;
}

/** one call to AfroMessage; empty from/sender are left out */
export async function afroSend(
  env: Env,
  p: { to: string; message: string; from?: string; sender?: string },
  method: "POST" | "GET",
): Promise<SmsResult> {
  const body: Record<string, string> = { to: p.to, message: p.message };
  if (p.from) body.from = p.from;
  if (p.sender) body.sender = p.sender;
  try {
    const headers = { Authorization: `Bearer ${env.AFROMESSAGE_TOKEN}`, Accept: "application/json" };
    const r =
      method === "GET"
        ? await (fetcherOverride ?? fetch)(`${API}?${new URLSearchParams(body)}`, { headers, signal: AbortSignal.timeout(15000) })
        : await (fetcherOverride ?? fetch)(API, {
            method: "POST",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(15000),
          });
    const raw = await r.text().catch(() => "");
    let j: { acknowledge?: string; response?: Record<string, unknown> } | null = null;
    try {
      j = JSON.parse(raw);
    } catch {
      /* not JSON: an HTML error page, a block page or an empty body */
    }
    if (r.ok && j?.acknowledge === "success") return { ok: true, id: String(j.response?.message_id ?? "") || undefined };
    const errs = j?.response?.errors;
    const detail = Array.isArray(errs) ? errs.join("; ") : j ? JSON.stringify(j.response ?? j) : raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() || "empty reply";
    return { ok: false, error: `HTTP ${r.status}: ${detail}`.slice(0, 200) };
  } catch (e) {
    return { ok: false, error: String(e).slice(0, 200) };
  }
}

async function log(db: Db, ticketId: number | null, phone: string, kind: SmsKind, ok: boolean, id: string | null, error: string | null) {
  await db.raw
    .prepare("INSERT INTO sms_log (at, ticket_id, phone, kind, ok, provider_id, error) VALUES (datetime('now'), ?, ?, ?, ?, ?, ?)")
    .bind(ticketId, phone, kind, ok ? 1 : 0, id, error)
    .run();
}

/** short texts: Amharic SMS cost 1 part per 70 characters */
export function smsText(lang: Lang, kind: Exclude<SmsKind, "test">, o: { id: number; phone: string; text?: string; auto?: boolean }): string {
  const no = ticketNo(o.id);
  if (lang === "en") {
    if (kind === "confirm") return `NetPOS Support: we received your request. Ticket ${no}. We will reply by SMS or call you.`;
    if (kind === "reply") return `NetPOS Support (${no}):\n${o.text}\nTo reply, call ${o.phone}`;
    return o.auto
      ? `NetPOS Support: ticket ${no} was closed (no reply). Still a problem? Call ${o.phone}`
      : `NetPOS Support: ticket ${no} is closed. Still a problem? Call ${o.phone}`;
  }
  if (kind === "confirm") return `NetPOS Support፦ ጥያቄዎ ደርሶናል። ቲኬት ${no}። በSMS እንመልሳለን ወይም እንደውላለን።`;
  if (kind === "reply") return `NetPOS Support (${no})፦\n${o.text}\nለመመለስ ይደውሉ፦ ${o.phone}`;
  return o.auto
    ? `NetPOS Support፦ ቲኬት ${no} መልስ ስላልመጣ ተዘግቷል። ችግሩ ካልተፈታ ይደውሉ፦ ${o.phone}`
    : `NetPOS Support፦ ቲኬት ${no} ተዘግቷል። ችግሩ ካልተፈታ ይደውሉ፦ ${o.phone}`;
}
