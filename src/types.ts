export interface Env {
  DB: D1Database;
  BOT_TOKEN: string;
  /** optional; derived from BOT_TOKEN when not set */
  WEBHOOK_SECRET?: string;
  ADMIN_IDS: string;
  SUPPORT_PHONE: string;
  SUPPORT_EMAIL: string;
  WEBSITE_URL: string;
  /** eTrade proxy hosted in Ethiopia (optional) */
  ETRADE_PROXY_URL?: string;
  /** secret shared with the proxy (Cloudflare secret) */
  ETRADE_PROXY_KEY?: string;
  /** own RustDesk server for remote help (optional; RustDesk's public servers otherwise) */
  RUSTDESK_ID_SERVER?: string;
  RUSTDESK_KEY?: string;
  /** AfroMessage SMS (Cloudflare secret); SMS is off without it */
  AFROMESSAGE_TOKEN?: string;
  /** AfroMessage identifier id and approved sender name (optional) */
  AFROMESSAGE_FROM?: string;
  AFROMESSAGE_SENDER?: string;
  /** most SMS sent per 24 hours (default 300) */
  SMS_DAILY_MAX?: string;
}

export type Lang = "am" | "en";
export type UserKind = "merchant" | "lead" | "shopper";
export type Priority = "P1" | "P2" | "P3";
export type TicketStatus = "new" | "taken" | "waiting" | "resolved" | "closed";
export type Role = "ADMIN" | "LEAD" | "L1" | "L2_EIMS" | "L2_ONBOARD" | "L2_HW" | "L3" | "SALES";

export const ROLES: Role[] = ["ADMIN", "LEAD", "L1", "L2_EIMS", "L2_ONBOARD", "L2_HW", "L3", "SALES"];
/** Roles a ticket can be escalated / routed to */
export const QUEUES: Role[] = ["L1", "L2_EIMS", "L2_ONBOARD", "L2_HW", "L3", "SALES"];

export interface User {
  tg_id: number;
  lang: Lang;
  kind: UserKind | null;
  first_name: string | null;
  username: string | null;
  phone: string | null;
  tin: string | null;
  verified?: number;
  family?: number | null; // sector family (see sectors.ts), for templates
}

export interface Staff {
  tg_id: number;
  name: string;
  username: string | null;
  role: Role;
  status: "pending" | "active" | "removed";
}

export interface Ticket {
  id: number;
  merchant_id: number;
  kind: "support" | "lead" | "onboard" | "web";
  tin: string | null;
  branch: string | null;
  category: string;
  priority: Priority;
  status: TicketStatus;
  queue: Role;
  assignee_id: number | null;
  topic_id: number | null;
  summary_msg_id: number | null;
  created_at: string;
  first_response_at: string | null;
  waiting_since: string | null;
  closed_at: string | null;
  sla_alert_level: number;
  rating: number | null;
  note: string | null;
  ping_msg_id?: number | null; // the "new ticket" ping in the topic, deleted once someone takes it
}

export interface Draft {
  category?: string;
  tin?: string;
  branch?: string;
  priority?: Priority;
  msgs?: number[];        // message ids in the merchant's private chat, copied into the topic on submit
  preview?: string;       // first text, used in the summary
  queue?: Role;           // overrides the category's queue (quick fixes)
  faq?: string;           // quick fix tried before opening the ticket
  faqId?: string;
}

export interface LeadDraft {
  name?: string;
  phone?: string;
  sector?: string;
}

/** Onboarding (new merchant registration) in progress */
export interface OnboardDraft {
  tin?: string;
  source?: "etrade" | "manual"; // manual = eTrade not found / unavailable
  etradeNote?: string; // why manual
  name?: string;
  manager?: string;
  address?: string;
  licenseValidTo?: string;
  phones?: string[]; // eTrade phones (last 9 digits)
  licenses?: { code: string; name: string }[];
  dup?: boolean; // TIN already registered by another Telegram account
  phone?: string; // the merchant's shared Telegram phone
  verified?: boolean;
}

export interface Session {
  step?:
    | "tin"
    | "branch_new"
    | "desc"
    | "lead_name"
    | "lead_phone"
    | "ob_tin"
    | "ob_name"
    | "ob_phone"
    | "rm_id";
  draft?: Draft;
  lead?: LeadDraft;
  ob?: OnboardDraft;
  trash?: number[]; // prompts and typed answers to delete when the flow ends
  rm?: number; // ticket waiting for the merchant's RustDesk ID
}
