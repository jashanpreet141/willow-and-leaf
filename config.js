/* ==========================================================================
 * Willow & Leaf Tea House — runtime configuration
 *
 * Fill this in AFTER the Supabase project exists (full steps in SETUP.md).
 * Until both values are empty strings, the site runs in "demo" mode: the
 * contact form shows its thank-you message but stores nothing, and the
 * sign-in UI stays hidden.
 *
 * supabaseKey is the "publishable" (anon) key. It is designed to be public —
 * every table is protected by Row Level Security (see supabase/schema.sql),
 * so exposing the key does not expose customer data.
 * ========================================================================== */
window.WILLOW_CONFIG = {
  supabaseUrl: "", // e.g. "https://abcdefgh.supabase.co"
  supabaseKey: "", // publishable/anon key, e.g. "sb_publishable_..."
  googleAuth: false // set true once Google is enabled in Supabase Auth > Providers
};
