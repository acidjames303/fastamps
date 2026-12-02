import { normaliseUkNumber } from "./screeningStatus.js";

/** Numbers on this prospect that Prodata / suppression marked listed. */
export function listedNumbers(prospect) {
  return new Set(
    (prospect?.tps_ctps_results || [])
      .filter((row) => row?.result === "listed")
      .map((row) => normaliseUkNumber(row?.number))
      .filter(Boolean),
  );
}

export function isNumberListed(prospect, raw) {
  const n = normaliseUkNumber(raw);
  return !!(n && listedNumbers(prospect).has(n));
}

/** True when any of this person's numbers appear on the TPS/CTPS listed set. */
export function contactHasListedNumber(prospect, contact = {}) {
  const phones = [
    contact.mobile,
    contact.phone,
    contact.direct_dial,
    contact.lusha_mobile,
  ];
  return phones.some((n) => isNumberListed(prospect, n));
}

export function prospectIsDoNotCall(prospect) {
  return prospect?.tps_ctps_status === "listed"
    || (prospect?.tps_ctps_results || []).some((row) => row?.result === "listed");
}
