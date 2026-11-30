import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildTpsExportRows } from "../src/lib/tpsExport.js";

describe("tpsExport", () => {
  const prospects = [
    {
      company_name: "Safe Co",
      tps_ctps_status: "safe",
      tps_ctps_results: [{ number: "07700900111", result: "safe" }],
      contacts: [{ name: "Alex", mobile: "07700900111", title: "MD" }],
    },
    {
      company_name: "Listed Co",
      tps_ctps_status: "listed",
      tps_ctps_results: [{ number: "07700900222", role: "Mobile (Sam)", result: "listed" }],
      contacts: [{ name: "Sam", mobile: "07700900222", title: "Buyer" }],
    },
  ];

  it("builds safe-only and listed-only rows", () => {
    const safe = buildTpsExportRows(prospects, "safe");
    assert.equal(safe.length, 1);
    assert.equal(safe[0].company, "Safe Co");
    assert.equal(safe[0].safeToCall, "Yes");

    const listed = buildTpsExportRows(prospects, "listed");
    assert.equal(listed.length, 1);
    assert.equal(listed[0].company, "Listed Co");
    assert.equal(listed[0].mobileListed, true);
    assert.match(listed[0].safeToCall, /do not call/i);
  });
});
