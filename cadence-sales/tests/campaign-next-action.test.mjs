import assert from "node:assert/strict";
import { campaignNextAction, todayNextAction } from "../src/lib/campaignNextAction.js";

{
  const next = campaignNextAction({ companies: 0, contacts: 0, canProspect: true, campaignId: "c1" });
  assert.equal(next.id, "add_companies");
  assert.match(next.href, /import=1/);
}

{
  const next = campaignNextAction({ companies: 12, contacts: 0, canProspect: true, campaignId: "c1" });
  assert.equal(next.id, "find_contacts");
}

{
  const next = campaignNextAction({
    companies: 12,
    contacts: 40,
    status: "draft",
    canProspect: true,
    isManager: true,
    campaignId: "c1",
  });
  assert.equal(next.id, "activate");
  assert.equal(next.action, "activate");
}

{
  // CI-052: managers oversee — do not send BDM into Dialer as the primary.
  const next = campaignNextAction({
    companies: 12,
    contacts: 40,
    status: "active",
    canProspect: true,
    isManager: true,
    campaignId: "c1",
  });
  assert.equal(next.id, "oversee_callers");
  assert.match(next.href, /\/campaigns\/c1\/accounts/);
  assert.equal(next.secondaryLabel, "Open Dialer");
}

{
  const next = campaignNextAction({
    companies: 12,
    contacts: 40,
    status: "active",
    canProspect: false,
    isManager: false,
    campaignId: "c1",
  });
  assert.equal(next.id, "start_calling");
  assert.match(next.href, /dialer/);
}

{
  const next = campaignNextAction({
    companies: 12,
    contacts: 40,
    status: "active",
    canProspect: true,
    isManager: true,
    campaignId: "c1",
    callerCount: 2,
    assignedCallerCount: 0,
  });
  assert.equal(next.id, "split_team");
  assert.equal(next.action, "split");
  assert.equal(next.secondaryLabel, "Oversee callers");
}

{
  const next = campaignNextAction({
    companies: 12,
    contacts: 40,
    status: "draft",
    canProspect: true,
    isManager: true,
    campaignId: "c1",
    callerCount: 2,
    assignedCallerCount: 1,
  });
  assert.equal(next.id, "split_team");
  assert.equal(next.secondaryAction, "activate");
}

{
  const next = todayNextAction({ dueNow: 3, overdue: 1 });
  assert.equal(next.kind, "call");
  assert.equal(next.id, "continue_calling");
}

{
  const next = todayNextAction({ canProspect: true, isAdmin: true });
  assert.equal(next.kind, "prospect");
  assert.match(next.href, /tab=prospect/);
}

{
  const next = todayNextAction({
    lastDialResume: {
      companyId: "co1",
      companyName: "Acme Ltd",
      listId: "camp1",
      campaignName: "Oxi-Tech",
    },
  });
  assert.equal(next.kind, "resume");
  assert.equal(next.id, "resume_dial");
  assert.match(next.href, /company=co1/);
  assert.match(next.href, /list=camp1/);
  assert.match(next.title, /Acme Ltd/);
}

{
  // CI-048: inbox only wins when there is no calling/resume work — so Today can hide the peer strip.
  const inbox = todayNextAction({ isAdmin: true, pendingIrs: 2 });
  assert.equal(inbox.kind, "inbox");
  assert.equal(inbox.href, "/manager-inbox");

  const resumeBeatsInbox = todayNextAction({
    isAdmin: true,
    pendingIrs: 2,
    lastDialResume: { companyId: "co1", companyName: "Acme" },
  });
  assert.equal(resumeBeatsInbox.kind, "resume");
}

console.log("campaign-next-action.test.mjs: ok");
