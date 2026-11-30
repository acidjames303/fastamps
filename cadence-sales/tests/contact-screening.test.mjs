import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  contactHasListedNumber,
  isNumberListed,
  listedNumbers,
} from "../src/lib/contactScreening.js";

describe("contactScreening", () => {
  const prospect = {
    tps_ctps_status: "listed",
    tps_ctps_results: [
      { number: "07700900123", role: "Mobile (Jane)", result: "listed" },
      { number: "02079460000", role: "Switchboard", result: "safe" },
    ],
  };

  it("flags the listed mobile and the contact who owns it", () => {
    assert.equal(isNumberListed(prospect, "07700 900123"), true);
    assert.equal(isNumberListed(prospect, "020 7946 0000"), false);
    assert.equal(listedNumbers(prospect).size, 1);
    assert.equal(
      contactHasListedNumber(prospect, { name: "Jane", mobile: "07700900123" }),
      true,
    );
    assert.equal(
      contactHasListedNumber(prospect, { name: "Other", mobile: "07111222333" }),
      false,
    );
  });
});
