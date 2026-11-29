import type { Lang, Priority, Role } from "./types";

/** Ticket categories and the queue each one starts in */
export const CATEGORIES: { id: string; am: string; en: string; queue: Role }[] = [
  { id: "EIMS", am: "🧾 ደረሰኝ / EIMS / ታክስ", en: "🧾 Receipt / EIMS / Tax", queue: "L1" },
  { id: "CERT", am: "🔐 ምዝገባ / ሰርተፊኬት", en: "🔐 Registration / Certificate", queue: "L2_ONBOARD" },
  { id: "HW", am: "🖨 ፕሪንተር / መሳሪያ", en: "🖨 Printer / Device", queue: "L1" },
  { id: "NET", am: "🌐 ኢንተርኔት / ግንኙነት", en: "🌐 Internet / Connection", queue: "L1" },
  { id: "STOCK", am: "📦 ዕቃ / ስቶክ", en: "📦 Items / Stock", queue: "L1" },
  { id: "PAY", am: "💳 ክፍያ / ሂሳብ", en: "💳 Payment / Billing", queue: "L1" },
  { id: "OTHER", am: "❓ ሌላ", en: "❓ Other", queue: "L1" },
];

export const SECTORS: { id: string; am: string; en: string }[] = [
  { id: "RETAIL", am: "🛒 ችርቻሮ / ሱቅ", en: "🛒 Retail / Shop" },
  { id: "HOSP", am: "🍽 ሆቴል / ሬስቶራንት / ካፌ", en: "🍽 Hotel / Restaurant / Cafe" },
  { id: "WHOLESALE", am: "📦 ጅምላ / አስመጪ / ላኪ", en: "📦 Wholesale / Import / Export" },
  { id: "PROD", am: "🏭 ምርት / ማኑፋክቸሪንግ", en: "🏭 Production / Manufacturing" },
  { id: "SERVICE", am: "🛠 አገልግሎት", en: "🛠 Services" },
];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  LEAD: "Team Lead",
  L1: "L1 ሰፖርት",
  L2_EIMS: "L2 · EIMS / ታክስ",
  L2_ONBOARD: "L2 · ምዝገባ / ሰርተፊኬት",
  L2_HW: "L2 · ሃርድዌር",
  L3: "L3 · Developer",
  SALES: "ሽያጭ",
};

export const SLA_MINUTES: Record<Priority, number> = { P1: 15, P2: 60, P3: 240 };

export function catLabel(id: string, lang: Lang): string {
  if (id === "SALES") return lang === "am" ? "🆕 አዲስ ደንበኛ" : "🆕 New customer";
  if (id === "ONBOARD") return lang === "am" ? "🆕 የነጋዴ ምዝገባ" : "🆕 Merchant registration";
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? c[lang] : id;
}

const S = {
  chooseLang: { am: "ቋንቋ ይምረጡ / Choose your language:", en: "ቋንቋ ይምረጡ / Choose your language:" },
  welcome: {
    am: "👋 እንኳን ወደ <b>NetPOS (mposmaster.com)</b> የደንበኞች አገልግሎት በደህና መጡ!\n\nእርስዎ ማን ነዎት?",
    en: "👋 Welcome to <b>NetPOS (mposmaster.com)</b> customer support!\n\nWho are you?",
  },
  roleMerchant: { am: "🏪 ነጋዴ / ካሸር ነኝ", en: "🏪 I'm a merchant / cashier" },
  roleLead: { am: "🆕 በNetPOS መመዝገብ እፈልጋለሁ", en: "🆕 I want to register with NetPOS" },
  roleShopper: { am: "🛒 ኦንላይን ገዢ ነኝ", en: "🛒 I'm an online shopper" },
  mainMenu: { am: "ዋና ማውጫ — ምን ልርዳዎት?", en: "Main menu — how can we help?" },
  btnFaq: { am: "🛠 ፈጣን መፍትሄዎች", en: "🛠 Quick help" },
  btnTicket: { am: "🎫 ቲኬት ክፈት", en: "🎫 Open a ticket" },
  btnMyTickets: { am: "📋 የእኔ ቲኬቶች", en: "📋 My tickets" },
  btnContact: { am: "📞 ያግኙን", en: "📞 Contact us" },
  btnSwitchLang: { am: "🌍 English", en: "🌍 አማርኛ" },
  btnChangeRole: { am: "🔄 ሚና ቀይር", en: "🔄 Change role" },
  btnBack: { am: "⬅️ ተመለስ", en: "⬅️ Back" },
  btnCancel: { am: "❌ ሰርዝ", en: "❌ Cancel" },

  contact: {
    am: "📞 <b>NetPOS የደንበኞች አገልግሎት</b>\n\nስልክ፦ {phone}\nኢሜይል፦ {email}\nድረ-ገጽ፦ {web}\n\nየስራ ሰዓት፦ ሰኞ–ቅዳሜ ከጠዋቱ 2:00 እስከ ምሽቱ 1:00",
    en: "📞 <b>NetPOS customer support</b>\n\nPhone: {phone}\nEmail: {email}\nWebsite: {web}\n\nHours: Monday–Saturday, 8:00 AM – 7:00 PM",
  },
  shopper: {
    am: "🛒 <b>ኦንላይን ገዢዎች</b>\n\nስለ ትዕዛዝዎ ለመጠየቅ፦\nስልክ፦ {phone}\nኢሜይል፦ {email}\n\nበቅርቡ የትዕዛዝዎን ሁኔታ እዚሁ ማየት ይችላሉ።",
    en: "🛒 <b>Online shoppers</b>\n\nFor questions about your order:\nPhone: {phone}\nEmail: {email}\n\nOrder tracking here is coming soon.",
  },
  ticketStep1: { am: "🎫 <b>አዲስ ቲኬት</b>\n\nችግሩ የምን ነው?", en: "🎫 <b>New ticket</b>\n\nWhat is the problem about?" },
  askTin: { am: "የድርጅትዎን <b>TIN</b> (10 አሃዝ) ይጻፉ፦", en: "Please type your <b>TIN</b> (10 digits):" },
  badTin: { am: "⚠️ TIN 10 አሃዝ መሆን አለበት። እባክዎ እንደገና ይጻፉ፦", en: "⚠️ A TIN has 10 digits. Please type it again:" },
  useTin: { am: "TIN፦ <code>{tin}</code> — ይህንኑ ልጠቀም?", en: "TIN: <code>{tin}</code> — use this one?" },
  yes: { am: "✅ አዎ", en: "✅ Yes" },
  changeTin: { am: "✏️ ሌላ TIN", en: "✏️ Another TIN" },
  askBranch: { am: "የትኛው ብራንች / store ነው?", en: "Which branch / store is it?" },
  newBranch: { am: "➕ አዲስ ብራንች", en: "➕ New branch" },
  typeBranch: { am: "የብራንቹን ወይም የstore-ኡን ስም ይጻፉ፦", en: "Type the branch or store name:" },
  askPriority: { am: "አሁን <b>መሸጥ ይችላሉ?</b>", en: "<b>Can you sell right now?</b>" },
  p1: { am: "❌ ጭራሽ መሸጥ አልችልም", en: "❌ I can't sell at all" },
  p2: { am: "⚠️ እየሸጥኩ ነው፣ ግን ችግር አለ", en: "⚠️ I'm selling, but there's a problem" },
  p3: { am: "❓ ጥያቄ ብቻ ነው", en: "❓ It's just a question" },
  askDesc: {
    am: "ችግሩን ይግለጹ። ጽሑፍ፣ ፎቶ (screenshot)፣ የድምጽ መልእክት ወይም ፋይል መላክ ይችላሉ — ብዙ መልእክትም ቢሆን።\n\nሲጨርሱ <b>✅ ላክ</b> ይጫኑ።",
    en: "Describe the problem. You can send text, photos (screenshots), voice notes or files — several messages are fine.\n\nWhen you're done, press <b>✅ Send</b>.",
  },
  btnSend: { am: "✅ ላክ", en: "✅ Send" },
  descEmpty: { am: "⚠️ መጀመሪያ ቢያንስ አንድ መልእክት ይላኩ።", en: "⚠️ Please send at least one message first." },
  descGot: { am: "✔️ ተቀብለናል ({n})። ተጨማሪ መላክ ወይም <b>✅ ላክ</b> መጫን ይችላሉ።", en: "✔️ Got it ({n}). Send more, or press <b>✅ Send</b>." },
  created: {
    am: "✅ <b>ቲኬትዎ ተከፍቷል!</b>\n\n🎫 ቁጥር፦ <b>{no}</b>\n\nየሰፖርት ቡድናችን እዚሁ ይመልስልዎታል። ተጨማሪ መረጃ ካለዎት በቀጥታ እዚሁ ይጻፉ።",
    en: "✅ <b>Your ticket is open!</b>\n\n🎫 Number: <b>{no}</b>\n\nOur support team will reply right here. If you have more details, just write them here.",
  },
  afterHours: {
    am: "🌙 አሁን ከስራ ሰዓት ውጭ ነው። ቲኬትዎ ተመዝግቧል፤ ሰኞ–ቅዳሜ ከጠዋቱ 2:00 ጀምሮ እንመልስልዎታለን።",
    en: "🌙 We're outside working hours. Your ticket is recorded; we'll reply from 8:00 AM, Monday–Saturday.",
  },
  afterHoursP1: {
    am: "🌙 ከስራ ሰዓት ውጭ ቢሆንም፣ መሸጥ ስላልቻሉ ተረኛ ሰራተኛችን ተነግሮታል።",
    en: "🌙 It's outside working hours, but because you can't sell, our on-call staff has been alerted.",
  },
  noTickets: { am: "ክፍት ቲኬት የለዎትም።", en: "You have no open tickets." },
  myTickets: { am: "📋 <b>የእርስዎ ቲኬቶች</b>", en: "📋 <b>Your tickets</b>" },
  staffPrefix: { am: "💬 <b>NetPOS ሰፖርት</b> ({name})", en: "💬 <b>NetPOS Support</b> ({name})" },
  closedMsg: {
    am: "✅ ቲኬት <b>{no}</b> ተዘግቷል።\n\nአገልግሎታችንን ይገምግሙ፦",
    en: "✅ Ticket <b>{no}</b> has been closed.\n\nPlease rate our service:",
  },
  autoClosed: {
    am: "ቲኬት <b>{no}</b> ለ48 ሰዓት መልስ ስላልመጣበት ተዘግቷል። በ3 ቀን ውስጥ እዚሁ ከጻፉ እንደገና ይከፈታል።",
    en: "Ticket <b>{no}</b> was closed after 48 hours without a reply. Write here within 3 days to reopen it.",
  },
  reopened: { am: "🔄 ቲኬት <b>{no}</b> እንደገና ተከፍቷል።", en: "🔄 Ticket <b>{no}</b> has been reopened." },
  thanksRating: { am: "🙏 ስለ ግምገማዎ እናመሰግናለን!", en: "🙏 Thank you for your rating!" },
  noOpenHint: {
    am: "ክፍት ቲኬት የለዎትም። እርዳታ ከፈለጉ ቲኬት ይክፈቱ፦",
    en: "You have no open ticket. To get help, open one:",
  },
  leadName: { am: "🆕 እንኳን ደህና መጡ! ስምዎን ወይም የድርጅትዎን ስም ይጻፉ፦", en: "🆕 Welcome! Please type your name or your business name:" },
  leadPhone: { am: "ስልክ ቁጥርዎን ያጋሩ (ከታች ያለውን ቁልፍ ይጫኑ) ወይም ይጻፉ፦", en: "Share your phone number (tap the button below) or type it:" },
  sharePhone: { am: "📱 ስልክ ቁጥሬን አጋራ", en: "📱 Share my phone number" },
  leadSector: { am: "የንግድዎ ዘርፍ ምንድነው?", en: "What kind of business do you have?" },
  leadDone: {
    am: "✅ እናመሰግናለን! የሽያጭ ባለሙያችን በቅርቡ ይደውልልዎታል።\n\n🎫 ቁጥር፦ <b>{no}</b>",
    en: "✅ Thank you! One of our sales team will call you soon.\n\n🎫 Number: <b>{no}</b>",
  },
  cancelled: { am: "ተሰርዟል።", en: "Cancelled." },
  // ---------- quick fixes (Stage 3) ----------
  faqTopics: { am: "❓ <b>ፈጣን መፍትሄዎች</b>\n\nችግርዎ የትኛው ዘርፍ ላይ ነው?", en: "❓ <b>Quick fixes</b>\n\nWhat is the problem about?" },
  faqPick: { am: "ችግርዎን ይምረጡ፦", en: "Choose your problem:" },
  faqTopicSoon: { am: "ለዚህ ዘርፍ የተዘጋጁ መፍትሄዎች በቅርቡ ይጨመራሉ። እስከዚያው ከታች ያለውን ቁልፍ ተጭነው ይጠይቁን።", en: "Quick fixes for this are coming soon. Meanwhile, tap below to ask us." },
  faqNotListed: { am: "🙋 ችግሬ እዚህ የለም — ሰራተኛ ያግዘኝ", en: "🙋 My problem isn't listed — get help" },
  faqStepOf: { am: "<i>ደረጃ {n} ከ{total}</i>", en: "<i>Step {n} of {total}</i>" },
  faqNext: { am: "➡️ ቀጣይ ደረጃ", en: "➡️ Next step" },
  faqPrev: { am: "⬅️ የቀደመው", en: "⬅️ Previous" },
  faqSolved: { am: "✅ ተፈታ", en: "✅ Solved" },
  faqNotSolved: { am: "❌ አልተፈታም", en: "❌ Not solved" },
  faqGlad: { am: "🎉 በመፈታቱ ደስ ብሎናል! ሌላ ጥያቄ ካለዎት እዚሁ ነን።", en: "🎉 Glad it's sorted! We're here if you need anything else." },
  tplButton: { am: "📥 የዘርፌን template ላክልኝ", en: "📥 Send my sector's template" },
  tplPickSector: { am: "🗂 የንግድዎ ዘርፍ የትኛው ነው? ለዘርፉ የተዘጋጀውን template እልክልዎታለሁ።", en: "🗂 Which sector is your business in? I'll send its template." },
  faqTicketIntro: {
    am: "እሺ፤ ሰራተኛ ያግዝዎታል። የሞከሩት መፍትሄ ከቲኬቱ ጋር ይላካል፤ እንደገና መግለጽ አያስፈልግዎትም።",
    en: "OK, a team member will help. The fix you tried is attached to the ticket, so you won't need to repeat it.",
  },

  // ---------- onboarding (Stage 2) ----------
  obAskTin: {
    am: "🆕 <b>በNetPOS መመዝገብ</b>\n\nየንግድዎን <b>TIN</b> (10 አሃዝ) ይጻፉ። መረጃዎን ከeTrade (ንግድ ሚኒስቴር) በራሳችን እናመጣለን።\n\n<i>መመዝገብ የሚችሉት የድርጅቱ ባለቤት ወይም ሥራ አስኪያጅ ብቻ ናቸው።</i>",
    en: "🆕 <b>Register with NetPOS</b>\n\nType your business <b>TIN</b> (10 digits). We'll fetch your details from eTrade (Ministry of Trade).\n\n<i>Only the business owner or manager can register.</i>",
  },
  obNoTin: { am: "📝 TIN / ንግድ ፈቃድ ገና የለኝም", en: "📝 I don't have a TIN / license yet" },
  obSearching: { am: "⏳ መረጃዎን ከeTrade እየፈለግን ነው…", en: "⏳ Looking up your business on eTrade…" },
  obFound: {
    am: "🔎 <b>በeTrade የተገኘው መረጃ</b>\n\n🏢 <b>{name}</b>\n🆔 TIN: <code>{tin}</code>\n{licenses}{address}\n\nይህ የእርስዎ ድርጅት ነው? እርስዎ <b>ባለቤቱ ወይም ሥራ አስኪያጁ</b> ነዎት?",
    en: "🔎 <b>Found on eTrade</b>\n\n🏢 <b>{name}</b>\n🆔 TIN: <code>{tin}</code>\n{licenses}{address}\n\nIs this your business, and are you its <b>owner or manager</b>?",
  },
  obYesMine: { am: "✅ አዎ፣ የእኔ ነው", en: "✅ Yes, it's mine" },
  obNotMine: { am: "❌ አይደለም", en: "❌ No" },
  obRetypeTin: { am: "እሺ። ትክክለኛውን TIN ይጻፉ፦", en: "OK. Please type the correct TIN:" },
  obNotFound: {
    am: "⚠️ ይህ TIN በeTrade አልተገኘም። ቁጥሩን አረጋግጠው እንደገና ይጻፉ፣ ወይም ሰራተኛችን በእጅ እንዲያረጋግጥ ይቀጥሉ።",
    en: "⚠️ This TIN wasn't found on eTrade. Check it and type it again, or continue and our team will verify it manually.",
  },
  obUnavailable: {
    am: "⚠️ eTrade አሁን ምላሽ አልሰጠም። ችግር የለም — ጥቂት መረጃ ይስጡን፤ ሰራተኛችን በእጅ ያረጋግጣል።",
    en: "⚠️ eTrade isn't responding right now. No problem — give us a few details and our team will verify manually.",
  },
  obManualBtn: { am: "➡️ በእጅ እንዲረጋገጥ ቀጥል", en: "➡️ Continue with manual check" },
  obAskName: { am: "🏢 የድርጅትዎን ስም ይጻፉ (በንግድ ፈቃዱ ላይ እንዳለው)፦", en: "🏢 Type your business name (as on the trade license):" },
  obAskPhone: {
    am: "📱 ማንነትዎን ለማረጋገጥ ከታች ያለውን <b>“ስልክ ቁጥሬን አጋራ”</b> ቁልፍ ይጫኑ። ቁጥሩን eTrade ላይ ካለው ጋር እናመሳክራለን።",
    en: "📱 To verify you, tap <b>“Share my phone number”</b> below. We'll match it with the number on eTrade.",
  },
  obUseButton: { am: "እባክዎ ከታች ያለውን “📱 ስልክ ቁጥሬን አጋራ” ቁልፍ ይጫኑ።", en: "Please tap the “📱 Share my phone number” button below." },
  obVerified: { am: "✅ ተረጋግጧል! ስልክ ቁጥርዎ eTrade ላይ ካለው ጋር ተመሳስሏል።", en: "✅ Verified! Your phone number matches eTrade." },
  obNotVerified: {
    am: "⏳ ስልክ ቁጥርዎ eTrade ላይ ካለው ጋር አልተመሳሰለም። ችግር የለም — የምዝገባ ባለሙያችን በእጅ ያረጋግጥልዎታል።",
    en: "⏳ Your phone number doesn't match eTrade. No problem — our registration team will verify you manually.",
  },
  obDup: {
    am: "ℹ️ ይህ TIN ቀደም ሲል በሌላ Telegram አካውንት ተመዝግቧል። የምዝገባ ባለሙያችን ያረጋግጥልዎታል።",
    en: "ℹ️ This TIN was already registered from another Telegram account. Our registration team will check it.",
  },
  obPickLicense: { am: "📜 በNetPOS የሚጠቀሙበት የትኛው ፈቃድ/ዘርፍ ነው?", en: "📜 Which license / sector will you use NetPOS for?" },
  obPickFamily: { am: "🗂 የንግድዎ ዘርፍ የትኛው ነው?", en: "🗂 Which sector is your business in?" },
  obDone: {
    am: "🎉 <b>የምዝገባ ጥያቄዎ ደርሶናል!</b>\n\n🎫 ቁጥር፦ <b>{no}</b>\n\nየምዝገባ ባለሙያችን ስቶርዎን ከፍቶ የEIMS ሰርተፊኬቱን ያዘጋጅልዎታል፤ በዚሁ chat ያገኝዎታል። ጥያቄ ካለዎት እዚሁ ይጻፉ።",
    en: "🎉 <b>We've received your registration request!</b>\n\n🎫 Number: <b>{no}</b>\n\nOur registration specialist will open your store and set up your EIMS certificate, and will contact you in this chat. Write here if you have questions.",
  },
  obTemplate: {
    am: "📦 <b>የዕቃዎች ዝርዝር template — {family}</b>\n\nስቶርዎ ሲከፈት ዕቃዎችዎን በቀላሉ ለማስገባት ይህን ፋይል ይሙሉት። የመጀመሪያው sheet (“መመሪያ”) አሞላሉን ያስረዳል። ሲጨርሱ እዚሁ ይላኩልን።",
    en: "📦 <b>Item list template — {family}</b>\n\nFill in this file so your items can be loaded quickly when your store opens. The first sheet explains how. Send it back here when done.",
  },
  obTemplateSoon: {
    am: "📦 የ“{family}” ዘርፍ የዕቃዎች template በዝግጅት ላይ ነው፤ ባለሙያችን ይልክልዎታል።",
    en: "📦 The item template for “{family}” is being prepared; our specialist will send it to you.",
  },
  serviceDown: {
    am: "⚠️ ይቅርታ፣ አሁን ቲኬቱን ማስተላለፍ አልቻልንም። እባክዎ {phone} ይደውሉ።",
    en: "⚠️ Sorry, we couldn't forward your ticket right now. Please call {phone}.",
  },
} satisfies Record<string, Record<Lang, string>>;

export type StrKey = keyof typeof S;

export function t(lang: Lang, key: StrKey, vars: Record<string, string | number> = {}): string {
  let s: string = S[key][lang];
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function prioLabel(p: Priority): string {
  return p === "P1" ? "🔴 P1" : p === "P2" ? "🟠 P2" : "🟢 P3";
}
