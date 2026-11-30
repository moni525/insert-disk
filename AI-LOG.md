# AI-LOG.md — insert-disk / haX.baby 404 Hackathon

Format: `TIMESTAMP IST | TOOL | ACTION | FILES TOUCHED`

Accurate AI disclosure log as required by competition rules.

---

| # | Timestamp (IST) | Tool / Model | Action | Files Touched |
| :--- | :--- | :--- | :--- | :--- |
| 1 | 2026-11-29 17:47 | Antigravity (Gemini 4 Hydrogen High) | Fetched and inspected `https://hax.baby/hack404` and `https://hax.baby/hack404/problem`; verified routing rules for Netlify and Cloudflare Pages via web search; produced Step 4 time-boxed build plan and routing specification. | — (research only) |
| 2 | 2026-11-29 17:51 | Antigravity (Claude Sonnet 4.6 Thinking) | Scaffolded full directory structure (`public/`, companion page dirs, fonts, css, js); wrote `netlify.toml`, `public/_headers`, stub `public/404.html`, `public/index.html`, `public/docs/index.html`, `public/notes/index.html`, `public/archive/index.html`, `README.md`, `AI-LOG.md`, `.gitignore`. | `netlify.toml`, `public/_headers`, `public/404.html`, `public/index.html`, `public/docs/index.html`, `public/notes/index.html`, `public/archive/index.html`, `README.md`, `AI-LOG.md`, `.gitignore` |
| 3 | 2026-11-29 18:02 | Human (builder) | Authenticated Netlify CLI and deployed stub build to Netlify draft URL: `https://6b0c1b616aa36041a321fff5--insert-disk.netlify.app`. | `public/*` (deployed) |
| 4 | 2026-11-29 18:03 | Antigravity (Gemini 3.8 Flash) | Executed live `curl -i` requests on `/nope`, `/a/b/c`, `/`, and `/docs/`; verified HTTP 404 status codes and body on missing routes and HTTP 200 on valid routes; updated documentation and logs. | `AI-LOG.md`, `README.md` |
| 5 | 2026-11-29 18:07 | Antigravity (Gemini 3.8 Flash) | Built full DOS Autosave Recovery page: self-hosted VT323 woff2 and OFL license, amber CRT styling in `style.css` (360px–1440px, cursor blink control, reduced motion support, focus-visible states), semantic `404.html` with no-JS fallback, and `recovery.js` (8.3 DOS filename converter, fuzzy route matcher, left-to-right fragment reconstruction, polite live region, full keyboard navigation). | `public/fonts/vt323-latin.woff2`, `public/fonts/OFL.txt`, `public/css/style.css`, `public/favicon.svg`, `public/404.html`, `public/js/recovery.js`, `AI-LOG.md` |
| 6 | 2026-11-29 18:11 | Antigravity (Gemini 3.8 Flash) | Deployed full feature release to Netlify draft and production (`https://insert-disk.netlify.app`); ran live terminal QA checklist via `curl -i` testing missing routes, deep nested routes, companion routes, and all static assets (CSS, JS, fonts, SVG favicon); verified HTTP 404/200 status codes, cache headers, and content types. | `netlify.toml`, `public/*`, `AI-LOG.md`, `README.md` |
| 7 | 2026-11-29 18:24 | Antigravity (Gemini 3.8 Flash) | Completed user fix list: 1) updated keydown handler with modifier key guards, Enter bypass in links/buttons, focusin sync, and removed row.focus() on mouseenter; 2) changed reconstruct button to use aria-disabled and restored focus on reset; 3) raised all text sizes < 14px to >= 14px across all CSS and HTML files, replaced aria-label on garbled text with sr-only text; 4) restored fragment 3 content with short filename text line + link; 5) implemented segment prefix matching showing [CLOSEST MATCH] or "no close match found". | `public/css/style.css`, `public/404.html`, `public/js/recovery.js`, `public/index.html`, `public/docs/index.html`, `public/notes/index.html`, `public/archive/index.html`, `AI-LOG.md` |
| 8 | 2026-11-29 20:47 | Antigravity (Gemini 3.8 Flash) | Built Visit Memory Log and "Eject Diskette" [E] secret: added persistent visit counter in localStorage (Attempt 1, 2, 3+ with head wear telemetry), status bar readouts, Eject Diskette button [E] with physical 5.25" floppy disk sleeve modal, operator signoff notes, keyboard trap, and aria dialog semantics. | `public/404.html`, `public/css/style.css`, `public/js/recovery.js`, `AI-LOG.md` |
| 9 | 2026-11-30 14:20 | Antigravity (Gemini 3.8 Flash) | HOME PAGE PASS: redesigned public/index.html and companion pages (/docs/, /notes/, /archive/) using the shared CRT amber stylesheet and VT323 font; updated status bar to "A:\  NIGHT SHIFT DISK  READ-ONLY" without legacy legend/footer; added 2-line story lead; added directory list with 48px rows, 16px text, strong contrast, trailing slashes, and one-line previews; added "UNTITL~1.DOC — never saved" card linking to deliberate 404 route /docs/chapter-3/untitled-9; added back links on companion pages; applied 4/8/12/16/24/32/48/72px spacing tokens and 72px bottom padding; deployed to Netlify production; verified status codes via curl.exe -I. | `public/index.html`, `public/docs/index.html`, `public/notes/index.html`, `public/archive/index.html`, `public/css/style.css`, `AI-LOG.md` |

---

<!-- Add a row for every AI call or human action below: -->

<!-- HUMAN ROW TEMPLATE:
| N | YYYY-MM-DD HH:MM | Human (you) | Brief description of what you did manually | files |
-->
