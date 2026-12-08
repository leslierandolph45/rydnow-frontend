import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  collectedJobCount,
  disposalDecision,
  disposalPhotoError,
  distanceMeters,
  inferWasteCategory,
  offersPaused,
  proofGpsError,
  tripLocksShift,
  wasteDescriptionError,
} from "./waste.ts";
import type { WasteTrip } from "./types.ts";

describe("waste description", () => {
  it("asks for a short description and trims it", () => {
    assert.match(wasteDescriptionError("") ?? "", /Describe the waste/);
    assert.match(wasteDescriptionError("  a ") ?? "", /3 characters/);
    assert.equal(wasteDescriptionError("  bags by the gate  "), null);
    assert.match(wasteDescriptionError("x".repeat(501)) ?? "", /500/);
  });

  it("infers a category from ordinary words and falls back to other", () => {
    assert.equal(inferWasteCategory("Plastic bottles behind the house"), "plastic_recyclables");
    assert.equal(inferWasteCategory("Construction debris and cement"), "construction_debris");
    assert.equal(inferWasteCategory("Old sofa and a mattress"), "bulky_items");
    assert.equal(inferWasteCategory("something mixed"), "other");
  });
});

describe("disposal photo", () => {
  it("accepts jpeg, png, and webp and refuses HEIC", () => {
    assert.equal(disposalPhotoError({ name: "load.JPG", type: "image/jpeg", size: 1000 }), null);
    assert.equal(disposalPhotoError({ name: "load.png", type: "image/png", size: 1000 }), null);
    assert.equal(disposalPhotoError({ name: "load.webp", type: "image/webp", size: 20 }), null);
    assert.match(disposalPhotoError({ name: "load.heic", type: "image/heic", size: 1000 }) ?? "", /HEIC/);
    assert.match(disposalPhotoError({ name: "load.pdf", type: "application/pdf", size: 1000 }) ?? "", /JPG, PNG, or WEBP/);
    assert.match(disposalPhotoError({ name: "load.jpg", type: "image/jpeg", size: 0 }) ?? "", /empty/i);
  });

  it("explains a denied GPS fix", () => {
    assert.match(proofGpsError(1), /Allow location/);
    assert.match(proofGpsError(null), /GPS/);
  });
});

describe("disposal check", () => {
  const pickup = { lat: 5.6355, lng: -0.1615 };
  const site = { name: "Kpone landfill", lat: 5.689, lng: -0.057, radius_m: 300, active: true };

  it("treats a far, accurate, fresh photo as valid when no disposal site is configured", () => {
    const far = { lat: 5.7, lng: -0.05 };
    const now = Date.parse("2026-12-08T10:00:00.000Z");
    const result = disposalDecision({
      latitude: far.lat,
      longitude: far.lng,
      accuracy_m: 12,
      captured_at: "2026-12-08T10:02:00.000Z",
      now,
      pickups: [pickup],
      sites: [],
    });
    assert.equal(result.decision, "valid");
    assert.deepEqual(result.flags, ["flag_no_disposal_site"]);
    assert.ok((result.distance_to_nearest_pickup_m ?? 0) > 200);
  });

  it("flags a photo next to the pickup, a weak GPS fix, a skewed clock, and a miss when a site exists", () => {
    const now = Date.parse("2026-12-08T10:00:00.000Z");
    const fresh = "2026-12-08T10:01:00.000Z";
    const near = disposalDecision({ latitude: pickup.lat, longitude: pickup.lng, accuracy_m: 8, captured_at: fresh, now, pickups: [pickup], sites: [] });
    assert.equal(near.decision, "suspicious");
    assert.ok(near.flags.includes("flag_near_pickup"));

    const rough = disposalDecision({ latitude: 5.7, longitude: -0.05, accuracy_m: 350, captured_at: fresh, now, pickups: [pickup], sites: [] });
    assert.ok(rough.flags.includes("flag_low_accuracy"));

    const skewed = disposalDecision({ latitude: 5.7, longitude: -0.05, accuracy_m: 10, captured_at: null, now, pickups: [pickup], sites: [] });
    assert.ok(skewed.flags.includes("flag_time_skew"));

    const off = disposalDecision({ latitude: 5.6, longitude: -0.19, accuracy_m: 10, captured_at: fresh, now, pickups: [pickup], sites: [site] });
    assert.ok(off.flags.includes("flag_outside_site"));
    assert.equal(off.matched_site, null);

    const onSite = disposalDecision({ latitude: site.lat, longitude: site.lng, accuracy_m: 10, captured_at: fresh, now, pickups: [pickup], sites: [site] });
    assert.equal(onSite.decision, "valid");
    assert.equal(onSite.matched_site, "Kpone landfill");
    assert.ok(distanceMeters(pickup, site) > 1000);
  });
});

describe("tricycle trip lock", () => {
  const trip = (patch: Partial<WasteTrip>): WasteTrip => ({
    id: 1,
    status: "loading",
    started_at: "2026-12-08T08:00:00.000Z",
    full_at: null,
    completed_at: null,
    jobs: [{ id: "j1", reference: "RYD-1", status: "collected", pickup_address: "East Legon", waste_description: "Household waste" }],
    ...patch,
  });

  it("pauses new jobs only after the collector heads to disposal", () => {
    assert.equal(offersPaused(trip({ status: "loading" })), false);
    assert.equal(offersPaused(trip({ status: "EN_ROUTE_TO_DISPOSAL" })), true);
    assert.equal(offersPaused(trip({ status: "under_review" })), true);
    assert.equal(offersPaused(trip({ status: "rejected" })), true);
    assert.equal(offersPaused(trip({ status: "complete" })), false);
    assert.equal(collectedJobCount(trip({})), 1);
  });

  it("keeps the shift open until disposal is verified once a load is collected", () => {
    assert.equal(tripLocksShift(trip({ status: "loading" })), true);
    assert.equal(tripLocksShift(trip({ status: "open", jobs: [{ id: "j", reference: "R", status: "accepted", pickup_address: "A", waste_description: "Bags" }] })), false);
    assert.equal(tripLocksShift(trip({ status: "complete" })), false);
    assert.equal(tripLocksShift(null), false);
  });
});
