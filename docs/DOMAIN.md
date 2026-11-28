# Domain name

## Availability (checked 27 November 2026)

| Domain | Status |
| --- | --- |
| lumarq.com | **Taken** — registered since October 2017 (Network Solutions), renewed to October 2027 |
| lumarq3d.com | No registry record found — appears available |
| lumarqstudio.com | No registry record found — appears available |
| lumarq.in | Not checked automatically — search at an Indian registrar |

Availability changes daily; confirm at the registrar before paying. Other ideas: `lumarq.design`, `lumarq.studio`, `lumarqlighting.com`, `lumarq.co.in`. If you want lumarq.com specifically, a broker service can contact the current owner, but price and success are not guaranteed.

You do **not** need a domain to test: the site works on its free `*.vercel.app` address.

## Buying

Any reputable registrar works (Cloudflare Registrar, Namecheap, GoDaddy India, Hostinger, or Vercel itself under **Domains**). Turn on WHOIS privacy and auto-renew. Expect roughly US$10–15 a year for a .com (approximate; check the current price). Vercel Pro includes one free first-year domain on eligible extensions.

## Connecting it to Vercel

1. Vercel → your project → **Settings → Domains → Add** → type the domain (e.g. `lumarq3d.com`) and also `www.lumarq3d.com`.
2. Vercel shows the exact DNS records to create. Add them at your registrar's DNS settings (usually an **A** record for the bare domain and a **CNAME** for `www`), or switch the domain's nameservers to Vercel.
3. Wait for the green "Valid configuration" tick (minutes to a few hours). HTTPS certificates are automatic.
4. Choose which version is primary (bare or www); Vercel redirects the other.

## After connecting — update these four places

1. Vercel env var `NEXT_PUBLIC_SITE_URL` → `https://lumarq3d.com`, then **Redeploy**.
2. Supabase **Authentication → URL Configuration**: Site URL and the two redirect URLs with the new domain.
3. Google Cloud OAuth client: add `https://lumarq3d.com/api/admin/drive/callback` as a redirect URI (then reconnect Drive in the dashboard).
4. Google Search Console: add the new property and submit `https://lumarq3d.com/sitemap.xml`.
