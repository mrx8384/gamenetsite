# Progress Log

## 2026-12-11 (98) — Tournament badge «تکمیل شد / لیست رزرو فعال است» + reserves join automatically (owner request)

- **Badge:** while registration is open and every place is taken, the status badge no longer says «ثبت‌نام باز»: it says «لیست رزرو فعال است» when the paid reserve list is open (switched on, fee > 0 — `reserveOpen`), otherwise «ثبت‌نام تکمیل شد». New pure helper `statusBadge(t, participantCount)` in `constants.ts`, used on the public list cards, the tournament page and the embed page (the list card now carries `entryFee` / `allowSelfRegistration` / `reserveEnabled`). The list section heading «ثبت‌نام باز» became «در حال ثبت‌نام». Other statuses are unchanged.
- **Automatic admission:** before the start, whenever a place may have opened, the paid reserves join the participants by themselves, oldest payment first: `promoteReserves` (`entries.ts`) is called from `promoteWaitlist`, which already runs when an organizer removes a player, a player withdraws, the capacity is raised or registration is reopened; it also runs right after a reserve payment succeeds (a place may be free by then). It respects places held by someone who is paying right now (`takenPlaces`), keeps names unique, copies the «سهم» count, and marks a reserve whose person is already a player as «REFUND_NEEDED». After the start nothing is automatic: the organizer still puts a reserve in a dropped player's place (`replaceWithReserve`), because the bracket slot must be chosen. The free waiting list works as before (it runs after the reserves). Texts on the tournament page and the reserve form explain this.
- Tests: `tournament-reserve-promotion.test.ts` (in-memory fake transaction + badge). The same checks ran once with plain node and passed; vitest, `pnpm check`, build and a browser test (fill a [TEST] paid tournament with a reserve list, remove a player, watch the first reserve join; check the card badges) were **not** run here. No migration.

## 2026-12-09 (97) — Admin → اشتراک‌ها: partner subscriptions grouped per partner, with sales totals (owner request)

- The flat «اشتراک‌های همکاران» list (every subscription of every partner mixed together, 50 newest) is now **one row per partner**. Tap a partner to open it: all of that partner's subscriptions (plan, end date, status badge, amount paid or «رایگان / اعطاشده»), the partner's total paid and the amount paid in the current Jalali month with the number of purchases, and a link to the partner page. The row header shows the current plan with its end date («فعال») or «بدون اشتراک فعال», plus a badge «این ماه: X تومان». Partners with an active subscription come first.
- Summary cards on top: **sales in the current Jalali month** (e.g. «آذر ۱۴۰۵»: total Toman and number of online purchases) and how many partners have an active subscription. Only payments with status SUCCEEDED count as sales (discounts are already in the amount); free grants count as 0. Month boundaries are computed in Tehran time (fixed +03:30).
- Code: new pure module `features/subscriptions/sales-summary.ts` (`jalaliMonthRange`, `summarizeSubscriptions`), `app/admin/subscriptions/page.tsx` (now loads up to 1000 subscriptions with their payment). Test `tests/unit/subscription-sales-summary.test.ts`; the same checks were run once with plain node and passed. No migration. Verified: syntax only — run `pnpm check` / build and look at the page.

## 2026-12-09 (96) — Game-list SMS variable is `#ORDERID#` (owner request)

- The SMS.ir templates for game lists use the variable `#ORDERID#` (e.g. «مشتری گرامی، درخواست بازی شما با کد #ORDERID# ثبت شد. اتم گیم کلاب»). The site now sends the tracking code under the name `ORDERID` (was `CODE`) for both templates, and the test-SMS options use it too. The name is configurable with the optional `.env` value `SMS_GAME_REQUEST_PARAM` (default `ORDERID`; letters, digits, `_`). Both game-list templates must use the same variable name. Final wording (owner): 1 «مشتری گرامی، درخواست بازی شما با کد #ORDERID# ثبت شد. اتم گیم کلاب», 2 «مشتری گرامی، کنسول شما #ORDERID# آماده تحویل است. اتم گیم کلاب».
- Code: `lib/env.ts`, `features/game-requests/sms.ts`, `features/sms/test-actions.ts`, `.env.example`, `docs/DEPLOYMENT.md`. No migration. Verified: syntax check only.

## 2026-12-09 (95) — «لیست‌های بازی من» in the customer account (owner request)

- A game list now shows up in the customer's own account like an order: new page `/account/game-lists` («لیست‌های بازی من», menu item in the account nav) lists the customer's lists, newest first — code, date, console, number of games, the game covers and a status badge with a short explanation: «ثبت شد» (NEW), «در حال انجام» (IN_PROGRESS), «آماده تحویل» (DONE; same wording as the second SMS). After sending a list, the success dialog links to the page. Wording lives in `constants.ts` (`GAME_REQUEST_CUSTOMER_STATUS_LABELS` / `_HINTS`), separate from the staff labels.
- Only the customer's own lists (`userId`) are shown. Staff-only data — the internal note and the per-game «ریخته شد» marks — is not selected for this page. Lists sent before login became mandatory have no account and do not appear.
- No migration (lists were already linked to the account since PROGRESS 79). Verified: syntax check only — run `pnpm check` / build and look at the page with a [TEST] list.

## 2026-12-08 (94) — Game lists: staff mark each game «ریخته شد» (owner request)

- In Admin → لیست بازی‌ها (ADMIN + SUPPORT only, not the public catalog) every game cover is a button: tap it after copying the game to the console → the cover turns grey and faded, a big red cross and a small «ریخته شد» label appear; tap again to remove the mark. A hint above the covers («روی هر بازی بزنید تا بعد از ریختن روی کنسول علامت بخورد.») and a counter («۳ از ۱۱ ریخته شد») are shown. Works by tap on phones (pressed / focus / hover rings) and mouse on desktop.
- Stored in the database on the request item: new columns `game_request_items.installedAt` / `installedById` (migration `20261208120000_game_request_installed_items`). Items already belong to exactly one request, so the same game in two requests is independent and everything is deleted with the request (cascade) — no separate table was needed (owner's suggested table / `gameKey` would only duplicate this). Server action `setGameRequestItemInstalled(itemId, installed)` (staff-only, sets the wanted state with an `updateMany`, so two clicks cannot flip each other); it never touches the request's own status. UI: `components/admin/game-requests/request-items.tsx` (optimistic mark, error toast, `router.refresh()`).
- Numbering note: the owner's brief said «entry 93», but 93 was already used by the «سهم» + losers-bracket change, so this is entry 94.
- Verified: syntax check only. Not run here (no dependencies / network): `pnpm check`, `pnpm build`, the [TEST] browser run (mark several games, reload, unmark, delete the test request) and the push — do these next.

## 2026-12-08 (93) — «سهم» mode: the losers-bracket checkbox works too (owner request)

- In «سهم» mode (`chanceCount > 1`) the checkbox «جدول بازندگان فعال باشد» is shown and honoured (PROGRESS 81 had hidden/ignored it). Off → every table is a plain single-elimination bracket (`chanceTables(tables, { grandFinal, losersBracket })` uses `singleElimination(ids, { thirdPlace: false })`: no LOSERS / GRAND_FINAL, keys still `T<k>:…`, `groupIndex` = k, a one-player table has no matches and qualifies automatically); the grand-final options are hidden while it is off. Default stays on, so existing tournaments do not change. No migration (column `losersBracket` exists).
- Ranking per table (`chanceQualifiers`, now exported): with the losers bracket off the table is ranked with the single-elimination rules (champion, finalist, then by round of elimination; ties inside the top K are broken by seed) and the top K go to «فینال قهرمانان». Preview (`startPreview`) and the board show «جدول حذفی» per table (no «جدول بازندگان» / «فینال بزرگ»).
- Tests: `tournament-engine.test.ts` (chanceTables with the switch off / default on), `tournament-preview.test.ts` (preview), new `tournament-chance-qualifiers.test.ts` (qualifiers, with `@/lib/db` mocked). The same assertions were run once with plain node against the compiled modules and passed; vitest itself, `pnpm check`, `pnpm build`, the [TEST] browser run and the push were **not** done in this environment (no dependencies / network) — do them next.

## 2026-12-08 (92) — Game-list staff notes also go to the Bale staff group (owner request)

- Saving a note on a game list (Admin → لیست بازی‌ها, the «یادداشت» box) now also posts it to the staff group in Bale, together with the list code, the customer's name, who saved it and a link to the list. It posts only when the note is new or changed and not empty; clearing a note posts nothing. Uses the existing «لیست بازی‌ها» group switch in Admin → ربات بله (no new setting). A failed Bale post never blocks the save.
- Code: `saveGameRequestNote` in `src/features/game-requests/actions.ts`. No migration. Verified: syntax check only — run `pnpm check`.

## 2026-12-06 (91) — Type fix in board.tsx

- `pnpm build` failed in the type check: the new `flash(type, msg: string)` helper (PROGRESS 87) received `res.error`, which is `string | undefined`. `flash` now takes an optional message and falls back to a default text. No behaviour change otherwise.

## 2026-12-06 (90) — Security review + game-list SMS abuse limits

- Reviewed the code for security problems. Good: sessions (`__Host-` httpOnly cookie, DB sessions), password hashing (argon2), rate limits in PostgreSQL on login / OTP / register / reset / support / game lists, tagged-template raw SQL only (no injection), rich text sanitized on the server, API keys stored hashed, uploads re-encoded through sharp, strict CSP, admin routes check the role on the server.
- Fixed: the game-list SMS (PROGRESS 79) sent to the mobile typed in the form, so a logged-in user could SMS a stranger repeatedly. Now: max 10 lists per account per day and max 3 «received» SMS per mobile number per day (the list itself is still saved).
- Still to check on the live server (not code): the ArvanCloud real-IP step in `docs/DEPLOYMENT.md` §5b must be done, otherwise every rate limit sees the CDN's IP.

## 2026-12-05 (89) — Knockout preview while the group stage is running (owner request)

- Groups + knockout (and the «سهم» champions' final): while the tournament is in progress and the knockout is not built yet, the board shows «پیش‌نمایش مرحلهٔ حذفی» under the group tables — who would meet whom. In groups mode the names are the CURRENT group leaders from the standings so far (marked «فعلاً», e.g. «علی · اول گروه A (فعلاً)») and update with every result; groups with no finished match show only place labels. In «سهم» mode (double-elimination tables) it shows place labels («اول جدول ۱»). Visible to everyone (organizer, players, TV view); the organizer still sees the «شروع مرحلهٔ حذفی» button above it.
- Code: `preview.ts` (`knockoutFromLabels`, `placeLabel`), `board.tsx` (`KnockoutPreviewCard`); test added. No migration. Verified: syntax check only — run `pnpm check`.

## 2026-12-05 (88) — Start preview: group fixtures, no empty bye-vs-bye matches

- For «گروهی + حذفی» the preview now also lists each group's fixtures (week by week) between the groups and the knockout bracket. Matches where both sides would be byes (double elimination, small fields) are no longer listed. Test updated.

## 2026-12-05 (87) — Enter results while the tournament board is full screen (owner request)

- Cause: in full screen (`requestFullscreen` on the board) the browser draws only that element, but the result dialog, its date picker and toasts were rendered into `<body>`, so tapping a match did nothing visible. Fix: new `components/ui/portal-container.tsx` (context); the full-screen board provides itself as the portal container, and `Dialog`, `ConfirmDialog` and `JalaliDateTimeInput` portal into it. Success / error messages are shown as a banner inside the board while full screen (toasts stay for the normal view).
- The organizer's board (admin and partner tournament page) now also has the «نمایش تلویزیون (تمام‌صفحه)» and print buttons (`tools`). Players' result reports on the public page work in full screen too.
- Verified: syntax check only (no dependencies here); test: open a tournament board → full screen → tap «ثبت نتیجه» on a match → dialog appears inside → save → banner shows → bracket updates.

## 2026-12-05 (86) — «شانس» renamed to «سهم» in the UI (owner request)

- Every user-facing text and doc of the double-elimination chances feature now says «سهم» (تعداد سهم، جدول سهم ۱، «× سهم»، «۳ سهم»…). Code names (`chanceCount`, `chances`, `chanceTables`) and the DB columns are unchanged, so no migration. Older entries above still use the word «شانس» in their text only as history — it means the same thing as «سهم».

## 2026-12-05 (85) — `pnpm install` no longer fails without DATABASE_URL

- Railway's build ran `pnpm install` (→ `postinstall` → `scripts/prisma-generate.mjs`) before any variables were set and failed with «Cannot resolve environment variable: DATABASE_URL». `prisma generate` does not connect to the database, so the script now falls back to a placeholder URL when `DATABASE_URL` is empty. The real `DATABASE_URL` is still required at run time (`pnpm db:deploy`, `pnpm start`).

## 2026-12-05 (84) — GitHub Actions «Check» workflow

- New `.github/workflows/check.yml`: on every push / pull request (or manually: Actions → Check → Run workflow) GitHub installs the project, applies the migrations to a throw-away PostgreSQL 16, then runs typecheck, lint, unit tests and `pnpm build`. Lets the owner test without Node on his own computer. Not run yet — the first run may show errors in the 79–83 work that was written without dependencies.

## 2026-12-04 (83) — «سهم» mode: organizer sets chances for hand-added players and reserves

- Add-player form (manual / in-person sign-up) has «تعداد سهم» (1..N) when the tournament uses the «سهم» mode. Every row in the participants list has a chance selector before the start (works for hand-added players and for admitted reserves, who join with 1 chance); after the start it shows «× سهم». New action `setParticipantChances` (before the start only; same permission as other participant edits). Bulk add still gives 1 chance.
- Code: `actions.ts` (`addParticipant`, `setParticipantChances`), `manage/controls.tsx`, `manage/pages.tsx`. No migration. Verified: syntax check only (no dependencies here) — run `pnpm check` / build and try it in a `[TEST]` tournament.

## 2026-12-04 (82) — Start preview for every tournament format (owner request)

- The «پیش‌نمایش بازی‌ها و جابه‌جایی بازیکنان» card (before the start, status draft/registration) now shows the **whole plan** for every format, not only round 1: single elimination (all rounds, byes, third place), double elimination (winners bracket, losers bracket, grand final; or a single bracket when the losers bracket is off), «سهم» mode (one section per table + the champions' final with «اول جدول ۱» style placeholders), league (every week's fixtures), groups + knockout (the real groups and the knockout bracket with «اول گروه A» vs «دوم گروه B» placeholders), Swiss (round 1; later rounds depend on results). Leaderboard has no matches.
- Known matches are exactly what the start builds (same engine functions); later rounds show «برندهٔ …» / «بازندهٔ …» (a bye winner is shown by name). Tapping two player chips still swaps their places (draw swap unchanged). Sections are collapsible.
- Code: `src/features/tournaments/preview.ts` (new `StartPreview { sections }` model, `startPreview(t, ids, chances)`), `manage/start-preview.tsx`, `manage/pages.tsx`; `tests/unit/tournament-preview.test.ts` rewritten. Logic was run with plain node against the compiled engine (outputs checked by eye); vitest / `pnpm check` / build / browser were **not** run (no dependencies here).

## 2026-12-04 (81) — Double elimination «سهم» mode (owner request)

- Tournament form (double elimination): «تعداد سهم» (1 = off, max 8) and «صعود از هر جدول». With N > 1 chances the start builds **N parallel double-elimination tables** inside the same tournament (matches carry `groupIndex` = table number, keys `T<k>:…`; table k holds everyone who bought more than k chances; a table with one player has no matches and that player qualifies automatically). The losers-bracket switch is ignored/hidden in this mode; the grand-final option applies per table.
- **Buying chances:** the paid registration box shows «تعداد سهم» buttons (1..N) and the total price; amount = fee × chances (discount codes apply to the total); `TournamentEntry.chances` is copied to `TournamentParticipant.chances` after payment. Chances can only be bought at registration. The player list shows «× سهم».
- **Champions' final:** when all table matches are done, «ساخت فینال قهرمانان» (same button as «شروع مرحلهٔ حذفی» in groups) takes the top K of every table (ranked per table with the normal double-elimination rules), interleaved by table (`knockoutSeeds`) into a single-elimination bracket. One person may hold several seats there (qualified from several tables, owner approved); `separateSelfMatches` stops them meeting themself in round 1 (later rounds: the organizer records the result as usual). Table results lock once the final exists. Final ranks: champions' final order, everyone else shares the next rank.
- Code: `engine.ts` (`chanceTables`, `separateSelfMatches`), `service.ts` (`startTournament`, `startKnockout`, `chanceQualifiers`, `computeRanks`, completion), `entries.ts`, `actions.ts` (`registerPaid`), board/form/widget components. Result locks now use `groupIndex !== null` instead of `stage === "GROUP"` (same behaviour for groups). New columns `tournaments.chanceCount`, `tournament_participants.chances`, `tournament_entries.chances` (migration `20261204150000_tournament_chances`).
- Not done yet: admin cannot set chances for hand-added players (they get 1 chance); paid reserves also get 1 chance.
- Verified: syntax check only. **No** `pnpm check` / build / browser test was possible (no dependencies, no network). Run them and test with a `[TEST]` tournament (3 chances, several players, play tables, build the final) before deploying.

## 2026-12-04 (80) — Double elimination: losers bracket can be turned off (owner request)

- New checkbox «جدول بازندگان فعال باشد» in the tournament form (double elimination only; locked after the start like the other bracket options). Off → the start builds a single-elimination bracket (WINNERS stage only, no third-place match), the board shows it as «جدول حذفی», final ranks use the single-elimination rules; the grand-final options are hidden. Default stays on, so existing tournaments are unchanged.
- New DB column `tournaments.losersBracket` (default true), migration `20261204120000_tournament_losers_bracket`; applied by the normal update command.
- Unit test for the new schema field added. Verified: code review only (no dependencies / no network in this environment) — run `pnpm check`, `pnpm build` and a `[TEST]` double-elimination tournament with the checkbox off before deploying.
- Planned next (not built yet): «سهم» mode — N double-elimination tables per tournament, one table per bought chance, top K of each table into a champions' final (one name may appear twice there).

## 2026-12-04 (79) — Game lists: login required + two customer SMS templates (owner request)

- **Login required** to send a game list: `submitGameRequest` refuses anonymous visitors (server-side), and on the catalog the bar button «ارسال برای پشتیبان» first calls `getGameRequestAuth()`; anonymous → toast + redirect to `/login?next=<catalog page>` (picked games stay on the device, so the customer returns to the same list). Logged-in customers get name / family name / mobile prefilled from their account (saved form values win). The request is always linked to the account.
- **SMS 1 «درخواست بازی شما ثبت شد»** is sent to the mobile typed in the form right after the list is saved (`after()`, never fails the request). **SMS 2 «کنسول شما آماده تحویل است»** is sent when staff press «انجام شد» (only when the status changes to DONE, not when it already was). Code: `src/features/game-requests/sms.ts`; SMS.ir verify templates with the variable `#CODE#` (tracking code `G-xxxxx`).
- New optional `.env` values `SMS_GAME_REQUEST_RECEIVED_TEMPLATE_ID` and `SMS_GAME_REQUEST_READY_TEMPLATE_ID` (unset → no SMS; `SMS_PROVIDER=log` prints to the log). Admin → تنظیمات سایت → پیامک و ایمیل shows both templates and has two new test-SMS options. No migration.
- Verified: code review only — this environment had no `node_modules` and no network, so `pnpm check` / `pnpm build` / browser test were **not** run. Run them on the next machine with dependencies.

## 2026-12-04 (78) — Separate Bale bot for staff (owner request)

- The owner keeps the existing bot for payments only and uses a second bot for two-step login codes and the staff group. New optional `.env` value `BALE_STAFF_BOT_TOKEN`; empty → the payment bot keeps doing both (PROGRESS 77 behaviour).
- `baleWith(token, …)` / `botUsernameOf(token)` in the Bale API module; `src/features/bale/client.ts` sends with the staff token. Own webhook `/api/bale/staff/webhook/<secret>` (secret derived from the staff token; 404 unless a separate staff bot is set), registered with `pnpm bale:webhook staff` (`staff info` / `staff delete`). With a separate staff bot the payment webhook no longer handles link commands and still ignores groups; the staff bot answers other private messages with a short hint. Admin → ربات بله shows the staff bot's username and whether it is separate.
- Verified: `pnpm check` ✓ (568) · `pnpm build` ✓ · browser + two fake bots: the link points to the staff bot, `/start` sent to the payment bot is not used for linking, staff bot links the chat, sends the test code and links the group; group command sent to the payment bot ignored; wrong staff webhook secret → 404. Test data removed.

## 2026-12-04 (77) — Bale bot: two-step login for staff + staff group notifications (owner request)

- **Two-step login (Bale code)** for ADMIN and SUPPORT, set up by each person in Admin → ربات بله (`/admin/bale`): «اتصال حساب بله» opens `https://ble.ir/<bot>?start=u…` (one-time token, 10 min, model `BaleLinkToken`); the bot webhook stores the private chat id on the user (`User.baleChatId`). Then «ارسال کد آزمایشی به بله» + entering it turns the code on (`User.twoFactorBale`), so nobody is locked out by a chat that doesn't receive messages. Off / unlink buttons on the same page; emergency CLI `pnpm admin:2fa-off <mobile|email>` (`scripts/two-factor-off.ts`).
- **Login flow**: `createSession()` now returns `{ secondFactor }`. For staff with the code on it creates a *pending* session (`Session.pendingSecondFactor`, 10 min, code hash bound to the session, 5-minute code, max 5 wrong tries → the pending login is deleted) and sends the code to Bale; `validateSession()` treats pending sessions as logged out, so nothing is reachable until `/login/two-factor` (resend after 60 s, cancel). All entry points use `loginRedirect()`: password, one-time code, password reset and Google. Without `BALE_BOT_TOKEN` on the server the second step is skipped.
- **Staff group notifications**: Admin → ربات بله → «گروه اعلان‌های کارکنان» (ADMIN only): add the bot to a Bale group and send the shown `/connect g…` in it (or enter the numeric group id by hand; it is tested by sending a message). Switches: new game lists (name, mobile, console, every game name, link to Admin → لیست بازی‌ها) and new support messages (customer, message text, link; same 15-minute throttle per conversation as the staff SMS, `notifyStaff`). Test message button. Settings in `site_settings` key `baleNotify` (`src/features/bale/settings.ts`).
- **Bot / webhook**: same bot and webhook as the Bale wallet (`/api/payments/bale/webhook/<secret>`), which now needs only `BALE_BOT_TOKEN`. Staff link commands are handled first (`src/features/bale/updates.ts`); messages in groups are never answered. Pure rules + message texts in `src/features/bale/logic.ts` (unit-tested). Migration `bale_two_factor`. `pnpm maintenance` drops expired link tokens.
- Verified: `pnpm check` ✓ (568) · `pnpm build` ✓ · browser against a fake Bale API with `[TEST]` data: link via webhook `/start` (bad token refused), wrong test code refused, code turned on, group linked with `/connect@bot …` (ordinary group chatter ignored), test message; logout → login → `/login/two-factor`, wrong code refused, right code → `/admin/bale`; a pending session gets only the login redirect from `/admin/users`; normal user logs in without a code; game list and support message arrived in the group with the expected texts; `pnpm admin:2fa-off` works. Test data removed. Not tested against the real Bale servers (unreachable from the dev environment).

## 2026-12-03 (76) — Tournament payments per organizer + how long finished tournaments stay on the site (owner request)

- **Payments per organizer** (Admin → تورنومنت‌ها → پرداخت‌ها): «جمع برای هر برگزارکننده» now also shows the number of tournaments; clicking an organizer (e.g. اتم گیم کلاب) opens «ریز پرداخت‌های …» (`?organizer=<key>`): one block per tournament (link, status, start date — or completion/first payment date —, count and subtotal) with its payments (player, account, amount, paid time, gateway reference). Totals are now computed from all real paid entries, not only the latest 300 listed.
- **«نمایش در سایت بعد از پایان»**: `Tournament.publicDaysAfterEnd` (migration `tournament_public_days`; null = always). Organizer card on the manage page (admin and partner, owner rights, published tournaments): always / right after the end / 1, 3, 7, 14, 30, 90 days, with the current state («تا … در سایت نمایش داده می‌شود» / «از سایت برداشته شده است»). Pure `publicHideAt` / `hiddenFromPublic` (`constants.ts`, unit-tested) filter the public list, the tournament page (and live/embed, which use the same query → 404), and the sitemap. Admin and partner lists keep the tournament with an «مخفی از سایت» badge; results and payments stay in the panels.
- Verified: `pnpm check` ✓ (561) · `pnpm build` ✓ · browser with `[TEST]` data: organizer table (اتم: 2 tournaments / 3 payments; partner: 1 / 1), detail per tournament with dates and subtotals; partner set «بلافاصله بعد از پایان مخفی شود» → gone from /tournaments, page 404, badge in partner and admin lists, other tournaments still shown. Test data removed.

## 2026-12-03 (75) — Discount codes for partner subscriptions (owner request)

- Owner: besides shop / booking / tournament, discount codes should work for partner subscriptions; the admin creates them, and the partner is asked before paying whether they have a code.
- New scope `SUBSCRIPTION` («اشتراک همکاران») in `src/features/discounts/rules.ts` → a fourth checkbox in Admin → کدهای تخفیف (also accepted by `/api/v1/discounts/check`). `DiscountRedemption.partnerSubscriptionId` (migration `discount_subscriptions`); a use stops counting when its subscription is CANCELLED (e.g. an unpaid attempt replaced or expired) — shared filter `COUNTING_REDEMPTIONS` in `service.ts`, also used by the admin usage column.
- Partner panel: «خرید و پرداخت آنلاین» now opens a dialog «خرید اشتراک …» with the required question «کد تخفیف دارید؟» (بله، دارم / نه، ندارم); with a code: «اعمال» previews it (`checkDiscountCode`, scope SUBSCRIPTION), then price / discount / amount to pay; «پرداخت و فعال‌سازی». `buySubscription(planId, discountCode)` re-checks the code under a row lock inside the transaction that creates the payment (discounted amount, gateway minimum 1,000 Toman kept) and the redemption. The subscription note keeps «کد تخفیف …» after payment.
- Verified: `pnpm check` ✓ · `pnpm build` ✓ · browser with the sandbox gateway and `[TEST]` data: admin dialog shows 4 scopes; shop-only code refused («برای اشتراک همکاران قابل استفاده نیست»); 20% code: 500,000 → 400,000 Toman, payment row 400,000; reuse refused while pending and after payment (per-user limit); replacing an unpaid attempt frees the code; fixed code 50,000 off → 450,000; subscriptions activated and queued correctly. Test data removed.

## 2026-12-03 (74) — Next.js security patch 16.4.2 → 16.4.6 (owner approved)

- `next build` on 16.4.2 stopped with Next's "your version is affected by a known security vulnerability" notice. Upgraded `next` and `eslint-config-next` to the latest 16.4 patch (16.4.6) — patch release only, no code changes needed (16.5 not taken: minor upgrade, not needed for the fix).
- Verified: `pnpm check` ✓ (557) · `pnpm build` ✓ twice, no security notice · smoke test `pnpm test:e2e` 84 passed, 0 failed.

## 2026-12-03 (73) — Game Catalog: customers pick games and send the list to staff («لیست بازی‌ها», owner request)

- Owner: customers choose games in the catalog and send them to the admin/support; sending requires first name, last name, mobile and console type; staff see picture + name of each game in a «لیست بازی» section open to ADMIN and SUPPORT.
- Public (`/game-catalog/ps4|ps5`): a «+ / ✓» button on every cover and «افزودن به لیست» in the lightbox; picks are kept on the device (localStorage, shared by the PS4/PS5 pages) and a bottom bar shows the count with «ارسال برای پشتیبان» (kept clear of the support chat button). The form (`src/components/game-catalog/game-request.tsx`) shows the picked covers (removable) and requires نام / نام خانوادگی / موبایل / نوع کنسول (PS4, PS4 Pro, PS5, PS5 Pro, سایر; preselected from the page), optional note; contact details are remembered on the device; success shows a code `G-xxxxx`. Login not required (linked to the account when logged in).
- Server: `src/features/game-requests/` — `submitGameRequest` (Zod, honeypot + min-time, rate limit 6/h and 20/day per IP, hashed IP, games re-read from the catalog, max 40, duplicates dropped); models `GameRequest` + `GameRequestItem` (name/platform snapshot, image kept via `imageId` even if the game is later deleted from the catalog — added to `deleteUnusedMedia` and `pnpm maintenance --media`); migration `game_requests`.
- Admin → «لیست بازی‌ها» (`/admin/game-requests`, ADMIN + SUPPORT): tabs باز / جدید / در حال انجام / انجام شد / همه, search (name, mobile, code, game name), cards with customer, tap-to-call mobile, console, time, note and the game covers with names; buttons «در حال انجام» / «انجام شد» / «برگشت به جدید» (records who handled it), «کپی لیست», internal note; delete is ADMIN-only (audited). Nav badge + chime for new lists (`/api/admin/game-requests/new`), dashboard card «لیست بازی‌های جدید».
- On/off: Admin → تنظیمات سایت → نمایش بخش‌ها → «انتخاب بازی از کاتالوگ و ارسال برای پشتیبان» (on by default; also enforced on the server). Texts: Admin → تنظیمات سایت → «لیست بازی (کاتالوگ)».
- Verified: `pnpm check` ✓ (557) · `pnpm build` ✓ · browser flow with `[TEST]` games: pick on iPhone (cover button + lightbox), required-field errors, send, success code; SUPPORT account sees only «پشتیبانی آنلاین» + «لیست بازی‌ها» (badge ۱), no delete button; ADMIN dashboard card, «انجام شد», handled-by, delete. Test data removed.

## 2026-12-03 (72) — Shop: sub-categories clearly shown under their main category (owner request)

- Owner: «نوشته دیسک بازی بعد زیر ساده نوشته دیسک بازی استوک؛ میخوام زیرمجموعه معلوم شه». `/shop` category list: on desktop sub-categories sit in a nested list under their main category with a green guide line, a dot and smaller text (main categories bold, with a ▾ when they have subs); on phones the main categories stay in one row and choosing one (or one of its subs) opens a second, framed row «زیرمجموعه‌های «…»». Only `src/app/(public)/shop/page.tsx` changed; no data change.
- Also: project memory for new chats now lives in `docs/MEMORY.md` and is updated + pushed after every change.
- Verified: `pnpm check` ✓ (552) · `pnpm build` ✓ · browser check with `[TEST]` categories (desktop + iPhone, no horizontal overflow), test data deleted.

## 2026-11-16 (71) — 3D world: «فوتبال نشسته» mini-game on the FOOTBALLS table (owner request)

- Owner (screenshot of the FOOTBALLS info panel): «برای این هم یه مینی گیم اوکی کن، بازی فوتبال نشسته است». Synced from
  gameatom (phase 26): the FOOTBALLS tables on the upper floor open the new mini-game `seated-football` — seen from
  above, you and the rival ATOM character sit at the ends of the red caged lane; slide the foot and kick, first to 5.
  Three levels, four achievements (one hidden).
- Site: `GAME_NAMES` row «🥅 فوتبال نشسته», minimum round time and a plausibility check for its stats in
  `features/game-rewards/rules.ts` (a win needs exactly 5 goals). No schema change.
- Verified: `pnpm check` ✓ (539) · `pnpm build` ✓ · smoke ✓ (0 failed) · world suites on this site: mini-games 60/60
  (incl. seated football: foot follows the mouse, kick, win, achievement), accessibility 30/30.
## 2026-11-16 (70) — Venue booking by shift, discount codes, public API, payment gateway switch (owner request)

- **Booking** («رزرو», whole club per shift): models `BookingShift` (Persian weekdays, start/end minutes — may run past midnight up to 06:00 —, capacity, price, payment mode `ONLINE_FULL` / `DEPOSIT` (%) / `ON_SITE`), `BookingClosure` (days off), `Booking` (snapshot of shift/time/price, discount, `payNow`, `paidAmount`, status AWAITING_PAYMENT → CONFIRMED → COMPLETED / NO_SHOW, CANCELLED, `refundStatus`, source WEB / ADMIN / API). Pure rules `src/features/booking/rules.ts` (Tehran days, weekday, slots, deposit), service with a row lock on the shift (`createBooking`, `applyBookingPayment` incl. late payments → refund, `changeBookingStatus`, `expireStaleBookings`, also in `pnpm maintenance`). Public `/booking` (day strip, shifts with state, form, discount preview; login required to book), «رزروهای من» `/account/bookings` (cancel unpaid / pay-at-venue bookings before the cut-off), header + mobile menu + footer link «رزرو» (section key `booking`, sitemap), texts in Admin → تنظیمات سایت → رزرو. Admin → رزرو: list (upcoming / today / refunds / past / cancelled), attended / no-show / cancel (paid → refund list), «وجه برگردانده شد», internal note, manual booking; «شیفت‌ها و تنظیمات»: shifts CRUD, days off, days ahead / cut-off hours / payment hold / guests. Payments go through `payments/targets.ts` (kind `booking`, `Payment.bookingId`).
- **Discount codes**: `DiscountCode` (percent with cap or fixed, minimum amount, scopes SHOP / BOOKING / TOURNAMENT, start/end, total and per-user limits) + `DiscountRedemption` (a use stops counting when its order / booking / entry is cancelled). Pure rules `src/features/discounts/rules.ts`, `lockDiscount` (row lock) in the purchase transaction. Used in the shop checkout (same box as the 3D-world cards, one code per order), paid tournament sign-up and bookings; online payments keep at least 1,000 Toman to pay. Admin → کدهای تخفیف (random code button, usage and total discount per code; used codes are only deactivated).
- **Public API v1** for the owner's other apps: keys in Admin → کلیدهای API (`atm_…`, shown once, SHA-256 stored, scopes `booking:read` / `booking:write` / `discount:read`, 120 req/min, revoke), routes `/api/v1/ping`, `/booking/shifts`, `/booking/availability`, `/bookings` (GET/POST), `/bookings/{code}` (GET/PATCH), `/discounts/check`. Documented in `docs/API.md` and on the admin page.
- **Payment gateway switch**: `src/features/payments/index.ts` is now a registry; gateways with credentials in `.env` are listed in Admin → تنظیمات فروش → «درگاه پرداخت» and the admin picks the active one (stored in site setting `payments`; `.env` PAYMENT_PROVIDER is only the default). Fix of the problem reported to the owner: callbacks / webhooks / payment pages and `openGatewayPayment` use the gateway recorded on the payment, so payments started before a switch are still confirmed. `getPaymentProvider()` is async now.
- Header: desktop menu from 1280 px (hamburger below) — with the extra item the labels wrapped at 1024 px.

Verified: unit tests (`booking-discounts.test.ts`: days/times, slots, deposit, shift form, discount rules/form, gateway choice), `pnpm check`, build; browser (production build, dummy Bale credentials): gateway switch, two shifts made in the admin (one past midnight), code TESTOFF, customer booking on mobile with the code (20% off, pay at venue), shift then shows «تکمیل», code refused the second time, deposit shift → 600,000 Toman → Bale payment page, simulated gateway success → CONFIRMED (repeat = already_processed), account page, admin cancel of the paid booking → refund list → refunded; API key made in the UI: no key 401, ping, shifts, availability, POST booking (then full → 409), invalid body 422, PATCH COMPLETED, invalid transition 409, discount check, revoke → 401; cancelling the booking frees the code again. Not tested in the browser: shop checkout and tournament sign-up with a code (same `lockDiscount` path, typecheck + unit rules). Test data removed.


## 2026-11-14 (69) — Tournaments: required fields for hand-added players, settled status, paid reserve list, live page (owner request)

- **Hand-added players** (organizer form «افزودن بازیکن (ثبت‌نام حضوری)») now get the same fields as online sign-up: team members and every sign-up question, required ones enforced on the server (`signupSchema`); the edit dialog can fill answers too. Players with a missing required answer show «اطلاعات ناقص». The bulk paste list stays name-only and is flagged the same way.
- **Settled status**: `TournamentParticipant.settledAt`; each hand-added player has a «تسویه نشده / تسویه شده» switch (`setParticipantSettled`, organizer rights, audited); players who paid online show «پرداخت آنلاین».
- **Paid reserve list** (`Tournament.reserveEnabled`, `TournamentEntry.kind = "RESERVE"`): the start dialog asks «لیست رزرو با پرداخت را فعال کنم؟» (only with an online entry fee; also a checkbox in the form). While it is on, the public page offers «رزرو» (during the tournament, or when registration is full); a reserve pays the entry fee through the normal gateway path but does not join or take a place (`takenPlaces` counts only PARTICIPANT entries). Organizer card «لیست رزرو با پرداخت»: «جایگزین کن» puts a reserve in a player's place (the participant row keeps its bracket position and gets the reserve's name/account/answers; the replaced player's paid entry becomes REFUND_NEEDED), «افزودن به شرکت‌کنندگان» before the start when there is room. Reserves still unused when the tournament completes become REFUND_NEEDED automatically (cancel/delete already did); they appear with a «رزرو» badge in Admin → پرداخت‌های تورنومنت, where the owner refunds them.
- **Live page** `/tournaments/[slug]/live` (noindex): LIVE badge, organizer notice (`Tournament.liveNotice`, set in the organizer's «لینک لایو تورنومنت» card with copy/open buttons), group tables with qualifiers, bracket, matches and results, refreshed every 15 s. The tournament page shows the button «لینک لایو تورنومنت {name}» once it has started.
- Migration `tournament_reserve_settle_live`.

Verified: unit tests (`tournament-reserve.test.ts`), typecheck, lint, build; DB scenario: two reserves paid through `applyEntryPayment` stayed reserves without taking a place, a third one became REFUND_NEEDED when the tournament completed; browser: hand-add blocked without the required phone (browser and server), settled switch, reserve admitted before the start, start dialog question → reserve list on, reserve replaced a player, live notice, public live button → live page shows notice and updated bracket, no horizontal overflow on mobile. Test data removed.

## 2026-11-13 (68) — Homepage tournaments band: editable badge and button (owner request)

- The yellow «به‌زودی» badge and the «مشاهدهٔ تورنومنت‌ها» button text of the homepage tournaments band were fixed in code. Now Admin → تنظیمات سایت → صفحهٔ اصلی has «برچسب زرد بالای بخش تورنومنت» (default empty = no badge, since tournaments are live) and «متن دکمهٔ بخش تورنومنت»; the default band text no longer says the section is being prepared.

Verified: typecheck, lint, tests, build; browser: no badge by default, after saving a badge and button text in the admin they show on the homepage. Test data removed.

## 2026-11-13 (67) — Tournaments: registration open / close dates (owner request)

- `Tournament.registrationOpensAt` / `registrationClosesAt` (both optional; migration `tournament_registration_window`), set with the Shamsi date picker in the tournament form (validated: close after open, not after the start). `registrationPhase()` (pure, `constants.ts`) gates every online sign-up path (free, paid, waiting list) on the server with a clear message; the public page shows «ثبت‌نام از … تا …», hides the form before the window («ثبت‌نام از … شروع می‌شود») and after it («مهلت ثبت‌نام تمام شده است»); registered / waitlisted players still see their own status; the tournaments list shows «ثبت‌نام تا …». Organizers can still add players by hand at any time before the start.

Verified: unit tests (`tournament-registration-window.test.ts`), typecheck, lint, build; browser: notice and no form before the window, dates shown in the form, clearing the open date → form appears and a player registers, list label. Test data removed.

## 2026-11-12 (66) — Tournaments: preview the draw and swap players before the start (owner request)

- Organizer page, while the tournament is draft / registration open: «پیش‌نمایش جدول و جابه‌جایی بازیکنان» shows exactly what the start will build from the current participant order — first-round pairs for single/double elimination (with byes), round-1 pairs + bye for Swiss, group members for groups + knockout (round robin / leaderboard have nothing to arrange). Tap one player, then another, to swap their places (`swapParticipants` action: same tournament, organizer/co-organizer rights, only before the start, audited). Pure `src/features/tournaments/preview.ts` uses the same engine functions as `startTournament`.

Verified: unit tests (`tournament-preview.test.ts`), typecheck, lint, build; DB scenario for all four formats — after a swap, the real start produced exactly the previewed pairs / groups; browser: swap two players from the card, toast, updated pairs, mobile width OK. Test data removed.

## 2026-11-11 (65) — A wrong GameNet setting no longer takes the site down

- Live incident: `GAMENET_APP_DOWNLOAD_URL` held placeholder text → env validation threw inside the instrumentation hook → every request answered "Internal Server Error". Fix in `src/lib/env.ts`: the GameNet settings are "optional feature" values — an invalid one (or only one of URL/KEY) is ignored with a warning in the log (`[env] … is ignored`, value never printed) and the GameNet section stays off; required settings still fail fast.

Verified: unit tests (new `env-optional.test.ts`), typecheck, lint, build; production build started with a placeholder download URL → homepage 200 and the warning in the log.

## 2026-11-11 (64) — GameNet software account via the license server API (owner's patch)

- Applied the owner's patch «Partner area: GameNet software account via the license server API» (from the session that built the license server; replaces an earlier admin-login approach that would not work with the panel's two-step login): features `GAMENET_APP` / `GAMENET_REMOTE`, `src/features/gamenet-license/` (API-key client for `/api/v1`, partner card to create the app account with own username/password and change it, sync after purchase/grant/cancel/approve/suspend and daily in `pnpm maintenance`). Env `GAMENET_LICENSE_API_URL` + `GAMENET_LICENSE_API_KEY` (`gnk_…`), optional `GAMENET_APP_DOWNLOAD_URL`.
- Small additions after reading the API documentation: the base URL may be given with or without `/api/v1`; the daily sync waits ~1 s between partners (2 requests each; server limit 120/min).

Verified: typecheck, lint, unit tests, build; client + sync against a stub server built from the API documentation (create, `external_exists`, password, renewal end date, cancel → expired, partner suspended → suspended, partner card data). Not yet tested against the real license server (its `/api/v1` is not on GitHub yet).

## 2026-11-11 (63) — Server status page: less server detail, no pause button (owner request)

- Removed from Admin → وضعیت سرور (page and API): host name, OS, kernel, boot uptime, CPU model, Node.js and PostgreSQL versions. Removed the «توقف» button (it only paused the page's refresh, but looked like it could stop the server); live updates simply run while the page is open. Empty charts show a dashed placeholder instead of grid lines.

Verified: typecheck, lint, unit tests, build; browser: no pause button, API returns only `host.cores`, no OS/version text on the page.

## 2026-11-08 (62) — Server status dashboard in the admin panel (owner request: «داشبورد رم، CPU، حافظه… روی سرور نه، توی جای دیگه»)

- **Admin → وضعیت سرور** (`/admin/server`, ADMIN only, new nav item; mobile-friendly): the site measures the server it runs on, so the owner sees it in any browser without logging into the server. Nothing extra to install: the normal update command is enough.
  - Live (every 5 s while the tab is visible; pause button): CPU % (+ per core, load average), RAM (used = total − available, cache, swap), every real disk (df-style %), network down/up rate and totals since boot, the 8 biggest programs grouped by name (RAM + CPU share; names only — never command lines), site process memory/uptime, database size/latency/connections/version, uploaded files total, backups folder size and last database backup. Coloured meters with text labels (عادی / زیاد / بحرانی), thresholds in `parse.ts` (`THRESHOLDS`).
  - History: `ServerMetric` (migration `server_metrics`), one row per minute written by `src/features/server-status/sampler.ts`, started once per server process from `src/instrumentation.ts` (Node runtime only, skipped during `next build`; timer unref'd; failures logged once). Charts for 1 h / 24 h / 7 d / 30 d (buckets via `date_bin`, ≤ 400 points): CPU, RAM, disk, network — hand-written SVG (`components/admin/server/charts.tsx`, no chart library): hairline grid, 2 px lines, gaps drawn where the site was down, crosshair readout on hover/touch/arrow keys, table view under each chart. Colours from new `--chart-*` tokens (series pair validated for colour-blind separation).
  - Admin dashboard: a «وضعیت سرور» strip with the latest CPU/RAM/disk sample.
  - `pnpm maintenance` deletes samples older than 31 days. API: `/api/admin/server?part=live|details|history&range=` (ADMIN, `no-store`). Parsers are pure (`parse.ts`, `chart-math.ts`, `format.ts`) and unit-tested.

Verified: typecheck, lint, unit tests (new `server-status.test.ts`), build (no file-tracing warnings; sampler does not run during the build); on the running build the sampler stored a real row after one minute, anonymous API 403 / page → login; browser (desktop 1360 + 1280, mobile 390): tiles, live updates every 5 s, sparklines, range switch, hover + keyboard readouts, table view, no overflow. Temporary `[TEST]` admin and synthetic samples removed.

## 2026-11-05 (61) — Catalog sort order + Shamsi date picker for tournaments (owner request)

- **Game Catalog order:** public pages (`/game-catalog/ps4|ps5`) get «ترتیب نمایش»: دسته‌بندی (original grouped view) / الفبا (A تا Z) / جدیدترین. A–Z and newest show one list across categories (category chips still filter); the visitor's choice is remembered on the device (`useSyncExternalStore` + localStorage, server render = category). Admin game list: «جدیدترین» (default, as before) / «الفبا». Pure helper `src/features/game-catalog/sort.ts` (Intl.Collator en+fa, numeric; "newest" by `position` = insertion order, so batch imports don't tie).
- **Tournament times in Shamsi:** new `JalaliDateTimeInput` (`src/components/ui/jalali-datetime-input.tsx`, Radix popover): Persian month grid (week starts Saturday, Fridays red, today marked), hour/minute selects, «امروز», clear. Used for the tournament start time and the per-match time. Value format unchanged ("yyyy-MM-ddTHH:mm", Iran time +03:30), so server code is unchanged. Conversion `src/lib/jalali.ts` (jalaali algorithm), checked day by day against the browser's `fa-IR-u-ca-persian` calendar for 2015–2040.

Verified: typecheck, lint, 503 unit tests (new `jalali.test.ts`, `catalog-sort.test.ts`), build; browser: catalog A–Z / newest / remembered choice / lightbox, admin sort; tournament form picked «جمعه ۲۰ آذر ۱۴۰۵ — ساعت ۲۰:۳۰» → stored 17:00 UTC and shown the same after saving. Test data removed.

## 2026-11-05 (60) — Tournaments: Challonge-style phase 3 (community features)

- **Co-organizers** (`TournamentCoOrganizer`): the owner (admin / organizing partner) adds any active account by email or mobile (max 10). `permissions.ts` now has roles: `owner` (everything) and `co` (results, participants, check-in, disqualify, start/reset, Swiss/leaderboard, exports). Settings, publish/draft/cancel, delete, payments card and the co-organizer list need `manageableTournament(user, id, "owner")`. Co-organizers work from **«حساب کاربری ← تورنومنت‌های من»** (`/account/tournaments`, `/account/tournaments/[id]`), which also lists the user's own registrations and waiting-list places.
- **Teams** (`Tournament.teamSize`, `TournamentParticipant.members`): the captain registers a team name plus the other members; members are shown under the name on the public list; organizers can rename / edit members (pencil button, `updateParticipant`).
- **Custom sign-up questions** (`signupQuestions`, max 5, optional/required): answers stored as `[{q, a}]` on the participant (copied from `TournamentEntry` after a paid registration), shown only to organizers (`getTournamentPrivate`, never in the cached public view) and in the CSV export.
- **Waiting list** (`TournamentWaitlist`, `waitlistEnabled`, free tournaments only): when full, sign-ups join the list; `promoteWaitlist` fills free places in arrival order after a withdrawal / removal, a bigger capacity, or reopening registration (name clash → «نام (۲)»). Cleared when the tournament starts. Players see their position and can leave.
- **Player result reports** (`allowPlayerReports`; claim fields on `TournamentMatch`): a player reports their own match; the result is applied only when the opponent confirms, both send the same result, or an organizer approves (organizer dialog shows the report with approve / reject). Forfeits stay organizer-only. Any change to a match clears its pending report.
- **Predictions** (`allowPredictions`, `TournamentPrediction` with the predicted participant): logged-in visitors pick winners of open matches (not underway, not their own), see the split in %, and a top-10 predictors table (first name only; forfeits not scored; stale picks after bracket corrections ignored — `predictions.ts`). Loaded per visitor via `getPredictionBoard` (not cached).
- **CSV export** for Excel (`/api/tournaments/[id]/export?kind=participants|matches|standings`, organizers only, UTF-8 BOM, formula-injection safe — `src/lib/csv.ts`).
- **Embed** `/embed/tournaments/[slug]`: bracket only, live refresh, link back; the only path other sites may frame (`frame-ancestors *`, no `X-Frame-Options`; everything else stays `DENY`). The organizer page shows the `<iframe>` code.
- Fix: scores inside Persian text (set scores, player reports) are now rendered in their own LTR element — the invisible isolate marks used in phase 1 were ignored by Chromium and showed «1-3» for 3-1.
- Migration `tournament_phase3`.

Verified: typecheck, lint, 498 unit tests (new `tournament-phase3.test.ts`), build; DB scenario (roles owner/co/none, waitlist promotion with name clash and answers, prediction rules, report → mismatch → matching report applied, organizer approval, reset clears predictions); browser: team sign-up with required question, waitlist, organizer sees answers/members/waitlist, add co-organizer, CSV (organizer 200 / anonymous 404), co-organizer page without settings/delete starts the tournament, fan prediction + ranking, player report → opponent confirms, embed headers, mobile width. Test data removed.

## 2026-11-05 (59) — Tournaments: Challonge-style phase 2 (Swiss, leaderboard, grand-final and tie-break options)

- **Swiss format** (`SWISS`): rounds = `swissRounds` or automatic ⌈log2 n⌉ (`swissRoundCount`). Round 1 pairs top half vs bottom half; later rounds pair neighbours in the table with no rematches (`swissPairings`, bounded backtracking, rematch only if nothing else is possible). Odd count → bye (auto win) for the lowest-ranked player without one, stored as a match with `player2Bye`. Table `swissStandings`: points, **Buchholz**, goal difference, goals, seed. Organizer presses «جفت کردن دور بعد» (`nextSwissRound`) once every match of the round is decided; the tournament completes after the last planned round. Disqualified players are skipped in pairings.
- **Leaderboard format** (`LEADERBOARD`, battle royale / racing): no matches; organizer enters points per player per round in an editable grid (saved on blur, `TournamentPoints`, `setLeaderboardPoints`), can add rounds (max 50), «پایان و ثبت رتبه‌ها» sets final ranks by total (equal totals share a rank, `leaderboardTable`), «بازگشایی برای اصلاح» reopens. Reset deletes the points.
- **Double elimination grand final** (`grandFinal`): reset (standard), single game, or none (winners-bracket champion wins; losers final decides 2nd).
- **Round robin / groups tie-break** (`tiebreak`): goal difference first, or head-to-head first.
- Form shows the options per format; they are locked after start like the other structural fields. Migration `tournament_phase2`.
- Also added the two formats to the 3D world events board labels (`src/atom-world/data/events.ts`, otherwise those tournaments were skipped) — copy the same change to `mrx8384/gameatom`.

Verified: typecheck, lint, 489 unit tests (new `tournament-phase2.test.ts`: Swiss no-rematch/bye playouts for 2–33 players, Buchholz, grand-final modes play out, tie-break orders, leaderboard ranks, schema), build; DB scenario: Swiss 5 players → 3 rounds, 3 byes to different players, no rematch, completed with ranks, extra round refused; DE none/single complete with ranks; RR head-to-head; leaderboard points/clear/add round/finish/reopen/reset. Browser (desktop + mobile): Swiss table and rounds, draw allowed, «جفت کردن دور» disabled until the round is done then pairs round 2; leaderboard grid save, add round, finish → podium and ranked public table; form options. Test data removed.

Phase 3 done — PROGRESS 60.

## 2026-11-05 (58) — Tournaments: Challonge-style phase 1 (owner request: «تمامی کارهایی که داخل challonge.com می‌شود»)

Gap list vs Challonge, split in phases. **Phase 1 (this entry):**
- **Match management:** «در حال بازی» (`underwayAt`, highlighted card + live strip on the public page), station/console (`station`) and planned time (`scheduledAt`) per match; results as score, **game/set scores** (`setScores` "3-1,2-3"; sets won become the score; `parseSetScores`, Persian digits ok) or **forfeit win** (`forfeit`, no score; counts as win/loss in standings via `ResultRow.winner`). Result dialog with three modes + details box.
- **Disqualify during the tournament** (`disqualifiedAt`; `disqualifyParticipant` / `reinstateParticipant`): `autoForfeit` gives every ready match of a disqualified player to the opponent, now and whenever the bracket brings them a new match (works for elimination, double elimination incl. losers bracket, round robin, groups). Reset clears it. Public list strikes the name.
- **Check-in:** `Tournament.checkInMinutes`; window = N minutes before `startsAt` (`checkInOpen`); players confirm on the tournament page, organizers can confirm per player; starting removes those not checked in (paid entries → REFUND_NEEDED), start dialog warns with the count.
- **Bracket view:** `bracket-layout.ts` (pure, tested) — columns right-to-left, each match midway between its feeders, SVG connector lines (green when decided), fixed-size cards; «نمایش تلویزیون» (full screen) and «چاپ جدول» (header/footer/support widget hidden in print).
- Migration `tournament_match_details`.

Next phases: (2) Swiss, free-for-all/leaderboard, double-elimination grand-final options, round-robin tie-break options; (3) player self-reporting with organizer approval, teams, custom sign-up questions, co-organizers, waitlist, CSV export, embed widget, predictions.

Verified: typecheck, lint, 462 unit tests (new `tournament-phase1.test.ts`), build; DB scenario: double elimination with a player disqualified at the start → both of his matches forfeited, tournament completed; round robin DQ mid-way → remaining matches forfeited, ranks computed; check-in removed the 3 unconfirmed players; underway/station saved and cleared by the result. Browser: bracket lines, set scores and forfeit labels, result dialog modes, disqualify, public check-in and organizer count, print hides site chrome. Test data removed.

## 2026-11-05 (57) — Gamepad tester moved from Tournaments to the partner area (owner request)

- `/tournaments/gamepad-tester` page removed; the tester lives only at `/partner/gamepad-tester` (partner area, partner's own look while subscribed; access unchanged: partners with the entitlement + admins). Old links get a permanent redirect (`redirects()` in `next.config.ts`); the tester CSP rule now targets `/partner/gamepad-tester` only.
- Removed: the «تست دسته» button on `/tournaments`, the sitemap entry (private page now), the special case in `visibleLinks` and the smoke-test URL. Footer «خدمات» link → `/partner/gamepad-tester` («تست دسته (همکاران)»). Admin → همکاران has a «تست دسته» button.

Verified: typecheck, lint, 457 unit tests, build; old URL → 308 to the new one, guests → login, `/tournaments` and the sitemap no longer mention the old page; browser (admin): Admin → همکاران → تست دسته opens the tester, simulated DS4 connects, Xbox tab works, no errors. Test data removed.

## 2026-11-04 (56) — PlayStation tool rebuilt as part of the site (owner request: «مثل تست دسته xbox باشه جزو سایت باشه»)

- New native screen `src/components/gamepad-tester/playstation/ps-tool.tsx` (site components, Persian): connect over WebHID (USB only — Bluetooth refused, clones and outdated DualSense firmware lock calibration, Edge/VR2 notices, unsaved-changes notice), controller info (+ «نمایش همه»), NVS status, battery, live controller drawing (`ControllerPicture`), stick dials with normal / 10× zoom / circularity (`stick-dials.tsx`, drawn by the original `stick-renderer.js`), centre calibration (four-step wizard; DualSense also «کالیبرهٔ سریع»), range calibration (4 turns per stick, Done after ≤ 15 s, «keep rotating» hint), failed-range detection, «ذخیرهٔ دائمی» (Edge progress), reboot with confirmation, auto-reset when the cable is pulled. Same steps and order as the original's core.js / calib-center-modal.js / calib-range-modal.js; the DualSense calibration snapshot (`FinetuneHistory.save`) is still taken on connect so «Restore calibration» keeps working.
- All controller communication is the original unmodified code, imported from `vendor/dualshock-tools/js` via the `@ds-tools/*` path alias (allowJs). Only change there: `controller-manager.js` accepts an `onChangesStateUpdate` hook instead of touching the old page's Save button (recorded in `ATOM_CHANGES.md`). Texts come from `lang/fa_fa.json` (`src/features/gamepad-tester/ps-i18n.ts`).
- Fine-tuning, quick tests (lights, speaker, mic, haptics, adaptive triggers, IMU, touchpad, USB), restore calibration and debug: «قابلیت‌های پیشرفته» opens the full original tool in place (the native screen disconnects first). Phase 2 can rebuild these natively.
- `ControllerPicture`: Sony drawings coloured like the original (body, outlines, infills) so the DS4 no longer renders black.

Verified: typecheck, lint, unit tests, build; browser with a simulated DualShock 4 V2 on WebHID (test-only script answering the real feature reports and modelling the 0x90/0x91/0x92 calibration status): connect → info (board JDM-040, BT address, NVS locked) → Cross lights up → centre calibration sent `90: 1,1,1 | 3,1,1 ×4 | 2,1,1` → Save enabled + badge → range calibration with rotating sticks `90: 1,1,2 | 2,1,2`, progress 100 %, Done → save sent `a0: 10,2,3e,71,7f,89 | 10,1,0` and cleared the badge → unplug returned to the start screen; no console errors. Not tried on a real controller (none in the sandbox).

## 2026-11-04 (55) — Calibration tool in the site's design (owner request)

The vendored DualShock Calibration GUI (PROGRESS 54) now looks like the rest of the site: `vendor/dualshock-tools/css/atom-theme.css` (Vazirmatn self-hosted in `lib/fonts`, brand colours for Bootstrap's light/dark themes, black-on-green buttons, site radius/shadows, green tabs/switches/focus), controller drawing and stick dot colours switched to the site greens (`core.js`, `stick-renderer.js`, display only), iframe on the cream background with the card shadow. Recorded in `ATOM_CHANGES.md`.

Verified: build; browser: the tool renders in Vazirmatn (font loaded), connect button in brand green, welcome dialog and warnings in the site style, no requests to other hosts.

## 2026-11-04 (54) — Full PlayStation calibration tool + Xbox test with real controller drawings (owner request)

The owner asked for a tool «کامل شبیه» dualshock-tools.github.io (screenshots: connect, controller info, calibrate stick centre / range, fine-tune, save permanently, restore, reboot, joystick info with circularity, quick test, debug) plus an Xbox test, with controllers drawn like the real ones. This also settles the open decision on WebHID calibration (PROGRESS 16).

- **PlayStation (DS4, DualSense, DualSense Edge, VR2):** the MIT-licensed DualShock Calibration GUI 2.35 is vendored in `vendor/dualshock-tools/` (see its `ATOM_CHANGES.md`): no CDNs (local Bootstrap/jQuery/Font Awesome, SRI verified), analytics that posted controller data to the author's server disabled, Google Analytics removed, Persian by default with the 271 missing strings translated, SCSS hand-converted. Its HID protocol code is used unchanged (not re-implemented) to avoid damaging controllers. Our build does not run its toolchain.
- Served by `src/app/gamepad-tools/[...path]/route.ts` only to users allowed to use the tester (`getGamepadAccess` → `canUseGamepadTester`), path-safe (`resolveToolFile`, unit-tested). CSP: tester pages may frame `'self'`; `/gamepad-tools/*` may be framed by this site only (`frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`); everything else unchanged.
- **Tester page** (`/tournaments/gamepad-tester`, `/partner/gamepad-tester`): `GamepadTools` with two tabs — «پلی‌استیشن — کالیبره و تست کامل» (the tool in an iframe with `allow="hid"`; needs desktop Chrome/Edge + USB) and «ایکس‌باکس و سایر دسته‌ها — تست» (our Gamepad API tester). Xbox controllers cannot be calibrated from a browser (no WebHID access), so that tab tests only.
- **Real controller drawings** (`controller-picture.tsx`): DualSense / Edge / DualShock 4 use the tool's SVGs; Xbox is our own drawing (offset sticks, coloured ABXY, guide, View/Menu/Share, bumpers, triggers with %). Pressed buttons light up (ABXY in their own colour), triggers fill, sticks move.

Verified: typecheck, lint, unit tests (`gamepad-tools.test.ts`), build; browser (admin): `/gamepad-tools/index.html` is 403 for guests; the tool loads in the iframe in Persian/RTL with Bootstrap + jQuery, WebHID available, no requests to other hosts, no console errors or 404s; fake Xbox / DualSense pads light the right parts of the right drawing. Real controllers were not available in the sandbox — calibration itself must be tried on a real controller (USB, Chrome/Edge).

## 2026-11-04 (53) — Partner prices (owner request)

- `Product.partnerPrice` (optional, below the sale price; product form «قیمت همکار») and `PartnerProfile.showPartnerPrices` (migration `partner_prices`).
- Who sees it: approved, active partners the admin chose — **not** tied to a subscription. The approval dialog (`review-actions.tsx`) asks «قیمت همکاری را هم به این همکار نشان بده» (`reviewPartner(..., { showPartnerPrices })`); switch «نمایش قیمت همکاری» on `/admin/partners/[id]` (`setPartnerPricesVisible`, audited) and a «قیمت همکار» badge in the list. Partner dashboard tells them when it is on.
- Shown per request only (`src/features/partners/pricing.ts`: `canSeePartnerPrices`, `partnerPricesForRequest` one query per request; `PartnerPriceLine` in `<Suspense>` on product cards and the product page) — never in cached pages or JSON-LD.
- Charged: cart (`getCartView`, «قیمت همکار» badge) and `placeOrder` use `effectiveUnitPrice` (pure, `src/features/store/partner-price.ts`); the order line snapshots the partner price.

Verified: typecheck, lint, 454 unit tests, build; browser: partner before approval sees nothing → approved with the box ticked → sees «قیمت همکار» on /shop and the product page; normal customer and guest do not; cart/checkout show 80,000 instead of 100,000 Toman and the order line was stored at the partner price; admin switch off/on hides/shows it; product form keeps the value. Test data removed.

## 2026-11-04 (52) — Partner area with the partner's own brand; automatic product codes (owner request)

**White-label partner area.** `/partner/**` moved from `(public)` to its own route group `(partner)` (URLs unchanged) with `src/components/partners/partner-shell.tsx`: while the partner is APPROVED, active and has a current subscription (`getPartnerBranding`, `src/features/partners/branding.ts`), the header shows only their logo/name and a partner nav (داشبورد · تورنومنت‌ها · تست دسته), the footer only their name — no Atom logo. Otherwise the normal site header/footer. A neutral skeleton bar is the loading fallback (no Atom-logo flash). Tab icon: `/partner/brand-icon` redirects to the partner's approved logo (or a neutral `public/partner-icon.svg`; the site icon for non-white-label users); the root `favicon.ico` link is still emitted before it. New `/partner/gamepad-tester` (same tester, inside the partner area); the dashboard links to it.

**Partner logo with approval.** `PartnerProfile.logoId` (approved), `pendingLogoId`, `logoSubmittedAt`, `logoRejectReason` (migration `partner_logo`; both Media relations added to `deleteUnusedMedia` and maintenance). Partner: «لوگوی شما» card on `/partner` (send, take back, see rejection reason) → `submitPartnerLogo` (approved partners, re-encoded WebP ≤ 600 px, folder `partners`). Admin: «لوگوی همکار» card on `/admin/partners/[id]` (approve = replace, reject with reason, remove current) and a «لوگوی جدید در انتظار تأیید» box + badge on `/admin/partners`. All in `src/features/partners/logo-actions.ts`, audited.

**Product codes.** SKU may be left empty: the server assigns the next `ATM-00001…` (`src/features/store/sku.ts` pure + `sku-server.ts`), also on edit when cleared; «ساخت خودکار» button fills the field (`suggestSku`) and manual codes still work.

Verified: typecheck, lint, 452 unit tests, build; browser: partner without subscription sees the site header (Atom logo), subscribed partner sees no Atom logo on /partner, /partner/tournaments, /partner/gamepad-tester (phone width OK); logo sent → pending → admin list notice → approved → shown in the partner header and tab icon; products saved with empty code got ATM-00001/2/3. Test data and the test upload removed.

## 2026-11-04 (51) — Online subscription purchase + tournament entry fees (owner request)

The owner connected the Bale wallet gateway and asked that (1) partners can buy subscriptions and (2) tournaments — by Atom or by partners — take the entry fee online.

**One payment layer** (`src/features/payments/targets.ts`): a `Payment` pays for an order (`orderId`), a subscription (`PartnerSubscription.paymentId`) or a tournament entry (`TournamentEntry.paymentId`). `findPaymentTarget` gives the owner, title («سفارش …», «اشتراک …», «ثبت‌نام تورنومنت …»), whether it is still payable, the return page and `needsRefund`; `applyGatewayResult` dispatches the verified result; `openGatewayPayment` registers it with the provider. The callback route, Bale bot (invoice title, pre-checkout, confirmations), Bale payment page and status poll use it; orders' `startPayment` too. `checkPreCheckout` now takes `open` instead of order fields.

**Subscriptions:** `SUBSCRIPTION_PURCHASE_ENABLED = true`; a plan is sold online only when the admin ticks «قابل خرید آنلاین» (`isActive`, needs price > 0). `buySubscription` (approved partners) creates an INACTIVE subscription + payment (20-min window, earlier unpaid attempt replaced); on payment it becomes ACTIVE, queued after the current period (`nextGrantStart`, partner row lock). Partner page shows the buy button and the result; public `/partners` links to the partner panel.

**Tournaments:** `Tournament.entryFee` (form: «هزینهٔ ثبت‌نام آنلاین — تومان»; only with online registration). Paid registration holds a place 20 min (`TournamentEntry` AWAITING_PAYMENT, counted with participants for capacity); after payment the participant is added inside a tournament lock. If that is impossible (closed, full, name/user taken, tournament deleted) the entry becomes REFUND_NEEDED and the player is told the money will be returned. Removing a paid player, cancelling or deleting an unfinished tournament marks PAID entries REFUND_NEEDED; paid players can't self-withdraw (support). Entries keep the tournament name and survive deletion. Organizer page: «پرداخت‌های ثبت‌نام» card; admin `/admin/tournaments/payments`: refunds («بازپرداخت شد» records a refund done outside the site) and per-organizer totals (the money reaches the site's gateway account; partners are settled by the owner). Maintenance expires unpaid entries and subscription purchases. Accounts with paid entries are not deleted; abandoned entries are removed with the account.

With a `WALLET-TEST-…` token only admins can pay (all kinds).

Verified: typecheck, lint, 450 unit tests (new `tournament-fee.test.ts`), build; browser + mocked Bale API with a non-test token: partner bought a plan (invoice, pre-checkout, confirmation → subscription active, «برگزاری فعال»), player paid a tournament fee (added, paid badge, no self-withdraw), second player paid after the organizer filled the last place (refund notice, REFUND_NEEDED → marked refunded by admin, per-organizer total), store order still paid end-to-end. Test data removed.

## 2026-11-04 (50) — Partner accounts deletable; checkout on phones (owner reports)

- **Deleting partner accounts:** the owner made a partner account for testing and could not delete it. `deletionBlocker` no longer blocks a partner file; it still blocks admins, accounts with orders, and partners with a paid subscription (`paymentId`). The partner file and free subscriptions are removed with the account (cascade); tournaments it organized stay (`organizerId` → null) for admins to manage. The confirm text says so. Automatic inactive cleanup still never touches partners.
- **Checkout on phones:** the page was 444 px wide on a 390 px phone (form cut off on the left). The grid lacked `grid-cols-1`/`minmax(0,1fr)` and the long product name in the summary (`truncate` without `min-w-0`) set the min width. Fixed in `checkout-form.tsx` (plus `min-w-0` on the code input, wrapping address line) and the same grid rule in `order-details.tsx` and the admin order page. The pay button now wraps its label (it was clipped) and reads «پرداخت با …» instead of nested parentheses.

Verified: typecheck, lint, 446 unit tests, build; browser tests on iPhone 13 emulation (cart/checkout/Bale page all 390/390 wide) and a `[TEST]` partner with a free subscription and tournament (deleted; tournament kept); test data removed.

## 2026-11-04 (49) — Deleting test orders (owner request)

The owner placed two purchases with the Bale test token and could not remove them. Instead of a new "developer" role (which could delete real sales too), orders now carry `Order.isTest`:
- set automatically in `placeOrder` when the payment provider is in test mode (`testMode`);
- migration `order_is_test` backfills existing orders that have `bale`/`sandbox` payments (so the two Bale test orders are already marked; the real Bale token has not been used yet);
- `deleteTestOrder` (`src/features/orders/admin-actions.ts`, ADMIN only): refuses non-test orders; cancels via `cancelOrderTx` (stock + reward card back) or, for shipped/delivered, returns stock with a CORRECTION movement; deletes payments and the order; keeps inventory movements with a note; audit `orders.test_deleted`;
- admin orders list + detail show «آزمایشی»; detail has «حذف سفارش آزمایشی» with confirm; dashboard 30-day sales excludes test orders.

Verified: typecheck, lint, 446 unit tests, build; browser test with `[TEST]` data (test order deleted, stock restored, payment removed, audit written; real order shows no delete button); test data removed.

## 2026-11-04 (48) — «پرداخت با کیف پول بله» (owner request, Bale bot wallet payments)

- Owner created a Bale bot wallet and pasted the payment section of docs.bale.ai (docs host blocked in the sandbox).
  New `PaymentProvider` `bale` (`src/features/payments/providers/bale/`): `createPayment` makes a random code
  (`ATOM…`) and sends the customer to `/payments/bale?code=…` (login + order owner only) → «پرداخت در بله» opens
  `https://ble.ir/<bot>?start=<code>` (bot username from `getMe`; the code can also be pasted to the bot) → the
  webhook (`/api/payments/bale/webhook/<secret>`, secret = sha256 of the bot token, 404 otherwise) answers `/start` with
  `sendInvoice` (Rials, payload = code) → `pre_checkout_query` approved only for an open, unexpired order with the
  exact amount (`answerPreCheckoutQuery`, < 10 s) → `successful_payment` → `inquireTransaction` must say `paid` for the
  same amount → existing `applyPaymentResult` (idempotent) marks the order PAID; bot confirms with the tracking code.
  The transaction id is stored first, so `/api/payments/bale/status` (polled by the page every 3 s) re-checks if Bale
  was unreachable. Pure rules in `logic.ts` (unit-tested).
- Test token `WALLET-TEST-…` (no money moves): provider `testMode`; `placeOrder` / `retryPayment` refuse non-admins,
  payment page shows «حالت آزمایشی». `pnpm bale:webhook [info|delete]` registers the webhook (token never printed).
- Verified: `pnpm check` ✓ (446, new `tests/unit/bale-payments.test.ts`) · `pnpm build` ✓ · smoke 89/89 · end to end on
  the production build with tapi.bale.ai stubbed in a test-only `--import` preload (Bale is blocked in the sandbox):
  customer refused in test mode; admin order → payment page with bot link and test notice → `/start` → sendInvoice
  (12 500 000 Rials, test token, payload = code) → wrong amount refused, right amount approved → successful_payment →
  inquireTransaction(tx-123) → order PAID, page redirected to the order, bot message with tracking code; duplicate
  update ignored; wrong webhook secret 404. Test data removed. Not yet tried against the real Bale API.

## 2026-11-03 (47) — Performance / PageSpeed pass (owner request)

- PageSpeed Insights API refused (daily quota of the shared sandbox address), so Lighthouse 12 (same engine, mobile
  preset) was run against a production build with six temporary `[TEST]` products with real images.
- Images: public pages no longer use `unoptimized`; Next's optimizer resizes uploads and public photos per screen
  (`images.localPatterns` /media, /brand, /atom-world; AVIF/WebP; 31-day cache — media keys are immutable). Catalog
  PS5 page 1145 KB → 639 KB, shop 748 → 581 KB, homepage 694 → 564 KB. First product cards (shop) and first catalog
  covers load with priority instead of lazily.
- Layout shift: public `<main>` has `min-h-svh`, so the footer stays below the screen while pages stream (shop CLS
  0.111 → 0, park 0.124 → 0); park skeleton taller.
- SEO/a11y: descriptive link texts («مشاهدهٔ تورنومنت‌ها», «بیشتر دربارهٔ اتم گیم کلاب»), contact heading order
  (h1 → h2), shop sr-only h2 before product cards, catalog cover `alt=""` (the name is already the button text).
- Result (Lighthouse mobile, perf/a11y/best-practices/SEO): home 91/100/100/100, shop 92/100/100/100, catalog PS5
  87/100/100/100, park 89/100/100/100, contact 92/100/100/100; CLS 0 on all. Remaining LCP (~3.3–4 s in the simulated
  slow-4G lab run) comes from request-time streaming of data sections and the hero logo request; real-user numbers
  depend on ArvanCloud. `pnpm check` ✓ (441) · build ✓ · smoke 89/89. Test products removed.

## 2026-11-02 (48) — 3D world: painting moved off the gaming-center stair doorway (owner request)

- Owner (phone screenshots): «تابلوی نقاشی دم راه رو جابجا کن». Since the stair door moved next to station 5 (PROGRESS 38),
  the framed Paris painting (photo 04, dark wall by the castle mural) hung across the top of the doorway. It now hangs on
  the wood planks right of the counter, where the old stair door was (`PAINTING` in `gaming-center/layout.ts`).
- Verified: `pnpm check` ✓ (441, incl. a layout test that it is clear of the doorways) · `pnpm build` ✓ · smoke 89/89 ·
  gaming-center suite on this site 42/42 · screenshots from the stairs, from the hall and of the north wall.

## 2026-11-02 (47) — 3D world: «فوتبال اتم» in 3D (owner request)

- Owner: «بازی فوتبال اتم رو کیفیت ببریم بالا تر یعنی بازی از دو بعدی به سه بعدی تبدیل کنیم». Synced from gameatom (phase 25):
  same rules, achievements and points (`football/engine.ts` unchanged); new 3D picture — floodlit futsal court with the
  club's adverts on the boards, goals with nets, a stand with supporters, a score screen; the six players are the club's
  toon figures in kits with shirt numbers, animated (run, kick, keeper stance, ball held, goal celebrations). Camera from
  the side like TV on wide screens, from behind ATOM's attack on tall phones (controls turn with it). Shared helper
  `src/atom-world/characters/bakeColors.ts`; optional `CharacterLook.kit`.
- Verified: `pnpm check` ✓ (440) · `pnpm build` ✓ · smoke 89/89 · world suites on this site: gaming center 42/42 (incl. «drawn in
  WebGL», dribble, goal), mini-games 55/55, accessibility 30/30, bounds 9/9 · rewards anti-cheat 17/17.

## 2026-11-01 (46) — Partner requests: approve/reject not visible on phones (owner report)

- Cause: on `/admin/partners` the approve/reject buttons live on the detail page, reached only through the business
  name; on phones the table also scrolled sideways, hiding the status column. Now each row has a «بررسی و تأیید / رد»
  (pending) or «مشاهده و مدیریت» button, and below `md` the list is shown as cards with the button in view.
- Same phone problem on `/admin/users`: the row actions menu (role, disable, delete) was off-screen; the column is now
  sticky at the visible edge.
- Verified: `pnpm check` ✓ · `pnpm build` ✓ · smoke 89/89 · browser at 390 px with `[TEST]` accounts: user applies →
  admin card shows the button → detail page → «تأیید همکار» → status «تأییدشده»; users-page «…» inside the screen and
  its menu opens. Test data removed.

## 2026-11-01 (46) — Game rewards: guests play each game once, rounds must be real (owner request)

- Owner: «کسی که اکانت نداره میتونه سو استفاده کنه از دستاوردهای جایزه … حداقل بازی برای کسی که اکانت نداره یکبار
  بیشتر نتونه بازی کنه … اگه چیزی دیگه بنظرت اوکیه … بزارش».
- Guests (not logged in) already earned no points; now they may play each mini-game `guestRoundsPerGame` times
  (default 1, Admin → دستاوردها و جوایز, 0 = no limit), counted on the device; then the intro / result card shows
  «ورود / ثبت‌نام» instead of «شروع بازی» / «دوباره».
- The real hole was on accounts: a round could be posted («I won on hard») without playing. Now `POST
  /api/game-rewards/start` issues a one-time HMAC round token when play begins; `/round` requires it (same user and
  game), times the round on the server (`MIN_ROUND_SECONDS` per game, max 3 h), checks the numbers are possible in
  that time (`plausibleRound`), and counts each token once (rate-limit bucket on its nonce).
- Bug found while testing: after logging in from the world's «ورود» link, the site came back to `/atom-world` with a
  client-side navigation, so the login page's CSP stayed and the world's WebAssembly decoders were blocked. Login,
  sign-up and password reset now open `/atom-world` with a full page load (`goAfterAuth` in `src/lib/nav.ts`).
- Verified: `pnpm check` ✓ (439, incl. `game-rewards-anticheat.test.ts`, `atom-world/guestRounds.test.ts`) · `pnpm build`
  ✓ · smoke 89/89 · gameatom `tests/e2e/rewards-anticheat.mjs` on this site 17/17 (guest once per game, per game;
  no token → 400; instant «win» → 422; wrong game → 400; real 16 s → 200; reuse → 409; world round counted with
  points; no CSP errors after login) · world suites on this site: mini-games 55/55, gaming center 41/41, bounds 9/9,
  accessibility 30/30, online 27/27.

## 2026-11-01 (45) — Notice on login / register / reset pages (owner request)

- Settings group `authNotice` (Admin → تنظیمات سایت → «اطلاعیهٔ ورود و ثبت‌نام»): optional title, separate texts for
  register, login and password reset, tone `warning` (yellow, default) or `info` (blue). Empty text → no notice.
- `src/components/auth/auth-notice.tsx` above the forms on `/register`, `/login`, `/forgot-password`; cached settings
  read, refreshed on save; line breaks kept.
- Verified: `pnpm check` ✓ · `pnpm build` ✓ · smoke 89/89 · browser with a `[TEST]` admin: no notice before; after
  saving title + two-line register text it showed on `/register` (390 px, page width = screen) and not on `/login`
  (its text empty). Test setting and admin removed.

## 2026-10-31 (44) — Delete accounts + automatic removal of inactive accounts (owner request)

- Admin → کاربران → row menu «حذف حساب» (`deleteUser`, ADMIN only): permanent delete after a confirm dialog that lists
  what goes with it (sessions, addresses, cart, support chats, points/cards — all `onDelete: Cascade`; audit/media/
  tournament links become null). Refused for: own account, admins, partners/partner profiles, and anyone with orders
  (`Order.user` is `Restrict`; sales records are kept → «غیرفعال کردن» instead). Rules in
  `src/features/users/cleanup.ts` (`deletionBlocker`). Audit `users.deleted` keeps name/email/phone of the removed account.
- «حذف خودکار حساب‌های بدون فعالیت» card on Admin → کاربران: off / 6 / 12 / 24 / 36 months (setting `accounts`),
  live preview of how many accounts the period removes now. `pnpm maintenance` (daily cron) deletes at most 500 per
  night: role USER only, created before the cutoff, no login and no session use since, no orders, no partner profile
  (`inactiveUsersWhere`); audit `users.auto_deleted` with the count. `--dry-run` reports only. Off by default.
- Verified: `pnpm check` ✓ (431, new `tests/unit/user-cleanup.test.ts`) · `pnpm build` ✓ · smoke 89/89 · maintenance
  with six `[TEST]` accounts and 12 months: exactly the two inactive ordinary accounts deleted; the ones with an order,
  a session used 3 days ago, the SUPPORT account and the recently active one kept · browser: delete of a user with an
  order refused with the message; SUPPORT account deleted after confirm; cleanup preview «۱ حساب» and save. Test data removed.

## 2026-10-31 (43) — «ادامه با گوگل» (Google sign-in, owner request)

- Owner checked from the server: `oauth2.googleapis.com` and `openidconnect.googleapis.com` reachable (400/401).
- OAuth 2.0 authorization-code flow with PKCE (S256), `state` and `nonce`, no new dependency:
  `GET /api/auth/google` (flow values in a 10-min httpOnly SameSite=Lax cookie scoped to `/api/auth/google`, `next`
  through `safeRedirectPath`) → Google → `GET /api/auth/google/callback` (state compared in constant time, code
  exchanged server-to-server with the client secret, ID token claims checked: issuer, audience, expiry, nonce,
  verified email — `src/features/auth/google-claims.ts`). Both routes call `connection()` so they are never
  prerendered (a first build had cached the «disabled» redirect).
- Accounts (`src/features/auth/google.ts`, model `OAuthAccount`, migration `oauth_accounts`): linked Google account →
  that user; else the user with the same email gets linked (email verified by Google; site emails are verified at
  sign-up); else a new USER with a random unusable password (a real one can be set with «فراموشی رمز»). Inactive
  users refused. Rate limit 20 / 15 min per IP, audit `auth.login`/`auth.register` with `method: google`, cart merge
  via `createSession`.
- UI: «ادامه با گوگل» button + «یا» divider on `/login` and `/register`, rendered per request only when
  `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set (restart is enough); `/login?error=google_*` messages.
- Verified: `pnpm check` ✓ (426, new `tests/unit/google-claims.test.ts`) · `pnpm build` ✓ · smoke 89/89 · without the
  env vars the button is absent and the route redirects to `?error=google_disabled` · end-to-end on the production
  build with Google's token endpoint stubbed in a test-only `--import` preload (Google is blocked in the sandbox):
  new user created + signed in + sent to `next`; second sign-in reused the account; existing site email linked
  instead of duplicated; wrong state, unverified email, nonce mismatch and a refused code → login page with the
  right message; the token request carried PKCE verifier and redirect URI. Test users removed.
- Live: the owner created the OAuth client, set both values in `.env` (a missing `=` after `GOOGLE_CLIENT_ID` was the only hiccup) and signed in with Google on www.atomgclub.ir.

## 2026-10-31 (42) — Hide/show site sections (owner request)

- Admin → تنظیمات سایت → «نمایش بخش‌ها» (`/admin/settings/sections`, ADMIN only): switches for shop, game catalog,
  tournaments, amusement park, news, partners, about and the 3D world (contact always on). Stored in
  `site_settings` key `sections` (`src/features/settings/sections*.ts`, cached under the `settings` tag; default all on).
- A hidden section: removed from header, hamburger menu, footer (`visibleLinks`), homepage blocks and hero buttons,
  park-page 3D buttons and the sitemap; its pages show the 404 page to visitors (`SectionGate` in section layouts, and
  per page for tournaments so `/tournaments/gamepad-tester` stays open for partners); admins still see the pages with a
  «مخفی است» notice. Hiding the shop also hides the cart button and closes sales (`isSalesOpen`), so cart/checkout
  actions refuse too. The partner panel `/partner` stays available. Nothing is deleted.
- Verified: `pnpm check` ✓ (417, new `tests/unit/sections.test.ts`) · `pnpm build` ✓ · smoke 89/89 · browser test with a
  `[TEST]` admin: hiding shop + news + partners removed them from desktop/mobile/footer menus, homepage blocks, hero
  button and sitemap; `/shop`, `/news`, `/partners`, `/cart` → 404 for visitors while `/contact` and the gamepad tester
  stayed; admin saw `/news` with the notice; switching back restored everything. Test settings and admin removed.

## 2026-10-31 (41) — «شهربازی اتم گیم» page (owner request)

- New public page `/amusement-park` (menu item «شهربازی اتم گیم» in header, hamburger menu and footer; in the sitemap;
  `pageMetadata` with canonical). Design: hero with title/subtitle/intro, 3D-world and directions buttons and a photo
  collage; chips linking to each section; alternating photo/text rows numbered ۰۱…; address/hours/phone strip from the
  contact settings; dark call-to-action band to the 3D world. Sections without a photo get a branded placeholder.
- Content: model `ParkAttraction` (migration `park_attractions`) seeded with 7 sections whose texts and photos come from
  the 3D world (`src/atom-world/data/machineData.ts`, `public/atom-world/...`): گیم‌نت (PS5/PS4), ایرهاکی, فوت‌پول,
  FOOTBALLS, RC کلاب, گریم صورت, پیشخوان و فروشگاه. Internal notes («محل … تأیید نشده», «توضیح … پس از تأیید») left out.
- Admin → تنظیمات سایت → «شهربازی اتم گیم» (`/admin/settings/park`, ADMIN only): page texts (settings group `park`) +
  sections list (add/edit/reorder/hide/delete, photo upload to folder `park`; an upload replaces the built-in photo,
  «حذف عکس» removes both). Built-in photo paths are accepted only under `/atom-world/` (`staticImageUrl`). Uploaded
  images are protected in `deleteUnusedMedia` and `pnpm maintenance --media`. Cache tag `park`.
- Verified: `pnpm check` ✓ (413, new `tests/unit/park.test.ts`) · `pnpm build` ✓ · smoke 89/89 (page added) · browser:
  390/1024/1366 px — 7 sections, no broken images, page width = screen, desktop menu stays one line, item in the
  hamburger menu; admin edit of the title + new photo/description for «گریم صورت کودکان» showed on the page. Test edits,
  upload and admin removed.

## 2026-10-31 (40) — Featured products order + shop location map (owner request)

- **Featured order:** new `Product.featuredSort` (migration `featured_sort`, backfilled with today's order: newest edit
  first). Homepage shows the first `FEATURED_ON_HOME` (4) active featured products by that order instead of by last
  edit. Admin → تنظیمات سایت → فروش: «ترتیب محصولات منتخب صفحهٔ اصلی» list with up/down, edit link, «برداشتن از
  منتخب», badges for shown / not shown / inactive (`moveFeaturedProduct`, `unfeatureProduct`). A product that becomes
  featured goes to the end.
- **Contact map:** new contact setting `mapLocation` (field type `map`) accepting Google Maps «Embed a map» HTML, a full
  Google Maps link, or coordinates; validated and converted by the pure `src/lib/map-location.ts` (only Google hosts;
  embed src always rebuilt on `www.google.com`; short `maps.app.goo.gl` links → buttons only). `/contact` shows
  «موقعیت ما روی نقشه» (`src/components/contact/location-map.tsx`): address, «مسیریابی با گوگل‌مپ», Waze, optional
  Neshan/Balad button from `mapUrl`, lazy iframe with a branded placeholder. CSP: `frame-src https://www.google.com` on
  `/contact` only (everything else stays `'none'`). Homepage business JSON-LD gets `geo` coordinates and `hasMap`.
- Verified: `pnpm check` ✓ (411, new `tests/unit/map-location.test.ts`) · `pnpm build` ✓ · smoke 84/84 · browser test
  with `[TEST]` admin/products: moving product 5 up twice changed the homepage from 1,2,3,4 to 1,2,5,3 with correct
  badges; invalid map input rejected with the message; embed code → iframe on www.google.com, buttons, page width =
  screen at 390/1366 px; `/shop` keeps `frame-src 'none'`. (Google itself is blocked in the dev sandbox, so only the
  placeholder was visible.) Test data removed.

## 2026-10-31 (39) — «سازمان‌های طرف قرارداد» on the homepage (owner request)

- New model `ContractOrganization` (migration `contract_organizations`): name, logo (Media, folder `organizations`,
  max 600 px), optional description, contract terms and website, `showDetails`, `isActive`, `sortOrder`.
- Admin → تنظیمات سایت → «سازمان‌های طرف قرارداد» (`/admin/settings/organizations`, ADMIN only): section title and
  subtitle (new settings group `organizations`) + list with add/edit (logo upload), reorder, hide, delete
  (`src/features/organizations/`; deleting/replacing a logo removes the unused file; logos counted as used by
  `deleteUnusedMedia` and `pnpm maintenance --media`).
- Homepage, under «درباره اتم» (`OrganizationsSection` + client `OrganizationsStrip`): one horizontal row; when the
  logos don't fit, the list is rendered twice and drifts slowly (28 px/s, seamless wrap, faded edges); touch swipe,
  mouse drag and wheel move it and pause the drift for 2.5 s (hover pauses too); reduced-motion → no drift; fits →
  centred. Organizations with details open a dialog (logo, name, description, terms, website). No organizations →
  the section is not rendered. Cached with tag `organizations`.
- Verified: `pnpm check` ✓ (403, new `tests/unit/organizations.test.ts`) · `pnpm build` ✓ · smoke 84/84 with test
  organizations on the homepage (incl. axe) · browser test with a temporary `[TEST]` admin: validation message, logo
  upload, create with terms; homepage at 390 px and 1366 px: drift ≈ 28 px/s, page width = screen width, swipe holds
  the row then drift resumes, dialog content correct. Test organizations, logo file and admin removed.

## 2026-10-31 (38) — Email codes instead of SMS (owner request: «بجای sms.ir از ایمیل استفاده کنیم»)

- SMTP sending implemented (`src/lib/notify/mail.ts`, dependency `nodemailer` 10.3.1 — the planned mailer, see
  ARCHITECTURE §6): settings as `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASSWORD` (easier for the owner, no URL
  encoding) or one `SMTP_URL`; 465 = TLS, 587 = STARTTLS required; bounded timeouts; plain text + right-to-left HTML;
  errors carry the SMTP step/code but never the password. Env check refuses `MAIL_PROVIDER=smtp` without credentials.
- While SMS is not live in production (`smsCodesAvailable()` in `src/features/auth/verification.ts`), registration,
  login-by-code, password reset and profile mobile change refuse mobile numbers with a clear message pointing to email;
  password login keeps working. Development still logs SMS codes.
- Admin → تنظیمات سایت → «پیامک و ایمیل»: email status (host, password set or not, whether mobile codes work) and a
  test-email form (`src/features/mail/test-actions.ts`, ADMIN only, 5 per 10 min, audit `mail.test_sent/failed`).
- Verified: `pnpm check` ✓ (400, new `tests/unit/mail.test.ts`) · `pnpm build` ✓ · smoke 84/84 · production server
  against a local SMTP test server requiring login (password with `@ : /`): mobile sign-up refused with the message,
  email sign-up got the code (sender, subject, RTL HTML checked), entering it created the account; wrong password →
  error within 20 s without the password in it. Test users/codes removed.
- Owner: create a mailbox (e.g. `info@atomgclub.ir`) on the cPanel host, add its MX/SPF/DKIM records in ArvanCloud, put
  the SMTP values in the server `.env`, restart, send a test email.

## 2026-10-30 (37) — Tournaments: bulk add participants (owner request)

- «افزودن دسته‌جمعی» under the single-add form (admin and partner tournament pages): paste names, one per line (also
  «،» / «;»); list markers like «۱.» «2)» «-» «•» are stripped, names starting with digits («50 Cent») kept. Live count,
  repeats and free capacity shown before sending.
- `addParticipantsBulk` (`src/features/tournaments/actions.ts`): same permission/lock rules as single add, one transaction
  with the tournament row lock (`FOR UPDATE`) so capacity and seeds stay correct; appended in list order. Duplicates
  (vs. existing participants or within the list) compared by `participantKey()` — spacing, case and Arabic/Persian letter
  variants ignored. Reports added / duplicate / invalid / over-capacity names; invalid and over-capacity names stay in the
  box for fixing. Audit `tournaments.participants_bulk_added`. Pure parser in `src/features/tournaments/bulk.ts`.
- Verified: `pnpm check` ✓ (396, new `tests/unit/tournament-bulk.test.ts`) · `pnpm build` ✓ · smoke 84/84 · browser test
  at phone width with a temporary `[TEST]` admin and tournament (capacity 8, 1 existing, 12 pasted lines → 7 added, 2
  duplicates, 1 invalid, 2 over capacity; page 390 px wide); test admin, tournament and audit rows removed.

## 2026-10-29 (38) — 3D world: machines room behind the hall, gaming-center stairs by station 5 (owner requests)

- «این در هم وردار که به صورت مستقیم بشه رفت داخل بخش ماشین آلات»: the construction-machines room now stands right
  behind the hall's back wall; the door is an open doorway (no travel). Hall and room are drawn together
  (`EnvironmentDef.neighbours`), walkable areas let the doorway through.
- Gaming center (owner's map): the stair corridor moved from north of the counter to the bottom right — the stair door
  is in the east wall next to station 5 and the corridor runs east to the street door. Same stairs, turned into place
  (`STAIR_FRAME` in `gaming-center/layout.ts`); map, spawns, street-door portal and colliders follow.
- Verified: `pnpm check` ✓ (392) · `pnpm build` ✓ · world suites on this site: gaming center 41/41, bounds 9/9,
  mini-games 55/55, accessibility 30/30 · smoke 84/84 · editor suite (gameatom) 27/27.

## 2026-10-29 (37) — 3D world: face-painting table under the stairs (owner request)

- Owner (two phone screenshots): «این میز گریم ببر زیر پله ها جای اون میز». The face-painting table now stands under
  the stairs in place of the small wooden desk (desk and its collider removed); the two grey poufs moved onto the
  kids' carpet in front of it. A layout saved in the editor keeps the new spot unless the table was moved there.
- Verified: `pnpm check` ✓ (392) · `pnpm build` ✓ · smoke 84/84 · world suites on this site: mini-games 55/55,
  bounds 9/9, accessibility 30/30.

## 2026-10-29 (36) — Shop page wider than the phone screen (owner screenshot)

- On phones `/shop` was 2697 px wide (screen 390 px), so the browser zoomed out/in. Cause: the mobile category row
  (`overflow-x-auto`) sits in a grid with no explicit column; an implicit `auto` column grows to the row's full
  min-content width. Fix: `grid-cols-1` (= `minmax(0,1fr)`) + `min-w-0` on the aside. Same pattern fixed on the product
  page (gallery thumbnails), account layout (account menu) and tournament page.
- Rule for new layouts: a grid holding a horizontal scroller needs `grid-cols-1` on mobile and `minmax(0,1fr)` instead of
  `1fr` in arbitrary column templates.
- Verified: reproduced with 10 temporary `[TEST]` categories (2697 → 390 px at 390 px width, screenshot checked; removed
  afterwards) · `pnpm check` ✓ (392) · `pnpm build` ✓ · smoke 84/84. The smoke test's mobile-overflow check exists but
  only catches this when the database has categories.

## 2026-10-28 (36) — 3D world: «گریم صورت» face-painting mini-game (owner request)

- Owner (screenshot of the kids' carpet): «بیا اینجا یک مینی گیم گریم صورت هم اضافه کن». Synced from gameatom (phase 21):
  a vanity with a lit mirror on the kids' carpet (movable item `face-paint` in the editor) opens the new mini-game.
  Three children ask for a design on a card; the player paints it with 9 colours / 3 brushes / eraser; likeness
  0–100 % on a grid of the face, points = likeness × 10 + time bonus. Four achievements (one hidden).
- Site: `GAME_NAMES` row «🎨 گریم صورت»; `face-paint` is a playable game for points (from the shared list), so
  «جهانگرد اتم» now also needs it (test updated). No schema change.
- Verified: `pnpm check` ✓ (392) · `pnpm build` ✓ · smoke 84/84 · world suites on this site: mini-games 55/55 (incl.
  face painting), gaming center 41/41, bounds 9/9, online 27/27, accessibility 30/30 (its camera-turn check now waits
  for the turn: the test browser's software WebGL draws only a few frames a second right after loading).

## 2026-10-28 (35) — Technical SEO (owner request: «سئو سایت خودت انجام میدی»)

- `src/lib/seo.ts`: `pageMetadata()` (title, description, **canonical**, complete Open Graph + Twitter block — a page's
  `openGraph` replaces the layout's whole block), `seoPath()` (encoded Persian slugs), `metaDescription()`,
  `breadcrumbJsonLd()`, `jsonLdHtml()`. Used by every public page (home, shop, product, news, article, catalog,
  tournaments, tournament, gamepad tester, partners, about, contact) + canonical on `/atom-world`.
- Titles: template `%s | اتم گیم کلاب` (Persian brand, as people search); homepage title editable in
  Admin → تنظیمات سایت → عمومی و فوتر («عنوان صفحهٔ اصلی در گوگل», new `general.homeTitle`); better default
  site description; keyword-bearing titles/descriptions on section pages.
- Structured data: homepage Organization gets description, phone, email, map, social `sameAs` from contact settings and
  becomes `EntertainmentBusiness` (LocalBusiness) once an address is set; BreadcrumbList on product and news pages;
  NewsArticle gets `author`; news pages emit `article:published_time`/`modified_time`.
- Sitemap: + public tournaments (`/tournaments/[slug]`) and `/atom-world`. robots.txt: **bug fixed** — `Disallow: /partner`
  also blocked the public `/partners` page (prefix match); now `/partner/` + `/partner$`; + `/atom-world/admin`,
  internal shop search (`/shop?*q=`).
- Verified: `pnpm check` ✓ (386, new `tests/unit/seo.test.ts` incl. a robots matcher) · `pnpm build` ✓ · smoke 84/84 ·
  production server: titles/canonical/og tags on pages, JSON-LD, sitemap, robots; a temporary `[TEST]` news post showed
  canonical, article tags, breadcrumbs and sitemap entry (removed afterwards).
- Owner-side (not code): Google Search Console + sitemap submission, filling contact/address/socials, real content
  (products, news), Google Business Profile / Neshan / Balad listings, backlinks.

## 2026-10-28 (34) — 3D world: owner's bug report (connection, foot-pool, side view, machines door)

- **Online rooms, editor saves, editor password login and game points were refused on the live site** (403 →
  «اتصال برقرار نشد» / «ذخیره انجام نشد»). Cause: behind ArvanCloud → nginx the app sees `http://127.0.0.1` with
  `X-Forwarded-Proto: http`, so `sameOrigin()` (`src/atom-world/server/http.ts`, also used by `/api/game-rewards/*`)
  rejected the browser's `https://www.atomgclub.ir` Origin. Now host names only, against Host / X-Forwarded-Host, the
  request URL and `APP_URL`; other sites still get 403. Reproduced locally with the live headers, then fixed.
- **Foot-pool throws you out of the building**: a jump on the upper-floor field put the head into the ceiling slab
  and the collision step pushed the player out through the nearest face (old code: z −33). Ceilings no longer push
  sideways; jumps stop at the ceiling. A walkable-area guard brings anyone outside back (no more side view into the
  hall). The wooden door at the back of the ground floor now leads to the machines room and back.
- Verified: `pnpm check` ✓ (379) · `pnpm build` ✓ · smoke 84/84 · world suites on this site: bounds 9/9 (new),
  gaming center 41/41, mini-games 49/49, online 27/27, accessibility 30/30 · editor suite (gameatom) 27/27 ·
  CDN-style requests: own Origin 200, other site 403, editor save without login 401.

## 2026-10-27 (33) — Admin SMS status + test tool

- Admin → تنظیمات سایت → «پیامک» (`/admin/settings/sms`, ADMIN only): shows SMS_PROVIDER, whether a key is set (never the key), template IDs; sends one test SMS (OTP template with code 12345, or either support template) and shows SMS.ir's exact answer; rate limited 5/10 min; audit entries `sms.test_sent` / `sms.test_failed`.
- `sendTemplateSms` network errors now include the cause code (ENOTFOUND, ECONNREFUSED, …).
- Verified (production build): log mode → explanatory message; smsir with a fake key → error with cause shown; invalid mobile rejected; key not in page HTML or server log; normal user 404; typecheck/lint/214 tests ✓. A real send could not be tested (SMS.ir unreachable from the dev environment).

## 2026-10-27 (32) — 3D world: online room button always visible (owner request)

- Owner: «ساخت روم برای بازی انلاین چرا حذف شده بزار باشه». The «🌐 آنلاین با دوست» button was hidden whenever the
  room check (`GET /api/atom-world/rooms`) did not answer within 5 s (stand-alone preview, slow connection). It is now
  always shown in two-player games; without a server it says why and offers «دوباره امتحان»; the check waits 10 s.
- Verified: `pnpm check` ✓ (373) · `pnpm build` ✓ · smoke 84/84 · online suite on this site 27/27 (create room, join by
  code, play) · blocked room server → explanation, retry → lobby.

## 2026-10-27 (31) — 3D world: the rival walks in, NPCs with different builds (owner request)

- Owner: «وقتی مینی گیم ها رو با کامپیوتر بازی میکنی یکی از npc ها بیاد باهات بازی … اگه پسر اتم بود اون دختر … این npc ها
  رو مدل مختلف باشه یکی چاق یکی لاغر داخل سطح شهر باشه». Synced from gameatom (phase 19; only `src/atom-world/` changed).
- Before the first round against the computer (ایرهاکی, فوتبال اتم) the other ATOM character walks in, turns to the
  player and gestures: «👋 دختر اتم / پسر اتم آمد با شما بازی کند!» (~3 s, «رد کردن» skips, short still with reduced
  motion; not in two-player / online mode). Visitors now have body builds (heavy, slim, tall, short); four passers-by
  walk on the sidewalk outside the club.
- Verified: `pnpm check` ✓ (373 tests incl. `atom-world/bodyBuilds.test.ts`) · `pnpm build` ✓ · smoke 84/84 · world suites on
  this site: mini-games 49/49 (rival = girl when playing as the boy), gaming center ✓ (rival = boy when playing as the
  girl, heavy + slim passers-by on the sidewalk), accessibility 30/30.

## 2026-10-27 (30) — 3D world editor password set on the VPS (owner request)

- `/atom-world/admin` now also accepts a password from `.env` (`ATOM_WORLD_ADMIN_PASSWORD`), besides site ADMIN accounts.
  Set / change / remove it on the server with `sudo bash scripts/set-world-password.sh` (hidden input twice, ≥ 10
  characters, `.env` stays 600, restarts `atom`). Shared code: `src/atom-world/server/passwordLogin.ts` (HMAC cookie 12 h,
  SameSite=Strict, constant-time check, 5 tries / minute); the editor shows the password form plus «یا ورود با حساب مدیر سایت».
- Verified: `pnpm check` ✓ (369 tests; `siteAdminAuth.test.ts` covers no password → site login only, wrong / right
  password, cookie invalid after a password change, logout) · `pnpm build` ✓ · browser: password form, wrong password
  refused, VPS password opens the editor, save works, «خروج» ends it · script tested on a throwaway `.env` (save,
  too short refused, remove, permissions 600).

## 2026-10-27 (29) — 3D world achievements, points and discount cards (owner request)

### Scope
- Owner: several achievements per game with one hidden, points that buy discount cards (e.g. 1000 → 10 %), all editable
  by the manager. Answers: points from achievements + every round; site accounts only; the manager picks in-store /
  online per card. Details: `docs/GAME_REWARDS.md`.
- New: models `GamePointsEntry`, `GameAchievementUnlock`, `RewardCard`, `RewardRedemption` (migration `game_rewards`,
  tables only, no change to existing columns); `src/features/game-rewards/` (pure rules, service, admin and checkout
  actions); `/api/game-rewards` (status, round, redeem); admin `/admin/game-rewards` (rules + achievement points, cards,
  code check + manual points); checkout field «کد کارت تخفیف اتم»; cancelled orders give the card back.
- World (gameatom): 26 achievements (≥ 3 per game + 1 hidden each, 2 for the whole world), points per achievement,
  «⭐ امتیاز و جایزه» tab, points on the result card, «دستاورد مخفی» display.
- Risks handled: fake rounds (server re-checks achievement stats, daily cap, gap, rate limits, login, same-origin);
  double spending (user row lock; parallel test); 100 % online discounts (max 90 %); cards of other users at checkout.

### Verification
- `pnpm check` ✓ (369 tests incl. `game-rewards.test.ts`) · `pnpm build` ✓ · smoke 84/84 · world suites on the site:
  gaming center 39/39, mini-games 46/46, accessibility 30/30 (one camera-timing check failed once on the first visit
  after a build, passed on the re-run).
- Local DB checks of every transaction (see the doc) ✓; browser flow admin → world → counter (17 checks) ✓; checkout with
  the sandbox gateway in dev: −10 % in the summary, failed payment → card back, paid → card used, order totals correct ✓.

### Next (owner)
- Run the update on the server (it applies the migration). Then Admin → دستاوردها و جوایز: check the rules and create
  the first card (nothing is offered until a card exists).

## 2026-10-26 (28) — Brand spelling «اتم» everywhere (owner request: «همه اون آتم ها رو به اتم تبدیل کن»)

- Code: every «آتم» → «اتم» (49 places in 29 files: page titles and meta descriptions, JSON-LD names, brand
  constants, admin panel header, email subjects and bodies, payment description, empty states, form hints, the
  502/503/504 page in `deploy/errors/`, the 3D world's default organizer name, tests, DEPLOYMENT/ROADMAP examples).
  Older entries of this log are left as written (history).
- Data: migration `20261026090000_brand_spelling_atom` (data only, idempotent) updates texts already saved from the
  admin panel: `site_settings` values and the `pages` table (title, HTML, JSON). News, products, FAQs and other content
  written in the admin panel are not touched.
- Not in this repo: SMS.ir templates hold their own text; templates created with «آتم» must be edited in the SMS.ir panel.
- Verified: migration on a local DB (old texts in settings + About page → «اتم», other values unchanged, second run
  no-op) · `pnpm check` ✓ (354 tests) · `pnpm build` ✓ · smoke 84/84 · no «آتم» in the HTML of /, /about, /shop,
  /news, /contact, /partners, /tournaments, /tournaments/gamepad-tester, /game-catalog, /game-catalog/ps4, /login,
  /atom-world.

## 2026-10-26 (27) — 3D world merged (owner request: one button «ورود به دنیای سه‌بعدی اتم گیم»)

### Scope
- The 3D world from `mrx8384/gameatom` is now part of the site at `/atom-world` (game) and `/atom-world/admin`
  (world editor). Visible change to the existing site: **one** outline button in the homepage hero. Details: `docs/ATOM_WORLD.md`.
- New dependencies (reason: 3D rendering): `three@0.186.1`, `@react-three/fiber@9.8.2`, dev `@types/three`.
- Risks handled: CSP relaxed **only on the world's pages** (`'wasm-unsafe-eval'`, `blob:` in connect-src); the
  Tailwind CSS rule no longer swallows CSS modules; plain links between site and world (a client-side navigation
  kept the homepage CSP and blocked the decoders); editor data beside `UPLOAD_DIR` (kept by updates, in backups).

### Done
- World editor login = the site's ADMIN accounts (`src/atom-world/server/adminAuth.ts`, the only file that differs
  from gameatom); not logged in → link to `/login?next=/atom-world/admin`.
- `pnpm build` regenerates the world's offline files first (`scripts/build-offline.mjs`); headers for its worker.
- `scripts/backup.sh` also archives the world editor folder (`atom-world-<stamp>.tar.gz`, same retention).

### Verification
- `pnpm check` ✓ (354 tests incl. the world's and `siteAdminAuth.test.ts`) · `pnpm build` ✓ · smoke 84/84 ✓.
- Against a local production build: world suites gaming center 39/39, mini-games 46/46, accessibility 30/30;
  homepage button desktop + mobile → world, no console errors / CSP violations; editor flow (logged out → site login →
  editor → save → public config updated; save without login → 401).
- Clean-build cost: peak memory about +6 %, time about +11 s (the installer's build limit stays 1536 MB).

### Next (owner)
- Run the update on the server (installer or DEPLOYMENT §8). Nothing new is required in `.env`.

## 2026-10-25 (26) — Enamad domain verification (meta tag)

- New site setting «کد اینماد (دسترسی فنی)» (Admin → تنظیمات سایت → عمومی). The root layout adds `<meta name="enamad" content="<code>">` to every page (digits normalized to English; empty → no tag).
- Verified: build ✓, tag present on /, /shop, /contact with Persian-digit input stored; saving in the admin panel updates the tag immediately (cache tag), no rebuild; empty setting → no tag; 214 unit tests ✓.
- Note: Enamad checks `atomgclub.ir`, which ArvanCloud redirects to `www`; if their check doesn't follow redirects, use the meta tag on the www host or ask Enamad support.

## 2026-10-25 (25) — FAQ suggestions in the support chat (owner request, option 2: no external AI)

### Why no AI chatbot
- Major AI APIs don't serve Iran (sanctions/terms) and the 1 GB server can't run a model. The owner chose keyword-based suggestions; an AI provider can be added later on top of the same FAQ data.

### Done
- Model `SupportFaq` (question, answer, keywords, active, order, open/helpful counters), migration `support_faq`, cache tag `faq`.
- `src/features/support/faq-match.ts` (pure, runs in the browser): Persian normalization (ي/ك, digits, ZWNJ), stop words, light stemming (plurals, verb prefixes, multi-letter possessives; one-letter endings compared at match time so «سفارش» isn't cut), question/keyword hits ×3 + answer hits, partial matches, relevance threshold.
- Widget: suggestions box while typing («مشکلم حل شد» clears the draft and counts as helpful; «نه، پیامم را بفرستم» hides it for that text), first 4 FAQs before the first message (hidden while typing), guests get a FAQ search + list above the login prompt.
- Admin `/admin/support/faq` (ADMIN + SUPPORT): add/edit (dialog, validation), activate/deactivate, reorder, delete, stats, and a «امتحان پیشنهادها» tester; linked from the inbox.

### Verification
- `pnpm check` ✓ (214 tests, incl. `tests/unit/faq-match.test.ts`: natural questions, Arabic letters, possessives, unrelated text, limits) · `pnpm build` ✓.
- FAQ E2E (24 checks, all pass): agent creates FAQs (validation), tester match/no-match, reorder, deactivate; guest list (order, max 4, inactive hidden) + search + open answer; user suggestions while typing, «حل شد» (draft cleared, no message, counters 1/1), «نه» then message sent, unrelated text → none, possessive form matched; axe clean; mobile layout; normal user 404 on FAQ admin; delete. Chat E2E 46/46 and smoke 84/84 re-run. Test data removed.

## 2026-10-25 (24) — Branded error page for 502/503/504 (owner request)

- `deploy/errors/50x.html`: self-contained Persian page (brand colors, logo resized from the official file, atom orbits, retry button, quiet HEAD re-check with back-off and auto reload when the site answers, reduced-motion support). Served by nginx, so it works while the app is down or rebuilding.
- Installer: copies the files to `/var/www/atom-errors`, writes `snippets/atom-errors.conf`, includes it in new configs and patches existing ones safely.
- Verified with a real nginx: upstream down → 502 with the page (GET and POST), logo/font 200 with correct types, upstream up → responses pass through (200); `nginx -t` OK on a config patched by the installer's sed; screenshots desktop/mobile, no JS errors.

## 2026-10-25 (23) — Redirect loop fixed by configuration

- After the www → APP_URL redirect went live, the site looped: ArvanCloud redirects `atomgclub.ir` → `www.atomgclub.ir` (301) and the app redirected `www` → apex (308). Confirmed with curl on the server. Fix: `APP_URL="https://www.atomgclub.ir"` (Google had indexed www as well) + rebuild. DEPLOYMENT §5b updated.

## 2026-10-25 (22) — Installer: one run at a time

- Owner's update failed with «Another next build process is already running» (a build from an earlier, interrupted update was still alive on the 1 GB server). `install-server.sh` now takes an exclusive `flock` (`/var/lock/atom-install.lock`) and refuses a second parallel run; while holding it, leftover `next build` processes of the app user are stopped. Verified: `bash -n` ✓, lock refuses a second holder (simulated).
- Follow-up: the error persisted because orphaned build *worker* processes (not named "next build") kept Next's `.next/lock`. The installer now stops whatever holds that file (`fuser -k`, psmisc added to the apt list), also kills leftover worker processes and removes the stale lock. Verified the fuser part with a simulated lock holder (detected → stopped → lock acquirable).
- Root cause on the owner's server turned out to be root-owned files in `.next` ("Build directory is not writeable", EACCES on `.next/trace`), likely from a command run by hand as root. The installer now `chown -R`s the app directory (and the saved previous build) to the app user before doing anything else. `bash -n` ✓.

## 2026-10-25 (21) — www redirect, favicon for Google, site-name structured data

- Catalog restore failed with «درخواست نامعتبر است.»: the owner used `https://www.atomgclub.ir`, but the import route only accepts `Origin` = `APP_URL` (`https://atomgclub.ir`). Google had also indexed the `www` host. `src/proxy.ts` now redirects `www.<APP_URL host>` → APP_URL with 308 (keeps POST); the matcher covers all paths except `_next/static`, `_next/image`, `media/`. Private-area session redirect unchanged.
- Google showed a generic globe instead of the logo: the favicon was 256 px (Google needs a multiple of 48 px). New `src/app/favicon.ico` (48/32/16), `icon.png` 192 px, `apple-icon.png` 180 px — resized from `public/brand/atom-logo.webp`, design unchanged.
- Homepage JSON-LD: `WebSite` (name «ATOM GAME CLUB», alternate «آتم گیم کلاب») + `Organization` (logo).
- Verified: `pnpm check` ✓, `pnpm build` ✓, smoke E2E 84/84, curl: www GET/POST → 308 to the apex, apex 200, icons served with correct types, icon `<link>`s + JSON-LD in the homepage HTML.

## 2026-10-25 (20) — Online support chat (owner request)

### Owner decisions
- Built-in chat (no third-party service), logged-in users only, answered by admins + a new «پشتیبان» role, notifications: panel sound/badge, SMS to staff, SMS/email to the customer.

### Done
- Schema + migration `support_chat`: role `SUPPORT`, `SupportConversation`, `SupportMessage`.
- Customer widget on every public page (floating button, unread badge, guest login prompt, Enter to send / Shift+Enter new line, closed-thread notice, opens from the contact page and from `?support=open` email links, Escape closes, mobile layout).
- Admin: `/admin/support` (open / waiting / closed tabs, search, auto refresh), `/admin/support/[id]` (live thread, reply, close/reopen, "user is on the site" indicator), nav badge + chime, dashboard card. SUPPORT users see only this; `/admin` redirects them there. Role can be assigned in Admin → کاربران.
- Notifications: staff SMS (`SMS_SUPPORT_STAFF_TEMPLATE_ID`, number from site settings), customer SMS (`SMS_SUPPORT_REPLY_TEMPLATE_ID`) or email when they're offline; throttled 15 min per conversation; without templates nothing is sent.
- Site settings group «پشتیبانی آنلاین» (title, welcome, hours, guest text, notify mobile).

### Verification
- `pnpm check` ✓ (207 tests, incl. `tests/unit/support.test.ts`) · `pnpm build` ✓ · smoke E2E 84/84.
- Support E2E against the production build (46 checks, all pass): guest prompt, user messages (multi-line), conversation + unread counters, staff SMS once (throttle), SUPPORT agent redirected and limited to the inbox (other admin pages 404), badge, mark-as-read, reply with staff name (hidden from customer), live delivery to the open widget, unread badge when closed, close → notice → reopen, email to an offline email-only user, SMS to an offline user with a phone, staff APIs 403 for normal users, admin assigns the SUPPORT role, editable widget title, mobile layout, axe clean (fixed: focusable message list), Escape, no page errors. Test data removed.

## 2026-10-24 (19) — Live on atomgclub.ir with HTTPS (ArvanCloud)

- Site deployed on the Iranian server, domain `atomgclub.ir` (DNS on ArvanCloud). certbot failed (Arvan nameservers not visible from abroad, and only a `www` A record existed) → HTTPS via Arvan's edge certificate; 502 fixed by setting the origin protocol to HTTP. Steps recorded in DEPLOYMENT §5b.

## 2026-10-23 (18) — Installer keeps the last working build

- Owner's server went down after an update: `.next` was missing ("Could not find a production build"), so the build step had failed and `next build` had already emptied `.next`.
- `scripts/install-server.sh` now copies the working `.next` to `/srv/atom/next-previous` before building, writes the build output to `/srv/atom/build.log`, and on failure restores the previous build, restarts the service and stops with the log path (shows `free -m` to spot memory problems). `bash -n` ✓; not yet run end-to-end on a server.

## 2026-10-23 (17) — Tournament system (Challonge-style, owner request)

### Owner decisions
- Formats: all — single elimination, double elimination, round robin, groups + knockout.
- Organizers: admin + partners (partners need a plan with the new entitlement `TOURNAMENT_HOST` «برگزاری تورنومنت»; the admin controls it through plans / free grants).
- Registration: online sign-up by users **and** manual names by the organizer. Results: organizer only.

### Done
- Schema + migration `tournaments` (`Tournament`, `TournamentParticipant`, `TournamentMatch`, 4 enums).
- `src/features/tournaments/engine.ts`: pure bracket engine (seeding, byes, single elimination + third place, double elimination + grand final reset, round robin single/double, snake groups, knockout seeding, standings with points → goal difference → goals for → head-to-head → seed, apply/clear results with downstream undo).
- `service.ts` (transactions + row locks), `actions.ts` (create/edit/publish/cancel/delete/start/reset/start knockout, participants add/remove/reorder/shuffle, report/clear results, register/withdraw), `queries.ts` (cached public reads, tag `tournaments`), `permissions.ts`.
- Public `/tournaments` (open registration / in progress / finished; empty state keeps the editable «به‌زودی» text) and `/tournaments/[slug]` (podium, bracket, group tables, rounds, participants with ranks, rules, registration box, live refresh).
- Management: `/admin/tournaments` (+ `new`, `[id]`) for all tournaments, `/partner/tournaments` (+ `new`, `[id]`) for the partner's own; partner dashboard card shows the host status and links there.
- Bug found by E2E and fixed: when a loser dropped into a losers-bracket match whose other side was a bye, the auto-advanced winner was not saved (engine reported the bye match but not the match it filled). `resolveByes` now returns filled matches too; the randomized playout tests now simulate "persist only returned keys" after every step (+ random clear/re-report) and failed 45 cases before the fix.
- Scores and goal difference displayed with Persian digits.

### Verification
- `pnpm check` ✓ (202 tests; engine: 95 incl. playouts for 2–20 players) · `pnpm build` ✓.
- E2E against the production build (44 checks, all pass): partner without `TOURNAMENT_HOST` blocked (dashboard, list, /new); partner creates single elimination, draft hidden publicly, publish, two users sign up (duplicate name refused, withdraw + re-register), manual names, capacity full message, other partner/user get 404 on manage pages; start, tie with chosen winner, third-place match, ranks 1–4, public podium + bracket, axe clean; admin sees partner tournaments with organizer; double elimination with grand final reset and ranks, clearing the final result reopens it; round robin with a draw (no winner stored) and ranks; groups + knockout (2×4, top 2) — semis pair different groups, ranks 1–4 then shared group ranks; mobile page without horizontal scroll; reset keeps participants; audit entries; no page errors.
- All `[TEST]` users, plans and tournaments removed afterwards.

## 2026-10-23 (16) — Gamepad Tester live (owner request)

### Done
- Owner asked to make the Gamepad Tester usable → `GAMEPAD_TESTER_ENABLED = true`. Access: entitled partners (unchanged `hasEntitlement`) **and admins** (`canUseGamepadTester`).
- Browser tester (`src/components/gamepad-tester/gamepad-tester.tsx`, Gamepad API, no server calls): controller detection (DualSense / Edge / DualShock 4 / Xbox / generic) and multi-controller picker; all buttons with live state and "tested" tracking + progress; analog L2/R2 bars; both sticks with live X/Y/|r|, deadzone ring; 3-second drift test with verdict; stick range (circularity) test with coverage; vibration (weak / strong / both, `dual-rumble`); text report with copy-to-clipboard; reset; HTTPS / unsupported-browser / waiting states.
- Pure analysis in `src/features/gamepad-tester/analysis.ts` + `tests/unit/gamepad.test.ts` (found and fixed: "Xbox Wireless Controller" was detected as PlayStation).
- Owner pointed to dualshock-tools.github.io (WebHID: stick calibration, battery/firmware/serial, speaker/mic/IMU/lights tests). It is MIT-licensed, but building or reading its code was blocked by this environment's safety policy, and writing calibration reports from memory risks damaging controllers, so calibration is **not** implemented. Options left to the owner (see chat).

### Verification
- `pnpm check` ✓ · `pnpm build` ✓ · E2E with a simulated DualSense (17 checks, all pass): locked for guests, waiting state, detection, button/trigger tracking, stick values, drift verdicts (0.150 drift / 0.020 clean), range verdicts (full vs 0.8), vibration call, report + clipboard, reset, disconnect, no console errors.
- Note: browsers expose controllers only on HTTPS (or localhost); on `http://<IP>` the page explains this.

## 2026-10-22 (15) — Local install cancelled

- Owner cancelled the local (PC) install and wants the site on a server. Removed `scripts/setup-local.mjs`, `start-atom.bat` and the README section.
- Kept what servers in Iran also need: `scripts/prisma-generate.mjs` and the direct-SQL migration fallback, now `scripts/migrate.mjs` behind `pnpm db:deploy`.

## 2026-10-22 (14) — Hosting check + local install

### Owner's cPanel host
- Offers only MySQL (no PostgreSQL); Node.js version unknown. Not deployed there. Recommended: ask the host for PostgreSQL ≥ 14 + Node.js ≥ 22 + Terminal; otherwise an Iranian VPS or a PaaS with PostgreSQL (e.g. Liara). Porting to MySQL is possible but touches stock reservation, rate limiting, search and plan features → only on explicit request.
- The owner sent a cPanel session URL; it was not opened. Advised to log out to invalidate it.

### Local install
- `pnpm setup:local` (`scripts/setup-local.mjs`): checks Node ≥ 22.12, writes `.env` (generated AUTH_SECRET, LAN-IP hint), creates the database, applies migrations (falls back to applying the SQL files directly with Prisma-compatible `_prisma_migrations` rows if Prisma's engine can't be downloaded), builds, creates the first admin, optionally imports `catalog.db`. Re-runnable.
- `start-atom.bat` for Windows (CRLF via `.gitattributes`), binds 0.0.0.0:3000 for LAN access.
- `scripts/prisma-generate.mjs` (used by `postinstall`, `build`, `db:generate`): `prisma generate` downloads the schema engine from binaries.prisma.sh when missing even though generation doesn't need it; that failed on the owner's Windows PC ("Can't resolve '@/generated/prisma/client'"). The script retries with `PRISMA_SCHEMA_ENGINE_BINARY` set to a placeholder file. Verified offline with the engine removed.
- Tested end to end with fresh databases: normal path (85 catalog games imported, admin login, catalog page) and fallback path (engine unavailable → 6 migrations applied directly → `prisma migrate status`: up to date). Test databases and files removed; dev data intact.

## 2026-10-22 (13) — Phase 12 completed (QA, hardening, deployment)

### Security review
- Every exported Server Action (60) and route handler checked: admin actions call `assertRole(["ADMIN"])`; user actions require a session and scope queries to the user's own rows (addresses, orders, cart items, sessions); public actions are rate limited. Added a type check in `deleteAddress`.
- Raw HTML only in: sanitized rich text, escaped JSON-LD, server-generated QR SVG. No open redirects (`safeRedirectPath`).
- No secret in the git history (SMS key, AUTH_SECRET checked); `.env`, databases and uploads are not tracked. `pnpm audit --prod`: no known vulnerabilities.

### Hardening
- CSP (same-origin only; inline scripts allowed because nonce CSP is incompatible with Partial Prerendering), COOP, HSTS and `upgrade-insecure-requests` when `APP_URL` is https. The media route keeps its stricter sandbox CSP (fixed: the global header had overridden it).
- `robots.txt` (private areas disallowed), `sitemap.xml` (static pages + active products + published news), `metadataBase` + OpenGraph defaults.
- `pnpm maintenance` with `--dry-run` and `--media`; tested with fixtures: an old unreferenced upload and a stray file were removed, an upload referenced inside page HTML and a fresh upload were kept. Bug found and fixed before use: wrong column names in the rich-text reference query.
- `scripts/backup.sh`: pg_dump (custom format, verified) + uploads tarball, owner-only, retention. **Restore tested** into a scratch database (85 catalog games restored).
- `docs/DEPLOYMENT.md` rewritten: env table, server prep, systemd unit bound to 127.0.0.1 (prevents IP spoofing around nginx), nginx with per-route body limits and static caching, cron, restore, updates/rollback, go-live checklist, CSP note for payment gateways.

### QA
- Full sweep on the production build with fixtures (89 checks, all pass after fixes): 17 public, 5 user and 18 admin pages → HTTP 200, CSP header, `lang=fa dir=rtl`, no console errors, **no CSP violations**, **no serious/critical axe (WCAG 2 A/AA) issues**; rich-text editor works under CSP; mobile overflow; 404 status; media headers; media path traversal blocked. Fixed: invalid list markup in the shop category sidebar (axe `list`), media CSP override.
- Regression under the new headers: Phase 9 (catalog, 43), Phase 10 (partners, 40), Phase 11 (gamepad/grants, 30) suites re-run; only outdated test expectations failed (updated). Real catalog verified identical to the owner's file again (85/85).
- New `pnpm test:e2e` read-only smoke test in the repo: 84/84 pass.
- `pnpm check` ✓ · `pnpm build` ✓. All QA data removed.

### Waiting on the owner
- Payment gateway provider + credentials (then implement the provider, check CSP `form-action`, and open sales from the admin panel).
- SMTP mailbox on the site domain (email codes/notifications).
- Domain + Iranian VPS to deploy (follow `docs/DEPLOYMENT.md`); regenerate the SMS.ir API key.
- Rename the 50 catalog games flagged «نیاز به تغییر نام».

## 2026-10-22 (12) — Manual subscription grants + Phase 11 (tournament & Gamepad Tester placeholders)

### Owner decision
- Admins may grant a free (manual) subscription to approved partners while online purchase is disabled.

### Done — manual grants
- `grantSubscription` / `cancelSubscription` (ADMIN, Zod, audit). Only for APPROVED partners; partner row locked (`FOR UPDATE`) so parallel grants can't overlap; a renewal queues right after the latest active period (`nextGrantStart`); the note records "اعطای دستی توسط <admin>" + optional note. No payment rows are created.
- Admin partner detail: subscription list with derived phase (فعال / شروع در آینده / منقضی / لغوشده), «اعطای اشتراک رایگان» dialog (plan, days prefilled from plan, note), cancel with confirmation. Subscriptions page uses the same phases. Partner dashboard shows the upcoming period.
- Suspension keeps subscription rows but `hasEntitlement` denies access; re-activation restores it.

### Done — Phase 11
- `/tournaments` unchanged (required text, editable). `src/features/tournaments/index.ts`: `TOURNAMENTS_ENABLED = false` + scope note; no tables, no bracket/result logic.
- `/tournaments/gamepad-tester`: editable page text + access panel decided on the server by `getGamepadAccess()` → `hasEntitlement(userId, "GAMEPAD_TESTER")`: anonymous (login), admin (not auto-entitled), no application, pending, rejected, suspended, no subscription, granted. Granted partners see «دسترسی شما فعال است» and a disabled «ابزار تست به‌زودی» area; `GAMEPAD_TESTER_ENABLED = false`, no tester code.
- New editable texts (Admin → تنظیمات سایت → تورنومنت): locked message, granted message.
- Admin `/admin/tournaments` placeholder (nav enabled) linking to the tournament texts.

### Verification
- `pnpm check` ✓ (typecheck, lint, 101 unit tests incl. phase/renewal rules) · `pnpm build` ✓.
- E2E on the production build (30 checks, all pass on first run): every access state of the Gamepad Tester page, grant hidden before approval, duration validation, grant stored with admin name, plan without the feature keeps access locked, renewal queued after the current period, upcoming shown to partner, cancel, entitled partner sees the disabled tool area (no controls), dashboard access, suspension locks and re-activation restores, expiry locks, admin placeholder, editable locked text, user gets 404 on admin.
- Test data removed afterwards (users, partners, plans, subscriptions, settings). Catalog untouched (85 games).

## 2026-10-22 (11) — Phase 10 completed (partners & subscriptions, purchasing disabled)

### Done
- Migration `partners_review`: `PartnerProfile.submittedAt` (review queue order), `SubscriptionPlan.isVisible`.
- Public `/partners`: editable intro (new site-settings group «همکاران»), service points, visible plans with a disabled «به‌زودی» button, CTA that adapts to the visitor (guest / applicant with status / admin).
- `/partner` (login required, also in proxy matcher, account nav and header menu): application form → pending (editable) → rejected (reason shown, resubmit) → approved dashboard (subscription card, Gamepad Tester access state, tournaments note, plans, editable contact info with business name/type locked) → suspended (reason, no edits). Admins cannot apply.
- Validation: Iranian mobile/landline normalized to 11 digits, Instagram URL/handle → handle, website https only, province from the 31-province list.
- Admin `/admin/partners`: status tabs with counts, search (business, city, phones, email, name), oldest-pending-first, detail page with approve / reject (reason required) / suspend (reason required) / re-activate. The PARTNER role mirrors APPROVED in the same transaction (admins keep ADMIN); sessions read the role from the DB, so no logout is needed. Users admin can no longer set/unset PARTNER (points to همکاران instead). Dashboard card «درخواست‌های همکاری».
- Admin `/admin/subscriptions`: plan CRUD (code, name, description, Toman price, days, features, visibility, order); plans with history cannot be deleted; `isActive` is never settable (always false) and `SUBSCRIPTION_PURCHASE_ENABLED = false`. Read-only list of partner subscriptions.
- `hasEntitlement(userId, "GAMEPAD_TESTER")` (`src/features/subscriptions/entitlements.ts`) — server-side, DB-backed; pure rule in `entitlement-rules.ts`: active user + role PARTNER + profile APPROVED + subscription ACTIVE within its period + plan includes the feature.

### Verification
- `pnpm check` ✓ (typecheck, lint, 98 unit tests incl. 13 new for entitlements, phone/Instagram normalization, application and plan schemas) · `pnpm build` ✓.
- E2E on the production build (40 checks, all pass; one selector mismatch in the test was re-verified manually): guest CTA and login redirect, field errors, `javascript:` website rejected, submit/edit pending, user gets 404 on admin, dashboard card, list/search/detail, reject requires reason, user sees reason and resubmits (reason cleared), approve → PARTNER, dashboard without subscription, locked business name, contact edit, header link, plan create/duplicate code/hidden plan, price in Toman, disabled «به‌زودی», a test ACTIVE subscription row grants access, used plan not deletable, suspend → USER and no access, re-activate, users-admin guard, admin can't apply, editable page title, no mobile overflow, no page errors.
- All test users, profiles, plans, subscriptions and settings removed afterwards. Catalog data untouched (85 games).

### Open question for the owner
- Should admins be able to grant a free/manual subscription (e.g. for trusted partners) before online purchase exists? Not implemented — it changes business rules.

## 2026-10-22 (10) — Phase 9 completed (Game Catalog port)

### Done
- Data model: `CatalogCategory`, `CatalogGame` (original 12-hex IDs kept, `position` = original order), `CatalogImportRun`; migration `catalog_position`.
- Importer (`src/features/game-catalog/importer.ts`): reads the original `catalog.db` read-only with `node:sqlite` (schema v1 and v2, integrity check), re-encodes every BLOB image to WebP via the shared upload pipeline, swaps the catalog in one transaction, cleans up old/new media on success/failure. Available as `pnpm catalog:import <file>` and from the admin panel.
- Public `/game-catalog` (platform cards) and `/game-catalog/ps4|ps5`: instant search (Persian-normalized), category chips with counts, grid grouped by category, lightbox (prev/next buttons, ← → keys like the original, Esc, swipe, counter), lazy images, live refresh (polls `/api/catalog/version` every 30 s while the tab is visible → `router.refresh()`).
- Admin `/admin/game-catalog` (ADMIN only; nav entry enabled): PS4/PS5 tabs; single + bulk upload with drag-and-drop, names from file names (editable before upload), browser-side downscale, one file per request; per game: edit name/category, replace image, move to other platform, delete (confirm); «نیاز به تغییر نام» badge + filter; categories: add, rename (merge on conflict), delete (games → «بدون دسته»), reorder; locked default category; QR codes of the public pages (print / SVG download); backup: ZIP export (`catalog.json` in the original shape + `images/<id>.webp`) and restore from `.db` with confirmation.
- Route handlers: `GET /api/catalog/version`, `GET /api/admin/catalog/export` (ADMIN), `POST /api/admin/catalog/import` (ADMIN + same-origin check, 200 MB cap streamed to a private temp file, one import at a time, rate limited, audit logged).
- All mutations: server-side ADMIN check, Zod validation, `updateTag(catalog)`, audit log. Removed an unused exported server action that had no auth check.

### Verification
- `pnpm check` ✓ (typecheck, lint, 85 unit tests) · `pnpm build` ✓.
- E2E on the production build with the owner's real data (43 checks; all pass after fixes): counts 56/29, chips, search, empty state, lightbox keys/buttons/wrap/Esc/swipe, WebP covers, unknown platform 404 UI, no horizontal overflow on mobile, bulk upload + category creation, rename flag, **live refresh in 27 s without reload**, edit, empty name blocked, image replace (old media deleted), move platform keeps category name, category add/reorder/merge/delete, game delete, ZIP valid with all images and original JSON keys, foreign-Origin import refused even when logged in, invalid file refused with catalog unchanged, v1-schema import (IDs kept, all to PS4), re-import of the real DB, anonymous export 403.
- After the run the real catalog was restored from the owner's file and compared row by row with the source (id, platform, category, name, order): **identical, 85/85**; source file SHA-256 unchanged; 85 media rows = 85 files.
- Bugs found and fixed: swipe used stale state when events arrived quickly (now a ref); a non-SQLite file gave a generic 500 instead of a clear message.

### Data finding
- 50 PS4 games have placeholder names: 49 are `images` / `images (1)`…`images (47)` (bulk-upload file names) and 1 contains image dimensions (`… 321x400`). The earlier analysis counted only the two exact `images`. They are shown with the «نیاز به تغییر نام» badge; the owner should rename them in the panel.

## 2026-10-22 (9) — Phase 8 completed (news, contact, about, editable site texts)

### Done
- Rich text: shared Tiptap extensions, server-side sanitizer (allow-listed nodes/marks, links http(s)/mailto/tel/relative only, images only `/media/...`), server HTML rendering, editor with toolbar (headings, marks, lists, quote, rule, alignment, links, image upload, undo/redo), `.prose-atom` styles.
- Site settings: 4 groups / 44 fields with validation (https URLs, emails, phones normalized) and defaults; admin "تنظیمات سایت" with tabs (sales, home, about, contact, general, tournaments). Public pages read them (homepage, footer, meta description, tournaments, gamepad tester).
- About page editor + public page. News: categories, posts, admin list/form, public list/article. Contact: page, form, admin inbox. Dashboard cards.

### Verification
- `pnpm check` ✓ (typecheck, lint, 80 unit tests incl. sanitizer/XSS and settings schema) · `pnpm build` ✓.
- E2E on the production build (23 checks, all pass): editing homepage texts and fallback to defaults, unsafe social URL rejected, contact info in page + footer, tournament text, meta description/copyright, About rich text, news category/draft/publish/featured/unpublish, article renders list + safe link (`noopener`) + uploaded image, NewsArticle JSON-LD, editor refuses `javascript:` links, **malicious JSON sent directly to the Server Action** stored as escaped/safe HTML, contact anti-spam (too-fast → fake success, nothing stored), validation, hashed IP, inbox read/archive, rate limit.
- Bugs found and fixed: (1) news save crashed — ProseMirror null-prototype attrs can't be sent to Server Actions → editor now emits plain JSON; (2) adding a link with no selection did nothing → inserts the URL as a link; (3) inserting an image right after linking replaced the linked text → selection collapses after linking; (4) `Date.now()` in the contact form ran at build time → moved to the browser; (5) typing into pre-filled admin fields during hydration could prepend text → inputs disabled until hydrated.
- All test data and uploads removed.

## 2026-10-22 (8) — Shipping methods incl. «پس‌کرایه»

### Owner request
Admin can add shipping companies; for «پس‌کرایه» the carrier sets the fee, collected on delivery without the site's gateway.

### Done
- `ShippingMethod` (type COLLECT / PREPAID, price, description, tracking URL template, active, order) + order snapshot fields (`shippingMethodName`, `shippingType`, `trackingCode`, `trackingUrl`); CHECK: COLLECT price must be 0.
- Admin → روش‌های ارسال (create/edit/delete, https + `{code}` validation). Flat shipping removed from sales settings.
- Cart shows "shipping chosen at checkout"; checkout lists active methods with a live summary («مبلغ قابل پرداخت آنلاین»); پس‌کرایه excluded from the online amount with a clear notice.
- `placeOrder` validates the method server-side; admin enters a tracking code when shipping; customer sees code + carrier link.

### Verification
- `pnpm check` ✓ (70/70) · `pnpm build` ✓.
- E2E with the sandbox gateway (16 checks, all pass): method CRUD and validation, only active methods listed, prepaid total adds 80,000, پس‌کرایه total excludes shipping and shows the carrier notice, deactivated method refused by the server, gateway amount = goods only, order snapshot (COLLECT, shipping 0), tracking link `…?code=TPX%20778899` with `noopener`, deleting a used method keeps the order snapshot.
- Test data removed.

## 2026-10-22 (7) — Phase 7 completed (cart, checkout, orders)

### Owner decisions
- Shipping paid with the order through the gateway (flat amount set in admin, default 0).
- Online sales stay closed; the owner opens them from the admin panel once the gateway is connected (gateway API will be sent).
- Per-category «جهت استعلام قیمت تماس بگیرید».

### Done
- Schema: `categories.priceOnRequest`, `orders.paymentDeadline` (migration `commerce`).
- Settings: `commerce` (salesEnabled, shippingCost, priceInquiryPhone) + Admin → تنظیمات فروش.
- Payments: provider interface, dev-only sandbox gateway + sandbox page, callback route.
- Cart, checkout, addresses, order service (reserve / cancel / expire / late payment), customer orders pages, admin orders pages, dashboard order stats, header cart icon, product purchase box.

### Verification
- `pnpm check` ✓ (typecheck, lint, 70/70) · `pnpm build` ✓.
- Production build with sales closed (12 checks): closed notices, no cart icon/button, price-on-request on product + listing + sub-category, no price in JSON-LD, open-sales button disabled.
- Direct Server Action calls over HTTP (bypassing the UI): admin can't open sales without a gateway; USER gets «دسترسی غیرمجاز» for 5 admin actions (DB unchanged); anonymous calls never execute; cross-origin call rejected by Next's CSRF check; addToCart refused while closed.
- Dev server + sandbox gateway (27 checks): guest cart + merge on login, address validation, payment success (PAID, reference, stock 5→3, cart emptied), payment failure (cancel + restore), expiry auto-cancel, late payment re-reserve, callback replay idempotent, last-unit race (one buyer reaches the gateway, the other gets "insufficient stock", stock 0 — re-verified), order ownership, admin PAID→PROCESSING→SHIPPED with tracking note visible to the customer, admin cancel restores stock, cart blocks unavailable products, inventory history. Two checks first failed only because the test expected Rial instead of Toman amounts (DB totals verified correct).
- Bugs found and fixed: interim `/game-catalog/[platform]` read params outside Suspense (background regeneration error); account nav `usePathname()` on a dynamic route broke the build; cart reads needed `connection()`; admin order page too cramped at 1280px.
- All test data removed; `PAYMENT_PROVIDER` remains disabled.

## 2026-10-22 (6) — Phase 6 completed (store & product management)

### Owner input
- SMS.ir verify template ID received (490537) → `.env`; production switch documented in `docs/DEPLOYMENT.md`.

### Done
- Media pipeline: `storeImage()` (sharp decode → validate format → EXIF rotate → resize ≤1600px → WebP), `uploadImages` Server Action (ADMIN only, rate-limited, one file/request, 6 MB global body limit), `/media/[...key]` route.
- Admin: categories page + dialog; products list (search, status/category/low-stock filters, pagination), create/edit form (auto Persian slug, Toman price hints, image manager with ordering/alt), stock dialog + movement history, delete (blocked if used in orders → archive).
- Public: `/shop` listing and `/shop/[slug]` detail (replacing the interim page); homepage featured products now link to real pages.
- Helpers + tests: `slugify`, `normalizePersian`, `parseTomanToRial`, unique-violation helpers (67 unit tests).
- `docs/DEPLOYMENT.md` draft (env, nginx headers, backups).

### Verification
- `pnpm check` ✓ (typecheck, lint, 67/67) · `pnpm build` ✓.
- E2E in Chromium (36 checks, all passing after one fix): Persian slug generation; parent/child categories; fake image (HTML in .png) rejected; 2400px PNG + JPEG uploaded and served as WebP with nosniff/immutable; 4 path-traversal URLs → 404; discount validation; duplicate SKU field error; draft hidden from listing and direct URL; search, category (incl. sub-category) and in-stock filters; featured on homepage; product page (price, discount, "only 3 left", gallery, text-only description, JSON-LD IRR); stock can't go negative; out-of-stock visible immediately after admin change; category with products not deletable; USER gets 404 on admin store pages.
- Bugs found and fixed during verification: (1) header nav `usePathname()` broke the build on dynamic routes → Suspense boundaries; (2) duplicate SKU showed the wrong message because Prisma 7 reports constraints differently → `uniqueViolationTarget()`; (3) avatar initial used "[" → first letter.
- All test data, uploaded files and audit rows removed.

### Next
- Phase 7: cart (guest + user), checkout with addresses, orders with stock reservation, order history, admin order management, payment provider interface (disabled).

## 2026-10-22 (5) — GitHub connected, Phase 5 completed (auth & authorization)

### Owner input
- GitHub repo `mrx8384/gamenetsite` → full history pushed to `main`.
- SMS provider confirmed: SMS.ir. Email mailbox later. Request: all site texts editable from admin (added to Phase 8).

### Decision
- Custom database sessions instead of Auth.js (reasons in ARCHITECTURE §2). New `sessions` table (migration `sessions`).

### Done
- Auth core: argon2id passwords, DB sessions, DAL (`getCurrentUser`, `requireUser`, `requireRole`, `assertUser`, `assertRole`), one-time codes, PostgreSQL rate limiter, audit log, Iranian mobile/email normalization (Persian digits accepted), safe redirects.
- Senders: SMS.ir verify API (inactive until template ID is set) + log mode; email log mode.
- Pages: `/login` (password or code), `/register` (2 steps with code), `/forgot-password`, `/account` (name, mobile/email change with code), `/account/security` (password change, devices list, revoke).
- Header account menu (login button or dropdown with admin link for admins).
- Admin: protected shell with module sidebar (future modules shown disabled), dashboard with user counts, users management with confirmations and toasts.
- `proxy.ts` optimistic redirects; `pnpm admin:create` (interactive or env-driven, no default password).
- Unit tests: identifiers, crypto, password policy, user-agent (50 tests).

### Verification
- `pnpm check` ✓ (typecheck, lint, 50/50 unit tests) · `pnpm build` ✓.
- End-to-end in Chromium against the production build (27 checks): proxy redirect; registration with code (wrong code rejected, Persian digits normalized); cookie httpOnly + SameSite=Lax; logout; wrong password rejected; USER gets 404 on `/admin`; code login on mobile; sessions list + revoking another device; password reset logs out other devices; admin login with `next`; dashboard; role change (logs user out); deactivation (blocks login); admin can't modify self; rate limit triggers. One check initially failed because of a wrong test value; re-verified manually (search works).
- All test accounts, codes, sessions and audit rows deleted afterwards.

### Known limitations
- SMS.ir and SMTP not testable from the dev environment (network policy); verify on the Iranian server.
- Redirects inside streamed pages happen client-side (after the shell); security is unaffected because content renders only after the server check.

## 2026-10-22 (4) — Phase 4 completed (homepage + public layout)

### Owner input
- GitHub: owner agreed, but no GitHub account is connected to this session yet → still no remote. Work committed locally only.
- SMS API key received → stored only in `.env` (git-ignored, not in docs). Could not verify: Iranian SMS APIs are blocked from this environment.
- Email: recommended host SMTP mailbox (see ARCHITECTURE §6). "images" games: keep as-is, flag for renaming in catalog admin.

### Done
- Public layout via `(public)` route group: sticky header (brand, desktop nav with active state), RTL slide-in mobile menu (Radix Dialog), dark footer with Jalali copyright year, skip-to-content link; 404 page also uses header/footer.
- Homepage: hero (unmodified logo + animated atom orbits, reduced-motion safe), featured products, catalog preview (game count + recent covers per platform), tournament band, partner services, latest news, about teaser.
- Data layer: `getFeaturedProducts`, `getLatestNews`, `getCatalogStats` (`"use cache"` + tags), reusable `ProductCard` and `NewsCard`.
- `/tournaments` placeholder with the exact required text; interim pages for routes of later phases.
- Unit tests for navigation helpers (21 tests total).

### Verification
- `pnpm check` ✓ (typecheck, lint, 21/21 tests) · `pnpm build` ✓ (home = partial prerender; others static).
- Production server: all public routes 200, `/design-system` 404, image optimizer 200.
- Empty DB: sections show Persian empty states. With temporary `[DEV]` rows: featured products, prices in Toman, discount and out-of-stock badges, published news and catalog count render; drafts are **not** shown. Dev rows deleted afterwards (0 remaining).
- Browser (1366px / 390px): no horizontal overflow, no JS errors; mobile menu opens, navigates, closes and releases scroll lock; active nav item marked with `aria-current`.
- Fixed during verification: discount percentage shown with Latin digits.

### Known limitations
- `/game-catalog/<unknown>` shows the 404 page with HTTP 200 (Cache Components streaming); interim page, fixed in Phase 9.
- Header account/cart actions arrive in Phases 5 and 7.

## 2026-10-22 (3) — Owner decisions, Phase 2 approved, Phase 3 completed

### Decisions recorded
Option C for the catalog (admin behind password login), Python app retired after launch, ZIP export, Toman, email + SMS auth, Iranian hosting. See `CLAUDE.md` §2.

### Done
- Inspected the live `catalog.db` read-only (85 games, 7 categories, all images valid). Details in `docs/GAME_CATALOG_ANALYSIS.md` §11.
- Initialized Next.js 16.4 + React 19.3 + TypeScript 5.9 + Tailwind 4.3 (pnpm).
- Design system: brand tokens (`globals.css` + `src/lib/brand.ts`), Vazirmatn self-hosted, light theme (dark tokens prepared), RTL for Radix via `Direction.Provider`, reduced-motion support.
- UI primitives in `src/components/ui/` (shadcn style, written by hand because the shadcn registry is blocked from this environment).
- `src/lib`: env validation (Zod), Prisma client (adapter-pg), Persian formatting (digits, Toman, Jalali dates), contrast helper.
- Prisma schema for all modules (27 tables) + CHECK constraints and partial unique indexes; migration `init` applied to local PostgreSQL.
- `/api/health` (DB check), security headers, Persian 404/error pages, `/design-system` reference page (404 in production).
- Unit tests: formatting + brand contrast/token sync (18 tests).

### Verification
- `pnpm typecheck` ✓ · `pnpm lint` ✓ · `pnpm test` 18/18 ✓ · `pnpm build` ✓
- Production server: `/` 200, `/design-system` 404 (hidden in prod), `/api/health` 200 with DB up and 503 with DB stopped, unknown route → Persian 404, security headers present.
- Browser check (Chromium, 1280px and 390px): Vazirmatn loaded, no horizontal overflow, no console errors; confirm dialog, form validation messages and toasts work. Fixed two issues found this way (dialog off-center during animation; Latin digits shown as Persian because of a font feature).

### Not done / notes
- No Git remote yet: work exists only in this temporary environment (committed locally).
- Homepage is a temporary placeholder until Phase 4.

### Next
- Phase 4: homepage + public layout (header, footer, mobile navigation, sections).

## 2026-10-22 (2) — Phase 1 completed

### Done
- Received `game-catalog.zip` and the logo.
- Checked the archive before extracting (4 files, no path traversal). Extracted into an isolated scratch folder.
- Read `server.py` (all 1,904 lines) and `DATABASE.md`. Documented architecture, DB schema, 17 endpoints, 17 features, business rules and security findings in `docs/GAME_CATALOG_ANALYSIS.md`.
- Baseline test: ran the original app in an isolated copy with an empty DB and exercised every endpoint. All worked.
- Preserved originals unchanged: `services/game-catalog/` (checksums match the archive), logos in `public/brand/`.
- Updated `CLAUDE.md`, `docs/ARCHITECTURE.md` (catalog schema), `docs/ROADMAP.md`.

### Key findings
- The archive contains **no data** (`data/catalog.db` is missing). Live data is on the owner's PC.
- The original admin is protected only by a localhost check and has no CSRF protection, so a plain reverse proxy would make everyone an admin.
- Recommendation: option C (port into Next.js + PostgreSQL, with a lossless importer). **Awaiting approval.**

### Verification
- Baseline endpoint test passed (see analysis §6). No application code written yet.

## 2026-10-22 — Phase 1 (partial) + Phase 2 (draft)

### Done
- Inspected the environment: project folder was empty.
- Searched for `game-catalog.zip`, `server.py`, `DATABASE.md` and the logo across the filesystem and upload folders: **not found**. Google Drive connector failed to connect.
- Checked available tooling: Node 22.22, pnpm 10.28, Python 3.13, PostgreSQL 16.
- Created `CLAUDE.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, `docs/GAME_CATALOG_ANALYSIS.md`, `docs/PROGRESS.md`.
- Drafted architecture, security design, database schema, design tokens and integration options for the catalog.

### Not done / blocked
- Game Catalog analysis (no archive) — resolved in entry (2).
- No code written (by instruction: wait for approval).

### Verification
- Documentation only; nothing to test yet.

### Next
- Owner uploads `game-catalog.zip` + logo and provides a Git repo.
- Owner approves architecture/schema and answers open decisions in `docs/ROADMAP.md`.
- Then: finish Phase 1 analysis → start Phase 3.
