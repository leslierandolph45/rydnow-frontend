import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildOnboarding, missingProfileFields, serviceTripReason, uploadDocumentGroups } from "./rider-onboarding.ts";
import type { OnboardingInput } from "./rider-onboarding.ts";

const empty: OnboardingInput = {
  profile: {},
  documents: [],
  qualifications: [],
  verification_status: "pending",
  wallet_eligible: false,
  required_deposit: "50.00",
};

describe("rider onboarding checklist", () => {
  it("starts every step and reports 0% when nothing is done", () => {
    const ob = buildOnboarding(empty);
    assert.equal(ob.total, 7);
    assert.equal(ob.completed, 0);
    assert.equal(ob.percent, 0);
    assert.deepEqual(ob.steps.map((s) => s.status), ["not_started", "not_started", "not_started", "not_started", "not_started", "not_started", "not_started"]);
    assert.equal(ob.blockers[0]?.code, "profile_incomplete");
    assert.ok(ob.steps[0]?.missing_fields?.includes("profile_photo"));
    assert.equal(ob.services.length, 3);
    assert.equal(ob.services[0]?.qualification_status, "not_applied");
  });

  it("marks a rejected document and keeps the reason", () => {
    const ob = buildOnboarding({
      ...empty,
      documents: [{ id: 44, document_type: "licence_front", status: "rejected", notes: "Photo is blurry." }],
      qualifications: [{ id: 12, service: "okada", status: "pending" }],
    });
    const licence = ob.services.find((s) => s.service === "okada")?.documents.find((d) => d.document_type === "licence_front");
    assert.equal(licence?.status, "rejected");
    assert.equal(licence?.reason, "Photo is blurry.");
    assert.equal(ob.steps.find((s) => s.key === "documents")?.status, "rejected");
    assert.match(ob.steps.find((s) => s.key === "documents")?.reason ?? "", /blurry/);
    assert.equal(ob.blockers.find((b) => b.code === "documents_rejected")?.action, "upload_documents");
  });

  it("uses the newest upload and approves a service on its own", () => {
    const docs = ["ghana_card_front", "ghana_card_back", "selfie", "licence_front", "licence_back", "insurance", "roadworthy", "bike_registration", "bike_photo"].map((document_type, id) => ({
      id,
      document_type,
      status: "approved",
      notes: "",
    }));
    docs.push({ id: 90, document_type: "licence_front", status: "rejected", notes: "old" });
    docs.push({ id: 91, document_type: "licence_front", status: "approved", notes: "" });
    const ob = buildOnboarding({
      ...empty,
      profile: {
        full_name: "Kofi",
        phone: "+233200000000",
        photo_url: "https://example.com/p.jpg",
        date_of_birth: "1994-03-12",
        gender: "male",
        ghana_card_number: "GHA-123456789-0",
        city: "Accra",
        address: "Madina",
        motorbike_model: "Haojue",
        motorbike_plate_number: "M-1",
        motorbike_color: "Red",
        license_number: "DL-1",
        license_expiry_date: "2027-11-30",
        emergency_contact_name: "Akua",
        emergency_contact_phone: "+233244000000",
        momo_number: "0244000000",
        momo_network: "mtn",
        momo_account_name: "Kofi",
      },
      documents: docs,
      qualifications: [
        { id: 1, service: "okada", status: "approved" },
        { id: 2, service: "parcel", status: "rejected", rejected_reason: "Bike photo was missing." },
      ],
      verification_status: "verified",
      wallet_eligible: true,
    });
    assert.equal(ob.percent, 100);
    assert.equal(ob.next_step, null);
    assert.equal(ob.services.find((s) => s.service === "parcel")?.status, "rejected");
    assert.match(serviceTripReason(ob.services.find((s) => s.service === "parcel")!), /Bike photo was missing/);
    assert.equal(serviceTripReason(ob.services.find((s) => s.service === "waste-bin")!), "You have not applied for Waste collection, so you won't receive those trips.");
    const licence = ob.services[0]?.documents.find((d) => d.document_type === "licence_front");
    assert.equal(licence?.status, "approved");
    assert.equal(licence?.document_id, 91);
  });

  it("counts a profile complete only when every required field is set", () => {
    assert.ok(missingProfileFields({ full_name: "Ama", gender: "prefer_not" }).includes("gender"));
    assert.ok(!missingProfileFields({ gender: "female" }).includes("gender"));
  });

  it("still lists the account documents when the service list is empty", () => {
    const groups = uploadDocumentGroups([], null);
    assert.equal(groups.length, 1);
    assert.deepEqual(
      groups[0]?.documents.map((d) => d.document_type),
      ["ghana_card_front", "ghana_card_back", "selfie", "licence_front", "insurance", "roadworthy", "bike_photo"],
    );
    assert.equal(groups[0]?.documents[0]?.status, "not_started");
    const withUpload = uploadDocumentGroups([], null, [{ id: 9, document_type: "selfie", status: "rejected", notes: "Too dark." }]);
    assert.equal(withUpload[0]?.documents.find((d) => d.document_type === "selfie")?.status, "rejected");
    assert.equal(withUpload[0]?.documents.find((d) => d.document_type === "selfie")?.reason, "Too dark.");
  });
});
