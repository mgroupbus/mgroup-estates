# MGROUP Estates — Rent site structure

Last updated: 2026-12-16

The rent side of mgroupestates.com is **four page types** backed by **three Supabase
tables**, deployed on **Vercel** (push to `main` → auto-build). Villas and condos are
kept in separate tables but surfaced together where it helps the renter.

---

## 1. Pages

| URL | Source file | Built by | Reads (live) | Shows |
|-----|-------------|----------|--------------|-------|
| `/rent-home` | `rent-home.html` | hand-maintained (self-contained) | `rental_villas` + `rental_projects` + `rental_units` | Master grid: every villa, plus one card per condo **project** that has real units |
| `/rent-condo` | `rent-condo.html` | `build-rent.py` → `update_main()` | `rental_projects` (baked at build) | Condo index: one card per project |
| `/rent/<slug>` | `rent/<slug>.html` | `build-rent.py` → `project_page()` | `rental_projects` + `rental_units` (baked at build) | One project, **all its units** (real units, or generated samples) |
| `/rent/owners` | `rent/owners.html` | `build-rent.py` → `owners_page()` | `rental_projects` (baked) | "List your condominium" owner funnel |

**Two kinds of page, on purpose:**
- `rent-home.html` is **dynamic** — it fetches Supabase in the browser on every load, so
  edits to the tables appear on refresh with **no deploy**.
- The condo pages (`rent-condo.html`, `rent/*.html`) are **static** — `build-rent.py`
  bakes the data into HTML. Changing condo project/unit data needs a **rebuild + deploy**
  (`python3 build-rent.py` then `git push`).

---

## 2. Tables (Supabase project `iwipvfkjfsveycppqhxc`)

### `rental_villas` — individual villa / condo-unit listings (for `rent-home`)
One row = one card on rent-home. Key columns:
`name, slug, villa_type, view_type, area, location, bedrooms, bathrooms, pool_type,
cover_image, images[], price_* , show_on_high_season, high_season_dates[], is_featured,
sort_order, is_active, is_rented, rented_until, price_display`.
- `is_featured = true` → pinned in place and **never auto-sunk even when booked**.
- `is_rented = true` → greyed out, not clickable, sinks to the bottom; badge shows
  `Booked until <rented_until>` when that date is set, else `Rented`.
- `price_display` (free text, e.g. `฿550,000 / month`) → shown verbatim; otherwise the
  card shows "Rate on request" (per-villa prices are otherwise hidden site-wide).

### `rental_projects` — condo buildings (for `rent-condo` + `rent/<slug>`)
One row = one condo project. Key columns:
`slug, name, code, area, area_th, filt, img, price_lo, price_hi, lease, lease_th,
best_for*, description*, sort_order, is_active`.

### `rental_units` — real units inside a condo project (added 2026-12-16)
One row = one real unit on a project detail page. Columns:
`project_slug (→ rental_projects.slug), ref, beds, baths, sqm, floor, view, view_th,
price, cover_image, images[], sort_order, is_active`.
- When a project has rows here, `build-rent.py` shows these **real units** (with their own
  photos) instead of the generated samples, and hides the "Sample listings" badge.
- Missing `price` → "Rate on request"; missing `sqm`/`baths`/`floor` are simply omitted.
- `rent-home` also uses this table: a project is shown there **only if it has real units**.

---

## 3. How a condo shows on BOTH pages, from one source

Same data, two displays:
- **`rent-home`** fetches `rental_projects` + `rental_units` live and renders **one card
  per project** (type Condominium, bedroom range + unit count, badge = lease). Clicking it
  goes to `/rent/<slug>` (same tab, so Back returns).
- **`rent/<slug>`** (built from the same two tables) lists **every unit** of that project.

No data is duplicated — edit the unit once in `rental_units` and both pages reflect it
(rent-home on refresh; the detail page after the next `build-rent.py` + push).

---

## 4. External per-listing links (`rent-home`)

Some cards deep-link to a dedicated Netlify site instead of the in-page detail. Mapping is
in `landingFor(v)` in `rent-home.html` (matched by name):
- `*6222*` → angsanabeachfrontb2.netlify.app
- `*aqua*` → theaquaresidence.netlify.app
- `*laguna link* *13*` → lagunalinkvilla.netlify.app
- `*banyan* *nammu*` → banyantreenammu.netlify.app

---

## 5. Images

Optimised to ~1600px and uploaded to Supabase Storage.
- Historic villa photos: bucket `Property-bucket/rental/`.
- **Anon uploads must go to the `media` bucket** (`media/rental/…`) — `Property-bucket`
  denies anon INSERT (RLS). Public read URL:
  `https://iwipvfkjfsveycppqhxc.supabase.co/storage/v1/object/public/media/rental/<file>`.
- Condo project hero images live in the repo at `assets/rent/<slug>.jpg`.

---

## 6. Common tasks

| Task | Where | Deploy needed? |
|------|-------|----------------|
| Add / edit a villa | `rental_villas` row | No (rent-home reads live) |
| Mark a villa rented / booked-until | set `is_rented`, `rented_until` | No |
| Set a villa's shown price | `price_display` | No |
| Pin a villa first even when booked | `is_featured = true` + low `sort_order` | No |
| Add a unit to a condo project | `rental_units` row (+ upload photos to `media`) | **Yes** — `build-rent.py` + push (rent-home card updates live) |
| Add a whole new condo project | `rental_projects` row | **Yes** — rebuild + push |
| Change condo page layout/copy | `build-rent.py` | **Yes** — rebuild + push |

## 7. Deploy

```bash
python3 build-rent.py        # only when condo data/layout changed
git add -A && git commit -m "…" && git push origin main
```
Vercel auto-builds `main` (~1–3 min). Check status:
```bash
gh api repos/mgroupbus/mgroup-estates/commits/<sha>/status --jq '.state'
```
Watch the Vercel Hobby free-tier **24h deploy rate limit** — when hit, the commit status
is `failure: "Deployment rate limited — retry in 24 hours"`.
