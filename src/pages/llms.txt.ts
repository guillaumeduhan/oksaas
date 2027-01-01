import type { APIRoute } from "astro";
import { categories, categoryHref } from "../lib/categories";
import { AGENT_EMAIL, SALES_EMAIL, SELL_URL, SITE, SUBMIT_URL, forSale, items, itemsInCategory } from "../lib/items";

// /llms.txt — short map of the site for LLMs, in the llmstxt.org format: an H1, a summary, then lists of
// Markdown links (bare URLs are not seen as links). The full guide is /agents.md.
export const GET: APIRoute = () => {
  const hubs = categories
    .filter((c) => c.slug !== "other")
    .map((c) => ({ c, n: itemsInCategory(c.slug).length }))
    .filter(({ n }) => n > 0);

  const body = `# OkSaaS

> Launch it. Grow it. Sell it. A curated directory of ${items.length - forSale.length} SaaS products, indie tools and startups, plus SaaS projects for sale.

Listing a product is free and includes a dofollow backlink. Submissions are reviewed before they go live. All pages are static HTML, no login needed.

## Start here

- [Guide for agents](${SITE}/agents.md): what you can do here, submission rules, paid options and URL structure
- [All products as JSON](${SITE}/products.json): every listing, newest first, one per line; check here before submitting
- [Latest launches](${SITE}/launches): newest products first
- [SaaS for sale](${SITE}/for-sale): projects with their monthly revenue and asking price

## Forms

- [Submit a product](${SUBMIT_URL}): free listing; read the rules in the guide for agents first
- [Sell a SaaS](${SELL_URL}): for the owner of the project

## Categories

${hubs.map(({ c, n }) => `- [${c.name}](${SITE}${categoryHref(c.slug)}): ${n} products`).join("\n")}

## Contact

- [${AGENT_EMAIL}](mailto:${AGENT_EMAIL}): questions about a submission or a listing
- [${SALES_EMAIL}](mailto:${SALES_EMAIL}): buyers and sponsors

## Optional

- [Sitemap](${SITE}/sitemap.xml): every page of the site
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
