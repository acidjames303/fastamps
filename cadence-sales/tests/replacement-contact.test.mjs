import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultFindReplacement,
  replacementRoleTitles,
  shouldOfferReplacementFind,
} from "../src/lib/replacementContact.js";

test("replacementRoleTitles prefers dialled title then campaign roles", () => {
  assert.deepEqual(
    replacementRoleTitles({
      jobTitle: "Commercial Director",
      campaignRoles: ["Commercial Director", "Head of Sales", "Managing Director"],
    }),
    ["Commercial Director", "Head of Sales", "Managing Director"],
  );
});

test("replacementRoleTitles works with campaign roles only", () => {
  assert.deepEqual(
    replacementRoleTitles({ campaignRoles: [" CFO ", "Finance Director"] }),
    ["CFO", "Finance Director"],
  );
});

test("shouldOfferReplacementFind covers left / wrong / identify", () => {
  assert.equal(shouldOfferReplacementFind("identify_new_contact"), true);
  assert.equal(shouldOfferReplacementFind("connected_contact_left"), true);
  assert.equal(shouldOfferReplacementFind("connected_wrong_person"), true);
  assert.equal(shouldOfferReplacementFind("connected_interested"), false);
});

test("defaultFindReplacement is on for identify + left", () => {
  assert.equal(defaultFindReplacement("identify_new_contact"), true);
  assert.equal(defaultFindReplacement("connected_contact_left"), true);
  assert.equal(defaultFindReplacement("connected_wrong_person"), false);
});
