import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clearedLocationError, dropoffChoiceError, encodeOsmPlaceId, pickupChoiceError, resolvePickedPlace, unresolvedPointMessage } from "./place.ts";

const OSM_ADDRESS = "Madina, Ankpa Kooko Abbey Street, North Legon";

describe("OSM fallback result", () => {
  it("stores coordinates from the id when the hit has a label and no lat/lng", () => {
    const id = encodeOsmPlaceId(5.681234, -0.163456, OSM_ADDRESS);
    const resolved = resolvePickedPlace(
      { source: "osm", id, name: "Ankpa Kooko Abbey Street", address: OSM_ADDRESS, lat: null, lng: null },
      { available: false, place: null },
    );
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    assert.equal(resolved.point.address, OSM_ADDRESS);
    assert.equal(resolved.point.lat, 5.681234);
    assert.equal(resolved.point.lng, -0.163456);
    assert.equal(pickupChoiceError(resolved.point), null);
    assert.equal(dropoffChoiceError(resolved.point), null);
  });

  it("still uses the OSM id when a details fetch fails", () => {
    const id = encodeOsmPlaceId(5.65, -0.18, "Captain Street, East Legon Hills");
    const resolved = resolvePickedPlace(
      { source: "osm", id, name: "Captain Street", address: "Captain Street, East Legon Hills", lat: undefined, lng: undefined },
      null,
      [],
      "dropoff",
    );
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    assert.equal(dropoffChoiceError(resolved.point), null);
  });
});

describe("Google result whose details fetch fails", () => {
  const google = {
    source: "google" as const,
    id: "ChIJ_details_fail",
    name: "Madina Zongo Junction",
    address: "Zongo Junction, Madina, Accra",
    lat: null,
    lng: null,
  };

  it("does not accept the label alone", () => {
    const resolved = resolvePickedPlace(google, { available: false, place: null });
    assert.deepEqual(resolved, { ok: false, error: unresolvedPointMessage("pickup") });
    assert.equal(pickupChoiceError({ address: google.address, lat: null, lng: null }), unresolvedPointMessage("pickup"));
    assert.equal(pickupChoiceError(null), "Choose your pickup point.");
  });

  it("falls back to an OSM hit that already has coordinates", () => {
    const osm = {
      source: "osm",
      id: encodeOsmPlaceId(5.683, -0.167, "Madina Zongo Junction, Madina"),
      name: "Madina Zongo Junction",
      address: "Madina Zongo Junction, Madina",
      lat: null,
      lng: null,
    };
    const resolved = resolvePickedPlace(google, { available: false, place: null }, [google, osm]);
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    assert.equal(resolved.point.lat, 5.683);
    assert.equal(resolved.point.lng, -0.167);
    assert.equal(pickupChoiceError(resolved.point), null);
  });

  it("uses coordinates on the Google hit itself when details fail", () => {
    const resolved = resolvePickedPlace({ ...google, lat: "5.683000", lng: "-0.167000" }, { available: false, place: null });
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    assert.equal(resolved.point.lat, 5.683);
    assert.equal(resolved.point.lng, -0.167);
  });

  it("uses place details when they load", () => {
    const resolved = resolvePickedPlace(google, {
      available: true,
      place: { address: "Zongo Junction, Madina, Accra, Ghana", lat: 5.683421, lng: -0.166812 },
    });
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    assert.equal(resolved.point.address, "Zongo Junction, Madina, Accra, Ghana");
    assert.equal(resolved.point.lat, 5.683421);
    assert.equal(resolved.point.lng, -0.166812);
    assert.equal(dropoffChoiceError(resolved.point), null);
  });
});

describe("saved places and empty fields", () => {
  it("keeps a saved place that already has coordinates", () => {
    const resolved = resolvePickedPlace({
      source: "saved",
      id: 4,
      name: "Home",
      address: "Captain Street, East Legon Hills",
      lat: 5.65,
      lng: -0.15,
      landmark: "Blue gate",
    });
    assert.equal(resolved.ok, true);
    if (!resolved.ok) return;
    assert.equal(resolved.point.landmark, "Blue gate");
    assert.equal(dropoffChoiceError(resolved.point), null);
  });

  it("asks for a drop-off until one with coordinates is chosen", () => {
    assert.equal(dropoffChoiceError(null), "Choose where you're going.");
    assert.equal(dropoffChoiceError({ address: "Captain Street, East Legon Hills", lat: null, lng: null }), unresolvedPointMessage("dropoff"));
  });
});

describe("stale location banner", () => {
  const pickup = { address: OSM_ADDRESS, lat: 5.681234, lng: -0.163456 };
  const dropoff = { address: "Captain Street, East Legon Hills", lat: 5.650112, lng: -0.148903 };

  it("clears the pickup banner as soon as a pickup with coordinates is set", () => {
    assert.equal(clearedLocationError("Choose your pickup point.", { kind: "pickup", point: pickup }), null);
    assert.equal(clearedLocationError(unresolvedPointMessage("pickup"), { kind: "pickup", point: pickup }), null);
    assert.equal(clearedLocationError("Choose your pickup point.", { kind: "pickup", point: { address: OSM_ADDRESS, lat: null, lng: null } }), "Choose your pickup point.");
  });

  it("clears only the point that was just chosen", () => {
    assert.equal(clearedLocationError("Choose where you're going.", { kind: "dropoff", point: dropoff }), null);
    assert.equal(clearedLocationError("Choose your pickup point.", { kind: "dropoff", point: dropoff }), "Choose your pickup point.");
    assert.equal(clearedLocationError("Enter the Mobile Money number to charge.", { kind: "pickup", point: pickup }), "Enter the Mobile Money number to charge.");
  });
});
