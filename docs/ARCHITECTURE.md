# Architecture and technical decisions

```
Browser ──► Vercel (Next.js 16)
              ├─ public pages: server-rendered, cached 60 s, refreshed instantly after dashboard edits
              ├─ /admin: server-rendered per request, admin check on every page + action
              └─ /api: enquiries (validated, rate-limited), Drive OAuth, backup cron
            Supabase
              ├─ Postgres (row-level security on every table)
              ├─ Auth (email + password, no public sign-up)
              └─ Storage: public-media (optimised photos, GLB, public PDFs) · private-originals (STL, originals, private PDFs)
            Google Drive (backup copy only, drive.file scope)
```

## Data access

- **Visitors** read through a cookie-free Supabase client using the anon key. Row-level security limits them to published/enabled rows; the fetches are cached with the `content` tag.
- **Dashboard** pages and server actions use the signed-in admin's session, so the database itself re-checks `is_admin()` on every write.
- **Service key** (bypasses RLS) is used only server-side for: enquiry inserts, rate-limit and login-attempt tables, Drive tokens/backups, the admin list on the Security page, and demo removal — each behind an explicit admin check or the cron secret.
- Every dashboard mutation calls `updateTag('content')` + `revalidatePath('/')`, so changes are visible immediately.

## Catalogue filtering

A lighting catalogue is small (hundreds of products), so the whole published catalogue is loaded once (cached) and filtered in memory. This makes every combination of filters (colour × finish × size × dimension buckets × availability …) instant and lets facet counts reflect the other active filters. If the catalogue ever passes ~2,000 products, move `applyFilters` into a Postgres function.

## 3D pipeline

- STL files are uploaded **directly from the browser to private storage** (avoids Vercel's 4.5 MB request limit), then a server action converts them.
- `src/lib/three/stl-to-glb.ts`: validates (binary/ASCII structure, ≤100 MB, ≤2M triangles, finite coordinates, non-zero size), parses with Three's STLLoader, computes crease-angle normals (smooth curves, sharp rims), welds vertices, and writes a glTF 2.0 GLB with one material named `lumarq_body`. Vertex coordinates are copied unchanged; mm→m and Z-up→Y-up are node transforms.
- The viewer clones each recolourable material into a `MeshPhysicalMaterial` and sets colour, roughness, metalness and clearcoat from the selected colour/finish. Lighting is procedural (no external HDR downloads). The 3D bundle loads only when the customer opens the 3D tab; a photo fallback is shown when WebGL is unavailable.
- GLB is also the format AR viewers use, so room placement can be added later without re-uploading. No AR button is shown until it works.

## Decisions that differ from the brief

| Brief | Built | Why |
| --- | --- | --- |
| Framer Motion + GSAP | CSS transitions, IntersectionObserver reveals, React `<ViewTransition>` | Every planned effect is achievable without ~60–80 KB of animation libraries; respects reduced motion natively. Motion can be added later if a specific effect needs it. |
| Inter for technical text | Manrope with tabular figures | One fewer font download; Manrope covers technical tables well. |
| Secondary text #77736B | #65615A | #77736B fails WCAG AA for small text (4.15:1 on ivory, 3.76:1 on linen). |
| Google Drive "storage" | Supabase Storage for the live site; Drive for backups | As the brief specified; Drive links are never used by the website. |
| Rich-text editor | Markdown editor with toolbar, preview and photo upload | Safe (sanitised), portable, no heavy editor dependency. |
| Live preview | Draft + Preview + Publish for homepage, pages, products (drafts) and articles | Same outcome without real-time collaboration infrastructure. |

## Known limits

- Supabase's built-in email is for testing only — configure SMTP for password-reset emails (DEPLOYMENT §2).
- GLTF with separate texture files is not accepted; export a single `.glb`.
- Videos are stored as uploaded (no transcoding); keep them short (≤50 MB, MP4/H.264).
- Product spec-sheet PDFs use standard PDF fonts (Latin script).
- Wishlist/compare/recently-viewed live in the visitor's browser (no customer accounts by design).
