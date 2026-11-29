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

---

<!-- Add a row for every AI call or human action below: -->

<!-- HUMAN ROW TEMPLATE:
| N | YYYY-MM-DD HH:MM | Human (you) | Brief description of what you did manually | files |
-->
