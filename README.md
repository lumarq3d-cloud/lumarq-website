# LUMARQ — Light, shaped into art.

Website, interactive 3D showroom and private management dashboard for LUMARQ contemporary lighting.

- **Public site**: homepage built from editable sections, collections, filterable listings, product pages with gallery, real-time 3D viewer with material-level colour and finish changes, WhatsApp enquiries, journal, inspiration rooms, search, saved lamps, compare, spec-sheet PDFs, SEO.
- **Dashboard** (`/admin`): products, categories, Colour Studio, finishes, 3D Studio (STL → GLB conversion), media library, homepage studio with draft/preview/publish, pages, journal, inspiration, enquiries, WhatsApp contacts, brand/SEO/navigation settings, Google Drive backups, security, activity log.
- **No checkout** in this version; enquiries go to WhatsApp (number managed in the dashboard).

Guides: [Deployment](docs/DEPLOYMENT.md) · [Domain](docs/DOMAIN.md) · [Owner's manual](docs/OWNER_MANUAL.md) · [Architecture & decisions](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md)

## Stack

Next.js 16 (App Router, TypeScript) · React 19 · Tailwind CSS 4 · Three.js + React Three Fiber + Drei · CSS transitions + React View Transitions (no animation library) · Supabase (Postgres, Auth, Storage) · Zod · Sharp · pdf-lib · Vercel.

## Run locally

Requirements: Node.js 20+, Docker (for the local Supabase stack), Google Chrome (only for the demo renderer and tests).

```bash
npm install
npx supabase start            # local Postgres + Auth + Storage
cp .env.example .env.local    # then paste the local URL and keys printed by `supabase start`
npx supabase db reset         # applies supabase/migrations
npm run seed:demo             # optional: labelled demo lamps, renders, articles
npm run admin:create -- Lumarq.3d@gmail.com   # prints a one-time set-password link
npm run dev                   # http://localhost:3000  and  /admin
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop / build / serve |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run seed:demo` | Creates demonstration content (re-runnable; replaces previous demo content) |
| `npm run admin:create -- email` | Grants dashboard access and prints a one-time password link |
| `node --env-file=.env.local scripts/test/e2e.mjs` | 31-step browser test of the owner + customer workflow |
| `node scripts/test/drive.mjs serve` + `run` | Google Drive backup test against a local fake Google API |

## Project layout

```
src/app/(site)/          public pages (/, /collections, /products/[slug], /journal, /inspiration, /search, /saved, /compare, /[page])
src/app/admin/           login, password reset, dashboard modules, previews, exports
src/app/api/             enquiries, product lookups, Drive OAuth, backup cron
src/components/site/     public UI (header, cards, filters, product experience, gallery)
src/components/three/    3D viewer
src/components/admin/    dashboard UI kit (forms, record manager, uploads, toasts)
src/lib/                 data access, auth, security, media processing, STL→GLB, Drive, WhatsApp
supabase/migrations/     schema, row-level security & storage policies, initial content
scripts/                 demo seed + renderer, admin bootstrap, tests
docs/                    deployment, domain, owner manual, architecture, testing
```

## Security summary

Supabase Auth for passwords · server-side admin check on every dashboard page and action · row-level security on every table · private bucket for original STL/documents · file signature and size validation · Markdown sanitised before display · rate limits on login, password reset and enquiries · encrypted Google token · security headers · secrets only in environment variables (`.env.example` holds placeholders).
