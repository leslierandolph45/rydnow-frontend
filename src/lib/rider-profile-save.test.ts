import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EMERGENCY_KEYS, isDirty, unsavedKeys } from "./rider-profile-save.ts";

describe("rider profile save check", () => {
  const sent = {
    emergency_contact_name: "Ama",
    emergency_contact_phone: "+233200000002",
    emergency_contact_relationship: "Wife",
  };

  it("passes when the server returns the saved contact", () => {
    const stored = { ...sent, emergency_contact_phone: "0200000002" };
    assert.deepEqual(unsavedKeys(sent, stored, EMERGENCY_KEYS), []);
  });

  it("flags a contact the server did not keep", () => {
    const stored = { emergency_contact_name: "", emergency_contact_phone: "", emergency_contact_relationship: "" };
    assert.deepEqual(unsavedKeys(sent, stored, EMERGENCY_KEYS), [...EMERGENCY_KEYS]);
  });

  it("flags a response that is not a rider profile", () => {
    assert.deepEqual(unsavedKeys(sent, { role: "customer" }, EMERGENCY_KEYS), [...EMERGENCY_KEYS]);
  });

  it("detects unsaved edits", () => {
    assert.equal(isDirty({ ...sent }, sent, EMERGENCY_KEYS), false);
    assert.equal(isDirty({ ...sent, emergency_contact_relationship: "Sister" }, sent, EMERGENCY_KEYS), true);
  });
});
