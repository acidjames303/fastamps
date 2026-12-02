// Which campaign-card controls stay on the face vs tuck into More.
// Recommended next step (CampaignNextStep) already covers the primary CTA.
// Split stays on the face — it is the multi-caller 50/50 (and territory/industry)
// path that assigns into each caller's queue. Push remains for one caller.

export function campaignCardActionSlots({
  isManager = false,
  isAdmin = false,
  canProspect = false,
  status = "draft",
} = {}) {
  const terminal = ["completed", "archived"].includes(status);
  return {
    showPauseActivate: isManager && !terminal,
    showContacts: true,
    // Managers oversee callers from Accounts — keep it on the card face, not under More.
    showAccounts: isManager,
    showPush: isManager,
    showSplit: isManager,
    more: [
      "open",
      "data_quality",
      !isManager && "accounts_notes",
      canProspect && "find_prospects",
      isAdmin && "email_drafts",
      isManager && "delete",
    ].filter(Boolean),
  };
}
