import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { bookingCreateBody, buildQuoteRequest, isQuoteExpired, multiplierLabel, quoteRows, runQuote, secondsUntilExpiry } from "./pricing.ts";
import type { PriceQuote } from "./types.ts";

const pickup = { lat: 5.6037, lng: -0.187 };
const dropoff = { lat: 5.556, lng: -0.1823 };

function sampleQuote(patch: Partial<PriceQuote> = {}): PriceQuote {
  return {
    quote_id: "q-1",
    service_type: "okada",
    currency: "GHS",
    total: "18.50",
    expires_at: "2026-12-05T22:20:00.000Z",
    breakdown: {
      base_fare: "5.00",
      distance_km: "4.20",
      distance_charge: "8.40",
      duration_min: "12",
      time_charge: "2.40",
      item_charge: "0.00",
      subtotal: "15.80",
      multiplier: "1.20",
      multipliers_applied: [
        { name: "peak", value: "1.20" },
        { name: "surge", value: "1.00" },
      ],
      minimum_applied: false,
      source: "google",
    },
    ...patch,
  };
}

describe("quote request", () => {
  it("waits for pickup and drop-off, parcel weight, or a waste description", () => {
    assert.equal(buildQuoteRequest({ service: "okada", pickup: null, dropoff }), null);
    assert.equal(buildQuoteRequest({ service: "okada", pickup, dropoff: { lat: null, lng: null } }), null);
    assert.equal(buildQuoteRequest({ service: "parcel", pickup, dropoff, weightKg: null }), null);
    assert.equal(buildQuoteRequest({ service: "waste-bin", pickup, wasteDescription: "no" }), null);
    assert.equal(buildQuoteRequest({ service: "waste-bin", pickup: null, wasteDescription: "Household waste" }), null);
  });

  it("sends the contract body and no price fields", () => {
    const okada = buildQuoteRequest({ service: "okada", pickup, dropoff });
    assert.deepEqual(okada, { service_type: "okada", pickup, dropoff });
    const parcel = buildQuoteRequest({ service: "parcel", pickup, dropoff, weightKg: 2.5 });
    assert.deepEqual(parcel, { service_type: "parcel", pickup, dropoff, weight_kg: 2.5 });
    const waste = buildQuoteRequest({
      service: "waste-bin",
      pickup: { ...pickup, address: "East Legon, Boundary Rd" },
      dropoff,
      wasteDescription: "  Plastic bottles  ",
      wasteCategory: "plastic_recyclables",
      promoCode: "RYDE15",
    });
    assert.deepEqual(waste, {
      service_type: "waste",
      pickup: { ...pickup, address: "East Legon, Boundary Rd" },
      waste_description: "Plastic bottles",
      waste_category: "plastic_recyclables",
      promo_code: "RYDE15",
    });
    assert.equal(Object.hasOwn(waste ?? {}, "dropoff"), false);
    const inferred = buildQuoteRequest({ service: "waste-bin", pickup, wasteDescription: "Household waste by the gate" });
    assert.deepEqual(inferred, { service_type: "waste", pickup, waste_description: "Household waste by the gate" });
    for (const body of [okada, parcel, waste]) {
      const keys = Object.keys(body ?? {});
      for (const banned of ["price", "fare", "amount", "total", "total_fare", "base_fare"]) {
        assert.equal(keys.includes(banned), false);
      }
    }
  });
});

describe("quote display", () => {
  it("copies the server breakdown and does not add the lines into a new total", () => {
    const quote = sampleQuote();
    const rows = quoteRows(quote);
    assert.deepEqual(
      rows.map((row) => row.amount),
      ["5.00", "8.40", "2.40"],
    );
    assert.equal(rows[1]?.label, "Distance (4.20 km)");
    assert.equal(multiplierLabel("peak", "1.20"), "Peak x1.20");
    assert.equal(multiplierLabel("surge", "1.50"), "Surge x1.50");
    assert.equal(quote.total, "18.50");
  });

  it("treats expires_at as the moment to quote again", () => {
    const quote = sampleQuote();
    assert.equal(isQuoteExpired(quote, Date.parse("2026-12-05T22:19:59.000Z")), false);
    assert.equal(isQuoteExpired(quote, Date.parse("2026-12-05T22:20:00.000Z")), true);
    assert.equal(secondsUntilExpiry(quote.expires_at, Date.parse("2026-12-05T22:19:30.000Z")), 30);
  });
});

describe("booking payload", () => {
  it("sends quote_id and drops every client price field", () => {
    const body = bookingCreateBody({
      quote_id: "q-1",
      payment_method: "cash",
      notes: "by the junction",
      price: "1.00",
      fare: "2.00",
      amount: "3.00",
      total: "4.00",
      total_fare: "5.00",
      base_fare: "6.00",
      quote_token: "signed-old",
    });
    assert.equal(body.quote_id, "q-1");
    assert.equal(body.payment_method, "cash");
    assert.equal(body.notes, "by the junction");
    for (const key of ["price", "fare", "amount", "total", "total_fare", "base_fare", "quote_token"]) {
      assert.equal(Object.hasOwn(body, key), false);
    }
  });
});

describe("quote flow", () => {
  it("returns the mocked quote unchanged and flags quote_expired for a fresh quote", async () => {
    const quote = sampleQuote();
    const seen: unknown[] = [];
    const ok = await runQuote({ service: "okada", pickup, dropoff }, {
      quote: async (body) => {
        seen.push(body);
        return quote;
      },
    }, () => "failed");
    assert.equal(ok.status, "ready");
    if (ok.status !== "ready") return;
    assert.equal(ok.quote.total, "18.50");
    assert.deepEqual(seen, [{ service_type: "okada", pickup, dropoff }]);

    const expired = await runQuote({ service: "okada", pickup, dropoff }, {
      quote: async () => {
        const error = new Error("expired") as Error & { status: number; code: string };
        error.status = 400;
        error.code = "quote_expired";
        throw error;
      },
    }, () => "That price has expired.");
    assert.deepEqual(expired, { status: "error", message: "That price has expired.", retry: true, requote: true });
  });
});

describe("no client price math", () => {
  const formulas = [/base_fare\s*\+/, /per_km\s*\*/, /\*\s*per_km/, /per_min\s*\*/, /per_kg\s*\*/, /per_bag\s*\*/, /minimum_fare/, /Number\(item\.price\)\s*\*/];

  for (const file of ["pricing.ts", "../app/(customer)/book/page.tsx"]) {
    it(`${file} does not calculate a fare`, () => {
      const source = readFileSync(new URL(file, import.meta.url), "utf8");
      for (const pattern of formulas) assert.equal(pattern.test(source), false, `${file} matches ${pattern}`);
    });
  }

  it("the booking screen does not send a client price or the old quote token", () => {
    const source = readFileSync(new URL("../app/(customer)/book/page.tsx", import.meta.url), "utf8");
    for (const pattern of [/quote_token/, /total_fare/, /per_stop_fee/, /price_code/, /api\.quote\b/]) {
      assert.equal(pattern.test(source), false, `book page matches ${pattern}`);
    }
    assert.match(source, /pricing\.quote/);
    assert.match(source, /quote_id/);
  });

  it("the demo stand-in does not apply the old fare formula", () => {
    const source = readFileSync(new URL("./demo.ts", import.meta.url), "utf8");
    assert.equal(/Number\(f\.base_fare\)/.test(source), false);
    assert.equal(/Number\(item\.price\)\s*\*/.test(source), false);
    assert.equal(/5 \+ 2 \* d/.test(source), false);
  });
});
