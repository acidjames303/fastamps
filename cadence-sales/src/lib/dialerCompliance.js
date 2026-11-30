/**
 * Dialer compliance helpers — keep TPS/CTPS and do-not-call contacts
 * out of the call path with one clear rule.
 */

const TPS_NOTE = /tps\s*\/?\s*ctps|do not call/i;

export function contactIsDoNotCall(contact = {}) {
  if (!contact) return false;
  if (contact.do_not_call) return true;
  if (contact.number_status === "dnc") return true;
  if (contact.suppression_scope && contact.suppression_scope !== "none") return true;
  const reason = `${contact.do_not_call_reason || ""} ${contact.notes || ""} ${contact.compliance_notes || ""}`;
  return TPS_NOTE.test(reason);
}

export function contactIsUndialable(contact = {}) {
  if (!contact) return true;
  if (contactIsDoNotCall(contact)) return true;
  if (contact.number_status === "bad") return true;
  if (contact.anonymised_at || contact.deleted_at) return true;
  if (!contact.phone) return true;
  return false;
}

export function dialBlockReason(contact = {}) {
  if (!contact) return "No contact selected";
  if (contact.do_not_call || contact.number_status === "dnc" || TPS_NOTE.test(`${contact.do_not_call_reason || ""} ${contact.notes || ""}`)) {
    return "Do not call — TPS/CTPS or suppressed";
  }
  if (contact.number_status === "bad") return "Bad number — skip this contact";
  if (!contact.phone) return "No number on this contact";
  if (contact.anonymised_at || contact.deleted_at) return "Contact removed";
  return "";
}

/** Split a company contact list into dialable vs blocked (DNC already excluded upstream is fine). */
export function partitionDialContacts(contacts = []) {
  const dialable = [];
  const blocked = [];
  for (const c of contacts || []) {
    if (contactIsUndialable(c)) blocked.push(c);
    else dialable.push(c);
  }
  return { dialable, blocked };
}
