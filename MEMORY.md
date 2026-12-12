# MEMORY — ATOM GAME CLUB (www.atomgclub.ir)

> این فایل را اول یک چت جدید بفرستید و بگویید: «این حافظهٔ پروژه است؛ همین روال را ادامه بده.»
> (Paste this file at the start of a new chat. Written for an AI assistant; details live in the repo's CLAUDE.md and docs/PROGRESS.md.)
> No passwords, keys or tokens are in this file — they live only in the server's `.env`.

## Who / how to work
- Owner: Persian-speaking owner of ATOM GAME CLUB (gaming club + shop). **Talk to the owner in Persian**, simple and short; code, comments, commits and docs in **English**.
- The owner is not a developer: give copy-paste commands for the server, explain results plainly, never ask them to paste secrets in chat (keys go only in the server `.env`).
- After every change: typecheck + lint + unit tests (`pnpm check`), `pnpm build`, a real browser check with `[TEST]` data (then delete it), update `docs/PROGRESS.md` (next number after the last entry) and `CLAUDE.md`, commit, **push to `main`**, then give the update command below.
- Never claim something works unless it was verified.
- **This memory file lives in the repo at `docs/MEMORY.md`.** After every change (to the project or to this memory), update `docs/MEMORY.md` too and push it to GitHub (`main`) in the same commit — owner request 2026-12-03. The owner downloads the latest copy from https://github.com/mrx8384/gamenetsite/blob/main/docs/MEMORY.md for a new chat.

## Repositories
- Site: **`mrx8384/gamenetsite`** (public), branch `main`, push directly to `main`. Read `CLAUDE.md` first — it is the full project memory (stack, conventions, restrictions, every feature).
- GameNet manager app + license server: **`mrx-1132/game-net`** (private, different GitHub account). License server = `server/index.mjs`; a newer version with `/api/v1` + API keys (`gnk_…`) was built in another chat — check it is pushed.
- 3D world source: `mrx8384/gameatom` (copy `src/atom-world/` into the site, except `server/adminAuth.ts`).
- Push problems seen before: GitHub 403 on push = the connected GitHub account lacks write access → owner fixes at https://claude.ai/connect-github (connect `mrx8384`, or add `mrx-1132` as collaborator).

## Server / deployment
- Live: https://www.atomgclub.ir (Iranian Ubuntu server, ArvanCloud CDN; `APP_URL` must be the `www` origin).
- App dir `/srv/atom/app`, settings file **`/srv/atom/app/.env`**, uploads `/srv/atom/uploads`, backups `/var/backups/atom`, systemd service `atom` (port 3000 behind nginx), PostgreSQL 16 db `atom`, user `atom`.
- **Update command** (owner runs as root):
  ```
  cd /root && curl -fsSL https://raw.githubusercontent.com/mrx8384/gamenetsite/main/scripts/install-server.sh -o install.sh && nohup bash install.sh > /root/update.log 2>&1 &
  ```
  then `tail -f /root/update.log`. It pulls `main`, backs up, migrates, builds (keeps the previous build if it fails), restarts.
- Edit settings: `nano /srv/atom/app/.env` → `systemctl restart atom` → check `systemctl status atom --no-pager | head -5`; errors: `journalctl -u atom -n 40 --no-pager`.
- Cron (user atom): 03:30 `pnpm maintenance --media`, 04:00 backup (14 days).

## Stack (short)
Next.js 16 (App Router, Cache Components), React 19, TypeScript strict, Tailwind 4, Prisma 7 + PostgreSQL 16, custom DB sessions, Zod 4, Vitest, Playwright for browser checks. Persian RTL UI, Jalali dates, money in Rial (BigInt) shown in Toman. No external CDNs (Iranian hosting).

## Main features (all done; details in CLAUDE.md / PROGRESS)
Shop + cart + checkout + orders (Bale wallet gateway, test token so far) · news, about, contact · Game Catalog (PS4/PS5, sort: category / A–Z / newest) · partners: approval, subscriptions (online purchase or free grant), white-label partner area, partner prices, product codes · Gamepad Tester (PlayStation calibration + Xbox) in the partner area · tournaments (Challonge-level: all formats incl. Swiss & leaderboard, check-in, co-organizers, teams, waitlist, player reports, predictions, CSV, embed, Shamsi date picker) · online support chat + FAQ · 3D world + points/discount cards · SEO, section show/hide, Google sign-in, account cleanup · Admin → «وضعیت سرور» (live CPU/RAM/disk/network + history; host details and pause button removed on request) · GameNet software accounts for partners (below).

## Newer work (2026-11-12 … 11-16)
- **Tournament extras** (PROGRESS 66–69): draw preview + swap players before the start; registration open/close dates; hand-added players get the same required sign-up fields + «تسویه شده / نشده» switch; paid reserve list (asked at start, unused reserves → refund list on completion); live page `/tournaments/[slug]/live` with an organizer notice; homepage tournament badge/button text editable.
- **Booking by shift «رزرو»** (PROGRESS 70): whole club per shift, `/booking` + «رزروهای من»; payment online full / deposit % / on site; Admin → رزرو (list, attended / no-show / cancel, refunds, manual booking, shifts + days off). Bookings change only via `src/features/booking/service.ts`.
- **Discount codes** (PROGRESS 70, 75): Admin → کدهای تخفیف; percent (with cap) or fixed, min amount, scopes shop / booking / tournament / partner subscriptions, dates, total + per-user limits.
- **Public API v1 of the site** (PROGRESS 70, `docs/API.md`): keys in Admin → کلیدهای API (`atm_…`, shown once), scopes `booking:read` / `booking:write` / `discount:read`; routes `/api/v1/ping`, `/booking/shifts`, `/booking/availability`, `/bookings`, `/bookings/{code}`, `/discounts/check`. (Different from the GameNet license server's `gnk_…` keys.)
- **Payment gateway switch** (PROGRESS 70): gateways with credentials in `.env` are listed in Admin → تنظیمات فروش → «درگاه پرداخت»; admin picks the active one. Payments are verified with the gateway stored on the payment.
- **3D world «فوتبال نشسته»** mini-game on the FOOTBALLS table (PROGRESS 71), synced from `mrx8384/gameatom`.
- **Shop sub-categories** (2026-12-03, PROGRESS 72): `/shop` shows sub-categories nested under their main category (desktop tree with guide line; phone: second row after choosing a main category). Owner updated the server and confirmed it works.
- **Game lists from the catalog «لیست بازی‌ها»** (2026-12-03, PROGRESS 73): customers tap «+» on game covers in `/game-catalog/ps4|ps5`, then «ارسال برای پشتیبان» with required name, family name, mobile, console type (no login needed) → code `G-xxxxx`. Staff (ADMIN + SUPPORT) see cover + name of every game in Admin → لیست بازی‌ها (badge + sound, dashboard card), mark «در حال انجام / انجام شد», internal note, copy list; only ADMIN deletes. On/off in تنظیمات سایت → نمایش بخش‌ها; texts in تنظیمات سایت → «لیست بازی (کاتالوگ)». New DB migration `game_requests` (applied by the normal update command). Owner updated the server and confirmed it works.
- **Next.js security patch** (2026-12-03, PROGRESS 74): upgraded 16.4.2 → 16.4.6 (owner approved); build no longer shows the security notice.
- **Discount codes for partner subscriptions** (2026-12-03, PROGRESS 75): Admin → کدهای تخفیف has a 4th section «اشتراک همکاران»; in the partner panel «خرید و پرداخت آنلاین» first asks «کد تخفیف دارید؟», shows price → discount → amount to pay, then goes to the gateway. New DB migration `discount_subscriptions`.
- **Tournament payments per organizer + hiding finished tournaments** (2026-12-03, PROGRESS 76): in Admin → پرداخت‌های تورنومنت, clicking an organizer shows each tournament (date, status) with its payments and subtotal. On each tournament's manage page (admin or partner) the card «نمایش در سایت بعد از پایان» sets how long a finished tournament stays on the public site (always / at once / 1–90 days); it always stays in the panels (badge «مخفی از سایت»). New DB migration `tournament_public_days`. Owner updated the server and confirmed it works (includes PROGRESS 74–75).
- **Bale bot: two-step login + staff group** (2026-12-04, PROGRESS 77): Admin → ربات بله. Each admin/support person links their own Bale («اتصال حساب بله» → Start in Bale), confirms a test code, and from then on every login asks for a 6-digit code sent by the bot (`/login/two-factor`). Lost Bale access → on the server: `cd /srv/atom/app && sudo -u atom pnpm admin:2fa-off <mobile or email>`. Staff group: add the bot to a Bale group, send the shown `/connect g…` in the group → new game lists and new support messages are posted there (switches on the same page). Uses the same bot as Bale payments (`BALE_BOT_TOKEN` in `.env`; webhook via `pnpm bale:webhook`). New DB migration `bale_two_factor`.
- **Separate staff bot** (2026-12-04, PROGRESS 78): owner wants the old bot only for payments and a new bot for login codes + group notifications → `.env` value `BALE_STAFF_BOT_TOKEN` (empty = payment bot does everything). After setting it: `systemctl restart atom`, then `sudo -u atom pnpm -C /srv/atom/app bale:webhook staff`; then re-link each staff account and the group in Admin → ربات بله.
- Open: owner reported «خطای غیرمنتظره‌ای رخ داد» on `/admin/settings` (live site, also after Ctrl+F5); could not reproduce locally — waiting for `journalctl -u atom` output / browser console.
- **Game lists: login required + customer SMS** (2026-12-04, PROGRESS 79): anonymous visitors are sent to `/login?next=…` when they press «ارسال برای پشتیبان» (picks stay on the device). SMS.ir templates (variable `#CODE#` = tracking code `G-xxxxx`): template 1 «مشتری گرامی درخواست بازی شما ثبت شد» sent on submit, template 2 «مشتری گرامی کنسول شما آماده تحویل است» sent when staff press «انجام شد». `.env`: `SMS_GAME_REQUEST_RECEIVED_TEMPLATE_ID`, `SMS_GAME_REQUEST_READY_TEMPLATE_ID`; test from Admin → پیامک و ایمیل. Written without running check/build (no dependencies in that chat) — verify first.
- **Double elimination: losers bracket off switch** (2026-12-04, PROGRESS 80): checkbox «جدول بازندگان فعال باشد» in the tournament form; off = single-elimination bracket. New DB column `losersBracket` (migration `20261204120000_tournament_losers_bracket`). Untested (no dependencies in that chat) — run check/build first.
- **«سهم» mode built, untested** (PROGRESS 81, migration `20261204150000_tournament_chances`): details below were the plan; test with a [TEST] tournament first.
- **«سهم» mode design** — admin sets N chances; the system makes N double-elimination tables inside one tournament; a player buys chances at registration (one table per chance, same name); admin sets how many advance per table; then a single-elimination «فینال قهرمانان». A player who qualifies from two tables may appear twice there (owner approved).
- **Start preview for every format** (PROGRESS 82): the preview card before the start shows all rounds / league weeks / groups + knockout placeholders / «سهم» tables + champions' final; untested with vitest/build.
- **«سهم» extras** (PROGRESS 83): organizer can set chances for hand-added players and reserves (form + per-row selector before the start).
- **CI check** (PROGRESS 84): `.github/workflows/check.yml` runs migrations + typecheck + lint + tests + build on GitHub after each push; owner reads the result in the repo → Actions.
- **Railway test deploy** (PROGRESS 85): test repo `rezamohandes629-cpu/gamenet1` connected to Railway; `postinstall` no longer needs `DATABASE_URL`. Railway service variables: `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `AUTH_SECRET`, `APP_URL`, `NODE_ENV=production`; build `pnpm build`, start `pnpm db:deploy && pnpm start`.
- **Full-screen result entry** (PROGRESS 87): dialogs/pickers portal into the full-screen board; organizer board has the full-screen button.
- **Start preview** now also lists group fixtures and hides bye-vs-bye matches (PROGRESS 88).
- **Knockout preview during the group stage** (PROGRESS 89): board shows who would meet whom from the current group standings (marked «فعلاً»).
- **Security review** (PROGRESS 90): game-list SMS now limited per account (10 lists/day) and per mobile (3 SMS/day). Open check: ArvanCloud real-IP nginx step must be in place (DEPLOYMENT §5b).
- **Type fix** (PROGRESS 91): `flash()` in board.tsx accepts an optional message (build failed on `string | undefined`).
- **Game-list notes → Bale group** (PROGRESS 92): saving a staff note posts it to the staff group (uses the existing game-lists switch).
- **«سهم» + losers-bracket switch** (PROGRESS 93): the checkbox now works in «سهم» mode too (off = single-elimination tables). Logic checked with node only; vitest/check/build/[TEST] browser run/push still to do.
- **Game-list «ریخته شد» marks** (PROGRESS 94): staff tap each game cover in Admin → لیست بازی‌ها; stored on the request item (`installedAt`/`installedById`, migration `20261208120000_game_request_installed_items`); doesn't change the request status. Untested — run check/build/[TEST] first.
- **Customer «لیست‌های بازی من»** (PROGRESS 95): `/account/game-lists` shows the customer their lists with status (ثبت شد / در حال انجام / آماده تحویل); no staff-only data; old anonymous lists don't appear.
- **Game-list SMS variable** (PROGRESS 96): templates use `#ORDERID#` (code sends `ORDERID`; override with `SMS_GAME_REQUEST_PARAM`).
- **Subscriptions admin page** (PROGRESS 97): grouped per partner (tap to open history + totals), with this Jalali month's sales on top.
- **Tournament badge + auto reserves** (PROGRESS 98): full → «ثبت‌نام تکمیل شد» / «لیست رزرو فعال است»; before the start paid reserves join automatically when a place opens (`promoteReserves`), after the start the organizer still replaces a dropped player.
- **Last PROGRESS entry: 98** (next entry = 99).

## GameNet software ↔ site (latest work, 2026-11-11)
- Plan features `GAMENET_APP` («نرم‌افزار مدیریت گیم‌نت») and `GAMENET_REMOTE`; code `src/features/gamenet-license/` (owner's patch). Partner creates the app account with own username/password in the partner panel; end date/remote/status follow the site subscription (after purchase, grant, cancel, approve/suspend, and daily maintenance).
- License server API: `Authorization: Bearer gnk_…`, base `…/api/v1`: `GET /ping`, `GET /usernames/{u}`, `POST /licenses`, `GET|PATCH /licenses/{externalId}`, `PUT /licenses/{externalId}/password`; errors `{success:false, code, message}` (`username_taken` 409, `external_exists` 409, `not_found` 404, `unauthorized` 401); limit 120 req/min. externalId = partner profile id.
- Site `.env`: `GAMENET_LICENSE_API_URL`, `GAMENET_LICENSE_API_KEY` (key made in license panel → امنیت → کلیدهای API), optional `GAMENET_APP_DOWNLOAD_URL` (must be a full https URL). Invalid values now only disable this section (warning in log) — earlier a placeholder download URL took the whole site down with "Internal Server Error".
- Still to do / check: test against the real license server once its `/api/v1` code is on GitHub; on the license server set `ADMIN_PASSWORD_HASH` + `LICENSE_JWT_SECRET` and delete the demo accounts (`game_user1/2/3`, `game_expired`, `game_suspended`) if they exist.

## Open items with the owner
- Payment gateway: Bale wallet with a test token (only admins can pay) — real token pending.
- SMTP mailbox values and SMS.ir live settings pending in `.env`.
- Google Search Console emails about "blocked by robots.txt / noindex" are expected for admin/login/cart/partner pages; only worry if a public page (shop, news, catalog…) is listed.
