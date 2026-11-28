export interface Env {
  DB: D1Database;
  BOT_TOKEN: string;
  /** optional; derived from BOT_TOKEN when not set */
  WEBHOOK_SECRET?: string;
  ADMIN_IDS: string;
  SUPPORT_PHONE: string;
  SUPPORT_EMAIL: string;
  WEBSITE_URL: string;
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
  kind: "support" | "lead";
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
}

export interface Draft {
  category?: string;
  tin?: string;
  branch?: string;
  priority?: Priority;
  msgs?: number[];        // message ids in the merchant's private chat, copied into the topic on submit
  preview?: string;       // first text, used in the summary
}

export interface LeadDraft {
  name?: string;
  phone?: string;
  sector?: string;
}

export interface Session {
  step?:
    | "tin"
    | "branch_new"
    | "desc"
    | "lead_name"
    | "lead_phone";
  draft?: Draft;
  lead?: LeadDraft;
}
