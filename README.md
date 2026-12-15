# anaortiz.events

Static site for Ana Ortiz Events (day-of wedding and quinceañera coordination, DFW),
in English and Mexican Spanish.
Served by a Cloudflare Worker (static assets only) on the **djosito214** Cloudflare
account (`d14c810a16769ab0444144e184b8e0c7`).

## Layout

- `src/pages/*.html` – English pages (`/`, `/investment`, `/vendors`, `/contact`, 404)
- `src/pages/es/*.html` – Spanish (es-MX) twins (`/es`, `/es/precios`, `/es/proveedores`, `/es/contacto`)
- `src/blog/en/*.html`, `src/blog/es/*.html` – blog posts; `build.mjs` generates
  `/blog`, `/es/blog` and each post page. See `src/blog/FORMAT.md`.
- `src/partials/` – shared `<head>`, header, footer; `*.es.html` are the Spanish versions
- `public/` – CSS, JS, images, `_redirects`, `robots.txt` (copied as-is)
- `dist/` – build output (git-ignored)

Adding a preferred vendor: copy an `<article class="vendor">` block in
`src/pages/vendors.html` into the right service section (or add a new
`<section class="service">` and a matching jump link), and add it to the
ItemList JSON-LD at the bottom of that page.

## Two languages

Every page and post has a twin in the other language, linked through the `alt`
attribute in its `<!--@head ...-->` line (posts: `alt:` in the `<!--@post` header).
The build adds `hreflang` tags, the header language switch and sitemap
alternates from it, and **fails if a twin is missing**. Spanish copy is
Mexican Spanish and uses "tú" for one reader and "ustedes" for a couple or family.

Adding a blog post: write `src/blog/en/<slug>.html` and `src/blog/es/<slug>.html`
following `src/blog/FORMAT.md`, each pointing at the other with `alt:`.

## Commands

```bash
npm install
npm run dev      # build + local preview at http://localhost:8788
npm run deploy   # build + deploy to Cloudflare
```

## Contact form

`/contact` and `/es/contacto` post to `POST /api/inquiry` (worker.js), which emails
anaortizevents@gmail.com from `inquiries@anaortiz.events` with Reply-To set to
the visitor. It uses the `INQUIRY_EMAIL` send_email binding (Cloudflare Email
Routing on anaortiz.events; the Gmail destination is verified). Spam traps: a
hidden `company` field and a 3-second minimum fill time. If sending fails, the
form offers a pre-filled mailto link instead. The email notes the event type
(wedding, quinceañera or other) and whether it came from the Spanish site.

## Client form (wedding or quinceañera)

`/client-portal` and `/es/portal-de-clientes` are the booked-client form carried over from
the Squarespace site (its password-protected "Client Portal" page): the quinceañera,
parents, chambelanes and damas in lineup order, the eight sponsors, siblings and padrinos
dances, YouTube links for each song, main point of contact and vendor list. Field names and
required flags match the Squarespace form. It posts to `POST /api/presentation`
(worker.js), which emails Ana a sectioned summary with Reply-To set to the main contact.
Song fields must be full http(s) links. The pages use `noindex="true"` in their
`<!--@head-->` line, so they stay out of search, the sitemap and llms.txt, and are not in
the nav: send the link to clients (the Squarespace page was password-protected; this one is
not). The first question is Wedding or Quinceañera (`event`); each has its own fieldsets
(`data-event="quince"` / `"wedding"`, wedding fields are prefixed `w_`; the wedding form is reception-only, no ceremony questions) and both share the
main contact + vendors. The wedding questions are a draft for Ana to review. To change a
field, edit both page files and the `QUINCE` / `WEDDING` lists in worker.js. Header and footer
link to it as "Client portal".
The form is a guided, one-step-at-a-time experience (`public/wizard.js`, styles at the
end of `styles.css`); without JavaScript it falls back to one long page that still submits.
Answers autosave in the visitor's browser so a family can leave and come back. The handler
that sends it is shared with the contact form in `public/main.js`.

### Google Drive filing

On each submission the worker (`drive.js`) posts the answers to a small Google Apps Script web
app (`apps-script/Code.gs`) that runs **as Ana**. It creates a folder named after the
quinceañera inside her shared "Clients" folder (reusing it if it exists), with empty `Contract`
and `Photos` subfolders, and the answers as a Google Doc inside it. The Drive links go in
Ana's email. If Drive fails, the email still goes out and says so. Drive is skipped until
`DRIVE_WEBAPP_URL` is set.

Why not a service account: Google gives service accounts no storage quota, so they cannot
create files in a personal Drive (folders only). The script runs as Ana, so she owns everything.

Security: the script refuses any request without the shared secret, and it can only write inside
`PARENT_FOLDER_ID`. The secret lives in the Wrangler secret `DRIVE_WEBAPP_SECRET` and inside
Ana's copy of the script (never in git).

One-time setup:
1. Copy `apps-script/Code.gs`, set `SECRET` (same value as `DRIVE_WEBAPP_SECRET`) and
   `PARENT_FOLDER_ID`, paste it into a new project at script.google.com while signed in as Ana.
2. Deploy → New deployment → Web app → Execute as **Me**, access **Anyone**; authorize.
3. `npx wrangler secret put DRIVE_WEBAPP_SECRET`, put the `/exec` URL in `wrangler.jsonc`
   `vars.DRIVE_WEBAPP_URL`, then `npm run deploy`.
After editing the script later, use Deploy → Manage deployments → edit → New version.

Tests: `npm test` (fake Drive, runs the script in a sandbox, no network).

## Analytics

Google Analytics 4: account "Ana Ortiz Events", property "anaortiz.events",
measurement ID `G-40KE881QG1` (set as `GA_ID` in `build.mjs`, which puts the tag in
every page's `<head>`). gtag.js loads only on `www.anaortiz.events`, so local
previews send nothing; locally, events still show up in `window.dataLayer`.

Events sent from `public/main.js` (every event also carries `page_language`: `en` or `es`):

| Event | When | Params |
|---|---|---|
| `generate_lead` | The inquiry form was sent successfully | `lead_type: contact_form`, `inquiry_type`: `wedding`, `quinceanera` or `other` |
| `contact_phone` / `contact_sms` / `contact_email` | A tap on Ana's own call, text or email link (vendors' numbers don't count) | `link_location`: `hero`, `page_body` or `footer` |

The presentation form sends `presentation_form` on success; it is not a key event.

Page views, scrolls, outbound clicks and form starts come from GA4 enhanced
measurement. Never send names, emails or phone numbers to GA.

In GA (Admin → Events), `generate_lead`, `contact_phone`, `contact_sms` and
`contact_email` are key events with no default value (the create form saves $1
anyway; reset it under each event's ⋮ → Set default key event value).

## Domain and DNS (done 2026-11-18)

- Registrar: GoDaddy. Nameservers changed there to
  `adel.ns.cloudflare.com` / `louis.ns.cloudflare.com`; DNSSEC off.
- Zone `anaortiz.events` is active on the djosito214 Cloudflare account (Free plan).
- Custom domains `anaortiz.events` and `www.anaortiz.events` are attached to the
  Worker in the dashboard (Workers → anaortiz-events → Domains). worker.js
  301-redirects the bare domain to `https://www.anaortiz.events` (canonical host).
- Squarespace A/CNAME records were removed. Email Routing added MX
  (route1–3.mx.cloudflare.net), DKIM (`cf2024-1._domainkey`) and SPF
  (`v=spf1 include:_spf.mx.cloudflare.net ~all`), replacing the old `v=spf1 -all`.
- The Worker is reachable only through anaortiz.events: `workers_dev` and
  `preview_urls` are off (the old `*.workers.dev` URL returns error 1042), and
  worker.js 301s any host other than `www.anaortiz.events` to it (localhost excepted).
- Any future domain purchase or transfer for Ana goes into the djosito214 account.

## Reviews and photo gallery

Both are driven by JSON files and stay hidden until they have entries, so the site never shows an empty section.

**Reviews:** `src/data/reviews.json`. Only real reviews, copied word for word with the family's permission (for example from Google or Facebook):

```json
[
  { "name": "Maria G.", "event": "quinceanera", "source": "Google", "lang": "es", "text": "The review, exactly as written." }
]
```

`event` is `wedding` or `quinceanera`. The home and About pages show every review; the Weddings and Quinceañeras pages show only their own.

**Gallery:** put optimized `.webp` photos in `public/images/gallery/` and list them in `src/data/gallery.json`:

```json
[
  { "src": "/images/gallery/quince-grand-entrance.webp", "width": 1200, "height": 1500, "event": "quinceanera",
    "alt": { "en": "English description", "es": "Descripción en español" } }
]
```

Photos appear on the Weddings or Quinceañeras page (both languages) above the FAQ. Use only photos from events Ana coordinated, and credit/clear them with the photographer.
