# Deploying Kanso (Vercel)

Kanso is a static single-page app. `npm run build` produces a `dist` folder; there is no server, database or environment variable to configure.

## Before the first deploy

1. **Choose the final web address first.** Your boards live in the browser, tied to the exact address (origin). A new domain, or `http` vs `https`, or `www` vs none, is a different origin and starts empty. If you ever change address, use **Export** on the old one and **Import** on the new one.
2. Run the checks locally:
   ```bash
   npm test           # unit and component tests
   npm run test:e2e   # real-browser tests, including the production build (offline, security headers)
   npm run build
   ```

## Deploy

**From the folder, with the Vercel command-line tool:**
```bash
npx vercel          # first run: log in, accept the defaults, get a preview link
npx vercel --prod   # publish to the production address
```
Vercel detects Vite, runs `npm run build` and serves `dist`.

**Or from GitHub:** put the folder in a repository (`git init`, commit, push), import it at vercel.com/new, and every push redeploys. This project is not a git repository yet.

`vercel.json` is already set up:
- Security headers on every page: a strict content-security-policy (only your own files; no third-party scripts, fonts or trackers), no framing, no referrer, `nosniff`, and a locked-down permissions policy.
- Hashed files under `/assets/` are cached for a year; `sw.js` is never cached, so updates are picked up.

## What visitors get

- **An installable, offline app.** Browsers offer to install it (Chrome and Edge show an install icon in the address bar, or use the command palette's "Install Kanso as an app"). After the first visit it opens with no network.
- **Updates:** when you deploy a new version, open copies show "A new version of Kanso is ready. Reload". Nothing changes underneath you until you press it.
- **Private by design:** every request goes to your own address; fonts are bundled, there is no analytics.
- **Their own data:** each browser on each device has its own boards. Nothing is shared or synced.

## Looking after your data (you, as the only user)

- Open **Data & backup** (command palette `Ctrl+K`, type "data") to see when you last exported, change the reminder interval, and check whether the browser protects your data from automatic clean-up.
- A reminder banner appears 3 days after you start (and then every week by default) until you export. **Export** saves a `kanso-backup-YYYY-MM-DD.json` file; keep a copy somewhere other than the browser (cloud folder, email to yourself).
- Installing Kanso as an app, or pressing "Ask the browser to protect my data", makes it much less likely that the browser clears your boards. Firefox shows a permission prompt for this; Chrome and Edge decide on their own (installing helps).
- **Restore** with Import (or "Restore from a file…" in Data & backup). It replaces everything, so it asks first.

## Maintenance notes

- **Icons:** the source is `public/icon.svg`. After changing it, run `node scripts/make-icons.mjs` to regenerate the PNG sizes (uses the Microsoft Edge on your PC).
- **Security policy:** the content-security-policy lives in `vercel.json`; the production tests run the real app under exactly that policy, so a change that would break it fails `npm run test:e2e`.
- **Browser support:** Chrome/Edge 111+, Safari 16.4+, Firefox 128+.
- **Known limit:** a page reload within a few milliseconds of an edit can beat the save to the local database (30 ms is already safe). It can't happen by hand.
- **Still manual:** see `docs/accessibility-and-devices.md` (real phone, screen reader, other browsers, High Contrast). Do these on the live address once it exists.
