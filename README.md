# insert-disk

**haX.baby 404 Hackathon (Transmission #002) — solo entry**

> *"Fragment 3 is unreadable."*

A late-1980s DOS word-processor autosave recovery screen that serves as the site's 404 page. The broken URL is parsed into an 8.3 DOS filename, fuzzy-matched against real site routes, and rendered as a three-row file recovery list. Fragment 3 is always corrupted — until you reconstruct it.

---

## Live URLs

- **Production Root:** [`https://insert-disk.netlify.app/`](https://insert-disk.netlify.app/)
- **Test Broken URL (Single-segment):** [`https://insert-disk.netlify.app/this-does-not-exist`](https://insert-disk.netlify.app/this-does-not-exist)
- **Test Broken URL (Deep nested):** [`https://insert-disk.netlify.app/docs/chapter-3/untitled-9`](https://insert-disk.netlify.app/docs/chapter-3/untitled-9)
- **Test Broken URL (Arbitrary):** [`https://insert-disk.netlify.app/a/b/c`](https://insert-disk.netlify.app/a/b/c)
- **Deploy Preview (Immutable):** [`https://6b0c1d7f6ce798903f2c336b--insert-disk.netlify.app/`](https://6b0c1d7f6ce798903f2c336b--insert-disk.netlify.app/)

---

## Routing — HTTP 404 Guarantee

| Host | Mechanism |
| :--- | :--- |
| **Netlify** | `public/404.html` at publish root + no SPA catch-all in `netlify.toml` |
| **Cloudflare Pages** | `public/404.html` at publish root disables SPA fallback automatically |

No `_redirects` file. No `/* /index.html 200`. Any unmatched path (single-segment or deeply nested) returns HTTP 404 with our custom page.

---

## Stack

- **HTML / CSS / Vanilla JS** — no framework, no build step
- **Font:** VT323 (self-hosted `.woff2`, SIL OFL 1.1) — see `public/fonts/OFL.txt`
- **Deployment:** Netlify (or Cloudflare Pages)
- **Publish directory:** `public/`

---

## Running Locally

```bash
# Option A — Netlify CLI (preserves real 404 status on missing paths)
npx netlify-cli dev

# Option B — Wrangler Pages (Cloudflare)
npx wrangler pages dev public

# Option C — Python (WARNING: does NOT return HTTP 404 for missing paths;
#             use only for visual checks, never for routing verification)
python -m http.server 8080 --directory public
```

---

## Verifying HTTP 404 Status

```bash
# Single-segment missing route
curl -I https://your-site.netlify.app/nope

# Nested missing route
curl -I https://your-site.netlify.app/a/b/c

# Real routes — must return 200
curl -I https://your-site.netlify.app/
curl -I https://your-site.netlify.app/docs/
```

Expected: `HTTP/2 404` for missing routes, `HTTP/2 200` for real routes.

---

## Project Structure

```
insert-disk/
├── public/
│   ├── 404.html          ← custom 404 (all unknown paths)
│   ├── index.html        ← homepage / working directory
│   ├── _headers          ← cache & security headers
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── recovery.js
│   ├── fonts/
│   │   ├── vt323-latin.woff2
│   │   └── OFL.txt
│   ├── docs/
│   │   └── index.html
│   ├── notes/
│   │   └── index.html
│   └── archive/
│       └── index.html
├── netlify.toml
├── README.md
└── AI-LOG.md
```

---

## Asset Credits

| Asset | Author / Source | Licence |
| :--- | :--- | :--- |
| VT323 font | Peter Hull (Google Fonts) | SIL OFL 1.1 |

---

## AI Disclosure

All AI assistance is documented in [`AI-LOG.md`](./AI-LOG.md).

---

## Hackathon

- Event: [haX.baby 404 Hackathon (Transmission #002)](https://hax.baby/hack404)
- Sprint: 29 Nov 2026 17:17 IST → 30 Nov 2026 17:17 IST
- Submission window: 30 Nov 2026 05:17–17:17 IST
