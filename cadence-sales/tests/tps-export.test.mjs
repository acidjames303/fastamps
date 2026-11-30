import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildTpsExportRows, numberCallStatus } from "../src/lib/tpsExport.js";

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
      tps_ctps_results: [
        { number: "07700900222", role: "Mobile (Sam)", result: "listed" },
        { number: "02079460000", role: "Company switchboard", result: "listed" },
      ],
      contacts: [
        { name: "Sam", mobile: "07700900222", title: "Buyer" },
        { name: "Clear Pat", mobile: "07700900333", title: "Ops" },
      ],
    },
    {
      company_name: "Switchboard Only Co",
      tps_ctps_status: "listed",
      tps_ctps_results: [
        { number: "01482590500", role: "Company switchboard", result: "listed" },
      ],
      contacts: [
        { name: "Jon", mobile: "", title: "CFO", email: "jon@example.com" },
        { name: "Chris", mobile: "", direct_dial: "07771607035", title: "Director" },
      ],
    },
  ];

  it("never shows raw listed/safe on a clear personal number", () => {
    const switchboardOnly = prospects[2];
    assert.equal(
      numberCallStatus(switchboardOnly, "07771607035"),
      "Clear (other company numbers on TPS/CTPS)",
    );
    assert.equal(
      numberCallStatus(switchboardOnly, "01482590500"),
      "Do not call (on TPS/CTPS)",
    );
  });

  it("safe pack keeps clear people at companies with a listed switchboard", () => {
    const safe = buildTpsExportRows(prospects, "safe");
    const names = safe.map((r) => `${r.company}:${r.contact}`);
    assert.ok(names.includes("Safe Co:Alex"));
    assert.ok(names.includes("Listed Co:Clear Pat"));
    assert.ok(!names.includes("Listed Co:Sam"));
    assert.ok(names.includes("Switchboard Only Co:Chris"));
    assert.ok(names.includes("Switchboard Only Co:Jon"));
    const chris = safe.find((r) => r.contact === "Chris");
    assert.match(chris.safeToCall, /clear/i);
    assert.equal(chris.personBlocked, false);
    assert.match(chris.directTps, /Clear/i);
  });

  it("do-not-call pack is only listed people or company-only listed numbers", () => {
    const listed = buildTpsExportRows(prospects, "listed");
    const sam = listed.find((r) => r.contact === "Sam");
    assert.ok(sam);
    assert.equal(sam.mobileListed, true);
    assert.match(sam.safeToCall, /do not call/i);

    assert.ok(!listed.some((r) => r.contact === "Clear Pat"));
    assert.ok(!listed.some((r) => r.contact === "Jon"));

    const companyRow = listed.find((r) => r.company === "Switchboard Only Co");
    assert.ok(companyRow);
    assert.match(companyRow.contact, /Company number/i);
    assert.equal(companyRow.directListed, true);
  });
});
