# SuitSafari — revival site

Custom menswear tailoring, Wagholi (Pune), tailoring roots since 1995.
Local lead-gen rebuild: services, real stitching prices, WhatsApp enquiry
everywhere, and a measurement-booking form that saves leads for the owner.
Live target: https://suitsafari.vercel.app (Vercel project `suitsafari`).

**Stack** (same as sibling projects): plain Node, no build step, no
dependencies. `public/` static + `api/*.js` Vercel functions + `lib/`
pure logic + `tests/` (`node --test`) + `vercel.json` cleanUrls.

## Founder-confirmed facts baked in

- Phone / WhatsApp: **+91 95791 71771** (`wa.me/919579171771`, `tel:+919579171771`)
- Address: **Flat No 202, Navkaar Building, Siddhi Park Society,
  Awhalwadi Road, Wagholi, Pune** (contact section, footer, JSON-LD,
  Google Maps directions link)
- Stitching prices: **Shirt ₹400 · Trouser/Pant ₹600 · Kurta ₹500**
  (price list, booking-form options, WhatsApp prefilled messages)
- Suits/blazers & alterations: **no rate yet** → "Ask on WhatsApp for
  price". Nothing on the site is invented: no fake prices, reviews,
  ratings, stats or photos.

## Pages & API

| Route | What |
|---|---|
| `/` | Hero, services, how-it-works, price list (from `/api/config`), booking form, FAQ, contact, sticky WhatsApp CTA |
| `/admin` | Owner lead view; prompts for `OWNER_TOKEN`, kept in `sessionStorage` only |
| `GET /api/config` | Business info, WhatsApp number, services + prices |
| `GET /api/health` | `{ ok, dbConfigured, whatsappConfigured }` (booleans only) |
| `POST /api/leads` | Validates (honeypot + in-memory rate limit 5/10 min/IP), inserts into Supabase `suitsafari_leads`; **503 honest error** if DB env is missing |
| `GET /api/admin-leads` | `x-owner-token` header, timing-safe compare; 503 if unconfigured, 401 if wrong; latest 100 leads |

WhatsApp buttons are wired from `/api/config`; the HTML also carries
working `wa.me` links so CTAs work even if the config fetch fails. If a
future config ever returns no number, buttons fall back to the booking
form anchor labelled "Book measurement".

## Environment variables (names only — values in Vercel env)

| Name | Required | Purpose |
|---|---|---|
| `WHATSAPP_NUMBER` | Optional | Overrides founder number (digits, with/without `91`) |
| `PRICES_JSON` | Optional | JSON map service→price string, e.g. `{"suits-blazers":"₹3,500 onwards"}`; explicit `null` hides a default price. Service ids: `shirts`, `trousers`, `kurtas`, `suits-blazers`, `alterations` |
| `SUPABASE_URL` | For bookings | Supabase project URL (server-only) |
| `SUPABASE_SERVICE_ROLE_KEY` | For bookings | Service-role key (server-only, never exposed to browser) |
| `OWNER_TOKEN` | For `/admin` | Long random string the owner types into `/admin` |

## Database (parent/owner to create — not done by this build)

```sql
create table if not exists public.suitsafari_leads (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  service text not null,
  preferred_date date not null,
  preferred_slot text not null,
  area text,
  message text,
  source text not null default 'website',
  status text not null default 'new'
);
alter table public.suitsafari_leads enable row level security;
-- No public policies: only the service-role key (server) can read/write.
```

## Run / test locally

```sh
npm run dev     # http://localhost:3000 (public/ + /api/* handlers)
npm test        # node --test tests/*.test.js
npm run check   # node --check on every JS file
```

Without Supabase env, the form honestly reports booking is not live yet
and points visitors to WhatsApp.

## Deploy notes (parent does this — not deployed by this build)

1. Create the `suitsafari_leads` table (SQL above) in the chosen
   Supabase project.
2. Set env vars in Vercel project `suitsafari` (table above).
3. Deploy this folder; verify `/`, `/api/health`, a test lead end-to-end,
   and `/admin` with the owner token.
4. After go-live: update Google Business Profile website link + resolve
   the pending GBP suggested edits; add the GBP link in the footer
   (placeholder comment in `index.html`).

## Founder pending items

- [ ] Suit/blazer and alteration rates (then set via `PRICES_JSON` or defaults)
- [ ] Google Business Profile: decide pending suggested edits (rename +
      phone change), confirm address/phone match this site, add website URL
- [ ] Real photos (shop, stitching work, finished garments) to replace
      icon cards — no stock/fake photos used meanwhile
- [ ] Shop timings (not shown anywhere until confirmed)
- [ ] Custom domain decision (currently suitsafari.vercel.app)
