import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkNote, maskedAccount, payoutSaved } from "./rider-payout.ts";

const saved = { payout_account: "******4987", payout_account_last4: "4987", payout_provider: "mtn", payout_account_name: "Kofi Rider", payout_recipient_status: "active" };

describe("rider payout helpers", () => {
  it("masks the saved account with the network", () => {
    assert.equal(maskedAccount(saved), "MTN ••••4987");
    assert.equal(maskedAccount({ payout_provider: "at", payout_account_last4: "1234" }), "AirtelTigo ••••1234");
    assert.equal(maskedAccount({}), "");
  });

  it("confirms the server kept what was sent", () => {
    assert.equal(payoutSaved({ account_name: "Kofi Rider", account_number: "0551234987", provider: "mtn" }, saved), true);
  });

  it("flags a save the server did not keep", () => {
    const sent = { account_name: "Kofi Rider", account_number: "0551234987", provider: "mtn" };
    assert.equal(payoutSaved(sent, { ...saved, payout_account_last4: "1111" }), false);
    assert.equal(payoutSaved(sent, { ...saved, payout_provider: "telecel" }), false);
    assert.equal(payoutSaved(sent, { ...saved, payout_account_name: "Someone Else" }), false);
    assert.equal(payoutSaved(sent, {}), false);
    assert.equal(payoutSaved(sent, null), false);
  });

  it("describes the Paystack link state", () => {
    assert.equal(linkNote(saved)?.tone, "ok");
    assert.equal(linkNote({ ...saved, payout_recipient_status: "failed" })?.tone, "warn");
    assert.equal(linkNote({}), null);
  });
});
