import { normaliseUkNumber } from "./screeningStatus.js";
import { isNumberListed, prospectIsDoNotCall } from "./contactScreening.js";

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

function numberStatus(prospect, raw) {
  if (!raw) return "";
  if (isNumberListed(prospect, raw)) return "DO NOT CALL — TPS/CTPS";
  if (prospect?.tps_ctps_status === "safe") return "TPS clear";
  if (prospect?.tps_ctps_status === "unchecked" || !prospect?.tps_ctps_status) return "Not screened";
  return prospect.tps_ctps_status || "";
}

export const TPS_EXPORT_HEADERS = [
  "Company",
  "Contact",
  "Job title",
  "Mobile",
  "Mobile TPS",
  "Direct dial",
  "Direct TPS",
  "Email",
  "Account TPS status",
  "Safe to call?",
  "Listed numbers detail",
];

export function buildTpsExportRows(prospects = [], mode = "all") {
  const rows = [];
  for (const prospect of prospects || []) {
    const accountListed = prospectIsDoNotCall(prospect);
    const accountSafe = prospect?.tps_ctps_status === "safe" && !accountListed;
    if (mode === "safe" && !accountSafe) continue;
    if (mode === "listed" && !accountListed) continue;

    const detail = (prospect?.tps_ctps_results || [])
      .filter((row) => row?.result === "listed")
      .map((row) => `${row.role || "Number"} ${row.number}`)
      .join("; ");

    for (const person of peopleOf(prospect)) {
      const mobileListed = isNumberListed(prospect, person.mobile);
      const directListed = isNumberListed(prospect, person.direct);
      const personBlocked = mobileListed || directListed || accountListed;
      if (mode === "safe" && personBlocked) continue;
      if (mode === "listed" && !personBlocked && !accountListed) continue;

      rows.push({
        company: prospect.company_name || "",
        contact: person.name || "",
        title: person.title || "",
        mobile: person.mobile || "",
        mobileTps: numberStatus(prospect, person.mobile),
        direct: person.direct || "",
        directTps: numberStatus(prospect, person.direct),
        email: person.email || "",
        accountTps: prospect.tps_ctps_status || "unchecked",
        safeToCall: personBlocked ? "No — do not call" : (accountSafe ? "Yes" : "Check required"),
        detail,
        mobileListed,
        directListed,
        personBlocked,
      });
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

/** Excel-friendly HTML table — unsafe numbers render in red when opened in Excel. */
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
    <td>${esc(row.mobileTps)}</td>
    ${red(row.direct, row.directListed)}
    <td>${esc(row.directTps)}</td>
    <td>${esc(row.email)}</td>
    <td>${esc(row.accountTps)}</td>
    <td style="${row.personBlocked ? "color:#b91c1c;font-weight:700;" : ""}">${esc(row.safeToCall)}</td>
    <td>${esc(row.detail)}</td>
  </tr>`).join("");

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:x="urn:schemas-microsoft-com:office:excel"
xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8" /></head>
<body><table border="1"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table></body></html>`;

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
