// Pulls submissions of the "Sell on oksaas.co" Tally form (https://tally.so/forms/PR57pd).
// Usage: node scripts/tally-sale-pull.mjs > /tmp/sales.json
// Output: JSON array, oldest first: { listed_at, email, title, description, url, image_url, price, price_raw, mrr, mrr_raw, plan, existing_id }.
// `existing_id` is the data.json entry with the same URL (add `sale` to it); null = new entry to create (see AGENT.md).
// Only what the seller declared: `mrr` comes from the MRR question (added 2026-12-06; older submissions have none → null).
import { readFileSync } from "node:fs";

const FORM_ID = "PR57pd";
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
);
const KEY = process.env.TALLY_API_KEY ?? env.TALLY_API_KEY;
if (!KEY) throw new Error("TALLY_API_KEY missing in .env.local");

const data = JSON.parse(readFileSync(new URL("../data.json", import.meta.url), "utf8"));
const norm = (u = "") => u.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
const byUrl = new Map(data.map((d) => [norm(d.url), d]));

// Local blacklist (gitignored blacklist.local.txt): e-mails, @domains or URL prefixes of people who opted out.
const blacklist = (() => {
  try {
    return readFileSync(new URL("../blacklist.local.txt", import.meta.url), "utf8")
      .split("\n").map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#"));
  } catch { return []; }
})();
const blocked = (email = "", url = "") => {
  const e = email.trim().toLowerCase(), u = norm(url);
  return blacklist.some((b) => (b.startsWith("@") ? e.endsWith(b) : b.includes("@") ? e === b : u === b || u.startsWith(`${b}/`) || u.startsWith(b)));
};

// "$5,000" → 5000, "12k" → 12000, "1.2M" → 1200000; null when unreadable (fix by hand).
const parsePrice = (s = "") => {
  const m = s.replace(/[, ]/g, "").match(/(\d+(?:\.\d+)?)([kKmM]?)/);
  if (!m) return null;
  return Math.round(Number(m[1]) * ({ k: 1e3, m: 1e6 }[m[2].toLowerCase()] ?? 1));
};

const Q = { email: "MvPpoE", title: "JXGv5z", description: "gYg6KM", url: "yjg5V6", image_url: "X19PZe", price: "JXG4Oo", mrr: "eKlzok", plan: "8A247k" };
const out = [];
for (let page = 1; ; page++) {
  const res = await fetch(`https://api.tally.so/forms/${FORM_ID}/submissions?page=${page}&limit=100&filter=completed`, { headers: { Authorization: `Bearer ${KEY}` } });
  if (!res.ok) throw new Error(`Tally ${res.status}: ${await res.text()}`);
  const { submissions, hasMore } = await res.json();
  for (const s of submissions) {
    const a = (id) => { const r = s.responses.find((r) => r.questionId === id)?.answer; return Array.isArray(r) ? r.join(", ") : (r ?? "").toString().trim(); };
    const url = a(Q.url);
    if (blocked(a(Q.email), url)) continue;
    const existing = byUrl.get(norm(url));
    if (existing?.sale) continue; // already listed for sale
    out.push({
      listed_at: s.submittedAt.replace(/\.\d+Z$/, "Z"),
      email: a(Q.email), title: a(Q.title), description: a(Q.description), url, image_url: a(Q.image_url),
      price: parsePrice(a(Q.price)), price_raw: a(Q.price),
      mrr: a(Q.mrr) ? parsePrice(a(Q.mrr)) : null, mrr_raw: a(Q.mrr), plan: a(Q.plan), existing_id: existing?.id ?? null,
    });
  }
  if (!hasMore) break;
}
out.sort((a, b) => a.listed_at.localeCompare(b.listed_at));
console.error(`${out.length} sale submission(s) to add`);
console.log(JSON.stringify(out, null, 2));
