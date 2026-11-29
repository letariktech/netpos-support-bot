import type { Api, Context } from "grammy";
import type { Db } from "./db";
import type { Session } from "./types";

/**
 * Keeping chats tidy. Telegram lets bots delete messages for 48 hours, so cleanup happens
 * when a flow ends, or a few minutes later through the cron (scheduleDelete).
 *
 * In merchants' chats, a flow's prompts and the merchant's typed answers (TIN, branch, phone…) are
 * "trash": they're deleted when the flow finishes or is cancelled. Results stay: ticket confirmations,
 * problem descriptions, staff replies, quick-fix solutions and templates.
 */

/** Remember messages to delete when the current flow ends */
export function track(s: Session, ...ids: (number | undefined | null)[]) {
  s.trash = [...(s.trash ?? []), ...ids.filter((x): x is number => typeof x === "number")];
}

/** The message a callback button belongs to */
export const cbMsg = (ctx: Context) => ctx.callbackQuery?.message?.message_id;

/** Delete the flow's tracked messages (except `keep`) */
export async function flush(api: Api, chatId: number, s: Session, keep?: number) {
  const ids = [...new Set(s.trash ?? [])].filter((x) => x !== keep);
  s.trash = [];
  await deleteMany(api, chatId, ids);
}

export async function deleteMany(api: Api, chatId: number, ids: number[]) {
  for (let i = 0; i < ids.length; i += 100) {
    await api.deleteMessages(chatId, ids.slice(i, i + 100)).catch(() => undefined);
  }
}

/** Only one main menu in a chat: delete the previous one when a new one is shown */
export async function rememberMenu(api: Api, db: Db, chatId: number, messageId: number) {
  const key = `menu:${chatId}`;
  const prev = Number((await db.setting(key)) ?? 0);
  if (prev && prev !== messageId) await api.deleteMessage(chatId, prev).catch(() => undefined);
  await db.setSetting(key, String(messageId));
}

/** Delete a message later (handled by the 5-minute cron) */
export async function scheduleDelete(db: Db, chatId: number, messageId: number, afterSeconds: number) {
  await db.scheduleCleanup(chatId, messageId, afterSeconds);
}
