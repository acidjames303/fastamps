import { normaliseUkNumber } from "./screeningStatus.js";
import { isNumberListed } from "./contactScreening.js";

/**
 * Build the company-level "held numbers" list for Prospecting.
 * Merges ContactPhone rows with switchboard / TPS result numbers so a
 * "Has TPS/CTPS numbers" badge always has a visible red number underneath.
 */

function digitKey(raw) {
  return normaliseUkNumber(raw) || String(raw || "").replace(/\D/g, "");
}

function screeningFor(prospect, raw, fallback = "not_checked") {
  if (!raw) return fallback;
  if (isNumberListed(prospect, raw)) return "listed";
  if (prospect?.tps_ctps_status === "safe") return "safe";
  const match = (prospect?.tps_ctps_results || []).find(
    (row) => digitKey(row?.number) && digitKey(row.number) === digitKey(raw),
  );
  if (match?.result === "safe") return "safe";
  if (match?.result === "listed") return "listed";
  if (match?.result === "unavailable") return "unavailable";
  return fallback;
}

/** Numbers implied by the prospect record + TPS results (no API needed). */
export function heldNumbersFromProspect(prospect = {}) {
  const rows = [];
  const seen = new Set();
  const add = ({ value, role, phone_type, source }) => {
    const key = digitKey(value);
    if (!value || !key || seen.has(key)) return;
    seen.add(key);
    rows.push({
      id: `prospect:${key}`,
      value,
      normalised: key,
      phone_type: phone_type || "unknown",
      source: source || "company",
      status: "candidate",
      screening_status: screeningFor(prospect, value),
      role: role || "",
      synthetic: true,
    });
  };

  add({
    value: prospect.landline || prospect.company_phone || "",
    role: "Company switchboard",
    phone_type: "switchboard",
    source: "company",
  });
  add({
    value: prospect.phone || "",
    role: "Primary number",
    phone_type: "unknown",
    source: prospect.phone_source || "company",
  });
  add({
    value: prospect.mobile || "",
    role: "Company mobile",
    phone_type: "mobile",
    source: "company",
  });
  add({
    value: prospect.direct_dial || "",
    role: "Direct dial",
    phone_type: "direct",
    source: "company",
  });

  for (const result of prospect?.tps_ctps_results || []) {
    if (!result?.number) continue;
    add({
      value: result.number,
      role: result.role || "Screened number",
      phone_type: /switch|company|board/i.test(result.role || "") ? "switchboard"
        : /mobile/i.test(result.role || "") ? "mobile"
          : /direct/i.test(result.role || "") ? "direct"
            : "unknown",
      source: "tps_check",
    });
  }

  return rows;
}

/** Merge API ContactPhone rows over prospect-derived rows (API wins on same digits). */
export function mergeHeldNumbers(prospect, contactPhones = []) {
  const byKey = new Map();
  for (const row of heldNumbersFromProspect(prospect)) {
    byKey.set(digitKey(row.value), row);
  }
  for (const row of contactPhones || []) {
    const key = digitKey(row.normalised || row.value);
    if (!key) continue;
    const listed = isNumberListed(prospect, row.value) || row.screening_status === "listed";
    byKey.set(key, {
      ...row,
      screening_status: listed ? "listed" : (row.screening_status || screeningFor(prospect, row.value)),
      synthetic: false,
    });
  }
  // Listed numbers first so the TPS badge always has a red number in view.
  return [...byKey.values()].sort((a, b) => {
    const aListed = a.screening_status === "listed" ? 0 : 1;
    const bListed = b.screening_status === "listed" ? 0 : 1;
    if (aListed !== bListed) return aListed - bListed;
    return String(a.value).localeCompare(String(b.value));
  });
}

/** Short hover text listing which numbers are on TPS/CTPS. */
export function listedNumbersHoverText(prospect) {
  const listed = (prospect?.tps_ctps_results || [])
    .filter((row) => row?.result === "listed")
    .map((row) => `${row.role || "Number"}: ${row.number}`);
  if (!listed.length) {
    return "At least one number on this company is on the UK TPS/CTPS register. Only the red numbers are do-not-call — other mobiles may still be safe.";
  }
  return [
    "These numbers are on TPS/CTPS (do not dial them):",
    ...listed.map((line) => `• ${line}`),
    "Other numbers at this company may still be safe to call.",
  ].join("\n");
}
