import { Bot, webhookCallback } from "grammy";
import { runScheduled } from "./cron";
import { Db } from "./db";
import { registerMerchant } from "./merchant";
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") return new Response("NetPOS Support Bot is running.");
    if (request.method !== "POST") return new Response("Not found", { status: 404 });
    if (!cached || cached.token !== env.BOT_TOKEN) {
      cached = {
        token: env.BOT_TOKEN,
        handler: webhookCallback(makeBot(env), "cloudflare-mod", { secretToken: env.WEBHOOK_SECRET }),
      };
    }
    return cached.handler(request);
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runScheduled(env));
  },
};
