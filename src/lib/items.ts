import data from "../../data.json";

export interface Item {
  id: string;
  title: string;
  url: string;
  created_at: string;
  is_promoted?: boolean;
  is_featured?: boolean;
  description?: string;
  image_url?: string;
  category?: string;
  /** Short product type shown in lists, e.g. "Link Shortener". */
  tag?: string;
  /** Where clicks go when it differs from `url` (affiliate/referral link). `url` stays the displayed site. */
  link?: string;
  /** Present when the project is for sale: it then shows in the "for sale" column instead of the launches. */
  sale?: Sale;
  slug: string;
}

export interface Sale {
  /** Monthly recurring revenue, in USD, when the seller shared it. */
  mrr?: number;
  /** Asking price, in USD. */
  price: number;
  /** "sold" keeps the row with a green "sold" instead of the price. */
  status: "live" | "sold";
  /** When the project went up for sale (Tally submission date). */
  listed_at?: string;
  is_promoted?: boolean;
  is_featured?: boolean;
}

export const SITE = "https://www.oksaas.co";
export const PAGE_SIZE = 20;

function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

// Slugs are assigned oldest first, so an existing page keeps its URL when newer
// launches with the same name arrive (they get -2, -3…).
const taken = new Set<string>();
const slugById = new Map<string, string>();
for (const raw of [...(data as Omit<Item, "slug">[])].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
  const base = slugify(raw.title) || raw.id.slice(0, 8);
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  taken.add(slug);
  slugById.set(raw.id, slug);
}

export const items: Item[] = (data as Omit<Item, "slug">[]).map((i) => ({ ...i, slug: slugById.get(i.id)! }));

export const itemHref = (item: Item) => `/saas/${item.slug}`;

const newestFirst = (a: Item, b: Item) => b.created_at.localeCompare(a.created_at);

/** Every listing of a category, newest first (sponsored and featured included). */
export const itemsInCategory = (slug: string) => items.filter((i) => i.category === slug).sort(newestFirst);

const launches = items.filter((i) => !i.sale);

// Sponsored (promoted) first, then featured.
export const featured = [
  ...launches.filter((i) => i.is_promoted),
  ...launches.filter((i) => i.is_featured && !i.is_promoted),
];

export const latest = launches
  .filter((i) => !i.is_promoted && !i.is_featured)
  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

/** Projects for sale: live ones newest first, then sold ones. */
export const forSale = items
  .filter((i) => i.sale)
  .sort((a, b) => Number(a.sale!.status === "sold") - Number(b.sale!.status === "sold") || newestFirst(a, b));

export const forSaleLive = forSale.filter((i) => i.sale!.status === "live");

// Sponsored (promoted) first, then featured; sold projects never stay on top.
export const forSaleFeatured = [
  ...forSaleLive.filter((i) => i.sale!.is_promoted),
  ...forSaleLive.filter((i) => i.sale!.is_featured && !i.sale!.is_promoted),
];

/** Buyers write here; Guillaume puts them in touch with the seller (no commission). */
export const SALES_EMAIL = "sales@mail.oksaas.co";
/** Agents (and their humans) write here with a question about a submission. */
export const AGENT_EMAIL = "agent@mail.oksaas.co";
export const SUBMIT_URL = "https://tally.so/r/gDbJaO";
/** Paid placements on the home page, as sold in the submit form: keep both in step. */
export const FEATURE_PRICE = "$29 for 7 days";
export const PROMOTE_PRICE = "$99 for 30 days";
export const SELL_URL = "https://tally.so/r/PR57pd";

/** Dedicated page of a project for sale. */
export const saleHref = (item: Item) => `/for-sale/${item.slug}`;

/** "$1.9k MRR", or "MRR n/a" when the seller didn't share it. */
export const mrrText = (sale: Sale) => (sale.mrr != null ? `${money(sale.mrr)} MRR` : "MRR n/a");

/** mailto: for a buyer interested in a project. */
export const contactHref = (item: Item) =>
  `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(`Interested in buying ${item.title}`)}`;

/** $980, $1.9k, $145k, $1.2M */
export function money(n: number): string {
  if (n >= 1_000_000) return `$${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `$${Math.round(n / 1000)}k`;
  if (n >= 1000) return `$${+(n / 1000).toFixed(1)}k`;
  return `$${n}`;
}

export const pageCount = Math.max(1, Math.ceil(latest.length / PAGE_SIZE));

export const pageItems = (page: number) => latest.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

export const pageHref = (page: number) => (page <= 1 ? "/launches" : `/page/${page}`);

/** Launches of the last two days that have some, newest day first: `total` counts the whole day, `items` is cut to `max`. */
export function latestDays(max: number[]): { day: string; total: number; items: Item[] }[] {
  const byDay = new Map<string, Item[]>();
  for (const i of latest) {
    const day = i.created_at.slice(0, 10);
    if (!byDay.has(day) && byDay.size === max.length) break;
    byDay.set(day, [...(byDay.get(day) ?? []), i]);
  }
  return [...byDay].map(([day, list], n) => ({ day, total: list.length, items: list.slice(0, max[n]) }));
}

/** "2,927 SaaS listed" and "1,935 added in December 2026" (month of the newest launch): true whenever the site is read. */
export const listedText = `${items.length.toLocaleString("en-US")} SaaS listed`;
const month = latest[0]?.created_at.slice(0, 7) ?? "";
export const monthText = `${items.filter((i) => i.created_at.startsWith(month)).length.toLocaleString("en-US")} added in ${new Date(`${month}-01`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}`;

/** Written by hand, not measured: update it here. */
export const VISITORS_TEXT = "31,834 visitors yesterday";

export const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** What lists show next to the name: the product type, else its domain. */
export const label = (item: Item) => item.tag || domain(item.url);

export function domain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Outbound href for a listing: its referral link as-is, else its site with utm_source. */
export const outboundHref = (item: Item) => item.link ?? withUtm(item.url);

/** rel for outbound links: paid placements are marked sponsored, free listings stay dofollow. */
export const outboundRel = (item: Item) => (item.is_promoted || item.link ? "sponsored noopener" : "noopener");

export function withUtm(url: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", "oksaas");
    return u.toString();
  } catch {
    return url;
  }
}

export function timeAgo(date: string): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days >= 365) return `${Math.floor(days / 365)}y ago`;
  if (days >= 30) return `${Math.floor(days / 30)}mo ago`;
  if (days >= 7) return `${Math.floor(days / 7)}w ago`;
  if (days >= 1) return `${days}d ago`;
  if (hours >= 1) return `${hours}h ago`;
  if (minutes >= 1) return `${minutes}m ago`;
  return "just now";
}
