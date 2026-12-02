import * as XLSX from "xlsx";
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

/** Flatten AccountResearch + prospect notes for spreadsheet columns. */
export function researchNotesFor(prospect, research = null) {
  const findings = Array.isArray(research?.findings) ? research.findings : [];
  const findingLines = findings
    .map((f) => {
      const label = String(f?.label || "").trim();
      const value = String(f?.value || "").trim();
      if (!label && !value) return "";
      const source = f?.source_url ? ` [${f.source_url}]` : "";
      return label ? `${label}: ${value}${source}` : `${value}${source}`;
    })
    .filter(Boolean);
  const roles = Array.isArray(research?.target_roles)
    ? research.target_roles.map((r) => String(r || "").trim()).filter(Boolean)
    : [];
  const summary = String(research?.summary || prospect?.fit_reason || "").trim();
  const notes = String(prospect?.notes || "").trim();
  const parts = [];
  if (roles.length) parts.push(`Target roles: ${roles.join(", ")}`);
  if (findingLines.length) parts.push(findingLines.join("\n"));
  if (notes) parts.push(notes);
  return {
    summary,
    notes: parts.join("\n\n"),
  };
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
  "Research summary",
  "Research notes",
];

/**
 * @param {"safe"|"listed"|"all"} mode
 * @param {Record<string, object>} researchByProspect — AccountResearch keyed by prospect id
 */
export function buildTpsExportRows(prospects = [], mode = "all", researchByProspect = {}) {
  const rows = [];
  for (const prospect of prospects || []) {
    const detail = listedDetail(prospect);
    const companyLabel = companyScreeningLabel(prospect);
    const companyHasListed = listedNumbers(prospect).size > 0
      || prospect?.tps_ctps_status === "listed";
    const research = researchByProspect?.[prospect.id] || null;
    const { summary: researchSummary, notes: researchNotes } = researchNotesFor(prospect, research);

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
        researchSummary,
        researchNotes,
        mobileListed,
        directListed,
        personBlocked,
      });
    }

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
          researchSummary,
          researchNotes,
          mobileListed: false,
          directListed: true,
          personBlocked: true,
        });
      }
    }
  }
  return rows;
}

function rowToArray(row) {
  return [
    row.company,
    row.contact,
    row.title,
    row.mobileListed && row.mobile ? `DO NOT CALL: ${row.mobile}` : row.mobile,
    row.mobileTps,
    row.directListed && row.direct ? `DO NOT CALL: ${row.direct}` : row.direct,
    row.directTps,
    row.email,
    row.accountTps,
    row.safeToCall,
    row.detail,
    row.researchSummary || "",
    row.researchNotes || "",
  ];
}

function sheetNameFor(mode) {
  if (mode === "safe") return "Safe to call";
  if (mode === "listed") return "Do not call";
  return "TPS status";
}

function buildWorkbook(rows, mode) {
  const aoa = [
    ["Listed = number on UK TPS/CTPS. Do not call = do not dial that number. Research summary / notes come from Account research on the list."],
    [],
    TPS_EXPORT_HEADERS,
    ...rows.map(rowToArray),
  ];
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet["!cols"] = TPS_EXPORT_HEADERS.map((h) => {
    if (h === "Research notes") return { wch: 60 };
    if (h === "Research summary") return { wch: 40 };
    return { wch: Math.min(36, Math.max(14, h.length + 2)) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, sheetNameFor(mode));
  return wb;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadTpsCsv(
  prospects = [],
  mode = "all",
  filename = "cadence-tps-export.csv",
  researchByProspect = {},
) {
  const rows = buildTpsExportRows(prospects, mode, researchByProspect);
  const body = rows.map((row) => rowToArray(row).map(cell).join(","));
  const csv = "\ufeff" + [TPS_EXPORT_HEADERS.map(cell).join(","), ...body].join("\r\n");
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }), filename);
  return rows.length;
}

/**
 * Real .xlsx workbook — opens with data in Excel / Google Sheets / Numbers.
 * Includes Research summary + Research notes for caller packs.
 */
export function downloadTpsExcel(
  prospects = [],
  mode = "all",
  filename = "cadence-tps-export.xlsx",
  researchByProspect = {},
) {
  const rows = buildTpsExportRows(prospects, mode, researchByProspect);
  const wb = buildWorkbook(rows, mode);
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const safeName = String(filename || "cadence-tps-export.xlsx").replace(/\.xls$/i, ".xlsx");
  triggerDownload(
    new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    safeName.endsWith(".xlsx") ? safeName : `${safeName}.xlsx`,
  );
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
