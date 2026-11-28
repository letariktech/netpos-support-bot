import { Bot, webhookCallback } from "grammy";
import { runScheduled } from "./cron";
import { Db } from "./db";
import { registerMerchant } from "./merchant";
import { ensureSchema } from "./schema";
import { registerStaff } from "./staff";
import type { Env } from "./types";

export function makeBot(env: Env): Bot {
  const bot = new Bot(env.BOT_TOKEN);
  const db = new Db(env);
  registerStaff(bot, env, db);
  registerMerchant(bot, env, db);
  // any button we don't recognise (e.g. from an old message): stop the loading spinner
  bot.on("callback_query", (ctx) => ctx.answerCallbackQuery());
  bot.catch((err) => console.error("bot error", err.error));
  return bot;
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
  const info = await bot.api.getWebhookInfo();
  if (info.url === url) return "Webhook OK";
  await bot.api.setWebhook(url, {
    secret_token: await webhookSecret(env),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  });
  await bot.api.setMyCommands([
    { command: "start", description: "ጀምር / Start" },
    { command: "myid", description: "የTelegram ID / My Telegram ID" },
    { command: "staff", description: "የሰራተኛ ምዝገባ / Staff registration" },
  ]);
  return "Webhook connected";
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!env.BOT_TOKEN) return new Response("BOT_TOKEN secret is missing.", { status: 500 });
    await ensureSchema(env);
    if (request.method === "GET" && url.pathname === "/") {
      try {
        return new Response(`NetPOS Support Bot is running. ${await ensureWebhook(env, url.origin)}.`);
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
    return cached.handler(request);
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(ensureSchema(env).then(() => runScheduled(env)));
  },
};
