import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  heldNumbersFromProspect,
  listedNumbersHoverText,
  mergeHeldNumbers,
} from "../src/lib/prospectHeldNumbers.js";

describe("prospectHeldNumbers", () => {
  const prospect = {
    company_name: "Tombola",
    landline: "01915642255",
    tps_ctps_status: "listed",
    tps_ctps_results: [
      { number: "01915642255", role: "Company switchboard", result: "listed" },
      { number: "07792255290", role: "Mobile (Taya)", result: "safe" },
    ],
  };

  it("surfaces the listed switchboard even with no ContactPhone rows", () => {
    const rows = heldNumbersFromProspect(prospect);
    assert.ok(rows.some((r) => r.screening_status === "listed" && /01915/.test(r.value)));
    const merged = mergeHeldNumbers(prospect, []);
    assert.equal(merged[0].screening_status, "listed");
  });

  it("hover text names the listed numbers", () => {
    const text = listedNumbersHoverText(prospect);
    assert.match(text, /01915642255/);
    assert.match(text, /switchboard/i);
  });
});
