# Willow & Leaf Tea House

A one-page website for a cozy neighborhood tea house: hero, about, a four-category menu (black, green & white, herbal infusions, bites & pastries), and a visit/contact section with address, phone, and opening hours. It can optionally store contact-form messages in Supabase and offer customer sign-in, plus a staff-only inbox page.

## Local preview

Open `index.html` in a browser (double-click it, or run `start index.html` on Windows). An internet connection is needed for the Google Fonts; system fallbacks are used otherwise.

## Files

- `index.html` — the page (markup, SEO meta tags, JSON-LD structured data, sign-in dialog, contact form)
- `styles.css` — all styling and design tokens (site, sign-in dialog, staff inbox)
- `script.js` — shared UI: mobile navigation toggle (loaded by `index.html` and `404.html`)
- `app.js` — home-page behaviour: header account UI, sign-in dialog, Supabase contact form
- `config.js` — runtime configuration (Supabase URL/key, Google sign-in flag); empty by default
- `vendor/supabase.js` — vendored, pinned minified UMD build of `@supabase/supabase-js` v2.120.1 (MIT)
- `admin.html` — staff inbox page (`noindex`), sign-in + admin dashboard
- `admin.js` — staff inbox behaviour (admin check, message/customer lists, delete)
- `favicon.svg` — browser tab icon
- `404.html` — "page not found" page
- `robots.txt`, `sitemap.xml` — crawl rules
- `supabase/schema.sql` — database schema, row-level security policies, and triggers
- `SETUP.md` — step-by-step Supabase + Google sign-in setup guide
- `README.md` — this file

## Contact form

The contact form validates the fields and shows a thank-you message. **When Supabase is configured in `config.js`, the message is stored in the `messages` table** (signed-in visitors' notes are linked to their account). **When `config.js` is left empty, it falls back to the original front-end demo**: the thank-you message appears but nothing is stored. A hidden honeypot field filters out simple bots either way.

## Sign-in & staff inbox

- Customers can sign in with email/password (and Google OAuth when enabled in `config.js`) via the **Sign in** button in the header.
- Staff can read and delete messages at **`/admin.html`** (e.g. `https://willowandleaf.dpdns.org/admin.html`). Access is limited to email addresses listed in the `admins` table.

Setup steps — creating the Supabase project, filling in `config.js`, running the schema, and enabling Google — are in **`SETUP.md`**.

## Deploy

The site is served via **GitHub Pages** from the `main` branch, root folder (repository → Settings → Pages). It is live at **https://willowandleaf.dpdns.org/** — the custom domain is configured with the repo's `CNAME` file plus the **Custom domain** field in the GitHub Pages settings. GitHub Pages issues the site's HTTPS certificate automatically; HTTPS is enabled on the domain once that certificate has been issued.
