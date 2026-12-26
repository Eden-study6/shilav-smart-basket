# CLAUDE.md

## System

**Personalized Milestone Basket Engine** — tailored for infant & toddler retail (Shilav style).

The system takes a customer profile (baby age in months, past purchases, location) and produces a
personalized product basket: the items this baby needs *next*, based on developmental milestones,
the current season/weather, and what the parent has not bought yet.

### `lib/basketChat.ts`

The basket chat. Rule-based Hebrew parsing (no model, no key): it adds, removes, swaps, shows options,
changes size and undoes, always from the live catalog. Vocabulary lives in `TOPICS`, `TRAITS` and
`lib/hebrew.ts`. When a message is unclear it must change nothing and say so.

## Basket page: one story on one surface

The owner's direction (Dec 2026): not a stack of boxes but a short story that flows. The image behind it is the
clothes a parent lays out in the evening for tomorrow: someone already thought of everything.

1. `Opening`: the feeling ("איתי גדל. דאגנו לך למה שצריך עכשיו.") beside the basket's own clothes, on the richest pink of
   the page. Then one sentence that says what was matched (size and season), then "מעבר מידה" and "מעבר עונה".
   No greeting line above it, no 3D, no rotation.
2. The basket as a calm vertical list (`BasketLine`), grouped by reason (`groupByReason`). The group heading replaces badges.
3. Refining: "חסר משהו?" opens the chat, then the sizes as a height ruler (`GrowthPath`).
4. Saving: Shilav's promotions, once the basket is settled.
5. Closing: "הסל של ... מוכן" with three true promises, beside or above the checkout. Nothing there may raise a doubt:
   the price and stock check runs silently, and only a real change stops the parent. Past purchases live under the
   size ruler. "משלוח חינם" is unconditional only above the store's threshold.

Rules that hold it together:
- One ground (`.ground`): warm at both ends, neutral between. Only the opening has a surface; other sections are
  separated by space, never by a box or band.
- `Garment` drops the store's grey photo background with a blend. No transform, opacity, filter, mask or z-index on
  its ancestors, or the grey square comes back.
- The order summary (`BasketTotal`) is the only card. `CheckoutButton` is the only filled burgundy button; wide screens
  repeat it at the close. There is no separate "check price and stock" button: `useCheckout` does it silently. Beside the page on wide
  screens, a bar at the bottom on small ones.
- On a phone the first product must show above the bar, so the checklist follows the list there.
- Motion: the clothes settle once, a new line is lit once. Nothing loops.
- Headings in medium weight, sentence-long where they tell the story.

The automatic basket never holds a quantity above 1. When two of a kind are needed, `pickAnother` adds a second line in
another colour or model. A line's `id` is product + variant (in this store a colour is a product, a size a variant).
Clothes follow the child's gender by the store's own words (`inferGender`): a boy is never offered a girl's item, a
girl gets a boy's only when nothing else fits. Diapers, wipes, toys, feeding, bedding and bath are never filtered.
Sizes are named "68 (3-6m)" through `sizeName`: the page's size with the store's own name beside it.
Parent edits are kept per child in this browser (`lib/savedBasket.ts`): ids and quantities only, rebuilt from
live products. Items in a promotion are tagged, and the total says it is before the store's discount.
The `impeccable` skill in `.claude/skills` is a design reference; the owner-approved colours and texts win over it.
Shilav's shipping terms live in `lib/shipping.ts`; keep them in step with the store. Browsing the full
catalog happens on Shilav's site, not here.

## The story

Everything serves one moment: since the last purchase the child moved up a size and the season turned.
`getLifecycleSignals` compares that purchase with today, and the message, the top of the basket page, the
badges and the reasons all tell the same change. A family with no change gets no message.

Wording: warm and encouraging, like a friend who remembers. Start from a feeling every parent knows, recall
last time, then say what we prepared. No guilt, fear, urgency, prices or "כנראה"-style hedging in the
message; the size path explains that sizes go by age. Age moments in `lib/story.ts` are never milestones,
since children differ. The basket page continues the message in the same voice. Season names come from
`lib/season.ts` (spring and autumn, never "עונת מעבר").

Promotions are separate: `lib/promotions.ts` reads them from Shilav's menu, and they appear in their own
section and admin tab. The store applies the discount outside its prices, so never calculate it here.

## Admin

`components/admin/`: a queue of proposals, one open proposal (who gets it, what it is worth, what it says)
beside a phone that shows the message as the chosen family would get it, with their real basket, and a
sticky decision bar. `FamiliesPanel` lists every demo family. Keep the estimate labels: reach and
conversion are assumptions. Sending only marks the campaign, and the copy must keep saying so.

The phone tab (`SiteOnPhone`) embeds the live site at phone width.

## Admin password

`/api/admin/login` checks `ADMIN_PASSWORD`, or 1111 when unset. It is a demo gate: campaign data is
invented and still ships in the page bundle. Real data needs real server-side auth.

## Sales rules

- This is a shop: copy invites the next purchase. No lines that talk the parent out of buying, and no
  "cheaper" prompts. The chat still answers a price request when the parent makes one.
- Every basket ends with the essentials Shilav stocks (`ESSENTIALS`: diapers, wipes).
- Stay truthful: no invented urgency, stock, ratings or prices, and keep the safety and size notes.

## Children's pictures

`components/KidPortrait.tsx` draws the six demo children in plain lines, without fills. Keep it that way. To use a photo, put a file in `public/kids/`
and set `photo` on the profile in `lib/demoProfiles.ts`. Use only pictures you have permission for.

## Language & UI

- **Modern Hebrew** throughout the interface. All user-facing strings are Hebrew — no English labels
  in the UI.
- `dir="rtl"` on the root `<html>` element; layouts, icons, and animations must respect RTL
  (use logical CSS properties — `ms-*` / `me-*` / `ps-*` / `pe-*` — never `ml-*` / `mr-*`).
- **Colour by meaning, round shapes** — semantic variables in `app/globals.css` (`--brand-cta`, `--surface-*`,
  `--trust-*`, `--past-*`) feed the Tailwind colours. Full burgundy is for buying and for what is active;
  only the checkout button in the sticky bar may dominate. Green (`trust`) confirms or saves, blue-grey
  (`past`) marks the previous size, badges have two levels. Everything is round:
  circles for people, pills for buttons and inputs.
  Headings and prices in Rubik, body in Assistant. Motion eases out without bounce.
- The product name and logo is "הסל החכם שלי" (`components/Logo.tsx`), an original mark. Do not use
  Shilav's logo.
- The footer line "הדגמה פנימית, לא האתר הרשמי של שילב" must stay on every view.
- Show only prices and sales that Shilav's store returns. No invented discounts: the total must match their checkout.
- **Mobile-first** design. Build the small-breakpoint layout first, then enhance upward with
  `sm:` / `md:` / `lg:`.
- Icons come from `lucide-react`. Class composition uses `clsx` + `tailwind-merge`.

## Core Architecture

### `lib/types.ts`

TypeScript interfaces shared by every layer. No logic, no data — types only.

- `Product` — a catalog item (category, age range in months, season, price, stock).
- `CustomerProfile` — a parent + their baby (baby age in months, city, preferences).
- `PurchaseHistory` — what a given customer already bought, and when.
- `MilestoneRule` — a developmental stage and the item categories it requires.
- `GeneratedBasket` — the engine's output: chosen products, per-item reasoning, total price.

### Live products — `lib/shilavApi.ts`, `lib/shilavCatalog.ts`

Every product is read live from shilav.co.il's public storefront JSON. **Never add mock products,
a saved product file or a fallback catalog**: when the store is unreachable the UI shows an error.

- `shilavApi.ts` (server only) — fetching, timeout, at most 3 parallel requests, `Retry-After`,
  and a cache keyed by a 10-minute window. Do not work around a 403; the official route is a
  Storefront API token from Shilav.
- `shilavCatalog.ts` (pure) — category-to-collection mapping and normalization. The list endpoint
  prices in shekel strings, the single-product endpoint in agorot numbers.
- Age, season, length and gender are inferred from the source text and stay `null` when unstated.
- The store publishes no ratings, bestseller flags or stock quantities. Do not invent them.
- `/api/products` and `/api/products/[handle]` serve the browser. The second is never cached and
  is used for the check right before the parent leaves to buy.

### `lib/demoProfiles.ts`

Six invented parents, their past orders (by kind of item, never by product) and the milestone
rules. Ages are computed from birth dates.

### `lib/engine.ts`

The core **gap-analysis algorithm**. Given a `CustomerProfile` and the live catalog, it:

1. Resolves the baby's current + upcoming milestone stage from age in months.
2. Expands that stage into a **milestone checklist** of required item categories (`MilestoneRule`).
3. Subtracts what the customer already owns (`PurchaseHistory`) → the **gaps**.
4. Filters candidate products by age range, season/weather, and stock.
5. Scores and ranks the remainder, returning a `GeneratedBasket` with a Hebrew reason per item.

Rules: pure functions, no I/O; the catalog is always passed in. Clothing is recommended only when a
matching size is in stock, and toys only when the store states an age the baby has reached.

### `lib/campaignEngine.ts`

Builds every outbound campaign proposal, in **two separate streams**:

1. **Lifecycle (primary, high volume)** — the routine business case, and the default tab in
   the console. A parent enters the funnel once they have gone quiet for 2.5+ months; they are
   then segmented by what changed: a size jump on the growth index, a season turning, or
   neither. Copy is a **template** (`{{parentName}}`, `{{babyName}}`, `{{nextSize}}`, …) so one
   approval covers a whole segment while each parent still gets their own baby's details;
   `renderCampaignMessage` resolves it per recipient.
2. **Anomaly (secondary, reactive)** — cold snaps and heatwaves. No weather source is connected, so
   this stream is empty and its tab is hidden. Pass real readings as `weather` to enable it.

Audience projections (`estimatedReach`, `projectedRevenue`) are **estimates** scaled from the
seeded sample by the documented `PROJECTION` constants — not measured figures. Swap them for a
real CRM count before trusting them.

Every detection creates a **pending campaign** (never auto-sends) for a human to approve.

## Conventions

- App Router (`app/`), TypeScript strict, no `src/` directory.
- Import alias `@/*` maps to the project root — e.g. `import { Product } from '@/lib/types'`.
- Business logic lives in `lib/`; `app/` holds routing and presentation only.
- Prices are in ILS (₪) as plain numbers; format at the display layer.
- Ages are always expressed in **months** as integers.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
