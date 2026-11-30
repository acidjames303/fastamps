import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filterCallableProspectIds } from "../src/lib/prospectPushFilter.js";

describe("filterCallableProspectIds", () => {
  it("keeps safe/unchecked and drops TPS-listed", () => {
    const { callable, listed } = filterCallableProspectIds(
      [
        { id: "1", tps_ctps_status: "safe" },
        { id: "2", tps_ctps_status: "listed" },
        { id: "3", tps_ctps_status: "unchecked" },
      ],
      ["1", "2", "3"],
    );
    assert.deepEqual(callable, ["1", "3"]);
    assert.deepEqual(listed, ["2"]);
  });
});
