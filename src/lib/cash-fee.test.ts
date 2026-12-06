import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError, errorMessage } from "./api.ts";
import { ACTION_HREF, actionForCode } from "./rider.ts";

describe("cash_fee_not_covered", () => {
  it("sends the rider to top up with a plain message", () => {
    const err = new ApiError(400, "HTTP 400", { code: "cash_fee_not_covered", detail: "Balance too low for this cash fee.", required: "80.00", balance: "50.00" });
    assert.equal(errorMessage(err), "Your wallet doesn't cover the commission on this cash job. Top up to take cash jobs like this.");
    assert.equal(ACTION_HREF[actionForCode("cash_fee_not_covered")], "/rider/wallet?deposit=1");
    assert.equal(ACTION_HREF[actionForCode("balance_below_minimum")], ACTION_HREF[actionForCode("cash_fee_not_covered")]);
  });
});
