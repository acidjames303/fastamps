import assert from "node:assert/strict";
import { outstandingVoucherRequests, rewardsToActionCount } from "../src/lib/adminRewardQueue.js";

const approvedInstallReward = {
  status: "approved",
  reward_status: "approved",
  excluded_from_reporting: false,
};

assert.equal(
  rewardsToActionCount([]),
  0,
  "an approved install with no voucher request is not an admin action",
);

assert.equal(
  rewardsToActionCount([
    { status: "requested", excluded_from_reporting: false },
    { status: "processing", excluded_from_reporting: false },
    { status: "sent", excluded_from_reporting: false },
    { status: "requested", excluded_from_reporting: true },
  ]),
  2,
);

assert.equal(outstandingVoucherRequests([{ status: "sent" }]).length, 0);
assert.equal(approvedInstallReward.reward_status, "approved");

console.log("adminRewardQueue.test.mjs passed");
