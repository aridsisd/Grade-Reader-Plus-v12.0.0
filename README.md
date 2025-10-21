# GradeVue Purple — Full Folder with Sign-in + Proxy

## Run locally
```bash
npm install
npm start
# open http://localhost:3000
```
**Demo login:** `student / password123`

## What’s included
- Purple UI (rounded) SPA with:
  - Sign-in (username + password)
  - Gradebook list (7–9 classes)
  - Per-class page with assignments + grade calculator (what‑if)
- Proxy server (same folder) with:
  - `/api/login` — JSON-based auth (`proxy/users.json`)
  - `/api/scrape` — scrapes `PXP2_Gradebook.aspx` and returns JSON
  - Static hosting for the SPA

## Notes
- For GitHub Pages (static), you still need a Node host for the proxy. Use this same folder on Render/Railway/Replit/etc.
- To add more users, edit `proxy/users.json`.
- To support Attendance/Schedule/Report Card, add endpoints similar to `/api/scrape` and parse those `PXP2_*.aspx` pages with Cheerio.
