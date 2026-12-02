import { Bot, webhookCallback } from "grammy";
import { runScheduled } from "./cron";
import { Db } from "./db";
import { registerMerchant } from "./merchant";
import { ensureSchema } from "./schema";
import { registerStaff } from "./staff";
import { registerTemplates } from "./templates";
import { registerHypercare } from "./hypercare";
import { registerReport } from "./report";
import { registerRemote } from "./remote";
import { handleWebApp, registerAdminCommand } from "./webapp";
import type { Env } from "./types";
import { adminIds } from "./util";
import { helpPage, webTicket } from "./help";

/** Tell the admins what broke, so problems are visible without opening Cloudflare logs */
async function reportError(env: Env, err: unknown, where: string) {
  console.error("bot error", where, err);
  const e = err as { message?: string; description?: string; stack?: string };
  const text = `⚠️ NetPOS bot error (${where})\n${e?.description ?? e?.message ?? String(err)}\n\n${(e?.stack ?? "").split("\n").slice(0, 4).join("\n")}`;
  const bot = new Bot(env.BOT_TOKEN);
  for (const id of adminIds(env.ADMIN_IDS)) {
    try {
      await bot.api.sendMessage(id, text.slice(0, 3500));
    } catch {
      /* ignore */
    }
  }
}

export function makeBot(env: Env): Bot {
  const bot = new Bot(env.BOT_TOKEN);
  const db = new Db(env);
  // grammY's bot.catch only applies to long polling; in webhook mode we must catch here,
  // otherwise Telegram gets a 500 and keeps re-sending the same update.
  bot.use(async (ctx, next) => {
    try {
      // remember the last update, shown on the Worker's page for troubleshooting
      const m = ctx.message ?? ctx.callbackQuery?.message;
      const info = [
        new Date().toISOString(),
        Object.keys(ctx.update).filter((k) => k !== "update_id").join(","),
        `chat=${m?.chat.type ?? "-"}${m?.chat.type === "supergroup" ? (m.chat.is_forum ? "(topics on)" : "(topics OFF)") : ""}`,
        `from=${ctx.from?.id ?? "-"}`,
        `text=${(ctx.message?.text ?? ctx.callbackQuery?.data ?? "").slice(0, 40)}`,
      ].join(" | ");
      await db.setSetting("last_update", info).catch(() => {});
      await next();
    } catch (err) {
      const kind = Object.keys(ctx.update).filter((k) => k !== "update_id").join(",");
      await reportError(env, err, `update ${kind}`);
    }
  });
  registerAdminCommand(bot, env, db, () => db.setting("public_origin"));
  registerTemplates(bot, env, db);
  registerHypercare(bot, env, db);
  registerReport(bot, env, db);
  registerRemote(bot, env, db);
  registerStaff(bot, env, db);
  registerMerchant(bot, env, db);
  // any button we don't recognise (e.g. from an old message): stop the loading spinner
  bot.on("callback_query", (ctx) => ctx.answerCallbackQuery());
  return bot;
}

/** The Worker's public address, needed to open the Admin Mini App from the bot */
let knownOrigin: string | null = null;
async function rememberOrigin(env: Env, origin: string) {
  if (knownOrigin === origin || !origin.startsWith("https://")) return;
  const db = new Db(env);
  if ((await db.setting("public_origin")) !== origin) await db.setSetting("public_origin", origin);
  knownOrigin = origin;
}

let cached: { token: string; handler: (req: Request) => Promise<Response> } | null = null;

/** Webhook secret: WEBHOOK_SECRET if set, otherwise derived from the bot token (so only BOT_TOKEN is required) */
async function webhookSecret(env: Env): Promise<string> {
  if (env.WEBHOOK_SECRET) return env.WEBHOOK_SECRET;
  const data = new TextEncoder().encode("netpos-webhook:" + env.BOT_TOKEN);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return [...hash].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 48);
}

/** Points Telegram at this Worker if it isn't already (runs when someone opens the Worker URL) */
async function ensureWebhook(env: Env, origin: string): Promise<string> {
  const bot = new Bot(env.BOT_TOKEN);
  const url = origin + "/";
  const me = await bot.api.getMe();
  const before = await bot.api.getWebhookInfo();
  // Always re-set: the secret is derived from the token, so a changed token needs a fresh webhook
  await bot.api.setWebhook(url, {
    secret_token: await webhookSecret(env),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  });
  await bot.api.setMyCommands([
    { command: "start", description: "ጀምር / Start" },
    { command: "myid", description: "የTelegram ID / My Telegram ID" },
    { command: "staff", description: "የሰራተኛ ምዝገባ / Staff registration" },
    { command: "admin", description: "📊 Admin (ለAdmin / Team Lead)" },
    { command: "report", description: "📈 ሳምንታዊ ሪፖርት (ለAdmin / Team Lead)" },
  ]);
  const lines = [
    `Bot: @${me.username}`,
    `Webhook: connected to ${url}`,
    `Pending updates: ${before.pending_update_count}`,
  ];
  if (before.last_error_message) {
    const when = before.last_error_date ? new Date(before.last_error_date * 1000).toISOString() : "";
    lines.push(`Last Telegram error (before this fix): ${before.last_error_message} ${when}`);
  }
  return lines.join("\n");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!env.BOT_TOKEN) return new Response("BOT_TOKEN secret is missing.", { status: 500 });
    await ensureSchema(env);
    await rememberOrigin(env, url.origin);
    // public Help Center: quick fixes, known issues (status) and contacts
    if (request.method === "GET" && (url.pathname === "/help" || url.pathname === "/status")) return helpPage(env);
    if (request.method === "POST" && url.pathname === "/help/ticket") return webTicket(request, env);
    // Admin Mini App page and its API
    if (url.pathname === "/app" || url.pathname.startsWith("/api/")) return (await handleWebApp(request, env))!;
    if (request.method === "GET" && url.pathname === "/") {
      try {
        const db = new Db(env);
        const last = (await db.setting("last_update")) ?? "none yet";
        const group = (await db.setting("staff_group_id")) ?? "not set (/setup not done)";
        return new Response(
          `NetPOS Support Bot is running.\n${await ensureWebhook(env, url.origin)}\nLast update received: ${last}\nStaff group: ${group}`,
        );
      } catch (e) {
        return new Response("Bot token rejected by Telegram: " + String(e), { status: 500 });
      }
    }
    if (request.method !== "POST") return new Response("Not found", { status: 404 });
    if (!cached || cached.token !== env.BOT_TOKEN) {
      cached = {
        token: env.BOT_TOKEN,
        handler: webhookCallback(makeBot(env), "cloudflare-mod", { secretToken: await webhookSecret(env) }),
      };
    }
    try {
      return await cached.handler(request);
    } catch (err) {
      if (String(err).includes("secret")) return new Response("Unauthorized", { status: 401 });
      await reportError(env, err, "webhook");
      return new Response("OK"); // never make Telegram retry forever
    }
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(ensureSchema(env).then(() => runScheduled(env)));
  },
};
