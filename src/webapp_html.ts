// The Admin Mini App page (served at /app). Plain HTML + JS, no build step.
export const ADMIN_HTML = /* html */ `<!doctype html>
<html lang="am">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>NetPOS Admin</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
:root{
  --bg:var(--tg-theme-bg-color,#fff);--bg2:var(--tg-theme-secondary-bg-color,#f2f3f5);--fg:var(--tg-theme-text-color,#111);
  --hint:var(--tg-theme-hint-color,#8a8f98);--link:var(--tg-theme-link-color,#2481cc);--btn:var(--tg-theme-button-color,#2481cc);
  --btnfg:var(--tg-theme-button-text-color,#fff);--red:#e5484d;--orange:#f08c00;--green:#2f9e44;--line:rgba(127,127,127,.18)
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg2);color:var(--fg);font:15px/1.45 -apple-system,"Segoe UI",Roboto,"Noto Sans Ethiopic","Nyala",sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line)}
.top{display:flex;align-items:center;justify-content:space-between;padding:10px 16px 4px}
.top b{font-size:17px}.who{color:var(--hint);font-size:13px}
nav{display:flex;gap:4px;padding:6px 12px 10px}
nav button{flex:1;border:0;background:var(--bg2);color:var(--fg);padding:9px 2px;border-radius:10px;font:inherit;font-weight:600;font-size:14px;white-space:nowrap}
nav button.on{background:var(--btn);color:var(--btnfg)}
main{padding:12px 12px 40px;max-width:760px;margin:0 auto}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
@media(min-width:560px){.grid{grid-template-columns:repeat(4,1fr)}}
.card{background:var(--bg);border-radius:14px;padding:12px 14px}
.kpi .v{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums}.kpi .l{color:var(--hint);font-size:12.5px}
.kpi.warn .v{color:var(--red)}
h3{margin:18px 4px 8px;font-size:13px;color:var(--hint);font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.bars .row{display:flex;align-items:center;gap:8px;margin:6px 0;font-size:14px}
.bars .name{width:42%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bars .bar{flex:1;height:8px;background:var(--bg2);border-radius:4px;overflow:hidden}
.bars .bar i{display:block;height:100%;background:var(--btn);border-radius:4px}
.bars .n{width:28px;text-align:right;font-variant-numeric:tabular-nums}
.list .item{background:var(--bg);border-radius:12px;padding:11px 13px;margin-bottom:8px;cursor:pointer}
.item .l1{display:flex;gap:6px;align-items:center;justify-content:space-between}
.item .no{font-weight:700}.item .sub{color:var(--hint);font-size:13px;margin-top:2px}
.pill{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;background:var(--bg2);white-space:nowrap}
.p1{background:#ffe3e3;color:#c92a2a}.p2{background:#fff0d6;color:#b35c00}.p3{background:#e6f4ea;color:#2b8a3e}
.st-new{background:#e7f0ff;color:#1c5fd1}.st-taken{background:#efe7ff;color:#6741d9}.st-waiting{background:#fff3bf;color:#946200}.st-closed{background:var(--bg2);color:var(--hint)}
.filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
select,input,textarea{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-width:0}
input[type=search]{flex:1 1 100%}
.btn{border:0;border-radius:10px;padding:9px 12px;font:inherit;font-weight:600;background:var(--btn);color:var(--btnfg);cursor:pointer}
.btn.ghost{background:var(--bg2);color:var(--fg)}.btn.red{background:var(--red);color:#fff}.btn.green{background:var(--green);color:#fff}
.btn:disabled{opacity:.5}
.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.sheet{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:10;display:none;align-items:flex-end;justify-content:center}
.sheet.on{display:flex}
.sheet .panel{background:var(--bg);width:100%;max-width:760px;max-height:88vh;overflow:auto;border-radius:16px 16px 0 0;padding:16px}
.kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:14px}.kv dt{color:var(--hint)}.kv dd{margin:0}
.timeline{margin:10px 0 0;padding:0;list-style:none;font-size:13.5px}
.timeline li{padding:6px 0;border-top:1px solid var(--line)}.timeline .t{color:var(--hint);font-size:12px}
.note{white-space:pre-wrap;background:var(--bg2);border-radius:10px;padding:10px;font-size:13.5px;margin-top:10px}
.staff .item{cursor:default}
.empty{color:var(--hint);text-align:center;padding:30px 10px}
.err{background:#ffe3e3;color:#c92a2a;border-radius:10px;padding:10px 12px;margin-bottom:10px}
.muted{color:var(--hint)}
</style>
</head>
<body>
<header>
  <div class="top"><b>📊 NetPOS Admin</b><span class="who" id="who"></span></div>
  <nav>
    <button data-tab="dash" class="on">ዳሽቦርድ</button>
    <button data-tab="tickets">ቲኬቶች</button>
    <button data-tab="hc">🚀 Hypercare</button>
    <button data-tab="issues">⚠️ ችግሮች</button>
    <button data-tab="staff">ሰራተኞች</button>
  </nav>
</header>
<main id="main"><div class="empty">በመጫን ላይ…</div></main>
<div class="sheet" id="sheet"><div class="panel" id="panel"></div></div>

<script>
const tg = window.Telegram && Telegram.WebApp;
if (tg) { tg.ready(); tg.expand(); }
const INIT = tg ? tg.initData : "";
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const STATUS = { new: "አዲስ", taken: "ተይዟል", waiting: "እየጠበቅን", resolved: "ተፈቷል", closed: "ተዘግቷል" };
const KIND = { support: "", lead: "🆕 Lead", onboard: "🆕 ምዝገባ", web: "🌐 ድህረ ገጽ" };
const SSTATUS = { pending: "⏳ ይጠብቃል", active: "✅ ንቁ" };
let ROLES = {}; let ME = null;

async function api(path, opts = {}) {
  const r = await fetch("/api/" + path, {
    method: opts.body ? "POST" : "GET",
    headers: { "X-Init-Data": INIT, "Content-Type": "application/json" },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || ("HTTP " + r.status));
  return data;
}
const when = (s) => {
  if (!s) return "—";
  const d = new Date(s.replace(" ", "T") + "Z");
  return d.toLocaleString("en-GB", { timeZone: "Africa/Addis_Ababa", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};
const confirmBox = (msg) => new Promise((res) => (tg && tg.showConfirm ? tg.showConfirm(msg, res) : res(true)));
const toast = (msg) => (tg && tg.showAlert ? tg.showAlert(msg) : console.log(msg));
const haptic = () => tg && tg.HapticFeedback && tg.HapticFeedback.notificationOccurred("success");

// ---------------- tabs ----------------
let tab = "dash";
document.querySelectorAll("nav button").forEach((b) => b.onclick = () => {
  document.querySelectorAll("nav button").forEach((x) => x.classList.toggle("on", x === b));
  tab = b.dataset.tab; render();
});
function render() { ({ dash, tickets, hc, issues, staff })[tab]().catch(showErr); }
function showErr(e) {
  const m = String(e.message || e);
  $("#main").innerHTML = '<div class="err">' + esc(m === "unauthorized" ? "ይህን ገጽ ከቦቱ ውስጥ (/admin) ይክፈቱት።" : m === "forbidden" ? "ይህ ገጽ ለAdmin እና ለTeam Lead ብቻ ነው።" : m) + "</div>";
}

// ---------------- dashboard ----------------
function bars(rows, label) {
  if (!rows.length) return '<div class="muted">ክፍት ቲኬት የለም</div>';
  const max = Math.max(...rows.map((r) => r.n));
  return rows.sort((a, b) => b.n - a.n).map((r) =>
    '<div class="row"><span class="name">' + esc(label(r.k)) + '</span><span class="bar"><i style="width:' + (r.n / max * 100) + '%"></i></span><span class="n">' + r.n + "</span></div>").join("");
}
async function dash() {
  const d = await api("dashboard");
  ROLES = d.roleLabels || ROLES;
  const open = d.byStatus.reduce((s, r) => s + r.n, 0);
  const kpi = (v, l, warn) => '<div class="card kpi' + (warn ? " warn" : "") + '"><div class="v">' + (v ?? "—") + '</div><div class="l">' + l + "</div></div>";
  const frt = d.avg_first_response_min == null ? "—" : d.avg_first_response_min < 60 ? d.avg_first_response_min + " ደ" : (d.avg_first_response_min / 60).toFixed(1) + " ሰ";
  $("#main").innerHTML =
    '<div class="grid">' +
      kpi(open, "ክፍት ቲኬቶች") + kpi(d.sla_breached, "SLA ያለፉ (ያልተመለሱ)", d.sla_breached > 0) +
      kpi(d.today_created + " / " + d.today_closed, "ዛሬ፦ የተከፈቱ / የተዘጉ") + kpi(d.week_created + " / " + d.week_closed, "7 ቀን፦ የተከፈቱ / የተዘጉ") +
      kpi(frt, "አማካይ የመጀመሪያ ምላሽ (7 ቀን)") + kpi(d.avg_rating ? "⭐ " + d.avg_rating : "—", "ደረጃ (30 ቀን፣ " + d.ratings + " ግምገማ)") +
      kpi(d.onboarding_open, "ክፍት ምዝገባዎች") + kpi(d.hypercare_active, "🚀 በHypercare ያሉ ብራንቾች") + kpi(d.faq_opened ? Math.round(d.faq_solved / d.faq_opened * 100) + "%" : "—", "ፈጣን መፍትሄ የፈታው (30 ቀን)") + kpi(d.staff_active, "ንቁ ሰራተኞች") + (d.site ? kpi(d.site.down ? "🔴" : d.site.pct24h == null ? "—" : d.site.pct24h + "%", d.site.down ? "mposmaster አይገኝም · ከ " + when(d.site.since ? d.site.since.replace("T", " ").slice(0, 19) : "") : "mposmaster ሰርቷል (24 ሰ)" + (d.site.pct7d != null ? " · 7 ቀን " + d.site.pct7d + "%" : ""), d.site.down) : "") +
    "</div>" +
    "<h3>ክፍት ቲኬቶች በቡድን</h3><div class='card bars'>" + bars(d.byQueue, (k) => ROLES[k] || k) + "</div>" +
    "<h3>በአስቸኳይነት</h3><div class='card bars'>" + bars(d.byPrio, (k) => ({ P1: "🔴 P1", P2: "🟠 P2", P3: "🟢 P3" }[k] || k)) + "</div>" +
    "<h3>በሁኔታ</h3><div class='card bars'>" + bars(d.byStatus, (k) => STATUS[k] || k) + "</div>" +
    "<h3>ቡድን</h3><div class='card'>✅ ንቁ ሰራተኞች፦ <b>" + d.staff_active + "</b> · ⏳ የሚጠብቁ፦ <b>" + d.staff_pending + "</b><br>📟 የዚህ ሳምንት ተረኛ፦ <b>" + esc(d.oncall || "አልተመደበም") + "</b>" +
      (d.staff_pending ? '<div class="actions"><button class="btn" onclick="goStaff()">ምዝገባዎችን ይዩ</button></div>' : "") + "</div>";
}
function goStaff() { document.querySelector('nav button[data-tab="staff"]').click(); }

// ---------------- tickets ----------------
const F = { status: "open", queue: "", priority: "", q: "" };
async function tickets() {
  const qs = new URLSearchParams(Object.entries(F).filter(([, v]) => v)).toString();
  const d = await api("tickets?" + qs);
  const opt = (v, l, cur) => '<option value="' + v + '"' + (v === cur ? " selected" : "") + ">" + l + "</option>";
  $("#main").innerHTML =
    '<div class="filters">' +
      '<input type="search" id="q" placeholder="NP-1001፣ TIN ወይም ስም" value="' + esc(F.q) + '">' +
      '<select id="fs">' + opt("open", "ክፍት", F.status) + opt("new", "አዲስ", F.status) + opt("taken", "ተይዟል", F.status) + opt("waiting", "እየጠበቅን", F.status) + opt("closed", "ተዘግቷል", F.status) + opt("all", "ሁሉም", F.status) + "</select>" +
      '<select id="fq">' + opt("", "ሁሉም ቡድን", F.queue) + Object.keys(ROLES).filter((k) => k !== "ADMIN" && k !== "LEAD").map((k) => opt(k, ROLES[k], F.queue)).join("") + "</select>" +
      '<select id="fp">' + opt("", "P1–P3", F.priority) + opt("P1", "🔴 P1", F.priority) + opt("P2", "🟠 P2", F.priority) + opt("P3", "🟢 P3", F.priority) + "</select>" +
    "</div><div class='list' id='tl'>" +
    (d.tickets.length ? d.tickets.map(ticketRow).join("") : '<div class="empty">ምንም ቲኬት የለም</div>') + "</div>";
  $("#q").onchange = (e) => { F.q = e.target.value; render(); };
  $("#fs").onchange = (e) => { F.status = e.target.value; render(); };
  $("#fq").onchange = (e) => { F.queue = e.target.value; render(); };
  $("#fp").onchange = (e) => { F.priority = e.target.value; render(); };
  document.querySelectorAll("[data-tk]").forEach((el) => el.onclick = () => openTicket(el.dataset.tk));
}
function ticketRow(t) {
  const late = t.status === "new" && !t.first_response_at && t.sla_alert_level > 0;
  return '<div class="item" data-tk="' + t.id + '"><div class="l1"><span><span class="no">NP-' + t.id + "</span> " + (KIND[t.kind] ? '<span class="pill">' + KIND[t.kind] + "</span>" : "") +
    (late ? ' <span class="pill p1">SLA አልፏል</span>' : "") + '</span><span><span class="pill ' + t.priority.toLowerCase() + '">' + t.priority + '</span> <span class="pill st-' + t.status + '">' + (STATUS[t.status] || t.status) + "</span></span></div>" +
    '<div class="sub">' + esc(ROLES[t.queue] || t.queue) + " · " + esc(t.merchant || "—") + (t.branch ? " · " + esc(t.branch) : "") + " · " + when(t.created_at) + (t.assignee ? " · 👤 " + esc(t.assignee) : "") + "</div></div>";
}
const EVENT = { remote_requested: "🖥 የርቀት እገዛ ተጠየቀ", remote_consent: "🖥 ነጋዴው ፈቀደ", remote_declined: "🖥 ነጋዴው አልፈለገም", remote_id_sent: "🖥 ID ለሰራተኛው ተላከ", remote_done: "🖥 የርቀት እገዛ ተጠናቀቀ", golive: "🚀 ላይቭ ወጣ (Hypercare)", hypercare_checkin: "Hypercare check-in", hypercare_end: "Hypercare አበቃ", created: "ተከፈተ", taken: "ተያዘ", waiting: "ነጋዴውን እየጠበቅን", escalated: "ተላለፈ", closed: "ተዘጋ", reopened: "እንደገና ተከፈተ", rated: "ደረጃ ተሰጠ", sla_alert: "SLA ማስጠንቀቂያ", oncall_alert: "ለተረኛ ተላከ", template_sent: "Template ተላከ", note: "ማስታወሻ" };
async function openTicket(id) {
  const d = await api("ticket/" + id);
  const t = d.ticket, m = d.merchant || {};
  const closed = t.status === "closed";
  $("#panel").innerHTML =
    '<div class="l1" style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">NP-' + t.id + '</b><button class="btn ghost" onclick="closeSheet()">✕</button></div>' +
    '<p><span class="pill ' + t.priority.toLowerCase() + '">' + t.priority + '</span> <span class="pill st-' + t.status + '">' + (STATUS[t.status] || t.status) + '</span> <span class="pill">' + esc(ROLES[t.queue] || t.queue) + "</span></p>" +
    '<dl class="kv"><dt>ነጋዴ</dt><dd>' + esc(m.name || "—") + (m.username ? " (@" + esc(m.username) + ")" : "") + (m.verified ? " ✅" : "") + "</dd>" +
      "<dt>ስልክ</dt><dd>" + esc(m.phone || "—") + "</dd><dt>TIN</dt><dd>" + esc(t.tin || m.tin || "—") + "</dd>" +
      "<dt>ብራንች</dt><dd>" + esc(t.branch || "—") + "</dd><dt>የያዘው</dt><dd>" + esc(d.assignee || "—") + "</dd>" +
      "<dt>ተከፈተ</dt><dd>" + when(t.created_at) + "</dd><dt>መጀመሪያ መልስ</dt><dd>" + when(t.first_response_at) + "</dd>" +
      (t.rating ? "<dt>ደረጃ</dt><dd>" + "⭐".repeat(t.rating) + "</dd>" : "") + "</dl>" +
    (t.note ? '<div class="note">' + esc(t.note) + "</div>" : "") +
    (d.hypercare ? '<p><span class="pill p3">🚀 በHypercare — ቀን ' + dayOf(d.hypercare.golive_at) + "</span></p>"
      : '<div class="actions"><button class="btn green" id="bLive">🚀 ብራንቹ ላይቭ ወጥቷል (Hypercare ጀምር)</button></div>') +
    (closed ? "" :
      '<div class="actions"><select id="esc">' + d.queues.map((q) => '<option value="' + q.id + '"' + (q.id === t.queue ? " selected" : "") + ">" + esc(q.label) + "</option>").join("") +
      '</select><button class="btn" id="bEsc">⬆️ አስተላልፍ</button><button class="btn red" id="bClose">✅ ዝጋ</button></div>') +
    "<h3>ታሪክ</h3><ul class='timeline'>" + d.events.map((e) =>
      "<li><span class='t'>" + when(e.created_at) + (e.actor ? " · " + esc(e.actor) : "") + "</span><br>" + esc(EVENT[e.event] || e.event) + (e.detail ? " — " + esc(ROLES[e.detail] || e.detail) : "") + "</li>").join("") + "</ul>";
  $("#sheet").classList.add("on");
  if ($("#bLive")) $("#bLive").onclick = async () => {
    if (!(await confirmBox((t.branch || "ብራንቹ") + " ላይቭ ወጥቷል? ቦቱ ለ30 ቀን ነጋዴውን ይከታተላል።"))) return;
    await act("ticket/" + t.id, { action: "golive" }); openTicket(t.id);
  };
  if (!closed) {
    $("#bEsc").onclick = async () => {
      const role = $("#esc").value;
      if (!(await confirmBox("ወደ " + (ROLES[role] || role) + " ይተላለፍ?"))) return;
      await act("ticket/" + t.id, { action: "escalate", role }); openTicket(t.id);
    };
    $("#bClose").onclick = async () => {
      if (!(await confirmBox("NP-" + t.id + " ይዘጋ? ነጋዴው ደረጃ እንዲሰጥ ይጠየቃል።"))) return;
      await act("ticket/" + t.id, { action: "close" }); openTicket(t.id);
    };
  }
}
function closeSheet() { $("#sheet").classList.remove("on"); render(); }
$("#sheet").onclick = (e) => { if (e.target.id === "sheet") closeSheet(); };
async function act(path, body) {
  try { await api(path, { body }); haptic(); } catch (e) { toast(e.message); throw e; }
}

// ---------------- hypercare ----------------
const dayOf = (s) => Math.floor((Date.now() + 3 * 3600000) / 86400000) - Math.floor((Date.parse(s.replace(" ", "T") + "Z") + 3 * 3600000) / 86400000);
const ANS = { ok: "👍", q: "🤔", bad: "🔴" };
async function hc() {
  const d = await api("hypercare");
  const active = d.items.filter((h) => h.status === "active");
  const ended = d.items.filter((h) => h.status !== "active");
  const dots = (h) => d.checkinDays.map((day) => {
    const a = (h.answers || "").split(",").map((x) => x.split(":")).find((x) => Number(x[0]) === day);
    const sent = (h.checkins || "").split(",").map(Number).includes(day);
    return '<span class="pill" title="ቀን ' + day + '">' + day + " " + (a ? ANS[a[1]] : sent ? "⏳" : "·") + "</span>";
  }).join(" ");
  const row = (h) =>
    '<div class="item"><div class="l1"><span><b>' + esc(h.branch || h.merchant || "—") + "</b>" + (h.branch && h.merchant ? ' <span class="muted">· ' + esc(h.merchant) + "</span>" : "") + "</span>" +
    (h.status === "active" ? '<span class="pill ' + (h.extended ? "p2" : "p3") + '">ቀን ' + h.day + "/" + d.minDays + (h.extended ? " · ተራዝሟል" : "") + "</span>" : '<span class="pill st-closed">' + (h.status === "done" ? "✅ ተጠናቋል" : "✖️ ተሰርዟል") + "</span>") + "</div>" +
    '<div class="sub">ላይቭ፦ ' + when(h.golive_at) + (h.started_by_name ? " · " + esc(h.started_by_name) : "") + " · ችግሮች፦ " + h.problems +
      (h.cleanDays != null && h.status === "active" ? " · ከመጨረሻው ችግር " + h.cleanDays + " ቀን" : "") + "</div>" +
    '<div style="margin-top:6px">' + dots(h) + "</div>" +
    (h.status === "active" ? '<div class="actions"><button class="btn ghost" data-hc="' + h.id + '" data-a="done">✅ አጠናቅ</button><button class="btn ghost" data-hc="' + h.id + '" data-a="cancel">✖️ ሰርዝ</button></div>' : "") +
    "</div>";
  $("#main").innerHTML =
    '<div class="card muted" style="font-size:13px">ብራንቹ ላይቭ ሲወጣ ቦቱ በቀን ' + d.checkinDays.join("፣ ") + " ነጋዴውን ይጠይቃል። " + d.minDays + " ቀን ሲሞላና የመጨረሻዎቹ " + d.cleanDays + " ቀናት ያለ ችግር ሲሆኑ ይጠናቀቃል፤ ካልሆነ ይራዘማል። ለመጀመር፦ ቲኬቱን ከፍተው 🚀 ይጫኑ ወይም በtopic-ኡ ውስጥ /golive ይጻፉ።</div>" +
    "<h3>🚀 በሂደት ላይ (" + active.length + ")</h3><div class='list staff'>" + (active.length ? active.map(row).join("") : '<div class="empty">በHypercare ያለ ብራንች የለም</div>') + "</div>" +
    (ended.length ? "<h3>የተጠናቀቁ (14 ቀን)</h3><div class='list staff'>" + ended.map(row).join("") + "</div>" : "");
  document.querySelectorAll("[data-hc]").forEach((b) => b.onclick = async () => {
    const done = b.dataset.a === "done";
    if (!(await confirmBox(done ? "Hypercare ይጠናቀቅ? ነጋዴው መልእክት ይደርሰዋል።" : "Hypercare ይሰረዝ? (ለነጋዴው መልእክት አይላክም)"))) return;
    await act("hypercare/" + b.dataset.hc, { action: b.dataset.a }).catch(() => 0); render();
  });
}

// ---------------- known issues ----------------
const ISTATUS = { open: "🟠 ታትሟል", draft: "📝 ረቂቅ", fixed: "✅ ተስተካክሏል" };
let IMETA = null;
async function issues() {
  const d = await api("issues");
  IMETA = d;
  const by = (st) => d.issues.filter((i) => i.status === st);
  const topicLabel = (id) => (d.topics.find((t) => t.id === id) || {}).label || id;
  const row = (i) =>
    '<div class="item"><div class="l1"><span><b>' + esc(i.title_am || i.title_en) + '</b></span><span class="pill">' + ISTATUS[i.status] + "</span></div>" +
    '<div class="sub">' + esc(topicLabel(i.topic)) + " · 🔔 " + i.subs + " ነጋዴ · 🎫 " + i.tickets + " ቲኬት" +
      (i.status === "fixed" ? " · ተስተካክሏል " + when(i.fixed_at) : i.published_at ? " · ታትሟል " + when(i.published_at) : "") + "</div>" +
    '<div class="actions">' +
      (i.status === "draft" ? '<button class="btn green" data-ia="publish" data-id="' + i.id + '">📢 ለነጋዴዎች አትም</button><button class="btn ghost" data-edit="' + i.id + '">✏️ አስተካክል</button>' : "") +
      (i.status === "open" ? '<button class="btn green" data-fix="' + i.id + '">✅ ተስተካክሏል</button><button class="btn ghost" data-edit="' + i.id + '">✏️ አስተካክል</button><button class="btn ghost" data-ia="unpublish" data-id="' + i.id + '">↩️ ወደ ረቂቅ</button>' : "") +
      (i.status === "fixed" ? '<button class="btn ghost" data-ia="reopen" data-id="' + i.id + '">↩️ እንደገና ክፈት</button>' : "") +
    "</div></div>";
  const section = (title, list, empty) => "<h3>" + title + " (" + list.length + ")</h3><div class='list staff'>" + (list.length ? list.map(row).join("") : '<div class="empty">' + empty + "</div>") + "</div>";
  $("#main").innerHTML =
    '<div class="card muted" style="font-size:13px">እዚህ የሚመዘገቡት mposmaster ላይ አውቀናቸው እየተስተካከሉ ያሉ ችግሮች ናቸው። የታተሙት በቦቱ ፈጣን መፍትሄዎች ላይ ለነጋዴዎች ይታያሉ፤ ነጋዴው \"🔔 ይህ ችግር አለብኝ\" ይላል። \"✅ ተስተካክሏል\" ሲጫን ሁሉም መልእክት ይደርሳቸዋል።</div>' +
    '<div class="actions" style="margin-bottom:6px"><button class="btn" id="newIssue">➕ አዲስ ችግር መዝግብ</button></div>' +
    section("🟠 ለነጋዴዎች የታተሙ", by("open"), "የታተመ ችግር የለም") +
    section("📝 ረቂቆች", by("draft"), "ረቂቅ የለም") +
    (by("fixed").length ? section("✅ የተስተካከሉ (30 ቀን)", by("fixed"), "") : "");
  $("#newIssue").onclick = () => issueForm(null);
  document.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => issueForm(d.issues.find((i) => String(i.id) === b.dataset.edit)));
  document.querySelectorAll("[data-fix]").forEach((b) => b.onclick = () => fixForm(d.issues.find((i) => String(i.id) === b.dataset.fix)));
  document.querySelectorAll("[data-ia]").forEach((b) => b.onclick = async () => {
    const q = { publish: "ለነጋዴዎች ይታተም? በፈጣን መፍትሄዎች ላይ ይታያል።", unpublish: "ከነጋዴዎች ይደበቅ (ወደ ረቂቅ)?", reopen: "እንደገና ይከፈት? (ችግሩ ተመልሷል)" }[b.dataset.ia];
    if (!(await confirmBox(q))) return;
    await act("issues/" + b.dataset.id, { action: b.dataset.ia }).catch(() => 0); render();
  });
}
function opt(list, cur, blank) {
  return (blank ? '<option value="">' + blank + "</option>" : "") + list.map((x) => '<option value="' + x.id + '"' + (x.id === cur ? " selected" : "") + ">" + esc(x.label) + "</option>").join("");
}
function issueForm(i) {
  const m = IMETA, v = i || { topic: "rcpt", category: "EIMS", queue: "", title_am: "", title_en: "", body_am: "", body_en: "" };
  const ta = (id, val, ph) => '<textarea id="' + id + '" rows="5" style="width:100%" placeholder="' + ph + '">' + esc(val) + "</textarea>";
  $("#panel").innerHTML =
    "<h3>" + (i ? "✏️ ችግሩን አስተካክል" : "➕ አዲስ የታወቀ ችግር") + "</h3>" +
    '<div style="display:grid;gap:8px">' +
      '<label class="muted">የፈጣን መፍትሄ ርዕስ<select id="fTopic" style="width:100%">' + opt(m.topics, v.topic) + "</select></label>" +
      '<label class="muted">ነጋዴው ቲኬት ቢከፍት — ምድብ<select id="fCat" style="width:100%">' + opt(m.categories, v.category) + "</select></label>" +
      '<label class="muted">ቲኬቱ የሚሄድበት ቡድን<select id="fQueue" style="width:100%">' + opt(m.queues, v.queue || "", "— እንደ ምድቡ —") + "</select></label>" +
      '<input id="fTitleAm" placeholder="ርዕስ (አማርኛ) — ነጋዴው የሚያየው" value="' + esc(v.title_am) + '">' +
      '<input id="fTitleEn" placeholder="Title (English)" value="' + esc(v.title_en) + '">' +
      ta("fBodyAm", v.body_am, "ምን እየሆነ ነው? እስከዚያው ምን ያድርጉ? (አማርኛ)") +
      ta("fBodyEn", v.body_en, "What is happening? What to do meanwhile? (English)") +
      '<div class="muted" style="font-size:12.5px">ለደማቅ ጽሑፍ &lt;b&gt;…&lt;/b&gt; መጠቀም ይቻላል።</div>' +
    "</div>" +
    '<div class="actions"><button class="btn" id="fSave">💾 አስቀምጥ</button><button class="btn ghost" id="fCancel">ተው</button></div>';
  $("#sheet").classList.add("on");
  $("#fCancel").onclick = closeSheet;
  $("#fSave").onclick = async () => {
    const body = { topic: $("#fTopic").value, category: $("#fCat").value, queue: $("#fQueue").value, title_am: $("#fTitleAm").value, title_en: $("#fTitleEn").value, body_am: $("#fBodyAm").value, body_en: $("#fBodyEn").value };
    $("#fSave").disabled = true;
    try {
      if (i) await api("issues/" + i.id, { body: Object.assign({ action: "edit" }, body) });
      else await api("issues", { body });
      haptic(); closeSheet();
    } catch (e) { toast(e.message); $("#fSave").disabled = false; }
  };
}
function fixForm(i) {
  $("#panel").innerHTML =
    "<h3>✅ ተስተካክሏል — " + esc(i.title_am || i.title_en) + "</h3>" +
    '<div class="muted" style="font-size:13px;margin-bottom:8px">' + i.subs + " ነጋዴ መልእክት ይደርሳቸዋል" + (i.tickets ? "፤ " + i.tickets + " ቲኬት ላይ ማስታወሻ ይገባል" : "") + "። ምን እንደተስተካከለ በአጭሩ ይጻፉ (አማራጭ)።</div>" +
    '<textarea id="xAm" rows="3" style="width:100%" placeholder="ለምሳሌ፦ አሁን ደረሰኞች ቫትን በትክክል (15%) ያሰላሉ።"></textarea>' +
    '<textarea id="xEn" rows="3" style="width:100%;margin-top:8px" placeholder="e.g. Receipts now calculate VAT correctly (15%)."></textarea>' +
    '<div class="actions"><button class="btn green" id="xGo">✅ ተስተካክሏል፤ ላክ</button><button class="btn ghost" id="xCancel">ተው</button></div>';
  $("#sheet").classList.add("on");
  $("#xCancel").onclick = closeSheet;
  $("#xGo").onclick = async () => {
    $("#xGo").disabled = true;
    try {
      const r = await api("issues/" + i.id, { body: { action: "fix", fix_am: $("#xAm").value, fix_en: $("#xEn").value } });
      haptic(); closeSheet(); toast("✅ " + r.notified + " ነጋዴ መልእክት ደርሶታል" + (r.failed ? "፤ " + r.failed + " አልደረሰም" : ""));
    } catch (e) { toast(e.message); $("#xGo").disabled = false; }
  };
}

// ---------------- staff ----------------
async function staff() {
  const [d, inv] = await Promise.all([api("staff"), api("invites")]);
  const roleOpts = (cur) => d.roles.filter((r) => d.myRole === "ADMIN" || (r.id !== "ADMIN" && r.id !== "LEAD"))
    .map((r) => '<option value="' + r.id + '"' + (r.id === cur ? " selected" : "") + ">" + esc(r.label) + "</option>").join("");
  const canManage = (s) => d.myRole === "ADMIN" || (s.role !== "ADMIN" && s.role !== "LEAD");
  const pending = d.staff.filter((s) => s.status === "pending");
  const active = d.staff.filter((s) => s.status === "active");
  const person = (s) => esc(s.name) + (s.username ? ' <span class="muted">@' + esc(s.username) + "</span>" : "");
  const ocOpts = (cur) => '<option value="">— ይምረጡ —</option>' + active.map((s) => '<option value="' + s.tg_id + '"' + (s.tg_id === cur ? " selected" : "") + ">" + esc(s.name) + "</option>").join("");
  const inviteRoles = d.roles.filter((r) => d.myRole === "ADMIN" || (r.id !== "ADMIN" && r.id !== "LEAD"));
  $("#main").innerHTML =
    "<h3>➕ ሰራተኛ ጨምር</h3><div class='card'>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><input id="invName" placeholder="ስም (ለምሳሌ Hana T)" style="flex:1 1 160px">' +
      '<select id="invRole" style="flex:1 1 120px">' + inviteRoles.map((r) => '<option value="' + r.id + '"' + (r.id === "L1" ? " selected" : "") + ">" + esc(r.label) + "</option>").join("") + "</select></div>" +
      '<div class="actions"><button class="btn" id="invBtn">🔗 የግብዣ ሊንክ ፍጠር</button></div>' +
      '<div class="sub muted" style="margin-top:8px;font-size:13px">ሊንኩን ለሰራተኛው ይላኩ፤ ሲከፍተው ወዲያው ይመዘገባል። አንድ ጊዜ ብቻ ይሰራል፤ በ7 ቀን ያበቃል።</div>' +
      '<div id="invOut"></div></div>' +
    (inv.invites.length ? "<h3>🔗 ገና ያልተጠቀሙባቸው ሊንኮች (" + inv.invites.length + ")</h3><div class='list staff'>" + inv.invites.map((i) =>
      '<div class="item"><div class="l1"><span>' + esc(i.name) + '</span><span class="pill">' + esc(ROLES[i.role] || i.role) + '</span></div><div class="sub">' + when(i.created_at) + (i.created_by_name ? " · " + esc(i.created_by_name) : "") + "</div>" +
      '<div class="actions"><button class="btn ghost" data-share="' + esc(i.link) + '" data-name="' + esc(i.name) + '">📤 አጋራ</button><button class="btn ghost" data-copy="' + esc(i.link) + '">📋 ኮፒ</button><button class="btn ghost" data-revoke="' + i.code + '">🗑 ሰርዝ</button></div></div>').join("") + "</div>" : "") +
    (pending.length ? "<h3>⏳ የሚጠብቁ ምዝገባዎች (" + pending.length + ")</h3><div class='list staff'>" + pending.map((s) =>
      '<div class="item"><div class="l1"><span>' + person(s) + '</span><span class="pill">' + esc(ROLES[s.role] || s.role) + '</span></div><div class="sub">' + when(s.created_at) + "</div>" +
      (canManage(s) ? '<div class="actions"><button class="btn green" data-a="approve" data-id="' + s.tg_id + '">✅ አጽድቅ</button><button class="btn ghost" data-a="reject" data-id="' + s.tg_id + '">❌ አትቀበል</button></div>' : '<div class="sub">ይህን Admin ብቻ ያጸድቀዋል</div>') +
      "</div>").join("") + "</div>" : "") +
    "<h3>📟 ተረኛ (ከስራ ሰዓት ውጭ P1)</h3><div class='card'>" +
      '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><span style="width:90px">ይህ ሳምንት</span><select id="oc1" style="flex:1">' + ocOpts(d.oncall.current) + "</select></div>" +
      '<div style="display:flex;gap:8px;align-items:center"><span style="width:90px">ቀጣይ ሳምንት</span><select id="oc2" style="flex:1">' + ocOpts(d.oncall.next) + "</select></div></div>" +
    "<h3>👥 ቡድን (" + active.length + ")</h3><div class='list staff'>" + (active.length ? active.map((s) =>
      '<div class="item"><div class="l1"><span>' + person(s) + (s.tg_id === d.me ? ' <span class="pill">እርስዎ</span>' : "") + "</span></div>" +
      '<div class="sub">ክፍት የያዛቸው፦ ' + s.open_assigned + " · 30 ቀን የዘጋቸው፦ " + s.closed_30d + (s.rating_30d ? " · ⭐ " + s.rating_30d : "") + "</div>" +
      (canManage(s) ? '<div class="actions"><select data-role="' + s.tg_id + '">' + roleOpts(s.role) + "</select>" + (s.tg_id === d.me ? "" : '<button class="btn ghost" data-a="remove" data-id="' + s.tg_id + '">🗑 አስወግድ</button>') + "</div>"
        : '<div class="sub">' + esc(ROLES[s.role] || s.role) + "</div>") +
      "</div>").join("") : '<div class="empty">ገና የተመዘገበ ሰራተኛ የለም። ሰራተኞች በቦቱ /staff ብለው ይመዝገቡ።</div>') + "</div>";
  document.querySelectorAll("[data-a]").forEach((b) => b.onclick = async () => {
    const a = b.dataset.a, id = b.dataset.id;
    const s = d.staff.find((x) => String(x.tg_id) === id);
    const q = { approve: s.name + " ይጽደቅ?", reject: s.name + " አይቀበል?", remove: s.name + " ከቡድኑ ይወገድ?" }[a];
    if (!(await confirmBox(q))) return;
    b.disabled = true; await act("staff/" + id, { action: a }).catch(() => (b.disabled = false)); render();
  });
  document.querySelectorAll("[data-role]").forEach((sel) => sel.onchange = async () => {
    const id = sel.dataset.role, role = sel.value;
    if (!(await confirmBox("ሚናው ወደ " + (ROLES[role] || role) + " ይቀየር?"))) return render();
    await act("staff/" + id, { action: "role", role }).catch(() => 0); render();
  });
  $("#invBtn").onclick = async () => {
    const name = $("#invName").value.trim(), role = $("#invRole").value;
    if (!name) return toast("የሰራተኛውን ስም ያስገቡ");
    $("#invBtn").disabled = true;
    try {
      const r = await api("invites", { body: { name, role } }); haptic();
      $("#invOut").innerHTML = '<div class="note">✅ ' + esc(r.name) + " — " + esc(r.roleLabel) + "\\n" + esc(r.link) + "</div>" +
        '<div class="actions"><button class="btn" id="invShare">📤 በTelegram ላክ</button><button class="btn ghost" id="invCopy">📋 ኮፒ</button><button class="btn ghost" id="invDone">ተከናውኗል</button></div>';
      $("#invShare").onclick = () => shareInvite(r.link, r.name);
      $("#invCopy").onclick = () => copy(r.link);
      $("#invDone").onclick = () => render();
      $("#invName").value = "";
    } catch (e) { toast(e.message); } finally { $("#invBtn").disabled = false; }
  };
  document.querySelectorAll("[data-share]").forEach((b) => b.onclick = () => shareInvite(b.dataset.share, b.dataset.name));
  document.querySelectorAll("[data-copy]").forEach((b) => b.onclick = () => copy(b.dataset.copy));
  document.querySelectorAll("[data-revoke]").forEach((b) => b.onclick = async () => {
    if (!(await confirmBox("ይህ ሊንክ ይሰረዝ? ከዚህ በኋላ አይሰራም።"))) return;
    await act("invites/" + b.dataset.revoke, { action: "revoke" }).catch(() => 0); render();
  });
  [["oc1", "this"], ["oc2", "next"]].forEach(([el, week]) => $("#" + el).onchange = async (e) => {
    if (!e.target.value) return;
    await act("oncall", { week, tg_id: Number(e.target.value) }).catch(() => 0); render();
  });
}

function shareInvite(link, name) {
  const text = "ሰላም " + name + "፣ ወደ NetPOS የሰፖርት ቡድን እንኳን ደህና መጡ። ለመመዝገብ ይህን ሊንክ ይክፈቱ፦";
  const u = "https://t.me/share/url?url=" + encodeURIComponent(link) + "&text=" + encodeURIComponent(text);
  tg && tg.openTelegramLink ? tg.openTelegramLink(u) : window.open(u, "_blank");
}
async function copy(s) {
  try { await navigator.clipboard.writeText(s); toast("ኮፒ ተደርጓል"); } catch { toast(s); }
}

// ---------------- start ----------------
(async () => {
  try {
    ME = await api("me");
    ROLES = ME.roleLabels || {};
    $("#who").textContent = ME.name + " · " + ME.roleLabel;
    render();
  } catch (e) { showErr(e); }
})();
</script>
</body>
</html>`;
