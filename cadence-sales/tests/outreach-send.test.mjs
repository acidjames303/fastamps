import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));
const mailbox = readFileSync(path.join(root, "../base44/functions/manageEmailMailbox/entry.ts"), "utf8");
const gmail = readFileSync(path.join(root, "../base44/shared/emailMailbox.ts"), "utf8");

test("Gmail send requires explicit confirm_send and caps a batch", () => {
  assert.match(mailbox, /action === 'send_gmail'/);
  assert.match(mailbox, /confirm_send !== true/);
  assert.match(mailbox, /slice\(0, 25\)/);
  assert.match(mailbox, /body\.draft_ids/);
  assert.match(mailbox, /OutreachDraft\.get/);
  assert.match(mailbox, /stored\.sent_at/);
  assert.match(gmail, /users\/me\/drafts\/send/);
  assert.match(gmail, /Bcc:/);
});

test("Gmail send uses the saved draft, not a client-supplied body", () => {
  const sendBlock = mailbox.split("if (action === 'send_gmail')")[1];
  assert.match(sendBlock, /stored\.body_text/);
  assert.equal(sendBlock.includes("item?.body"), false);
  assert.match(sendBlock, /sent_at: sentAt/);
});

test("create_draft remains available and does not call send", () => {
  const createBlock = mailbox.split("if (action === 'create_draft')")[1].split("if (action === 'send_gmail')")[0];
  assert.ok(createBlock.includes("createGmailDraft"));
  assert.equal(createBlock.includes("sendGmailDraft"), false);
});
