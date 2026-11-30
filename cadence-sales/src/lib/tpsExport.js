import { normaliseUkNumber } from "./screeningStatus.js";
import { isNumberListed, listedNumbers } from "./contactScreening.js";

/**
 * TPS/CTPS wording (UK compliance):
 * - "Listed" = Prodata found this number on TPS or CTPS (the preference register).
 * - "Do not call" = Cadence must not dial that number. Listed ⇒ do not call.
 * A company can have a listed switchboard while a contact's mobile is still clear.
 * Only the listed numbers (and people who own them) are do-not-call.
 */

function cell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function peopleOf(prospect) {
  if (Array.isArray(prospect.contacts) && prospect.contacts.length) {
    return prospect.contacts.map((person) => ({
      name: person.name || "",
      title: person.title || "",
      mobile: person.mobile || person.phone || "",
      direct: person.direct_dial || "",
      lusha: person.lusha_mobile || "",
      email: person.email || "",
    }));
  }
  return [{
    name: prospect.full_name || "",
    title: prospect.job_title || "",
    mobile: prospect.mobile || prospect.phone || "",
    direct: prospect.direct_dial || "",
    lusha: prospect.lusha_mobile || "",
    email: prospect.email || "",
  }];
}

/** Human status for one number — never the raw provider word alone. */
export function numberCallStatus(prospect, raw) {
  if (!raw) return "";
  if (isNumberListed(prospect, raw)) return "Do not call (on TPS/CTPS)";
  if (prospect?.tps_ctps_status === "safe") return "Clear — safe to call";
  if (prospect?.tps_ctps_status === "listed") {
    // Account has some listed numbers, but this one was not among them.
    return "Clear (other company numbers on TPS/CTPS)";
  }
  if (!prospect?.tps_ctps_status || prospect.tps_ctps_status === "unchecked") return "Not checked";
  return "Not checked";
}

function companyScreeningLabel(prospect) {
  if (prospect?.tps_ctps_status === "listed"
    || (prospect?.tps_ctps_results || []).some((row) => row?.result === "listed")) {
    return "Yes — some numbers on TPS/CTPS";
  }
  if (prospect?.tps_ctps_status === "safe") return "No — all checked numbers clear";
  return "Not checked yet";
}

function listedDetail(prospect) {
  return (prospect?.tps_ctps_results || [])
    .filter((row) => row?.result === "listed")
    .map((row) => `${row.role || "Number"} ${row.number}`)
    .join("; ");
}

function companyOnlyListedNumbers(prospect) {
  const owned = new Set();
  for (const person of peopleOf(prospect)) {
    for (const raw of [person.mobile, person.direct, person.lusha]) {
      const n = normaliseUkNumber(raw);
      if (n) owned.add(n);
    }
  }
  return (prospect?.tps_ctps_results || [])
    .filter((row) => row?.result === "listed")
    .filter((row) => {
      const n = normaliseUkNumber(row.number);
      return n && !owned.has(n);
    });
}

export const TPS_EXPORT_HEADERS = [
  "Company",
  "Contact",
  "Job title",
  "Mobile",
  "Mobile call status",
  "Direct dial",
  "Direct call status",
  "Email",
  "Company has TPS/CTPS numbers?",
  "Safe to call this person?",
  "Do-not-call numbers (listed on TPS/CTPS)",
];

/**
 * @param {"safe"|"listed"|"all"} mode
 *   safe   — people whose personal numbers are not on TPS/CTPS (callable)
 *   listed — only people/numbers that are on TPS/CTPS (client evidence pack)
 *   all    — everyone, with clear per-number status
 */
export function buildTpsExportRows(prospects = [], mode = "all") {
  const rows = [];
  for (const prospect of prospects || []) {
    const detail = listedDetail(prospect);
    const companyLabel = companyScreeningLabel(prospect);
    const companyHasListed = listedNumbers(prospect).size > 0
      || prospect?.tps_ctps_status === "listed";

    if (mode === "safe" && (!prospect?.tps_ctps_status || prospect.tps_ctps_status === "unchecked")) {
      continue;
    }

    let personWithListedNumber = false;
    for (const person of peopleOf(prospect)) {
      const mobileListed = isNumberListed(prospect, person.mobile);
      const directListed = isNumberListed(prospect, person.direct);
      const lushaListed = isNumberListed(prospect, person.lusha);
      const personBlocked = mobileListed || directListed || lushaListed;
      if (personBlocked) personWithListedNumber = true;

      if (mode === "safe" && personBlocked) continue;
      if (mode === "listed" && !personBlocked) continue;

      const safeToCall = personBlocked
        ? "No — do not call (number on TPS/CTPS)"
        : (companyHasListed
          ? "Yes — this person's numbers are clear (company has other TPS/CTPS numbers)"
          : "Yes — safe to call");

      rows.push({
        company: prospect.company_name || "",
        contact: person.name || "",
        title: person.title || "",
        mobile: person.mobile || "",
        mobileTps: numberCallStatus(prospect, person.mobile),
        direct: person.direct || "",
        directTps: numberCallStatus(prospect, person.direct),
        email: person.email || "",
        accountTps: companyLabel,
        safeToCall,
        detail: personBlocked || (mode !== "safe" && companyHasListed) ? detail : "",
        mobileListed,
        directListed,
        personBlocked,
      });
    }

    // Client evidence: company switchboard (etc.) listed, but no named contact owns it.
    if (mode === "listed" && !personWithListedNumber) {
      for (const row of companyOnlyListedNumbers(prospect)) {
        rows.push({
          company: prospect.company_name || "",
          contact: "(Company number — not a named contact)",
          title: row.role || "Company switchboard",
          mobile: "",
          mobileTps: "",
          direct: row.number || "",
          directTps: "Do not call (on TPS/CTPS)",
          email: "",
          accountTps: companyLabel,
          safeToCall: "No — do not call (number on TPS/CTPS)",
          detail: `${row.role || "Number"} ${row.number}`,
          mobileListed: false,
          directListed: true,
          personBlocked: true,
        });
      }
    }
  }
  return rows;
}

export function downloadTpsCsv(prospects = [], mode = "all", filename = "cadence-tps-export.csv") {
  const rows = buildTpsExportRows(prospects, mode);
  const body = rows.map((row) => [
    row.company,
    row.contact,
    row.title,
    row.mobileListed ? `⚠ ${row.mobile}` : row.mobile,
    row.mobileTps,
    row.directListed ? `⚠ ${row.direct}` : row.direct,
    row.directTps,
    row.email,
    row.accountTps,
    row.safeToCall,
    row.detail,
  ].map(cell).join(","));
  const csv = "\ufeff" + [TPS_EXPORT_HEADERS.map(cell).join(","), ...body].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return rows.length;
}

/** Excel-friendly HTML table — do-not-call numbers render in red when opened in Excel. */
export function downloadTpsExcel(prospects = [], mode = "all", filename = "cadence-tps-export.xls") {
  const rows = buildTpsExportRows(prospects, mode);
  const esc = (value) => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const red = (value, listed) => listed
    ? `<td style="color:#b91c1c;font-weight:700;">${esc(value)}</td>`
    : `<td>${esc(value)}</td>`;

  const header = TPS_EXPORT_HEADERS.map((h) => `<th>${esc(h)}</th>`).join("");
  const body = rows.map((row) => `<tr>
    <td>${esc(row.company)}</td>
    <td>${esc(row.contact)}</td>
    <td>${esc(row.title)}</td>
    ${red(row.mobile, row.mobileListed)}
    <td style="${row.mobileListed ? "color:#b91c1c;font-weight:700;" : ""}">${esc(row.mobileTps)}</td>
    ${red(row.direct, row.directListed)}
    <td style="${row.directListed ? "color:#b91c1c;font-weight:700;" : ""}">${esc(row.directTps)}</td>
    <td>${esc(row.email)}</td>
    <td>${esc(row.accountTps)}</td>
    <td style="${row.personBlocked ? "color:#b91c1c;font-weight:700;" : ""}">${esc(row.safeToCall)}</td>
    <td>${esc(row.detail)}</td>
  </tr>`).join("");

  const legend = `<p><b>Listed</b> = number found on the UK TPS/CTPS register.
  <b>Do not call</b> = Cadence must not dial that number (listed means do not call).
  A company switchboard can be listed while a contact&apos;s mobile is still clear.</p>`;

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:x="urn:schemas-microsoft-com:office:excel"
xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8" /></head>
<body>${legend}<table border="1"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table></body></html>`;

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return rows.length;
}

export function listedNumberCount(prospects = []) {
  let count = 0;
  for (const prospect of prospects || []) {
    for (const row of prospect?.tps_ctps_results || []) {
      if (row?.result === "listed" && normaliseUkNumber(row.number)) count += 1;
    }
  }
  return count;
}
