// Playwright smoke + end-to-end walk for the Rydnow customer & rider app.
//
//   MODE=demo BASE=http://127.0.0.1:3101 node e2e/smoke.mjs        (app built with NEXT_PUBLIC_DEMO_MODE=true)
//   MODE=live BASE=http://127.0.0.1:3102 OTP_LOG=/tmp/django.log \
//     CUSTOMER_PHONE=+233241111111 RIDER_PHONE=+233242222222 node e2e/smoke.mjs
//
// Fails on console errors, page errors, failed API calls (5xx) and broken internal links.
// SHOTS=/path saves the screenshot set (390x844 mobile @2x, 1440x900 desktop).
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const MODE = process.env.MODE || "demo";
const BASE = (process.env.BASE || "http://127.0.0.1:3101").replace(/\/$/, "");
const SHOTS = process.env.SHOTS || "";
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";
const OTP_LOG = process.env.OTP_LOG || "";
const CUSTOMER_PHONE = process.env.CUSTOMER_PHONE || "0241234567";
const RIDER_PHONE = process.env.RIDER_PHONE || "0247654321";
const ACCRA = { latitude: 5.6037, longitude: -0.187 };

const failures = [];
const log = (...a) => console.log(`[${MODE}]`, ...a);
const fail = (msg) => {
  failures.push(msg);
  console.log(`  ✗ ${msg}`);
};

const IGNORE = [/server\.arcgisonline\.com/, /Download the React DevTools/, /favicon/];

function watch(page, label) {
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (IGNORE.some((r) => r.test(t) || r.test(m.location()?.url || ""))) return;
    if (page.url().includes("this-page-does-not-exist") && /404/.test(t)) return; // the deliberate not-found check
    // Expected 4xx from deliberate negative checks are surfaced as toasts, not console errors; anything here is a bug.
    fail(`${label} console error on ${page.url()}: ${t.slice(0, 300)}`);
  });
  page.on("pageerror", (e) => fail(`${label} page error on ${page.url()}: ${e.message.slice(0, 300)}`));
  page.on("response", (r) => {
    if (r.url().includes("/api/") && r.status() >= 500) fail(`${label} API ${r.status()} ${r.request().method()} ${r.url()}`);
  });
}

async function shot(page, name, full = false) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  // let toasts clear so they don't cover the screen
  await page.locator("[data-toast]").first().waitFor({ state: "detached", timeout: 7000 }).catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full });
  log(`  📸 ${name}.png`);
}

const checkedLinks = new Set();
async function checkLinks(page, ctx) {
  const hrefs = await page.$$eval("a[href^='/']", (as) => as.map((a) => a.getAttribute("href")));
  for (const h of new Set(hrefs)) {
    const p = h.split("#")[0];
    if (!p || checkedLinks.has(p)) continue;
    checkedLinks.add(p);
    const r = await ctx.request.get(BASE + p, { maxRedirects: 0 }).catch((e) => ({ status: () => 0, e }));
    if (r.status() >= 400 || r.status() === 0) fail(`broken link ${p} (from ${page.url()}) → ${r.status()}`);
  }
}

async function visit(page, ctx, route, { expect } = {}) {
  await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(400);
  const heading = await page.locator("h1").first().textContent({ timeout: 8000 }).catch(() => null);
  if (!heading) fail(`no heading on ${route}`);
  if (expect && !(heading || "").match(expect)) fail(`${route}: heading "${heading}" didn't match ${expect}`);
  if (await page.locator("text=/Something went wrong|Application error/i").count()) fail(`${route}: error state shown`);
  await checkLinks(page, ctx);
  log(`  ✓ ${route} — ${heading?.trim()}`);
}

function latestOtp(phone) {
  if (!OTP_LOG) return null;
  const lines = fs.readFileSync(OTP_LOG, "utf8").split("\n").filter((l) => l.includes(phone.replace("+", "")) || l.includes(phone));
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/code(?:=| is )(\d{6})/);
    if (m) return m[1];
  }
  return null;
}

async function signIn(page, { phone, role, register = false, name }) {
  await page.goto(`${BASE}/login${register ? `?as=${role}` : ""}`, { waitUntil: "domcontentloaded" });
  if (MODE === "demo" && !register) await page.getByRole("tab", { name: role === "rider" ? "Rider" : "Customer" }).click();
  await page.fill("#phone", phone);
  if (register) await page.fill("#name", name);
  const before = Date.now();
  await page.getByRole("button", { name: /send me a code/i }).click();
  await page.locator("#otp").waitFor({ timeout: 10000 });
  let code = "123456";
  if (MODE === "live") {
    const e164 = phone.startsWith("+") ? phone : "+233" + phone.replace(/^0/, "");
    for (let i = 0; i < 20 && !(code = latestOtp(e164)); i++) await page.waitForTimeout(300);
    if (!code) throw new Error(`no OTP in ${OTP_LOG} for ${e164} (after ${Date.now() - before} ms)`);
  }
  await page.locator("#otp").fill(code);
  await page.waitForURL(role === "rider" ? /\/rider/ : /\/home/, { timeout: 15000 });
  log(`  ✓ signed in as ${role} (${phone})`);
}

async function newContext(browser, { desktop = false } = {}) {
  const ctx = await browser.newContext({
    viewport: desktop ? { width: 1440, height: 900 } : { width: 390, height: 844 },
    deviceScaleFactor: desktop ? 1 : 2,
    isMobile: !desktop,
    hasTouch: !desktop,
    geolocation: ACCRA,
    permissions: ["geolocation", "clipboard-read", "clipboard-write"],
    locale: "en-GB",
    timezoneId: "Africa/Accra",
  });
  return ctx;
}

const CUSTOMER_ROUTES = ["/home", "/book?service=okada", "/book?service=parcel", "/book?service=waste-bin", "/trips", "/wallet", "/inbox", "/account", "/account/profile", "/account/places", "/account/safety", "/account/recurring", "/account/referrals", "/account/promotions", "/account/business", "/account/waste", "/support", "/settings"];
const RIDER_ROUTES = ["/rider", "/rider/onboarding", "/rider/profile", "/rider/earnings", "/rider/wallet", "/rider/demand", "/rider/ratings", "/rider/announcements", "/rider/account", "/inbox", "/support", "/settings"];
const PUBLIC_ROUTES = ["/", "/login", "/offline", "/this-page-does-not-exist"];

// Open a PlaceField (by its label), search, take the first result; fall back to dropping a pin on the map.
async function pickPlace(page, field, query, fallbackAddress) {
  await page.getByRole("button", { name: field }).click();
  await page.getByLabel("Search places").fill(query);
  // Wait for a result that matches the query (the list shows saved places before the search returns).
  const result = page.locator("[aria-label='Search results'] button").filter({ hasText: new RegExp(query, "i") }).first();
  const found = await result.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  if (found) await result.click();
  else {
    await page.getByRole("button", { name: /Choose on map/ }).click();
    await page.fill("#pp-address", fallbackAddress);
    await page.getByRole("button", { name: "Use this point" }).click();
  }
}

const PROMO = "RYDE15";

async function customerFlow(browser) {
  log("— customer");
  const ctx = await newContext(browser);
  const page = await ctx.newPage();
  watch(page, "customer");
  if (MODE === "demo") await signIn(page, { phone: CUSTOMER_PHONE, role: "customer", register: true, name: "Ama Mensah" });
  else await signIn(page, { phone: CUSTOMER_PHONE, role: "customer" });
  await page.waitForTimeout(1200);
  await shot(page, "01-customer-home");
  for (const r of CUSTOMER_ROUTES) await visit(page, ctx, r);

  // Promotions: enter a code and save it for the next booking; home shows the offer + invite cards.
  await page.goto(`${BASE}/account/promotions`);
  await page.getByLabel("Promo code").fill(PROMO);
  await page.getByTestId("save-promo").click();
  await page.getByTestId("saved-promo").waitFor({ timeout: 10000 });
  log(`  ✓ promo ${PROMO} saved for next booking`);
  await page.goto(`${BASE}/home`);
  await page.getByTestId("invite-card").waitFor({ timeout: 10000 });
  await page.getByTestId("promos-card").getByText(`${PROMO} saved`).waitFor({ timeout: 10000 });
  log(`  ✓ home shows invite card (${(await page.getByTestId("invite-card").textContent()).trim().slice(0, 60)}) and promos card`);
  await shot(page, "13-customer-home-promos");
  await page.goto(`${BASE}/account/referrals`);
  await page.getByTestId("share-whatsapp").waitFor({ timeout: 10000 });
  const wa = await page.getByTestId("share-whatsapp").getAttribute("href");
  if (!wa?.startsWith("https://wa.me/?text=")) fail(`WhatsApp share link wrong: ${wa}`);
  else log("  ✓ referrals: copy, share and WhatsApp link");
  await shot(page, "16-referrals");

  // Book okada with 2 stops: live fare → quote → confirm → finding → live
  await page.goto(`${BASE}/book?service=okada`);
  await page.getByText("My current location").first().waitFor({ timeout: 10000 });
  await pickPlace(page, /^Drop-off/, MODE === "demo" ? "Accra Mall" : "Mall", "Accra Mall main gate");
  await page.getByTestId("add-stop").click();
  await pickPlace(page, /^Stop 1/, "Legon", "UG Legon main gate");
  await page.getByTestId("add-stop").click();
  await pickPlace(page, /^Stop 2/, "Circle", "Kwame Nkrumah Circle");
  await page.getByTestId("stop-row-2").waitFor();
  await page.getByTestId("live-fare").getByText(/Base fare/).first().waitFor({ timeout: 15000 }).catch(() => fail("live fare didn't show the server breakdown"));
  await page.getByTestId("promo-applied").first().waitFor({ timeout: 15000 }).catch(() => fail("saved promo wasn't applied on the book screen"));
  log(`  ✓ live fare with 2 stops: ${(await page.getByTestId("live-fare").textContent()).replace(/\s+/g, " ").trim()}`);
  await shot(page, "14-book-with-stops");
  await page.getByTestId("see-price").click();
  await page.getByTestId("quote-total").waitFor({ timeout: 15000 });
  const total = await page.getByTestId("quote-total").textContent();
  log(`  ✓ quote ${total}`);
  if (!(await page.getByText(/Base fare/).count())) fail("confirm screen has no base fare from the quote");
  if (!(await page.getByText(/Distance from Google/).count())) fail("confirm screen does not name the route source");
  if (!(await page.getByText(new RegExp(`Promo ${PROMO}`)).count())) fail("confirm screen has no promo code");
  await shot(page, "02-customer-quote-confirm");
  await page.getByTestId("confirm-booking").click();
  await page.waitForURL(/\/trips\/[^/]+$/, { timeout: 15000 });
  const tripUrl = page.url();
  await page.getByText(/Finding you a rider/).first().waitFor({ timeout: 10000 });
  log("  ✓ booked, finding rider");
  await shot(page, "03-customer-finding-rider");
  return { ctx, page, tripUrl };
}

async function waitLive(page) {
  await page.getByText(/Your rider is on the way|Your rider has arrived|Enjoy your trip/).first().waitFor({ timeout: 45000 });
  await page.waitForTimeout(1500);
  log("  ✓ rider assigned, live tracking showing");
}

async function riderFlow(browser, { customerPage } = {}) {
  log("— rider");
  const ctx = await newContext(browser);
  const page = await ctx.newPage();
  watch(page, "rider");
  await signIn(page, { phone: RIDER_PHONE, role: "rider" });
  for (const r of RIDER_ROUTES) await visit(page, ctx, r);
  await page.goto(`${BASE}/rider/onboarding`);
  await page.getByTestId("verification-status").waitFor();
  await shot(page, "07-rider-onboarding");

  await page.goto(`${BASE}/rider`);
  const toggle = page.getByTestId("online-toggle");
  await toggle.waitFor();
  if ((await toggle.getAttribute("aria-pressed")) !== "true") {
    // A rider without a current selfie is asked for one first (file chooser); then goes online.
    const chooser = page.waitForEvent("filechooser", { timeout: 4000 }).catch(() => null);
    await toggle.click();
    const fc = await chooser;
    if (fc) {
      await fc.setFiles({ name: "selfie.png", mimeType: "image/png", buffer: await page.screenshot() });
      log("  ✓ selfie uploaded");
    }
  }
  await page.getByText(/You're online/).first().waitFor({ timeout: 10000 });
  log("  ✓ online");
  await shot(page, "08-rider-home-online");
  await page.getByTestId("accept-offer").waitFor({ timeout: 60000 });
  log(`  ✓ offer received ${await page.getByTestId("offer-fare").textContent()}`);
  await shot(page, "09-rider-job-offer");
  await page.getByTestId("accept-offer").click();
  await page.waitForURL(/\/rider\/job\//, { timeout: 15000 });
  log("  ✓ accepted");
  await page.getByTestId("step-enroute").click();
  await page.getByTestId("step-arrive").waitFor({ timeout: 10000 });
  if (customerPage) await waitLive(customerPage);
  await shot(page, "10-rider-active-trip");
  await page.getByTestId("step-arrive").click();
  // Trip PIN: in live mode, read it from the customer's screen (proves both sides agree).
  let pin = "4821";
  if (customerPage) {
    await customerPage.reload();
    const label = await customerPage.locator("[aria-label^='Trip PIN']").first().getAttribute("aria-label", { timeout: 15000 });
    pin = label.replace(/\D/g, "");
  } else {
    const jobPin = await page.evaluate(() => {
      try {
        const st = JSON.parse(localStorage.getItem("rydnow.demo.state.v1") || "{}");
        return st.riderJobs?.find((j) => ["accepted", "en-route", "arrived"].includes(j.status))?.start_pin ?? null;
      } catch {
        return null;
      }
    });
    if (jobPin) pin = jobPin;
  }
  await page.getByLabel("Trip PIN").fill(pin);
  await page.getByRole("button", { name: "Check PIN" }).click();
  // Multi-stop: arrive at each stop in order, then continue (parcel stops need that stop's PIN).
  const handover = page.getByLabel("Delivery PIN");
  let stopsDone = 0;
  for (let i = 0; i < 4; i++) {
    const arrive = page.getByTestId("step-stop-arrive");
    await Promise.race([arrive.waitFor({ timeout: 15000 }), page.getByTestId("step-complete").waitFor({ timeout: 15000 }), handover.waitFor({ timeout: 15000 })]).catch(() => {});
    if (!(await arrive.count())) break;
    await arrive.click();
    const cont = page.getByTestId("step-stop-continue");
    const stopPin = page.getByLabel(/^Stop \d PIN$/);
    await Promise.race([cont.waitFor({ timeout: 15000 }), stopPin.waitFor({ timeout: 15000 })]);
    if (i === 0) await shot(page, "17-rider-stops");
    if (await stopPin.count()) {
      let sp = "";
      if (customerPage) {
        await customerPage.reload();
        sp = (await customerPage.locator(`[aria-label^='Stop ${i + 1} PIN']`).first().getAttribute("aria-label", { timeout: 15000 })).replace(/^Stop \d+ PIN/, "").replace(/\D/g, "");
      } else sp = await page.evaluate((k) => JSON.parse(localStorage.getItem("rydnow.demo.state.v1") || "{}").riderJobs?.find((j) => j.status === "arrived")?.stops?.[k]?.handover_pin, i);
      await stopPin.fill(sp);
      await page.getByRole("button", { name: "Check PIN" }).click();
    } else await cont.click();
    await page.getByText(new RegExp(`Stop ${i + 1} (done|delivered)`)).first().waitFor({ timeout: 15000 });
    stopsDone++;
    log(`  ✓ stop ${i + 1} done`);
    if (i === 0 && customerPage) {
      await customerPage.reload();
      await customerPage.getByTestId("stops-progress").waitFor({ timeout: 15000 });
      await customerPage.getByText(/1 of 2/).first().waitFor({ timeout: 15000 }).catch(() => {});
      await shot(customerPage, "15-live-trip-stops");
    }
  }
  if (stopsDone !== 2) fail(`expected the rider to complete 2 stops, did ${stopsDone}`);
  // Parcels also need the receiver's delivery PIN.
  await Promise.race([page.getByTestId("step-complete").waitFor({ timeout: 15000 }), handover.waitFor({ timeout: 15000 })]);
  if (await handover.count()) {
    let hp = "7390";
    if (customerPage) {
      await customerPage.reload();
      const l = await customerPage.locator("[aria-label^='Delivery PIN']").first().getAttribute("aria-label");
      hp = l.replace(/\D/g, "");
    } else {
      hp = (await page.evaluate(() => JSON.parse(localStorage.getItem("rydnow.demo.state.v1") || "{}").riderJobs?.find((j) => j.status === "arrived")?.handover_pin)) || hp;
    }
    await handover.fill(hp);
    await page.getByRole("button", { name: "Check PIN" }).click();
  }
  await page.getByTestId("step-complete").click();
  await page.getByTestId("job-earned").waitFor({ timeout: 15000 });
  log(`  ✓ completed, earned ${await page.getByTestId("job-earned").textContent()}`);

  await page.goto(`${BASE}/rider/earnings`);
  await page.getByTestId("net-earnings").waitFor();
  await shot(page, "11-rider-earnings");

  // Instant payout
  await page.goto(`${BASE}/rider/wallet`);
  await page.getByTestId("rider-withdrawable").waitFor();
  const avail = Number((await page.getByTestId("rider-withdrawable").textContent()).replace(/[^\d.]/g, ""));
  await page.getByTestId("cash-out").click();
  const amt = String(Math.min(20, Math.floor(avail)));
  await page.fill("#wa", amt);
  await page.fill("#wp", "147258");
  await page.getByTestId("confirm-withdraw").click();
  const toast = page.locator("[data-toast]").first();
  await toast.waitFor({ timeout: 15000 });
  const kind = await toast.getAttribute("data-toast");
  const text = await toast.textContent();
  if (kind !== "success") fail(`payout failed: ${text}`);
  else log(`  ✓ payout GH₵${amt}: ${text?.trim()}`);
  await shot(page, "12-rider-wallet");
  return { ctx, page };
}

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
  try {
    // Public pages
    log("— public");
    {
      const ctx = await newContext(browser);
      const page = await ctx.newPage();
      watch(page, "public");
      for (const r of PUBLIC_ROUTES) {
        if (r.includes("does-not-exist")) {
          const res = await page.goto(BASE + r);
          if (res.status() !== 404) fail(`unknown route returned ${res.status()}`);
          else log(`  ✓ ${r} → 404 page`);
          continue;
        }
        await visit(page, ctx, r);
      }
      await page.goto(BASE + "/");
      await shot(page, "00-welcome");
      const m = await ctx.request.get(BASE + "/manifest.webmanifest");
      const sw = await ctx.request.get(BASE + "/sw.js");
      if (m.status() !== 200 || sw.status() !== 200) fail("PWA manifest or service worker missing");
      else log("  ✓ manifest + service worker served");
      await ctx.close();
    }

    const { ctx: cctx, page: cpage, tripUrl } = await customerFlow(browser);
    if (MODE === "demo") {
      // Demo backend simulates the rider for the customer side.
      await waitLive(cpage);
      await shot(cpage, "04-customer-live-trip");
      await cpage.getByTestId("stops-progress").waitFor({ timeout: 10000 });
      await shot(cpage, "15-live-trip-stops");
      await cpage.goto(`${BASE}/trips`);
      await cpage.waitForTimeout(800);
      await shot(cpage, "05-customer-history");
      await cpage.goto(`${BASE}/wallet`);
      await cpage.getByTestId("wallet-balance").waitFor();
      await shot(cpage, "06-customer-wallet");
      await riderFlow(browser);
    } else {
      // Live: the real rider accepts the customer's real booking.
      await riderFlow(browser, { customerPage: cpage });
      await cpage.goto(tripUrl);
      await cpage.getByText(/You've arrived|Delivered|Collected/).first().waitFor({ timeout: 20000 });
      log("  ✓ customer sees the trip completed");
      await cpage.getByRole("radio", { name: "5 stars" }).click();
      await cpage.getByRole("button", { name: "Submit rating" }).click();
      await cpage.getByText("You rated").waitFor({ timeout: 10000 });
      log("  ✓ customer rated the rider");
    }

    // Desktop views
    if (SHOTS) {
      const d = await newContext(browser, { desktop: true });
      const dp = await d.newPage();
      watch(dp, "desktop");
      await dp.goto(BASE + "/");
      await shot(dp, "desktop-01-welcome");
      // reuse the customer's session
      const state = await cctx.storageState();
      const d2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: state, geolocation: ACCRA, permissions: ["geolocation"], locale: "en-GB", timezoneId: "Africa/Accra" });
      const dp2 = await d2.newPage();
      watch(dp2, "desktop");
      await dp2.goto(BASE + "/home");
      await dp2.waitForTimeout(2500);
      await shot(dp2, "desktop-02-customer-home");
      await d.close();
      await d2.close();
    }
    await cctx.close();
  } catch (e) {
    fail(`flow aborted: ${e.message.split("\n")[0]}`);
  } finally {
    await browser.close();
  }
  console.log("");
  if (failures.length) {
    console.log(`[${MODE}] FAILED (${failures.length})`);
    for (const f of failures) console.log(" - " + f);
    process.exit(1);
  }
  console.log(`[${MODE}] ALL CHECKS PASSED (${checkedLinks.size} internal links checked)`);
}

main();
