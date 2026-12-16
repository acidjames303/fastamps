export const UNNAMED_BATCH = "No batch reference";
export const RESERVED_BATCH_NAMES = new Set(["all", UNNAMED_BATCH]);

export function batchKey(charger) {
  return String(charger?.batch_reference || "").trim() || UNNAMED_BATCH;
}

export function normalizeBatchName(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

export function todayBatchDate(now = new Date()) {
  return now.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).replace(/ /g, " ");
}

export function nameWithDate(currentName, now = new Date()) {
  const base = normalizeBatchName(currentName);
  const date = todayBatchDate(now);
  if (!base || base === UNNAMED_BATCH) return date;
  if (base.includes(date)) return base;
  return `${base} ${date}`;
}

export function validateBatchRename(oldName, newName, existingNames = []) {
  const from = normalizeBatchName(oldName);
  const to = normalizeBatchName(newName);
  if (!from || from === "all") {
    return { ok: false, error: "Choose a saved batch to rename." };
  }
  if (!to) {
    return { ok: false, error: "Enter a new batch name." };
  }
  if (to === from) {
    return { ok: false, error: "Enter a different batch name." };
  }
  if (RESERVED_BATCH_NAMES.has(to)) {
    return { ok: false, error: "That name is reserved. Choose a different batch name." };
  }
  if (to.length > 120) {
    return { ok: false, error: "Keep the batch name to 120 characters or fewer." };
  }
  const clash = (existingNames || []).some((name) => normalizeBatchName(name) === to && normalizeBatchName(name) !== from);
  if (clash) {
    return { ok: false, error: `A batch named “${to}” already exists. Choose a different name.` };
  }
  return { ok: true, from, to };
}

export function demoPreserveFields(charger, oldName) {
  const ref = String(oldName || "");
  const tradeShow = ref.toUpperCase().startsWith("TRADE-SHOW");
  const homeBeta = ref.startsWith("HOME-BETA");
  if (!tradeShow && !homeBeta && charger?.is_demo !== true) return {};
  if (!tradeShow && !homeBeta) return {};
  return {
    is_demo: true,
    demo_label: charger?.demo_label || (tradeShow ? "TRADE-SHOW" : "HOME-BETA"),
  };
}
