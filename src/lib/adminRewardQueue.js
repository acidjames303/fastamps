/**
 * Admin "Rewards to action" is the voucher fulfilment queue.
 * An approved installation reward stays in the installer wallet until they
 * actually request a voucher (after the 3-install / £30 unlock).
 */
export function outstandingVoucherRequests(vouchers = []) {
  return (vouchers || []).filter((request) => (
    !request?.excluded_from_reporting && request?.status !== "sent"
  ));
}

export function rewardsToActionCount(vouchers = []) {
  return outstandingVoucherRequests(vouchers).length;
}
