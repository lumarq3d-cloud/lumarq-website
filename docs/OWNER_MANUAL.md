# LUMARQ dashboard — owner's manual

Sign in at **your-website/admin** with Lumarq.3d@gmail.com. Everything below is done from the dashboard; no code is needed. Every change is recorded in **Activity Logs**.

---

## Add a new lamp (the usual routine)

1. **Products → + Add product**, type the name, press **Create draft**. Drafts are invisible to customers.
2. **Details** tab: choose the category and subcategory, write a short description (1–2 sentences) and, if you like, a longer one. Enter the dimensions and choose mm, cm or inches. Press **Save details**.
3. **Photos & video** tab: drag in 10–20 photographs (JPG, PNG, WebP). They are resized and converted automatically; your originals are kept privately.
   - Drag photos (or use ← →) to set the order. **Make main** chooses the cover photo.
   - Write a short **alt text** (what the photo shows) — this helps Google and blind visitors.
   - Optionally tag a photo with a colour: when a customer picks that colour, those photos come first.
   - Press **Save order & details**.
4. **3D model** tab: drag in the **STL** file from your slicer/CAD. LUMARQ keeps the STL private and creates a lightweight 3D model customers can rotate. Check the preview on the right; try the colour dots.
   - If the lamp appears lying on its side, choose "Y axis" under *Which way is up* and press **Re-convert**.
   - Viewer settings let you change lighting, background, start angle and zoom limits. Press **Save 3D settings**.
- **Light on/off and Room view are automatic for every lamp with a 3D model.** The room follows the category: Pendant Lighting hangs in the dining room, Table Lighting stands on a table, Floor Lighting stands in the living room. A hanging lamp without a cable gets the black LUMARQ cable, ceiling cup and bulb. To choose yourself, use **Light and Room view** in Viewer settings.
- Before you upload: the lamp must be the right way up, in one piece (not laid out as separate print parts), and the **height, width or diameter** must be filled in under Details.
5. **Colours & finishes** tab: tick exactly the colours and finishes this lamp is offered in, choose the default, press **Save**. A lamp never gets colours you didn't tick.
6. **Options & sizes**: add sizes (e.g. "Ø 400 mm"), cable lengths, materials or installation options. Press **Save options**.
7. **Specifications**: press **Add standard fields** for wattage, bulb type, IP rating, etc. Leave anything unknown empty — empty fields are hidden from customers.
8. **Documents**: add PDFs (installation guides). Tick "Customers can download it" to make one public; otherwise it stays private.
9. Press **Preview** to see the page as customers will, then **Publish**.

To take a lamp offline, open it and press **Unpublish**. **Delete** removes it with all its photos and files.

## Colours (Colour Studio)

**Product Colours → + Add colour**: name (e.g. Emerald Green) and HEX value (e.g. #247653) — use the colour picker or paste a value. Optionally give it a default finish. Disable a colour to hide it everywhere without deleting it. Drag rows to change the order customers see.

**Finishes** controls how surfaces reflect light in 3D: *roughness* 0 = mirror, 1 = fully matte; *metalness* 1 = metal.

> 3D colours are a close visual guide; phone and computer screens vary. Real photographs remain the reference.

## WhatsApp numbers

**WhatsApp Contacts**: edit the number, add more numbers (e.g. one for international enquiries), choose the **primary**, or switch numbers **Active/Inactive**. Use **Test link** to check a number opens in WhatsApp.

- Product "Enquire on WhatsApp" buttons use a number marked *Product enquiries*, otherwise the primary one.
- If every number is inactive, WhatsApp buttons disappear from the website.
- Customers always see and send the message themselves; nothing is sent automatically.

## Homepage

**Homepage Studio** lists the ten sections.

- **Show / Hide** and **↑ ↓** take effect immediately.
- **Edit** changes text, images and buttons. Edits are saved as a *draft*. Press **Preview drafts**, then **Publish**.
- Leave "Products" or "Categories" lists empty to use the ones you marked *Signature* or *Feature on homepage*.
- **Add a section** at the bottom adds a free text block (or another section type).

## Categories

**Categories → + Add category**. Give a parent to make it a subcategory (e.g. *Modern Pendant Lamps* under *Pendant Lighting*). Add an image and description; tick *Feature on the homepage* for the homepage grid. A category with subcategories can't be deleted until those are moved or deleted.

## Pages: About, Contact, FAQ, Privacy, Terms

**Website Pages → Edit**. Write in the editor (use the toolbar for headings, bold, lists, links, photos). Changes stay as a draft until you press **Publish** in the list. **Preview** shows the draft.

## Journal

**Journal → + Add article**: heading, cover image, the article (with photos), related lamps. Set **Status** to *Published* to put it live. Reading time is calculated automatically.

## Inspiration rooms

**Inspiration**: curated rooms such as *Modern Living* — a cover image plus a list of lamps.

## Media Library

All uploaded images and videos. **Copy link** lets you reuse an image anywhere (for example a homepage video link).

## Customer enquiries

Messages sent through the Contact form appear in **Customer Enquiries** (a badge in the menu shows new ones). Open one to read it, set its status, keep private notes, or press **Reply on WhatsApp**.

## Brand, menus and SEO

- **Brand Settings**: name, tagline, logo, website colours, social links, footer text, Contact page text.
- **Navigation**: header and footer links.
- **SEO Settings**: default Google title/description, sharing image, Google Analytics ID, Search Console code. Every product, category, article and page also has its own SEO fields.

## Backups

**Google Drive Backups**: press **Back up now** or turn on daily/weekly backups. Files go to a *LUMARQ* folder in your Drive (database, catalogue, photos, original STL, 3D models). You can also download a database backup or the catalogue (CSV) directly.

## Security

- **Admin Security**: change your password, or sign out on every device if you lose a phone.
- After 5 wrong passwords the login pauses for 15 minutes.
- Forgot your password? Use **Forgot password?** on the sign-in page.
- Never share your password or the Supabase "service_role" key.

## Before launch

Overview → **Remove demo content**, then replace every "Placeholder" text.
