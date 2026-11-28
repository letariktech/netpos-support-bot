# NetPOS Support Bot

Telegram support bot for NetPOS (mposmaster.com) merchants and cashiers. Runs on Cloudflare Workers with grammY and D1 — no server, no monthly hosting cost.

**Stage 1 (this version):** tickets, staff group with one topic per ticket, two-way chat, staff registration and roles, escalation, SLA alerts, on-call, auto-close, ratings, and new-customer (lead) capture.
**Next stages:** onboarding assistant (eTrade TIN lookup + verification), quick-help guides, Hypercare check-ins, reports.

---

## ማስጀመሪያ ደረጃዎች (Setup)

የሚያስፈልግ፦ Node.js 20+ እና የCloudflare አካውንት።

### 1. ኮዱን እና ጥቅሎቹን ያዘጋጁ
```bash
git clone https://github.com/letariktech/netpos-support-bot
cd netpos-support-bot
npm install
npx wrangler login
```

### 2. Database (D1) ይፍጠሩ
```bash
npx wrangler d1 create netpos_support
```
የሚሰጥዎትን `database_id` በ`wrangler.toml` ውስጥ `REPLACE_WITH_D1_DATABASE_ID` ባለበት ይተኩ። ከዚያ፦
```bash
npm run db:migrate
```

### 3. ሚስጥሮችን (secrets) ያስገቡ — በፋይል ውስጥ ፈጽሞ አይጻፉ፤ repo-ው public ነው
```bash
npx wrangler secret put BOT_TOKEN        # ከ@BotFather የተሰጠው token
npx wrangler secret put WEBHOOK_SECRET   # ማንኛውም ረጅም የዘፈቀደ ጽሑፍ፣ ለምሳሌ፦ openssl rand -hex 32
```

### 4. የAdmin ID ያስገቡ
`wrangler.toml` ውስጥ `ADMIN_IDS = ""` ላይ የእርስዎን Telegram ID ያስገቡ (ብዙ ከሆኑ በኮማ ይለዩ)። ID-ዎን ለማወቅ ቦቱ ከተጫነ በኋላ `/myid` ይላኩለት፤ እስከዚያው @userinfobot መጠቀም ይችላሉ።

### 5. Deploy
```bash
npm run deploy
```
የWorker አድራሻዎ ይታያል፤ ለምሳሌ `https://netpos-support-bot.<account>.workers.dev`።

### 6. Webhook ያገናኙ (በsecret)
```bash
curl "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -d "url=https://netpos-support-bot.<account>.workers.dev/" \
  -d "secret_token=<WEBHOOK_SECRET>" \
  -d 'allowed_updates=["message","callback_query"]'
```

### 7. የሰፖርት group
1. Group Settings → **Topics** ያብሩ።
2. ቦቱን **admin** ያድርጉት፤ "Manage topics" እና "Pin messages" ፈቃዶችን ይስጡት።
3. በgroup ውስጥ `/setup` ይጻፉ (Admin ወይም Team Lead)።

### 8. ሰራተኞች
- እያንዳንዱ ሰራተኛ ቦቱን በግል ከፍቶ `/staff` ይጽፋል፣ ሚናውን ይመርጣል።
- Admin (ወይም ለL1/L2/Sales ጥያቄዎች Team Lead) በአንድ ቁልፍ ያጸድቃል።
- ሰራተኞች የሰፖርት group-ኡን ይቀላቀላሉ።

---

## ለሰራተኞች፦ አጠቃቀም

| ምን | እንዴት |
|---|---|
| ለነጋዴው መመለስ | በቲኬቱ topic ውስጥ ይጻፉ (ጽሑፍ፣ ፎቶ፣ ድምጽ፣ ፋይል) |
| የውስጥ ማስታወሻ | በ `//` ይጀምሩ — ለነጋዴው አይላክም |
| ቲኬት መያዝ | 👤 ይዤዋለሁ (የመጀመሪያው መልስም በራሱ ይይዛል) |
| ነጋዴውን መጠበቅ | ⏳ እየጠበቅን — በ48 ሰዓት ካልመለሰ በራሱ ይዘጋል |
| ማስተላለፍ | ⬆️ አስተላልፍ → L1 / L2 (EIMS, ምዝገባ, ሃርድዌር) / L3 / ሽያጭ |
| መዝጋት | ✅ ዝጋ ወይም `/close` — ነጋዴው ⭐1–5 ይገመግማል |
| ቡድኑን ማየት | `/team` (Admin / Team Lead) |
| ተረኛ መመደብ | `/oncall` (Admin / Team Lead) — ለዚህ ሳምንት |

**SLA (የመጀመሪያ መልስ):** 🔴 P1 15 ደቂቃ · 🟠 P2 1 ሰዓት · 🟢 P3 4 ሰዓት — በስራ ሰዓት (ሰኞ–ቅዳሜ 8:00–19:00)። ካለፈ → Team Lead፣ በእጥፍ ካለፈ → Admin። ከሰዓት ውጭ P1 → ተረኛው ሰራተኛ፣ በ15 ደቂቃ ካልተያዘ → Team Lead።

---

## Development

```bash
npm run typecheck
npm test              # simulated Telegram API + in-memory SQLite (node:sqlite)
npm run dev           # local worker
```

| File | What it does |
|---|---|
| `src/index.ts` | Worker entry: webhook (with secret check) and the 5-minute cron |
| `src/merchant.ts` | Language, role, menus, ticket wizard, lead capture, merchant → staff relay, ratings |
| `src/staff.ts` | `/setup`, staff registration and approval, ticket buttons, escalation, staff → merchant relay, `/oncall`, `/team` |
| `src/tickets.ts` | Topic creation, ticket summary, close/reopen |
| `src/cron.ts` | SLA alerts, P1 after-hours escalation, auto-close, cleanup |
| `src/i18n.ts` | Amharic / English texts, categories, sectors, roles |
| `migrations/` | D1 schema |

**Security:** the bot token and webhook secret live only in Cloudflare secrets. Every webhook request must carry Telegram's `X-Telegram-Bot-Api-Secret-Token`. Staff actions are checked against the `staff` table; only registered staff can reply to merchants.
