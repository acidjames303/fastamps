import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isFreshContact, freshContactLabel } from "../src/lib/freshContact.js";

describe("isFreshContact", () => {
  it("marks uncalled new contacts as fresh", () => {
    assert.equal(isFreshContact({ call_status: "new" }), true);
    assert.equal(isFreshContact({ call_status: "new", data_source: "prospect_push" }), true);
    assert.equal(freshContactLabel({ call_status: "new", data_source: "prospect_push" }), "Fresh data");
    assert.equal(freshContactLabel({ call_status: "new" }), "New");
  });

  it("clears fresh after any call history or non-new status", () => {
    assert.equal(isFreshContact({ call_status: "new", call_count: 1 }), false);
    assert.equal(isFreshContact({ call_status: "new", last_called: "2026-12-01T10:00:00Z" }), false);
    assert.equal(isFreshContact({ call_status: "attempted" }), false);
    assert.equal(isFreshContact({ call_status: "callback" }), false);
  });

  it("ignores DNC / deleted records", () => {
    assert.equal(isFreshContact({ call_status: "new", do_not_call: true }), false);
    assert.equal(isFreshContact({ call_status: "new", anonymised_at: "2026-01-01" }), false);
  });
});
