# Deploying LUMARQ

This takes about an hour the first time. You need: a GitHub account, a Vercel account, a Supabase account and (for backups) a Google Cloud project. **Nothing here costs money until you choose a paid plan.**

| Service | What it does for LUMARQ | Testing | Running the business site |
| --- | --- | --- | --- |
| Supabase | Database, admin login, photo/3D file storage | Free plan | Pro plan (US$25/month) — free projects pause after a week without visits, Pro includes daily backups |
| Vercel | Hosts the website | Hobby (free) | Pro (US$20/month) — Vercel's Hobby plan is for non-commercial use only |
| Google Drive | Backup copies | Free 15 GB | Same |

---

## 1. Put the code on GitHub

1. Create a **private** repository, e.g. `lumarq-website`.
2. Upload this folder (or `git push`). `.env.local` is ignored by Git — keep it that way.

## 2. Create the Supabase project

1. supabase.com → **New project**. Name `lumarq`, region **Mumbai (ap-south-1)** (closest to Rajkot), set a strong database password and store it in a password manager.
2. Open **Project Settings → API** and note the Project URL, the `anon` key and the `service_role` key.

### Apply the database

On a computer with Node.js 20+:

```bash
npm install
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

This runs the three migrations in `supabase/migrations/`: tables, row-level security, storage buckets and the initial editable content (colours, finishes, categories, WhatsApp number +91 94286 98786, homepage sections, page placeholders).

### Authentication settings (important)

In **Authentication**:

1. **Sign In / Providers → Email**: turn **off** "Allow new users to sign up". (Only accounts you create can sign in; the dashboard also checks the admin list.)
2. **URL Configuration**: Site URL = your website address (e.g. `https://lumarq.vercel.app`). Add Redirect URLs:
   `https://YOUR-SITE/admin/auth/callback` and `https://YOUR-SITE/admin/auth/confirm`
3. **Emails → Templates → Reset password**: replace the link with
   `{{ .SiteURL }}/admin/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
   so reset links work on any device.
4. **Emails → SMTP**: Supabase's built-in email is only for testing and is heavily limited. For reliable password-reset emails, add an SMTP provider (for example a Gmail app password for Lumarq.3d@gmail.com, or a transactional email service).

### Storage size limit

Supabase's free plan caps uploads at 50 MB per file. LUMARQ allows STL files up to 100 MB; on Pro, raise **Storage → Settings → Upload file size limit** to 100 MB.

## 3. Deploy on Vercel

1. vercel.com → **Add New → Project** → import the GitHub repository. Framework: Next.js (detected).
2. Add the environment variables from `.env.example` (Production and Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` = the Vercel address shown after the first deploy (redeploy after setting it)
   - `IP_HASH_SALT`, `CRON_SECRET`: long random strings (`openssl rand -hex 32`)
   - Google values in step 6 (optional)
3. **Deploy.** You get a temporary address such as `https://lumarq.vercel.app` — test everything there before buying a domain.

`vercel.json` schedules `/api/cron/backup` once a day (02:00 IST). It does nothing unless you turn on automatic backups in the dashboard.

## 4. Create the owner account (secure bootstrap)

No password is ever created by the code. From your computer, with the production values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=... \
NEXT_PUBLIC_SITE_URL=https://lumarq.vercel.app \
npx tsx scripts/create-admin.mts Lumarq.3d@gmail.com
```

It creates the login (without a password), grants dashboard access and prints a **one-time link**. Open it within an hour and choose a password of at least 12 characters. Then sign in at `/admin`.

(Alternative: in Supabase **Authentication → Users → Add user**, then in the SQL editor run `select public.grant_admin('lumarq.3d@gmail.com');`.)

## 5. Optional: demonstration content

`npm run seed:demo` (with `.env.local` pointing at the project) adds six clearly-labelled demo lamps, rendered photographs, articles and room collections so you can review the design. It needs Google Chrome installed. Remove everything later from **Dashboard → Overview → Remove demo content**.

## 6. Google Drive backups

1. console.cloud.google.com → create project `lumarq-backups`.
2. **APIs & Services → Library** → enable **Google Drive API**.
3. **OAuth consent screen**: External; app name LUMARQ; support email Lumarq.3d@gmail.com; scope `.../auth/drive.file`; add Lumarq.3d@gmail.com as a test user (or publish the app — `drive.file` is a non-sensitive scope).
4. **Credentials → Create credentials → OAuth client ID → Web application**. Authorised redirect URI: `https://YOUR-SITE/api/admin/drive/callback`.
5. In Vercel set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`). Redeploy.
6. Dashboard → **Google Drive Backups → Connect Google Drive**, sign in on Google's page, then **Back up now**.

The app only receives the `drive.file` permission (it sees only files it creates). The refresh token is encrypted (AES-256-GCM) before it is stored. Disconnect any time from the dashboard or at myaccount.google.com/permissions.

## 7. After launch checklist

- [ ] Remove demo content
- [ ] Replace placeholder text: About, FAQ, Privacy, Terms, homepage philosophy and brand story
- [ ] Upload the real logo (Brand Settings)
- [ ] Have the Privacy and Terms pages reviewed
- [ ] Add Google Analytics ID and Search Console code (SEO Settings) and submit `/sitemap.xml`
- [ ] Connect Google Drive and turn on weekly or daily backups
- [ ] Upgrade Vercel and Supabase to paid plans before taking real enquiries

## Updating the code later

Push to GitHub → Vercel redeploys automatically. New database migrations go in `supabase/migrations/` and are applied with `npx supabase db push`.
