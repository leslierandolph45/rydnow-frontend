import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FALLBACK_BIN_SIZES, binSummary, clampBinCount, defaultBinSize, parseBinSizes } from "./bins.ts";
import { buildQuoteRequest } from "./pricing.ts";

const pickup = { lat: 5.6, lng: -0.18, address: "Accra" };

describe("bin sizes", () => {
  it("reads the public list and drops bad rows", () => {
    const list = parseBinSizes({ currency: "GHS", bin_sizes: [
      { key: "sack", name: "Bag / sack", capacity_litres: null, price_ghs: "7.50" },
      { key: "Medium", name: "Standard / medium bin", capacity_litres: 120, price_ghs: "15.00" },
      { name: "no key" },
    ] });
    assert.deepEqual(list?.map((s) => s.key), ["sack", "medium"]);
    assert.equal(list?.[0].capacity_litres, null);
    assert.equal(parseBinSizes({}), null);
    assert.equal(parseBinSizes(null), null);
  });

  it("defaults to medium/standard, keeps a valid choice, else the first size", () => {
    assert.equal(defaultBinSize(FALLBACK_BIN_SIZES), "medium");
    assert.equal(defaultBinSize(FALLBACK_BIN_SIZES, "sack"), "sack");
    assert.equal(defaultBinSize(FALLBACK_BIN_SIZES, "gone"), "medium");
    assert.equal(defaultBinSize([{ key: "tote", name: "Tote", capacity_litres: 80, price_ghs: "9" }]), "tote");
    assert.equal(defaultBinSize([]), "");
  });

  it("caps the number of bins at 1 to 20", () => {
    assert.equal(clampBinCount(0), 1);
    assert.equal(clampBinCount(3.7), 3);
    assert.equal(clampBinCount(25), 20);
    assert.equal(clampBinCount(NaN), 1);
  });

  it("sends bin_size and bin_count on the waste quote", () => {
    const body = buildQuoteRequest({ service: "waste-bin", pickup, wasteDescription: "Household waste", binSize: "large", binCount: 2 });
    assert.equal(body?.bin_size, "large");
    assert.equal(body?.bin_count, 2);
    const plain = buildQuoteRequest({ service: "waste-bin", pickup, wasteDescription: "Household waste" });
    assert.equal(plain?.bin_size, undefined);
  });

  it("describes collector bins with the returned name", () => {
    assert.equal(binSummary(2, "large", FALLBACK_BIN_SIZES), "2 × Large bin (240 L)");
    assert.equal(binSummary(1, "sack", FALLBACK_BIN_SIZES), "1 × Bag / sack");
    assert.equal(binSummary(3, "medium"), "3 × Standard / medium bin");
    assert.equal(binSummary(null, ""), "");
  });
});
