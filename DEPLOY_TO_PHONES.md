# Deploy FilmWorks FTL Ops to iPhone & Android (10-Minute Guide)

Everything inside this folder (`filmworks-mobile-app`) is a **production Next.js 15 PWA** pre-loaded with all **110 South Florida movie vendors** (Broward, Palm Beach, Miami-Dade), **Events**, **Daily Briefing Feed**, **Shared Executive Vendor Calendar**, **The Sundaze Gazette Desk**, and **One-Tap Share / Email Execs**.

---

## Step 1: Put This Folder on Your GitHub ($0)
Because Git/Node are not installed on this Windows PC yet, the fastest way is via **GitHub.com** (or GitHub Desktop):
1. Go to [github.com/new](https://github.com/new) and create a **Private** repository named `filmworks-ftl-ops`.
2. Click **uploading an existing file** (or drag-and-drop all files/folders inside `C:\Users\brian\.gemini\antigravity\scratch\filmworks-vendor-directory\filmworks-mobile-app` — excluding `node_modules` if any) and commit to `main`.

## Step 2: Deploy Free on Vercel ($0 to Start)
1. Go to [vercel.com](https://vercel.com), sign in with your **GitHub**, and click **Add New → Project**.
2. Select `filmworks-ftl-ops`.
3. Before clicking **Deploy**, expand **Environment Variables** and add these 2 variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://wwhhgynumommfzvcfxjl.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_8Wk8qt35g_DsA5IsER-8Vw_BTrIMC0-`
4. Click **Deploy** — within ~60 seconds, Vercel gives you a live HTTPS link (e.g., `https://filmworks-ftl-ops.vercel.app`).
5. Open that link on your iPhone/Android, enter `brian@rocksoup.tv` (or `rocksoupagency@gmail.com`), tap **Send 1-Click Login Link**, and you're in! (Works immediately via Email Magic Link — no Google Cloud OAuth setup needed!)

## Step 3: Turn On Invite-Only Login & Live Multi-Phone Sync ($0 on Supabase Free Tier)
Out of the box, the app launches in **Local Executive Mode** so you can test right away. To lock it down to ONLY the employees you invite and share meetings/events/notes live across all phones:
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and click **Run**.
   - Add any executive emails you want to invite inside `allowed_executives`.
3. In Supabase **Authentication → Providers**, enable **Google** (so your executives tap "Sign in with Google Workspace").
4. In Vercel **Settings → Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
5. Redeploy once on Vercel — your invite-only lock screen and shared executive sync are now live!

## Step 4: Turn On Automated 7:00 AM Daily Briefings (~$5–$15/mo)
1. Get a Gemini API key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. In Vercel **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY`
   - `CRON_SECRET` (any random password string)
3. `vercel.json` is already scheduled to run `/api/daily-briefing` every morning at **7:00 AM ET** and drop fresh Florida/Federal tax credit, South Florida shoot, and AI content-creation summaries into your Daily Feed.

## Step 5: Install on Your Executives' iPhones & Androids ($0 — No App Store!)
Send your Vercel URL only to the employees on your allowlist:
- **iPhone (Safari):** Open the link → tap the **Share** button (square with up arrow) → tap **Add to Home Screen** → **Add**.
- **Android (Chrome):** Open the link → tap the **⋮ menu** → tap **Install app** (or **Add to Home screen**).

It opens full-screen with the **FW FTL Ops** icon just like a native App Store app!
