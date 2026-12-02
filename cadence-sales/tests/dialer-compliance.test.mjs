import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  contactIsDoNotCall,
  contactIsUndialable,
  dialBlockReason,
  partitionDialContacts,
} from "../src/lib/dialerCompliance.js";

describe("dialerCompliance", () => {
  it("blocks TPS-noted and dnc contacts", () => {
    assert.equal(contactIsDoNotCall({ do_not_call: true, phone: "07700" }), true);
    assert.equal(contactIsDoNotCall({ number_status: "dnc", phone: "07700" }), true);
    assert.equal(
      contactIsDoNotCall({ notes: "Auto: TPS/CTPS listed — do not call", phone: "07700" }),
      true,
    );
    assert.equal(contactIsUndialable({ phone: "07700900111", number_status: "ok" }), false);
    assert.match(dialBlockReason({ number_status: "dnc", phone: "1" }), /Do not call/i);
  });

  it("partitions dialable vs blocked", () => {
    const { dialable, blocked } = partitionDialContacts([
      { id: "1", phone: "0771", number_status: "ok" },
      { id: "2", phone: "0772", number_status: "dnc" },
      { id: "3", phone: "", number_status: "ok" },
    ]);
    assert.equal(dialable.length, 1);
    assert.equal(blocked.length, 2);
  });
});
