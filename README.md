# NetPOS Support Bot

Telegram support bot for NetPOS (mposmaster.com) merchants and cashiers. Runs on Cloudflare Workers with grammY and D1 — no server, no monthly hosting cost.

**Stage 1:** tickets, staff group with one topic per ticket, two-way chat, staff registration and roles, escalation, SLA alerts, on-call, auto-close, ratings, and new-customer (lead) capture.
**Stage 2:** onboarding assistant — TIN → eTrade lookup → owner/manager confirms → Telegram phone matched against eTrade → license/sector → registration ticket for L2 (registration/certificate) + the sector's item template. Anything that can't be verified automatically (eTrade down or not found, phone mismatch, TIN already used by another account) is flagged in the ticket for manual checking.
**Stage 3 (in progress):** quick fixes — merchants pick a topic and a problem, follow the steps one at a time, and tap ✅ solved or ❌ not solved. "Not solved" opens a ticket with the fix and the step reached already filled in, routed to the right team. `/faqstats` shows which fixes work.
**Stage 4:** Hypercare — when a branch goes live (`/golive` in its ticket topic, or 🚀 in the Admin app) the bot checks in on days 1, 3, 7 and 30 at 10:00 (👍 / 🤔 / 🔴). A question or problem opens a ticket for L2 registration straight away; any ticket from a merchant in hypercare is tagged and raised to at least P2. It ends after 30 days once the last 7 have been problem-free, otherwise it extends.
**Weekly report:** every Monday 08:30 to admins and team leads — tickets, SLA, first response (working hours), ratings, new merchants, go-lives and hypercare, quick fixes that don't work or are missing, and staff. `/report` sends last week's, `/report now` this week so far.
**Next:** more quick-fix content (waiting on system answers).

---

## ማስጀመሪያ ደረጃዎች (Setup)

D1 database (`netpos_support`) በመጀመሪያው deploy በራሱ ይፈጠራል፤ ቦቱ ሲነሳ ሰንጠረዦቹን ራሱ ይፈጥራል። ምንም የmigration ትዕዛዝ አያስፈልግም።

### 1. Deploy — ከGitHub (የሚመከር)
Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → ይህን repo ይምረጡ → Deploy።
Cloudflare `wrangler.toml`ን ያነባል፤ D1 እና የ5-ደቂቃው cron በራሳቸው ይገናኛሉ። ከዚያ በኋላ ወደ repo የሚገባ እያንዳንዱ ለውጥ በራሱ deploy ይሆናል።

(በኮምፒውተር ከሆነ፦ `npm install && npx wrangler login && npm run deploy`)

### 2. BOT_TOKEN ያስገቡ — በፋይል ውስጥ ፈጽሞ አይጻፉ፤ repo-ው public ነው
Worker → **Settings → Variables and Secrets → Add** → Type: **Secret**፣ Name: `BOT_TOKEN`፣ Value: ከ@BotFather የተሰጠው token።
(ወይም፦ `npx wrangler secret put BOT_TOKEN`)

### 3. የAdmin ID
`wrangler.toml` ውስጥ `ADMIN_IDS` ላይ የእርስዎ Telegram ID ይግባ (ብዙ ከሆኑ በኮማ)። ID-ዎን @userinfobot ይነግርዎታል፤ ቦቱ ከሰራ በኋላ `/myid` ይጠቀሙ።

### 4. Webhook — በራሱ ይገናኛል
የWorker አድራሻውን (ለምሳሌ `https://netpos-support-bot.<account>.workers.dev`) በbrowser አንድ ጊዜ ይክፈቱ። "Webhook connected" ካለ ቦቱ ዝግጁ ነው። የwebhook ሚስጥሩ ከBOT_TOKEN በራሱ ይፈጠራል።

### 5. የሰፖርት group
1. Group Settings → **Topics** ያብሩ።
2. ቦቱን **admin** ያድርጉት፤ "Manage topics"፣ "Pin messages"፣ "Delete messages" እና "Invite users via link" ፈቃዶችን ይስጡት።
3. በgroup ውስጥ `/setup` ይጻፉ (Admin ወይም Team Lead)።

### 6. ሰራተኞች
**በግብዣ ሊንክ (ቀላሉ)፦** Admin Mini App → ሰራተኞች → ➕ ሰራተኛ ጨምር → ስምና ሚና → "🔗 የግብዣ ሊንክ ፍጠር" → "📤 አጋራ"። ሰራተኛው ሊንኩን ሲከፍት ወዲያው ይመዘገባል (አንድ ጊዜ ብቻ ይሰራል፤ በ7 ቀን ያበቃል)። ቦቱ በgroup-ኡ ውስጥ "Invite users" ፈቃድ ካለው፣ ለሰራተኛው የgroup መቀላቀያ ሊንክም ይልካል።

**ወይም ሰራተኛው ራሱ፦**
- እያንዳንዱ ሰራተኛ ቦቱን በግል ከፍቶ `/staff` ይጽፋል፣ ሚናውን ይመርጣል።
- Admin (ወይም ለL1/L2/Sales ጥያቄዎች Team Lead) በአንድ ቁልፍ ያጸድቃል።
- ሰራተኞች የሰፖርት group-ኡን ይቀላቀላሉ።

---

### 7. eTrade proxy (ኢትዮጵያ ውስጥ)
eTrade ትክክለኛውን መረጃ የሚመልሰው ከኢትዮጵያ በHTTPS ለሚመጣ ጥያቄ ብቻ ነው፤ Cloudflare ከውጭ ስለሆነ ቦቱ በ`proxy/` ፎልደር ውስጥ ባለው ትንሽ ፕሮክሲ በኩል ይጠይቃል።
- ፕሮክሲው AletCloud ላይ ነው (project `netpos`፣ app `etrade-proxy`፣ ነጻ Solo plan)፦ `https://netpos.app.aletcloud.com`
- ቁልፉ፦ AletCloud ላይ `PROXY_KEY`፣ Cloudflare ላይ Secret `ETRADE_PROXY_KEY` — ሁለቱም አንድ ዓይነት መሆን አለባቸው።
- ፕሮክሲው ሁለቱን የlicense-checker ፍለጋዎች ብቻ ያስተላልፋል፤ በደቂቃ ከ60 ጥያቄ በላይ አይቀበልም።
- ፕሮክሲው ባይሰራ ቦቱ በቀጥታ ይሞክራል፤ ያም ካልሰራ ምዝገባው በእጅ ማረጋገጫ ይቀጥላል።

## ለሰራተኞች፦ አጠቃቀም

| ምን | እንዴት |
|---|---|
| ለነጋዴው መመለስ | በቲኬቱ topic ውስጥ ይጻፉ (ጽሑፍ፣ ፎቶ፣ ድምጽ፣ ፋይል) |
| የውስጥ ማስታወሻ | በ `//` ይጀምሩ — ለነጋዴው አይላክም |
| ቲኬት መያዝ | 👤 ይዤዋለሁ (የመጀመሪያው መልስም በራሱ ይይዛል) |
| ነጋዴውን መጠበቅ | ⏳ እየጠበቅን — በ48 ሰዓት ካልመለሰ በራሱ ይዘጋል |
| ማስተላለፍ | ⬆️ አስተላልፍ → L1 / L2 (EIMS, ምዝገባ, ሃርድዌር) / L3 / ሽያጭ |
| መዝጋት | ✅ ዝጋ ወይም `/close` — ነጋዴው ⭐1–5 ይገመግማል |
| **📊 Admin Mini App** | በቦቱ የግል chat `/admin` → "📊 Admin ክፈት" (ከዚያ በኋላ ከchat-ኡ ታች ያለው የmenu ቁልፍም ይከፍተዋል)፦ ዳሽቦርድ፣ ቲኬቶች (ፍለጋ፣ ታሪክ፣ ማስተላለፍ፣ መዝጋት)፣ ሰራተኞች (የግብዣ ሊንክ መፍጠር፣ ማጽደቅ፣ ሚና መቀየር፣ ማስወገድ፣ ተረኛ መመደብ)። Admin ሁሉንም፤ Team Lead ከLead/Admin አስተዳደር በስተቀር። |
| ቡድኑን ማየት | `/team` (Admin / Team Lead) |
| ተረኛ መመደብ | `/oncall` (Admin / Team Lead) — ለዚህ ሳምንት |
| የርቀት እገዛ (RustDesk) | በቲኬቱ ማጠቃለያ ላይ **🖥 የርቀት እገዛ** (ወይም `/remote`) → ነጋዴው ይፈቅዳል → መሳሪያውን ይመርጣል → የRustDesk ID ለእርስዎ ብቻ በግል ይመጣል (በ10 ደቂቃ ይጠፋል) → RustDesk ውስጥ Connect → ነጋዴው Accept → ሲጨርሱ ✅ |
| ሳምንታዊ ሪፖርት | በየሰኞ 08:30 በራሱ ይመጣል፤ ወይም `/report` (ያለፈው ሳምንት) / `/report now` (ይህ ሳምንት) — Admin / Team Lead |
| ብራንች ላይቭ ወጥቷል (Hypercare) | በቲኬቱ topic ውስጥ `/golive` (ወይም Admin app → ቲኬት → 🚀) — ቦቱ በቀን 1/3/7/30 ነጋዴውን ይጠይቃል |
| የዕቃ template መላክ | በቲኬቱ topic ውስጥ `/template` → ዘርፉን ይምረጡ — ፋይሉ በቀጥታ ለነጋዴው ይላካል |
| የፈጣን መፍትሄዎች ውጤት | `/faqstats` (Admin / Team Lead) — ያለፉት 30 ቀናት፦ ስንት ጊዜ ተከፈተ፣ ተፈታ፣ አልተፈታም |
| eTrade መሞከር | `/etrade 0012345678` (በቦቱ የግል chat) — ቦቱ ከeTrade የሚያነበውን ያሳያል፤ ጥሬ JSON ለማየት መጨረሻ ላይ `raw` ይጨምሩ |

**የምዝገባ ቲኬቶች (🆕 Registration):** ✅ ተረጋግጧል ማለት የነጋዴው Telegram ስልክ eTrade ላይ ካለው ጋር ተመሳስሏል ማለት ነው። ⚠️ በእጅ ያረጋግጡ ካለ፣ ስቶሩን ከመክፈትዎ በፊት ደውለው ወይም የንግድ ፈቃዱን አይተው ያረጋግጡ። የeTrade መረጃው (ስም፣ ሥራ አስኪያጅ፣ ፈቃድና የሚያበቃበት ቀን፣ ስልኮች) በቲኬቱ ማጠቃለያ ውስጥ አለ።

**SLA (የመጀመሪያ መልስ):** 🔴 P1 15 ደቂቃ · 🟠 P2 1 ሰዓት · 🟢 P3 4 ሰዓት — በስራ ሰዓት (ሰኞ–ቅዳሜ 8:00–19:00)። ካለፈ → Team Lead፣ በእጥፍ ካለፈ → Admin። ከሰዓት ውጭ P1 → ተረኛው ሰራተኛ፣ በ15 ደቂቃ ካልተያዘ → Team Lead።

---

## የርቀት እገዛ (RustDesk) ሰርቨር

አሁን RustDesk-ን በነጻ የሕዝብ ሰርቨሮቹ እንጠቀማለን። የራሳችንን ሰርቨር (ለምሳሌ AletCloud VM፦ TCP 21115–21117፣ UDP 21116) ስናቆም በ`wrangler.toml` ውስጥ `RUSTDESK_ID_SERVER` (አድራሻ) እና `RUSTDESK_KEY` (የሰርቨሩ public key) ይሞላሉ፤ ቦቱ ለነጋዴዎች የሚሰጠው መመሪያ በራሱ ይቀየራል። ሰራተኞችም በRustDesk ውስጥ ያንኑ አድራሻና key ያስገባሉ።

## ንጹህ chat

- **በነጋዴው chat፦** የሂደት ጥያቄዎችና ነጋዴው የጻፋቸው TIN/ብራንች/ስልክ ሂደቱ ሲያልቅ (ወይም ሲሰረዝ) ይጠፋሉ፤ አንድ ማውጫ ብቻ ይቀራል። የሚቀሩት፦ የቲኬት ማረጋገጫ፣ የችግሩ መግለጫ፣ የሰራተኞች መልሶች፣ ሙሉ የፈጣን መፍትሄ ደረጃዎች፣ template ፋይሎች፣ የምዝገባ ውጤት።
- **በgroup ውስጥ፦** "📣 አዲስ ቲኬት" ማሳወቂያ ቲኬቱ ሲያዝ ይጠፋል፤ `/template`፣ `/close`፣ `/setup` ትዕዛዞች ይጠፋሉ፤ "⚠️" ማስጠንቀቂያዎች ከጥቂት ደቂቃ በኋላ ይጠፋሉ። ለዚህ ቦቱ "Delete messages" ፈቃድ ያስፈልገዋል።
- Telegram ማጥፋት የሚፈቅደው በ48 ሰዓት ውስጥ ብቻ ነው።

## ፈጣን መፍትሄ መጨመር ወይም ማስተካከል

ይዘቱ በ`src/faq.ts` ውስጥ በ`ARTICLES` ዝርዝር ውስጥ ነው። እያንዳንዱ መፍትሄ ርዕስ (`topic`)፣ ስም (`title`)፣ ደረጃዎች (`steps`፣ በአማርኛና በእንግሊዝኛ)፣ ካልተፈታ የሚከፈተው የቲኬት ዘርፍ (`category`) እና ቡድን (`queue`) አለው። `ready: false` የሆኑት ይዘታቸው እስኪሞላ ድረስ ለነጋዴዎች አይታዩም።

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
| `src/faq.ts` | Quick fixes: topics, articles (content lives here), step flow, "not solved" → ticket, `/faqstats` |
| `src/remote.ts` | Remote help with RustDesk: consent, device instructions, ID sent privately to the assigned staff, auto-delete, history |
| `src/report.ts` | Weekly report (Monday 08:30) and `/report` |
| `src/hypercare.ts` | Stage 4: go-live, check-ins (cron), 👍/🤔/🔴 answers → tickets, completion/extension |
| `src/webapp.ts` | Admin Mini App: Telegram initData sign-in, JSON API (`/api/*`), `/admin` command |
| `src/webapp_html.ts` | The Mini App page served at `/app` |
| `src/onboard.ts` | Stage 2 onboarding flow and `/etrade` diagnostic |
| `src/etrade.ts` | eTrade lookup (tolerant parsing, 7-day cache, photos dropped) |
| `src/sectors.ts` | 517 license codes → 22 sector families → item templates (generated) |
| `src/templates.ts` | Sending item templates: after registration, "📥" in the import quick fix, `/template` for staff |
| `templates/` | Item template files (one per sector family) |
| `src/tickets.ts` | Topic creation, ticket summary, close/reopen |
| `src/cron.ts` | SLA alerts, P1 after-hours escalation, auto-close, cleanup |
| `src/i18n.ts` | Amharic / English texts, categories, sectors, roles |
| `migrations/` | D1 schema |

**Security:** the bot token lives only in Cloudflare secrets; the webhook secret is derived from it (or set `WEBHOOK_SECRET` to override). Every webhook request must carry Telegram's `X-Telegram-Bot-Api-Secret-Token`. Staff actions are checked against the `staff` table; only registered staff can reply to merchants.
