# AGENT.md — Adding new SaaS listings to oksaas.co

## « mise à jour » = pull Tally → data.json → PR

When the user says **« mise à jour »**, run this whole flow without asking:

1. `git switch main && git pull`, then `git switch -c submissions-<YYYY-MM-DD>` (today).
2. `node scripts/tally-pull.mjs > <scratchpad>/pending.json` — pulls the Tally form `gDbJaO` (https://tally.so/forms/gDbJaO)
   through the API, keeps only submissions not already in `data.json` (normalized URL), oldest first.
   Key: `TALLY_API_KEY` in `.env.local` (gitignored; same key as `cabinet-legal.pro/.env.local`).
3. For each pending entry, apply the Process below (category, tag, trim long descriptions, fresh UUID) and append
   to `data.json` in chronological order (oldest first, same as previous batches). Keep the 2-space JSON format.
4. Validate JSON and run `npm run build`.
5. Commit `Add <N> submissions (<first date> → <last date>)`, push, open the PR with `gh` (body = count + tweet). Never merge.
6. Give the user the PR link and the tweet.

The manual paste flow below still applies if the user pastes submissions instead.

This document describes the process to follow every time the user pastes a batch of new SaaS submissions to add to `data.json`.

## Input format

The user pastes raw submissions from the admin dashboard. Each entry looks like:

```
<Date>, <Time>
<email>
<Title>
<Description>
<URL>
<image_url>
Listing + Backlink Dofollow (Free)
-    -
```

Dates are relative to the current year. Convert them to ISO 8601 UTC (`YYYY-MM-DDTHH:MM:00Z`) using the current year from the session context.

## Process

1. **Read `data.json`** to understand the structure and get the last entry.
2. **Deduplicate against existing entries**: grep `data.json` for each new URL/title. Skip any that already exist.
3. **Deduplicate within the batch**: if the same submission appears twice, keep only one.
4. **Generate UUIDs**: one per new entry, using `python3 -c "import uuid; [print(uuid.uuid4()) for _ in range(N)]"`.
5. **Build the entries** with this exact schema:
   ```json
   {
     "id": "<uuid>",
     "created_at": "<ISO 8601 UTC>",
     "title": "<Title>",
     "description": "<Description>",
     "image_url": "<image_url as provided>",
     "url": "<URL as provided>",
     "category": "<category slug>",
     "tag": "<product type>",
     "is_promoted": false,
     "is_featured": false,
     "likes_count": 0,
     "email": "<email>"
   }
   ```
6. **Pick a category** for each entry: one slug from `src/lib/categories.ts` (`ai-image-video`, `ai-writing`, `ai-agents`, `developer-tools`, `no-code`, `marketing-seo`, `social-media`, `sales-crm`, `customer-support`, `productivity`, `design`, `finance`, `ecommerce`, `hr-recruiting`, `education`, `health`, `calculators-utilities`, `directories`, `security-privacy`, `travel-lifestyle`, `business-services`, `other`). Choose the product's primary purpose; use `other` only as a last resort. The category drives the `/category/<slug>` pages and the "Alternatives to" block on product pages.
   Also write a `tag`: the product type shown in lists instead of the domain — English, Title Case, 1–3 words, specific (e.g. `Link Shortener`, `Form Builder`, `AI Headshot Generator`), no product name or marketing words.
7. **Append** the new entries at the end of the array in `data.json`, before the final `]`. Add a comma after the previous last entry.
8. **Validate JSON**: `python3 -c "import json; json.load(open('data.json')); print('valid')"`.
9. **Generate the tweet** (see format below).

## Rules

- Preserve URLs and image URLs exactly as provided (do not rewrite/fix them unless it is an obvious transcription typo in the `submitsaas.com/images/` path).
- Strip curly quotes from description starts if they look like stray artifacts; otherwise keep UTF-8 characters intact.
- Long descriptions (multi-paragraph) should be trimmed to a concise 1-2 sentence summary that fits on one line.
- Do not set `is_promoted` or `is_featured` to true for new submissions.
- `likes_count` always starts at 0.
- Optional `link`: only for referral/affiliate placements — clicks go to `link`, while `url` stays the displayed site.
- Every `id` must be unique: always generate a fresh UUID, never reuse or hand-write one (product page slugs are keyed by id).
- Preserve entry order: most recent submission first within the appended block (matches how the user pastes them).
- Skip entries missing critical fields (URL or title).
- No adult content, ever: skip porn, NSFW or "uncensored" generators, undress tools, AI girlfriends/boyfriends and 18+ games. Check the site itself (title, menu, links), not only the submitted description, which often hides it.

## Tweet format (generated after every batch)

At the end of the task, produce a simple tweet in this exact format:

```
<N> new launch<es> on oksaas.co
<url1>
<url2>
<url3>
...
```

Rules for the tweet:
- `<N>` is the number of new entries actually added (after dedup).
- Use "new launch" for 1, "new launches" for >1.
- One URL per line — NO leading spaces, NO `- ` bullet prefix, NO indentation. Twitter/X renders leading whitespace as awkward wrapping (see incident 2026-04-10).
- Use the `url` field from each new entry (not the image_url).
- No hashtags, no emojis, no extra commentary.
- List URLs in the same order they were added to `data.json`.

## Example

Input: 24 submissions (1 duplicate within batch) → 23 added after dedup.
Output tweet:
```
23 new launches on oksaas.co
https://axeploit.com
https://fleetbell.com
...
```

## Projects for sale (`sale` key)

The homepage right column ("for sale") lists every entry of `data.json` that has a `sale` object. Such entries leave the
launches column (and its featured block) but keep their product page. Each one also gets a page at `/for-sale/<slug>`
(asking price, MRR, listing date, category, description, contact button). Buyers write to `sales@mail.oksaas.co`
(Resend Receiving on mail.oksaas.co) and Guillaume puts them in touch with the seller — the seller's email is never shown.

```json
"sale": {
  "price": 145000,        // asking price, USD ("Expected Selling Price" in Tally)
  "status": "live",       // "live" | "sold" (sold rows show a green "sold" instead of the price)
  "mrr": 4200,            // monthly recurring revenue, USD — "MRR" question of the Tally form (required since 2026-12-06; omit if unknown, shows "not disclosed")
  "listed_at": "2026-12-06T10:00:00Z", // optional: Tally submission date
  "is_promoted": false,   // optional: purple "sponsored" block — plan "Listing + Promote ($99 / 1 year)"
  "is_featured": false    // optional: green "featured" block — plan "Listing + Feature ($29 / 30 days)"
}
```

Sellers fill the Tally form https://tally.so/r/PR57pd (`[ + sell ]` in the header):
`node scripts/tally-sale-pull.mjs > <scratchpad>/sales.json` lists the submissions not yet for sale. When `existing_id`
is set, add `sale` to that entry (keep its `id`); otherwise add a full entry (schema above, category + tag) plus `sale`.
Set `is_promoted` / `is_featured` only once the paid plan is confirmed. Never invent MRR or prices: only what the seller declared.
