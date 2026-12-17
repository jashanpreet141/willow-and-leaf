# Willow & Leaf Tea House — Setup Guide

This guide connects the live site (**https://willowandleaf.dpdns.org/**) to
**Supabase** (free, open-source Postgres + Auth) so that:

- the **"Send us a note"** contact form saves every message in a real database,
- customers can **create an account / sign in** (email + password, and optionally Google),
- the owner can read and delete messages and see signed-up customers at
  **https://willowandleaf.dpdns.org/admin.html**.

Everything below uses free plans. No credit card is required.

> **Already done for you:** site code, Supabase schema, custom domain and DNS.
> Everything with a checkbox below is done by the shop owner (or whoever has the
> Google / Supabase accounts).

---

## Step 1 — Create the free Supabase project

- [ ] Go to **https://supabase.com** → **Start your project** → sign in (GitHub or email).
- [ ] Create a new **Organization** if asked (name: `Willow & Leaf`, free plan).
- [ ] **New project**:
  - Name: `willow-and-leaf`
  - Database password: generate a strong one and **save it in a password manager** (you will not need it for this site's day-to-day use).
  - Region: choose the one closest to Oregon / the US West Coast (e.g. `West US (North California)`).
- [ ] Wait 1–2 minutes until the project is ready.

**Free plan limits (2026):** 2 projects, 500 MB database, 50,000 monthly active users, 5 GB egress.
A free project **pauses after about 1 week with no activity** — open the Supabase
dashboard and click **Restore project** to wake it up. (Customers visiting the site
keep it awake.)

---

## Step 2 — Create the tables and security rules

- [ ] In the Supabase dashboard, open **SQL Editor** → **New query**.
- [ ] Open the file [`supabase/schema.sql`](supabase/schema.sql) from this repository, copy **all** of it, and paste it into the editor.
- [ ] **Before running**, replace the placeholder `OWNER_EMAIL_HERE` with the admin email
      **the shop's business Gmail address** — the admin email you'll sign in with (it appears in the `insert into public.admins` line; the comment lines can stay as they are).
- [ ] Click **Run**. It should finish without errors.
- [ ] Check **Table Editor**: you should see `admins` (1 row with your email), `messages` (empty) and `customers` (empty).

What this sets up: the three tables, **Row Level Security** so the public can only
*add* a message (nobody anonymous can read them), admins-only read/delete, an
`is_admin()` helper, and triggers that automatically add every new account to
`customers` and keep `last_sign_in_at` up to date.

---

## Step 3 — Auth settings (email + password)

- [ ] Go to **Authentication → Sign In / Providers → Email**.
  - **Enable email provider**: ON
  - **Confirm email**: **OFF** ← important. With Supabase's free built-in email
    service, confirmations are limited to ~2 emails/hour and sign-in would fail until
    the email is confirmed. Turning this off lets customers sign in immediately.
    (Password resets still send an email; if you need many of those, later you can
    attach your own SMTP under **Authentication → Emails → SMTP Settings**.)
- [ ] Go to **Authentication → URL Configuration**:
  - **Site URL**: `https://willowandleaf.dpdns.org/`
  - **Redirect URLs** — add these two (click **Add URL** for each):
    - `https://willowandleaf.dpdns.org/`
    - `https://willowandleaf.dpdns.org/admin.html`
- [ ] Click **Save**.

---

## Step 4 — Copy the project URL and publishable key into `config.js`

- [ ] In the Supabase dashboard, go to **Project Settings → API** (also labelled **Data API**).
  - Copy the **Project URL** — looks like `https://abcdefghijklmnop.supabase.co`.
  - Copy the **Publishable key** (the `sb_publishable_...` key; the older name is "anon" key).
  - ⚠️ **Never** use the `service_role` / `sb_secret_...` key here — that one bypasses all security and must stay private.
- [ ] Edit `config.js` in this repository (on GitHub: open `config.js` → pencil icon → edit → **Commit changes** to `main`; or edit locally and push):

```js
window.WILLOW_CONFIG = {
  supabaseUrl: "https://YOUR-PROJECT-REF.supabase.co",
  supabaseKey: "sb_publishable_YOUR_KEY_HERE",
  googleAuth: false // change to true only after Step 7
};
```

- [ ] Wait about 1 minute for GitHub Pages to rebuild, then open the live site and reload.

> Is the publishable key safe to make public? **Yes.** It only identifies the
> project; every table is protected by Row Level Security. The secret key is the one
> that must never be published. When `config.js` is left empty the site stays in
> "demo mode": the form shows the thank-you message but nothing is saved.

---

## Step 5 — Create the owner account and test the inbox

- [ ] Open **https://willowandleaf.dpdns.org/admin.html**.
- [ ] Click **Create account** (or the "create one" link), enter:
  - your name,
  - the **same email you put in `admins`** (your business Gmail address),
  - a password of at least 6 characters,
  - then submit. You should land on the **Staff Inbox** dashboard.
- [ ] Open the live site, send a test message with the contact form.
- [ ] Reload the inbox — the message should appear at the top. You can open it, reply by email, or delete it.
- [ ] Optional: on the site header, **Sign in → Create account** with a different
      email; you should see *"Hi, …"* in the header, the message you send should be
      linked to the account, and that account should appear under **Customers** in the inbox.
- [ ] A non-admin account that opens `/admin.html` should see "Access denied".

**Adding another admin later:** SQL Editor →

```sql
insert into public.admins (email) values ('someone@example.com') on conflict do nothing;
```

**Removing an admin:** `delete from public.admins where lower(email) = lower('someone@example.com');`

---

## Step 6 (optional) — Google sign-in

Only needed if you want the **Continue with Google** button. It is free.

- [ ] Go to **https://console.cloud.google.com** and create a project (e.g. `Willow & Leaf Website`).
- [ ] **APIs & Services → OAuth consent screen** (Google Auth Platform → Branding/Audience):
  - User type: **External**, App name: `Willow & Leaf Tea House`, support email: your email, developer contact: your email.
  - Add scopes: `email`, `profile`, `openid` (the defaults are fine).
  - **Audience / Publishing status**: while in *Testing*, only listed test users can sign in.
    When you are ready for all customers, click **Publish app** (the scopes used here do
    not require Google verification).
- [ ] **APIs & Services → Credentials → Create credentials → OAuth client ID**:
  - Application type: **Web application**
  - Name: `Willow & Leaf site`
  - **Authorized JavaScript origins**: `https://willowandleaf.dpdns.org`
  - **Authorized redirect URIs**: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
    (find the exact URL in Supabase under **Authentication → Providers → Google**)
  - Click **Create** and copy the **Client ID** and **Client secret**.
- [ ] In Supabase: **Authentication → Sign In / Providers → Google** → enable it, paste
      Client ID + Client secret, click **Save**.
- [ ] In `config.js`, set `googleAuth: true` and commit. The **Continue with Google**
      button appears after the next Pages build.
- [ ] Test: Sign out, click **Continue with Google**, choose an account → you should
      return to the site signed in.

---

## Step 7 — Confirm the contact form and security are working

- [ ] Signed out: send a message → appears in `/admin.html`.
- [ ] Signed in: send a message → appears in `/admin.html` and is linked to that customer.
- [ ] Open **https://willowandleaf.dpdns.org/** → **View source / Developer tools**: no red errors in the Console.
- [ ] Try to view the messages table from the browser as a guest — in the DevTools
      Console run:
      `await window.supabase.createClient(WILLOW_CONFIG.supabaseUrl, WILLOW_CONFIG.supabaseKey).from('messages').select('*')`
      It must return **no rows** (permission denied / empty array), never other people's messages.
      (Run it signed out. If you ran it while signed in as admin it will work — that's expected.)

---

## Optional hardening / anti-spam

- Spam on the public contact form: Supabase → **Authentication → Attack Protection** → enable
  **CAPTCHA** (hCaptcha or Cloudflare Turnstile, both free). Requires a small code change to the form, so ask before enabling.
- Each message is limited to 4000 characters, name 120, phone 40, email 254 by the database itself.
- **Never commit** to the repository: the Supabase secret/service key, the database password, the deSEC DNS token, or `*.zone` exports (already excluded by `.gitignore`).
- If the publishable key is ever abused, you can rotate it in Supabase **Project Settings → API keys** and paste the new one into `config.js`.

---

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Form shows the thank-you message instantly but no message arrives in the inbox | `config.js` still empty / wrong key / typo in URL. Check the browser Console for errors. |
| Sign in says "Email not confirmed" | **Confirm email** is still ON. Step 3. |
| Sign up fails with "Email rate limit exceeded" | Confirm email is ON and using the built-in SMTP (2/hour). Turn it off (Step 3) or attach your own SMTP. |
| Admin page says "Access denied" after signing in | The account's email differs from the `admins` row. Run `select * from public.admins;` and fix with SQL (`lower(email)` matching). |
| Admin page says "Connect Supabase first" | `config.js` is not filled in or the page is cached; hard-reload (Ctrl+F5). |
| Google button missing | `googleAuth` is `false`, or `config.js` not filled. Button shows only when both are set. |
| "Continue with Google" returns an error about redirect URI | The `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback` URL must be listed in Google Cloud → Credentials → your OAuth client → Authorized redirect URIs, and the site URL(s) must be in Supabase → Authentication → URL Configuration. |
| Google sign-in says "Access blocked: app has not completed verification" / "only test users" | In Google Cloud, either add the account under **Audience → Test users**, or publish the app (Step 6). |
| Nothing works after a quiet week | Free Supabase projects pause after ~1 week of inactivity. Supabase dashboard → **Restore project**. |
| GitHub Pages shows a certificate warning | Wait a few minutes; GitHub finishes issuing the HTTPS certificate automatically. Do not enable "Enforce HTTPS" until the certificate is ready. |

---

## Where things live (for reference)

| What | Where |
|---|---|
| Live site | https://willowandleaf.dpdns.org/ |
| Staff inbox | https://willowandleaf.dpdns.org/admin.html |
| Source code | https://github.com/jashanpreet141/willow-and-leaf (public repo; GitHub Pages from `main`, root folder) |
| Old address | https://jashanpreet141.github.io/willow-and-leaf/ → redirects to the custom domain |
| Database | Supabase project (dashboard → Table Editor: `messages`, `customers`, `admins`) |
| Schema script | `supabase/schema.sql` |
| Runtime config | `config.js` |
| Domain | `willowandleaf.dpdns.org` (free from DigitalPlat), DNS hosted free at deSEC (nameservers `ns1.desec.io`, `ns2.desec.org`) |

**DNS records set at deSEC** (do not change these unless you move hosting):

| Type | Name | Value |
|---|---|---|
| A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
| CNAME | `www` | `jashanpreet141.github.io` |

**Search engines:** verify the custom domain in Google Search Console
(`https://search.google.com/search-console` → add property → Domain or URL-prefix →
HTML tag), then submit `https://willowandleaf.dpdns.org/sitemap.xml`. The
`robots.txt` and `sitemap.xml` already point at the new domain.
