# Rydnow app

The customer and rider app for Rydnow (okada rides, parcel delivery and waste collection in Ghana).
Next.js (App Router) + TypeScript + Tailwind. Mobile-first, installable as a PWA, light theme in
Rydnow blue, gold and white. It talks to the Django backend in `../rydnow`; it has no database of its own.

- **Customers:** book okada, parcel and waste pickups with the fare shown before confirming (and updating
  live as you edit), add up to the admin-set number of **extra stops** (okada and parcel; reorder or remove
  them; parcel stops get a receiver and their own delivery PIN), track the rider live through each stop,
  chat / call / share trip / SOS, pay by cash, Mobile Money, card or wallet, rate and tip, wallet history,
  saved places, repeat bookings, **Refer and earn** (copy, share, WhatsApp) and **Promotions** (browse
  offers, save a code for the next booking, or "Add promo code" on the book screen), business account and
  invoices, waste sites, help. Home shows an "Invite friends, get GH₵X" card and a Promotions card.
- **Riders:** get-ready checklist and document upload, selfie check, online/offline, job offers with a
  countdown (showing any stops), step-by-step trip with Trip PIN, "Arrived at stop" / "Continue" for each
  stop (with the stop's PIN for parcels) and the Delivery PIN, earnings and statements (CSV/PDF), weekly goal,
  tier, wallet (deposit, withdraw with PIN, payout account), busy-area map, ratings, announcements.
- **Both:** inbox, support tickets, notification and language settings (en, tw, gaa, ee, ha).

Prices are never hardcoded. Fares come from `POST /api/quotes/`, waste prices and fees from `GET /api/app/config/`. The rider's share is the fare minus the platform commission: **15%** by default, the same for every rider and tier and for cash, card, Mobile Money and wallet trips (no tier discounts). Admins change it on the dashboard (Pricing → Platform commission); a change applies to new bookings only. A ₵20 trip pays the rider ₵17 and Rydnow ₵3. On a cash trip the fee is taken from the rider's wallet when the trip ends; if the balance falls below the ₵50 minimum the job summary, home and wallet screens tell the rider to top up, and new jobs stop until they do. The earnings screen shows the rate.

## Quick start

Requirements: Node 20+ and the backend running (see `../rydnow/README.md`).

```bash
cp .env.example .env        # then edit RYDNOW_API_ORIGIN
npm install
npm run dev                 # http://localhost:3000
```

Production build:

```bash
npm run build && npm run start      # port 3000; PORT=8080 npm run start to change it
npm run lint
```

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | unset | **Recommended for deployment.** Origin of the Django API, e.g. `https://rydnow-backend-33m5.onrender.com` (no `/api`, no trailing slash). The browser then calls Django directly and the backend must list this site in `CORS_ALLOWED_ORIGINS`. Unset = same-origin proxy (next row). **Baked in at build time**: rebuild/redeploy after changing it. |
| `RYDNOW_API_ORIGIN` | `http://127.0.0.1:8000` | Fallback proxy target when `NEXT_PUBLIC_API_URL` is unset: `next.config.ts` rewrites `/api/*` and `/media/*` here (no CORS needed). **Read at build time** (rewrites are compiled into the build). On Render use the direct mode instead. |
| `NEXT_PUBLIC_DEMO_MODE` | `false` | `true` = built-in sample data, no backend, always shows an amber "Demo data" banner. Also build-time. Keep `false` in production. |
| `NEXT_DIST_DIR` | `.next` | Build output folder. Lets a demo build sit beside the real one. |
| `NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_MAP_TILE_ATTRIBUTION` | Esri light grey | Optional map tile provider. The default needs no key; check the provider's terms for production traffic. |
| `NEXT_PUBLIC_APP_URL` | current origin | Public URL used for Paystack callback URLs. |

## Connecting to the API

1. Start the backend (`python manage.py runserver`, or your deployment).
2. Set `NEXT_PUBLIC_API_URL` (direct, needs CORS on the backend) or `RYDNOW_API_ORIGIN` (proxy) to its origin, build, start.
3. Sign in with a phone number. The app sends an OTP via `/api/auth/otp/request/`. In development the
   backend logs the SMS (`Your Rydnow code is 123456`) instead of sending it.
   A number with no account is switched to register (name first, then code). Staff accounts are not allowed here; use the admin dashboard.

The tokens are kept in the browser's `localStorage` (see "Decisions" below).
New backend endpoints this app needs are listed in `../rydnow/API.md` ("Customer and rider app") and `CHANGES.md` §20.

## Demo mode

```bash
NEXT_DIST_DIR=.next-demo NEXT_PUBLIC_DEMO_MODE=true npm run build
NEXT_DIST_DIR=.next-demo npx next start -p 3101
```

Open the app and sign in with any phone number and code `123456` (use the Customer / Rider tabs). The demo
simulates a nearby rider accepting your booking, offers to the rider, payouts and so on, all in memory.
Prices in demo are sample numbers and are labelled as such.

## End-to-end tests (Playwright)

`e2e/smoke.mjs` opens every route, fails on console errors, page errors, API 5xx responses and broken
internal links, then walks the customer side (save promo code RYDE15, home offer cards, referrals with
WhatsApp link, an okada booking with 2 stops: live fare, quote, book, track) and a rider shift (selfie,
online, accept, PINs, each stop in order, complete, payout). Needs Chrome (`CHROME=/usr/bin/google-chrome`).

```bash
# Demo (app built in demo mode, see above)
MODE=demo BASE=http://127.0.0.1:3101 SHOTS=../rydnow-app-shots node e2e/smoke.mjs

# Live backend with seeded users, on a throwaway database
cd ../rydnow
export SQLITE_PATH=/tmp/rydnow-app-live.sqlite3
python manage.py migrate && python manage.py shell < ../rydnow-app/e2e/seed_live.py   # users + promo RYDE15
DEBUG=true PAYMENT_PROVIDER=sandbox SANDBOX_CHECKOUT_URL=http://127.0.0.1:3102/payments/sandbox \
  python manage.py runserver 127.0.0.1:8012 > /tmp/django.log 2>&1 &
python manage.py shell -c "exec(open('../rydnow-app/e2e/dispatch_loop.py').read())" &   # stands in for Celery beat
cd ../rydnow-app
RYDNOW_API_ORIGIN=http://127.0.0.1:8012 npm run build && npx next start -H 127.0.0.1 -p 3102 &
MODE=live BASE=http://127.0.0.1:3102 OTP_LOG=/tmp/django.log \
  CUSTOMER_PHONE=+233201111111 RIDER_PHONE=+233202222222 node e2e/smoke.mjs
```

`PAYMENT_PROVIDER=sandbox` is a fake provider for development only; it never moves money and the
backend refuses to start with it in production settings.

## Languages

`src/locales/{en,tw,gaa,ee,ha}.json`. English is complete. The other four are **untranslated placeholders**
(`TODO`): any missing or TODO string falls back to English, and the language picker shows each
language's real coverage. They need a native speaker; nothing is machine translated.

## PWA

`manifest.ts`, `public/sw.js` (app shell and an offline page; API calls are never cached) and icons
generated from `public/logo-mark.svg` (`npm run icons`). Installable from Chrome/Safari "Add to Home Screen".

## Deployment

- Build once with the production `NEXT_PUBLIC_API_URL`, then run `next start` behind HTTPS (nginx, Caddy,
  or a Node host such as Vercel/Render; set the env vars at **build** time). A PWA and the geolocation API need HTTPS.
- **Render Web Service:** build `npm ci && npm run build`, start `npm start`, env `NEXT_PUBLIC_API_URL=https://rydnow-backend-33m5.onrender.com` and `NEXT_PUBLIC_DEMO_MODE=false` (do not set `PORT`). Redeploy after changing a `NEXT_PUBLIC_*` value.
- On the backend set `CORS_ALLOWED_ORIGINS` to this app's origin (exact, no trailing slash); `ALLOWED_HOSTS` only needs the API's own host.
- Proxy mode (no `NEXT_PUBLIC_API_URL`): the reverse proxy forwards `/api` and `/media` to Django, and Django's `ALLOWED_HOSTS` must accept the app's host header or the proxy's (`USE_X_FORWARDED_HOST=true`).
- Set the backend's `RYDNOW_APP_URL` to this app's public URL (used in SMS and email links, trip-tracking
  links `/track/<token>` and Paystack callbacks `/payments/callback`).
- In production the backend serves rider documents and selfies from `/media`; serve them privately (see CHANGES.md §19).
- Never set `PAYMENT_PROVIDER=sandbox` or `NEXT_PUBLIC_DEMO_MODE=true` in production.

## Project layout

```
src/app/            routes: (customer)/ (rider)/rider/ (shared)/ login, track, payments, offline
src/components/     AppShell, MapView, PlacePicker, TripTools (chat, call, SOS, share), ui kit, logo
src/lib/            api.ts (typed client), types.ts, demo.ts (demo backend), i18n, formatting
src/locales/        language files
public/             logo, icons, service worker
e2e/                Playwright smoke + live-backend seed
```

## Decisions and known limits

- **Tokens in `localStorage`:** simple and works across the proxy, but readable by any script on the page.
  Moving to httpOnly cookies means a small backend change.
- **Tip presets (0/2/5/10 GH₵)** are UI choices, not backend config.
- **Placeholder prices:** while the admin has not set real fares, the app shows "Sample prices" (the backend's `is_placeholder` flag).
- **Stubs:** masked calling, rider face match and WhatsApp are backend stubs; the app calls them and shows their result.
- **Stops are set at booking only.** Adding a stop mid-trip would re-price a signed, partly travelled fare and
  re-ask the rider, so it is left out for safety. The per-stop fee and max stops come from the admin Pricing page.
- **No reverse geocoding:** a map pin has no street name, so the app asks for an address description/landmark.
