// eTrade proxy for the NetPOS support bot, hosted in Ethiopia (AletCloud).
// eTrade answers correctly only to requests from inside Ethiopia; the bot runs on Cloudflare abroad.
// Only the two public license-checker lookups are forwarded, and every request needs PROXY_KEY.
import http from "node:http";
import https from "node:https";

const PORT = Number(process.env.PORT || 8080);
const KEY = process.env.PROXY_KEY || "";
// HTTPS first: that is what browsers in Ethiopia use, and it reaches a working back end.
const HOSTS = (process.env.ETRADE_HOSTS || "https://etrade.gov.et,https://test.etrade.gov.et,http://test.etrade.gov.et,http://etrade.gov.et").split(",");

/** GET with Node's https/http modules; eTrade's TLS certificate may not verify, and this is public data */
function get(url, headers) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https:") ? https : http;
    const req = lib.get(url, { headers, rejectUnauthorized: false, timeout: 10000 }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, body }));
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}
const ALLOWED = [
  /^\/Registration\/GetRegistrationInfoByTin\/\d{10}\/(am|en)$/,
  /^\/BusinessMain\/GetBusinessByLicenseNo\?LicenseNo=[^&]{1,60}&Tin=\d{10}&Lang=(am|en)$/,
];

// simple rate limit: 60 requests / minute in total
let windowStart = Date.now();
let count = 0;

async function forward(path) {
  const attempts = [];
  for (const host of HOSTS) {
    try {
      const r = await get(host + "/api" + path, {
        Accept: "application/json, text/plain, */*",
        Referer: host + "/business-license-checker",
        "User-Agent": "Mozilla/5.0 (NetPOS support)",
      });
      const body = r.body;
      attempts.push(`${host} → ${r.status} ${body.slice(0, 60).replace(/\s+/g, " ")}`);
      const serverError = r.ok && /"isError"\s*:\s*true/.test(body.slice(0, 400));
      if (r.ok && !serverError) return { status: r.status, body, attempts };
      if (r.status === 404) return { status: 404, body, attempts };
    } catch (e) {
      attempts.push(`${host} → ${String(e).slice(0, 80)}`);
    }
  }
  return { status: 502, body: JSON.stringify({ isError: true, message: "eTrade unavailable", attempts }), attempts };
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const send = (code, body, type = "application/json") => {
      res.writeHead(code, { "Content-Type": type + "; charset=utf-8" });
      res.end(body);
    };
    if (url.pathname === "/" || url.pathname === "/health") return send(200, "ok", "text/plain");
    if (!KEY || req.headers["x-proxy-key"] !== KEY) return send(401, '{"error":"unauthorized"}');
    if (Date.now() - windowStart > 60000) {
      windowStart = Date.now();
      count = 0;
    }
    if (++count > 60) return send(429, '{"error":"rate limited"}');

    if (url.pathname.startsWith("/etrade/")) {
      const path = url.pathname.slice("/etrade".length) + url.search;
      if (!ALLOWED.some((re) => re.test(path))) return send(400, '{"error":"path not allowed"}');
      const r = await forward(path);
      res.setHeader("X-Etrade-Attempts", encodeURIComponent(r.attempts.join(" | ")).slice(0, 1500));
      return send(r.status, r.body);
    }
    send(404, '{"error":"not found"}');
  })
  .listen(PORT, () => console.log("etrade proxy on", PORT));
