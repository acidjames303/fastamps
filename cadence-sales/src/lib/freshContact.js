/**
 * Fresh / newly pushed contacts stay highlighted until the caller has dialled them.
 * Relies on call_status "new" plus no call history — completeCallOutcome clears "new".
 */
export function isFreshContact(contact) {
  if (!contact) return false;
  if (contact.do_not_call || contact.anonymised_at || contact.deleted_at) return false;
  const called = Number(contact.call_count || 0) > 0 || !!contact.last_called;
  if (called) return false;
  const status = String(contact.call_status || "new").toLowerCase();
  return status === "new" || status === "";
}

export function freshContactLabel(contact) {
  if (!isFreshContact(contact)) return "";
  const source = String(contact.data_source || "").toLowerCase();
  if (source === "prospect_push" || source.includes("push")) return "Fresh data";
  if (source === "lusha_replacement" || source.includes("replacement")) return "Fresh data";
  return "New";
}
