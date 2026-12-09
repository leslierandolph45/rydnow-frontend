import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { topupFailureText, topupStage, topupWaitingText } from "./topup.ts";

describe("top-up stages", () => {
  it("maps what the server says to the next screen", () => {
    assert.equal(topupStage({ status: "success" }), "success");
    assert.equal(topupStage({ status: "failed" }), "failed");
    assert.equal(topupStage({ status: "awaiting_customer", next_action: { type: "send_otp", reference: "r" } }), "otp");
    assert.equal(topupStage({ status: "awaiting_customer", next_action: { type: "send_pin", reference: "r" } }), "pin");
    assert.equal(topupStage({ status: "awaiting_customer", next_action: { type: "pay_offline", reference: "r" } }), "waiting");
    assert.equal(topupStage({ status: "pending" }), "waiting");
  });

  it("never shows the generic Paystack message as the failure reason", () => {
    assert.match(topupFailureText({ failure_reason: "Charge attempted", display_text: "" }), /wasn't approved/);
    assert.match(topupFailureText({ failure_reason: "", display_text: "" }), /wasn't approved/);
    assert.equal(topupFailureText({ failure_reason: "Subscriber declined the request", display_text: "" }), "Subscriber declined the request");
  });

  it("asks the rider to approve the prompt for the right amount", () => {
    assert.equal(topupWaitingText("50.00", { display_text: "" }), "Approve the GH₵50.00 prompt on your phone.");
    assert.match(topupWaitingText("50", { display_text: "", next_action: { type: "pay_offline", reference: "r", ussd_code: "*170#" } }), /dial \*170#/);
  });
});
