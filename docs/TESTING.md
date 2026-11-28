# Testing record

Tested on 27 November 2026 against a production build (`next build && next start`) and a full local Supabase stack (Postgres 17, Supabase Auth, Supabase Storage) — the same services used in production.

## Static checks

- `tsc --noEmit`: no errors
- `eslint`: no errors
- `next build`: succeeds

## STL → GLB converter

Six procedurally generated STL lamps (416–24,640 triangles) converted and re-loaded with Three's GLTFLoader; output 12–434 KB GLB, sizes preserved (e.g. 400 × 400 × 797 mm). Empty files, non-STL files and truncated binaries are rejected with a clear message.

## End-to-end workflow (scripts/test/e2e.mjs) — 31/31 passed

Real headless Chrome, real database and storage, no mocks. Includes the brief's 16-step workflow (numbered).

- ✓ Security: dashboard redirects signed-out visitors to login
- ✓ Security: anonymous database access is limited by row-level security — drafts, enquiries, tokens, private files and writes are blocked
- ✓ Owner sets password through one-time link (bootstrap) — link used once, password chosen by owner
- ✓ 1. Administrator logs out and logs in — wrong password rejected; correct one accepted
- ✓ Login rate limiting locks an account after 5 failures — 6th attempt refused
- ✓ Password recovery form responds without revealing accounts
- ✓ 6. Administrator creates five colours in Colour Studio — 5 colours visible in the library
- ✓ 2. Administrator creates a new pendant lamp — id 7e08c36a-fdcf-4a5d-9ac2-5a9eae3a7ff9
- ✓ 8. Administrator enters product dimensions — /e2e-pendant-mwz7rc9o: H 780, Ø 440 mm
- ✓ 3. Administrator uploads 10 photographs — 10 stored as optimised WebP, first is main
- ✓ Image ordering: move photo 2 to first and save — order persisted
- ✓ 4–5. Administrator uploads an STL; system converts it to GLB — 416 triangles, 12 KB GLB; original STL not public
- ✓ Invalid STL is rejected with a clear message — error shown, nothing published
- ✓ 7. Administrator assigns the five colours (and finishes) to the product — only these 5 colours are linked to the product
- ✓ Sizes added as product options
- ✓ Draft product is not visible to customers
- ✓ 9. Administrator publishes the product
- ✓ 10–11. Customer opens the website and explores the pendant — found via Pendant Lighting listing
- ✓ Collection filter by colour finds the product
- ✓ 12–13. Customer opens the 3D viewer and changes the colour (material-level) — 6.7% of viewer pixels recoloured, mostly rose
- ✓ 14. Customer selects a size
- ✓ 15–16. WhatsApp enquiry opens with product details and current number — wa.me/919428698786 with product, link, colour, size, finish, quantity
- ✓ Owner changes the WhatsApp number; site uses the new number — changed and restored without code
- ✓ All WhatsApp numbers disabled → buttons hidden
- ✓ Customer sends the enquiry form; it appears in the admin inbox
- ✓ Product sharing, compare, save and spec sheet — spec sheet 84 KB
- ✓ Homepage Studio: edit hero heading as draft, preview, publish
- ✓ Journal: publish an article
- ✓ Category creation
- ✓ Mobile: menu opens and closes, no horizontal overflow
- ✓ Product deletion removes database rows and files

The colour-change step compares screenshots of the WebGL canvas before and after choosing a colour: the lamp's pixels change to the new hue, proving the material itself is recoloured (not an overlay).

## Google Drive backups (scripts/test/drive.mjs)

Run against a local fake of Google's OAuth and Drive v3 endpoints (real Google credentials were not available in the build environment):

- OAuth connect with state check; refresh token stored encrypted (AES-256-GCM)
- First backup: full LUMARQ folder tree, database export (JSON), catalogue (CSV + JSON), website content, product records per category, original STL files, GLB models, product photographs
- Second backup: unchanged media skipped (incremental)
- Cron endpoint refuses requests without the secret (401)
- Direct database/catalogue downloads work for admins and redirect signed-out visitors
- Disconnect

**Still to verify with the real account:** connecting Lumarq.3d@gmail.com through Google's consent screen once the OAuth client exists (DEPLOYMENT §6).

## Not verifiable here

- Password-reset **email delivery** (depends on the SMTP you configure; the reset flow itself and one-time links are tested).
- Behaviour on physical phones (tested with a 390 × 844 mobile viewport and touch emulation).
- Lighthouse/Core Web Vitals on Vercel's network.
