import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRequire } from "node:module";
import {
  buildTpsExportRows,
  numberCallStatus,
  researchNotesFor,
} from "../src/lib/tpsExport.js";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

describe("tpsExport", () => {
  const prospects = [
    {
      id: "p-safe",
      company_name: "Safe Co",
      tps_ctps_status: "safe",
      fit_reason: "Matches ICP for engineering directors",
      notes: "Called last quarter",
      tps_ctps_results: [{ number: "07700900111", result: "safe" }],
      contacts: [{ name: "Alex", mobile: "07700900111", title: "MD" }],
    },
    {
      id: "p-listed",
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
      id: "p-switch",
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

  const researchByProspect = {
    "p-safe": {
      summary: "UK nuclear fuel group",
      target_roles: ["CIO", "Engineering Director"],
      findings: [
        { label: "Contract", value: "Site works 2025", source_url: "https://example.com" },
      ],
    },
  };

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
  });

  it("includes research summary and notes on safe rows", () => {
    const notes = researchNotesFor(prospects[0], researchByProspect["p-safe"]);
    assert.match(notes.summary, /nuclear/i);
    assert.match(notes.notes, /Contract:/);
    assert.match(notes.notes, /Target roles/);

    const safe = buildTpsExportRows(prospects, "safe", researchByProspect);
    const alex = safe.find((r) => r.contact === "Alex");
    assert.equal(alex.researchSummary, "UK nuclear fuel group");
    assert.match(alex.researchNotes, /Site works 2025/);
    assert.match(alex.researchNotes, /Called last quarter/);
  });

  it("do-not-call pack is only listed people or company-only listed numbers", () => {
    const listed = buildTpsExportRows(prospects, "listed");
    assert.ok(listed.some((r) => r.contact === "Sam"));
    assert.ok(!listed.some((r) => r.contact === "Clear Pat"));
    assert.ok(listed.some((r) => /Company number/i.test(r.contact)));
  });

  it("xlsx workbook contains research columns", () => {
    const rows = buildTpsExportRows(prospects, "safe", researchByProspect);
    const aoa = [
      ["legend"],
      [],
      ["Company", "Contact", "Research summary", "Research notes"],
      ...rows.map((r) => [r.company, r.contact, r.researchSummary, r.researchNotes]),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "Safe to call");
    const out = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });
    const roundTrip = XLSX.read(out, { type: "buffer" });
    const json = XLSX.utils.sheet_to_json(roundTrip.Sheets["Safe to call"], { header: 1 });
    assert.ok(json.some((row) => String(row[2] || "").includes("nuclear")));
  });
});
