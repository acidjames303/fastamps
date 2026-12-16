import assert from "node:assert/strict";
import {
  UNNAMED_BATCH,
  batchKey,
  demoPreserveFields,
  nameWithDate,
  normalizeBatchName,
  validateBatchRename,
} from "../src/lib/batchRename.js";

assert.equal(batchKey({ batch_reference: " CSV Parr Electrical " }), "CSV Parr Electrical");
assert.equal(batchKey({}), UNNAMED_BATCH);
assert.equal(normalizeBatchName("  Parr   Electrical  "), "Parr Electrical");

{
  const dated = nameWithDate("CSV Parr Electrical", new Date("2026-12-16T12:00:00Z"));
  assert.match(dated, /^CSV Parr Electrical /);
  assert.equal(nameWithDate(dated, new Date("2026-12-16T12:00:00Z")), dated);
}

{
  const ok = validateBatchRename(
    "Edmundson_Electrical_Huddersfield_Serials_and_PINs",
    "Edmundson Huddersfield 16 Dec 2026",
    ["CSV Parr Electrical"],
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.to, "Edmundson Huddersfield 16 Dec 2026");
}

{
  const reserved = validateBatchRename("CSV Parr Electrical", "all", []);
  assert.equal(reserved.ok, false);
}

{
  const clash = validateBatchRename("CSV Parr Electrical", "CSV Edmundson Electrical Huddersfield", [
    "CSV Parr Electrical",
    "CSV Edmundson Electrical Huddersfield",
  ]);
  assert.equal(clash.ok, false);
}

{
  const keep = demoPreserveFields({ is_demo: false }, "HOME-BETA-2026-11-03");
  assert.equal(keep.is_demo, true);
  assert.equal(keep.demo_label, "HOME-BETA");
}

{
  const live = demoPreserveFields({ is_demo: false }, "CSV Parr Electrical");
  assert.deepEqual(live, {});
}

console.log("batchRename.test.mjs passed");
