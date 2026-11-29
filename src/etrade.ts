import { CODE_NAME, familyOf } from "./sectors";
import type { Env } from "./types";

/**
 * eTrade (etrade.gov.et) lookup. The API is the one the public license checker page uses; it is not an
 * official/published API, so parsing is deliberately tolerant and every failure falls back to manual checking.
 */
// eTrade's HTTPS certificate is rejected by Cloudflare (HTTP 526), so plain HTTP is the fallback.
// The data is the same public record the license-checker page shows; staff still verify flagged cases.
// The live checker page itself calls test.etrade.gov.et (its production config); etrade.gov.et/api is a fallback.
const BASES = ["http://test.etrade.gov.et/api", "https://etrade.gov.et/api", "http://etrade.gov.et/api"];
const CACHE_DAYS = 7;
const TIMEOUT_MS = 8000;

export interface License {
  code: string; // 5-digit license category code
  name: string; // Amharic name from the directive (or from eTrade)
  no?: string; // license number
}

export interface EtradeResult {
  status: "found" | "notfound" | "unavailable";
  name?: string;
  manager?: string;
  phones: string[]; // last 9 digits, e.g. 911223344
  licenses: License[];
  licenseNos: string[];
  address?: string;
  licenseValidTo?: string; // latest "RenewedTo" date (dd/mm/yyyy) across the business's licenses
  raw?: string; // cleaned JSON for staff (no photos)
  error?: string;
}

/** Last 9 digits of an Ethiopian phone number (handles +251 / 251 / 0 prefixes) */
export function phoneKey(p: string): string | null {
  const d = p.replace(/\D/g, "");
  if (d.length < 9) return null;
  const k = d.slice(-9);
  return /^[79]\d{8}$/.test(k) ? k : null;
}

/** Remove photos / long blobs so the data can be cached and shown to staff */
function clean(v: unknown, depth = 0): unknown {
  if (depth > 8) return undefined;
  if (Array.isArray(v)) return v.slice(0, 30).map((x) => clean(x, depth + 1));
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (/photo|image|picture|signature|base64|logo|attachment|file/i.test(k)) continue;
      if (typeof x === "string" && x.length > 300) continue;
      if (x === null || x === "") continue;
      o[k] = clean(x, depth + 1);
    }
    return o;
  }
  return v;
}

type Visit = (key: string, value: unknown, parent: Record<string, unknown>) => void;
function walk(v: unknown, fn: Visit) {
  if (Array.isArray(v)) v.forEach((x) => walk(x, fn));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      fn(k, x, v as Record<string, unknown>);
      walk(x, fn);
    }
  }
}

/** Pull the fields we need out of whatever shape eTrade returns */
export function parseEtrade(data: unknown): Omit<EtradeResult, "status" | "raw"> {
  const names: string[] = [];
  const managers: string[] = [];
  const phones = new Set<string>();
  const licenses = new Map<string, License>();
  const licenseNos = new Set<string>();
  const addr: string[] = [];
  const validTo: string[] = [];

  walk(data, (key, value, parent) => {
    const k = key.toLowerCase();
    if (typeof value === "string" || typeof value === "number") {
      const s = String(value).trim();
      if (!s) return;
      if (/phone|mobile|tel/.test(k)) {
        for (const part of s.split(/[,;/ ]+/)) {
          const pk = phoneKey(part);
          if (pk) phones.add(pk);
        }
      }
      if (/(manager|owner).*name|^(manager|owner)$/.test(k)) managers.push(s);
      else if (/name/.test(k) && !/(father|grand|first|last|middle|user|mother|sub.?group|category|region|zone|woreda|city|kebele|town|sector|lang)/.test(k) && /[\p{L}]/u.test(s)) {
        if (/(trade|business|company|legal|commercial|enterprise|org)/.test(k)) names.unshift(s);
        else names.push(s);
      }
      if (/(licen[cs]e).*(no|num)/.test(k) && s.length >= 4) licenseNos.add(s);
      if (/^(renewedto|expirydate|validto|expiredate)$/.test(k) && /\d{1,2}\/\d{1,2}\/\d{4}/.test(s)) validTo.push(s);
      if (/^(region|zone|sub.?city|woreda|kebele|city|town|house.?no|address|location)(name)?(amh|am|en|eng)?$/.test(k) && /[\p{L}\d]/u.test(s)) addr.push(s);
      if (/^(code|subgroup.?code|category.?code|licen[cs]e.?code)$/.test(k) && /^\d{5}$/.test(s)) {
        const nameField = Object.entries(parent).find(([pk, pv]) => /name|desc/i.test(pk) && typeof pv === "string")?.[1] as string | undefined;
        if (!licenses.has(s)) licenses.set(s, { code: s, name: CODE_NAME[s] ?? nameField ?? s });
      }
    }
  });

  // dd/mm/yyyy → sortable
  const key = (d: string) => d.split("/").reverse().map((x) => x.padStart(2, "0")).join("");
  validTo.sort((a, b) => key(b).localeCompare(key(a)));
  return {
    // prefer the Amharic trade name when there is one
    name: names.find((n) => /[\u1200-\u137F]/.test(n)) ?? names[0],
    licenseValidTo: validTo[0],
    manager: managers[0],
    phones: [...phones],
    licenses: [...licenses.values()],
    licenseNos: [...licenseNos],
    address: [...new Set(addr)].slice(0, 6).join(", ") || undefined,
  };
}

type Got = { ok: true; data: unknown } | { ok: false; notFound: boolean; error: string };

/** Every HTTP attempt of the last lookup, shown by /etrade for troubleshooting */
export let lastAttempts: string[] = [];

// eTrade only answers requests that look like they come from its own checker page
const REFERERS = ["https://etrade.gov.et/business-license-checker", "https://etrade.gov.et/", "http://etrade.gov.et/business-license-checker"];

/** Proxy in Ethiopia (AletCloud): eTrade only answers correctly to requests from inside the country */
let proxy: { url: string; key: string } | null = null;

async function getJson(path: string): Promise<Got> {
  let last: Got = { ok: false, notFound: false, error: "no attempt" };
  if (proxy) {
    try {
      const r = await fetch(`${proxy.url.replace(/\/$/, "")}/etrade${path}`, {
        headers: { "x-proxy-key": proxy.key, Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS + 4000),
      });
      const text = await r.text();
      const tried = decodeURIComponent(r.headers.get("x-etrade-attempts") ?? "");
      lastAttempts.push(`proxy (Ethiopia) → HTTP ${r.status}${tried ? ` [${tried}]` : ""}`);
      if (r.status === 404) return { ok: false, notFound: true, error: "HTTP 404" };
      if (r.ok) {
        const data = JSON.parse(text) as { isError?: boolean } | null;
        if (!(data && typeof data === "object" && data.isError)) return { ok: true, data };
      }
    } catch (e) {
      lastAttempts.push(`proxy (Ethiopia) → ${String(e).slice(0, 100)}`);
    }
  }
  for (const base of BASES) {
    for (const ref of REFERERS) {
      last = await getOnce(base + path, ref);
      lastAttempts.push(`${base.replace(/^(https?):\/\/([^/]+).*/, "$1://$2")} · ref ${ref.replace(/^https?:\/\/etrade\.gov\.et/, "") || "/"} → ${last.ok ? "OK" : last.error}`);
      if (last.ok || last.notFound) return last;
      // TLS / network failures won't change with another referer
      if (!/^HTTP 4/.test(last.error)) break;
    }
  }
  return last;
}

async function getOnce(url: string, referer: string): Promise<Got> {
  try {
    const r = await fetch(url, {
      headers: {
        Accept: "application/json, text/plain, */*",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
        Referer: referer,
        Origin: new URL(referer).origin,
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await r.text();
    const peek = text.replace(/\s+/g, " ").slice(0, 60);
    if (r.status === 404 || r.status === 204) return { ok: false, notFound: true, error: `HTTP ${r.status} ${peek}` };
    if (!r.ok) return { ok: false, notFound: false, error: `HTTP ${r.status} ${peek}` };
    if (!text.trim() || text.trim() === "null") return { ok: false, notFound: true, error: "empty" };
    try {
      const data = JSON.parse(text) as { isError?: boolean; message?: string } | null;
      // eTrade's own server errors come back as 200 with isError (e.g. its database is down)
      if (data && typeof data === "object" && data.isError) {
        return { ok: false, notFound: false, error: `eTrade server error: ${String(data.message ?? "").slice(0, 80)}` };
      }
      return { ok: true, data };
    } catch {
      return { ok: false, notFound: false, error: "not JSON: " + peek };
    }
  } catch (e) {
    return { ok: false, notFound: false, error: String(e).slice(0, 120) };
  }
}

export async function lookupTin(env: Env, tin: string, useCache = true): Promise<EtradeResult> {
  if (useCache) {
    const c = await env.DB.prepare("SELECT data FROM etrade_cache WHERE tin = ? AND fetched_at >= datetime('now', ?)")
      .bind(tin, `-${CACHE_DAYS} days`)
      .first<{ data: string }>();
    if (c) {
      const data = JSON.parse(c.data);
      return { status: "found", ...parseEtrade(data), raw: c.data };
    }
  }

  lastAttempts = [];
  proxy = env.ETRADE_PROXY_URL && env.ETRADE_PROXY_KEY ? { url: env.ETRADE_PROXY_URL, key: env.ETRADE_PROXY_KEY } : null;
  const main = await getJson(`/Registration/GetRegistrationInfoByTin/${tin}/am`);
  if (!main.ok) {
    return { status: main.notFound ? "notfound" : "unavailable", phones: [], licenses: [], licenseNos: [], error: main.error };
  }
  const combined: Record<string, unknown> = { registration: clean(main.data) };
  let parsed = parseEtrade(combined);

  // License categories may only come with the per-license details
  if (!parsed.licenses.length && parsed.licenseNos.length) {
    const details: unknown[] = [];
    for (const no of parsed.licenseNos.slice(0, 3)) {
      const d = await getJson(`/BusinessMain/GetBusinessByLicenseNo?LicenseNo=${encodeURIComponent(no)}&Tin=${tin}&Lang=am`);
      if (d.ok) details.push(clean(d.data));
    }
    if (details.length) {
      combined.licenses = details;
      parsed = parseEtrade(combined);
    }
  }

  if (!parsed.name && !parsed.licenses.length && !parsed.licenseNos.length) {
    // keep what eTrade sent so staff (/etrade) can see why nothing was read
    return { status: "notfound", phones: [], licenses: [], licenseNos: [], error: "no business data", raw: JSON.stringify(main.data).slice(0, 4000) };
  }
  const raw = JSON.stringify(combined);
  await env.DB.prepare(
    `INSERT INTO etrade_cache (tin, data, fetched_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(tin) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at`,
  )
    .bind(tin, raw)
    .run();
  return { status: "found", ...parsed, raw };
}

/** Families of the business's licenses, without duplicates */
export function licenseFamilies(lic: License[]) {
  const seen = new Set<number>();
  const out: { license: License; family: NonNullable<ReturnType<typeof familyOf>> }[] = [];
  for (const l of lic) {
    const f = familyOf(l.code);
    if (f && !seen.has(f.id)) {
      seen.add(f.id);
      out.push({ license: l, family: f });
    }
  }
  return out;
}
