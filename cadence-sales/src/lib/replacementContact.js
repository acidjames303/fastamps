/**
 * Role titles used when looking up a replacement contact after
 * "left company" / "wrong person" / "identify new contact".
 * Prefers the dialled person's title, then campaign target roles.
 */
export function replacementRoleTitles({ jobTitle = "", campaignRoles = [] } = {}) {
  const titles = [];
  const push = (raw) => {
    const t = String(raw || "").trim().replace(/\s+/g, " ");
    if (!t) return;
    if (titles.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    titles.push(t);
  };
  push(jobTitle);
  for (const role of campaignRoles || []) push(role);
  return titles.slice(0, 6);
}

export function shouldOfferReplacementFind(outcomeCode) {
  return [
    "identify_new_contact",
    "connected_contact_left",
    "connected_wrong_person",
  ].includes(String(outcomeCode || ""));
}

export function defaultFindReplacement(outcomeCode) {
  return outcomeCode === "identify_new_contact" || outcomeCode === "connected_contact_left";
}
