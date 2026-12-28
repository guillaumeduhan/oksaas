import type { APIRoute } from "astro";
import { categoryBySlug } from "../lib/categories";
import { SITE, itemHref, items, label, saleHref } from "../lib/items";

// /products.json — every listing, newest first, one per line so that `grep` works on it. Read by /search and by agents.
export const GET: APIRoute = () => {
  const lines = [...items]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((i) =>
      JSON.stringify({
        name: i.title,
        type: label(i),
        category: categoryBySlug.get(i.category ?? "other")?.name ?? "Other",
        website: i.url,
        page: `${SITE}${itemHref(i)}`,
        launched: i.created_at,
        ...(i.sale ? { for_sale: { page: `${SITE}${saleHref(i)}`, status: i.sale.status, asking_usd: i.sale.price, mrr_usd: i.sale.mrr ?? null } } : {}),
      }),
    );
  return new Response(`[\n${lines.join(",\n")}\n]\n`, { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
