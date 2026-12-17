# Cadence continuous improvement — release history

## CI cycle 1 — 25 Nov 2026 (Europe/London)

**Branch:** `cursor/continuous-improvement-agent-2475`  
**Focus:** Establish CI agent artefacts + highest-impact safe UX: research on Dialer + confirm-for-calling.

### Issue identified

1. AccountResearch from Prospecting was only copied into CompanyIntelligence at push time; dig-deeper / later research did not appear on Dialer with source URLs.
2. Provider-returned mobiles required buried “Use this number”; Confirm did not mark the prospect call-ready.

### Changes made

- Living CI docs + `.cursor/rules/cadence-continuous-improvement.mdc` + AGENTS.md pointer + Automations setup notes.
- Dialer loads matching `AccountResearch` and BriefPanel shows findings with evidence + source links.
- Prospecting: visible “Confirm for calling” when a usable number exists but is not yet verified/manually confirmed; PhoneCandidates Confirm also sets `phone_status: manually_confirmed` when appropriate.

### Data / security impact

Read-only research fetch on Dialer; optional Prospect/ContactPhone status updates already within existing entity permissions. No schema, secrets, auth, or billing changes.

### Publishing status

Code on `cursor/continuous-improvement-agent-2475` + PR. Unit test + production build passed. **Base44 production deploy held** — app only exposes `main`; live Dialer/Prospecting UI verify and a Builder rollback checkpoint are required before autonomous publish (see TESTING-RECORD).

### Rollback

Revert the PR / restore prior BriefPanel + PhoneCandidates + ProspectTable commits. No migrations.

### Next priority

CI-003 multi-file campaign ingest, or Dialer session continuity — whichever scores higher after live verification.

---

## CI cycle 2 — 25 Nov 2026 evening (Europe/London)

**Focus:** Publish cycle 1 + reduce Prospecting research clutter.

### Changes
- Base44 production deploy of cycle 1 (Dialer research + Confirm for calling). Rollback SHA recorded in RELEASE notes / agent checkpoint.
- Unified ProspectResearchWorkspace (Quick / Custom / Import tabs) — same APIs, progressive disclosure.
- Removed duplicate Enrich CTA when the table already shows Enrich; trimmed push helper noise.

### Publishing
Deployed via `base44 deploy -y --build` to production app (cadence.smartfunction.io / evasive-dial-flow-go). Cycle 2 UX redeployed after build in same evening session.

---

## CI cycle 3 — 25 Nov 2026 evening (Europe/London)

From [Audit UX simplification targets](bc-cf3a114d-337f-5ea2-acc9-17450afa29d9) / `AUDIT-CYCLE-2.md`.

### Changes
- **CI-011:** SelectiveEnrichDialog confirm-first (Maximum summary + estimate + Start; Adjust search for full controls). Same `startEnrichmentJob` payload.
- Removed people-v3 banner; removed unused EnrichmentCostPreview mount.

### Publishing
Redeploy after build in this cycle.

---

## CI cycle 4 — 25 Nov 2026 ~21:00 (Europe/London)

Overnight timer. **CI-014:** Campaigns Prospecting/Import tabs use one clear heading + back to campaigns (no competing “Campaigns” hero + Find prospects chrome). Nav labels aligned to Prospecting. No API changes.

### Next
CI-005 Team metrics clarity (calls/hour vs login duration).

---

## CI cycle 5 — 26 Nov 2026 ~00:00 (Europe/London)

**CI-005:** Team page clarifies live heartbeat vs performance. Call rows show attempts, conversations, minutes on calls, and attempts/hour derived from `duration_seconds` (not login). Idle → “In Cadence”; Offline → “No recent activity”. Additive fields on `getTeamWorkload` only.

### Next
CI-006 Admin Inbox → prefilled lead sheet, or CI-003 multi-file ingest — pick highest safe impact.

---

## CI cycle 6 — 26 Nov 2026 ~03:00 (Europe/London)

**CI-006:** Admin Inbox is now Info requests + Qualified leads. Copy lead summary prefills company/contact/qualification (no internal notes, no auto-send). Dialer shows link after Qualified save. Team page surfaces both panels.

### Next
CI-003 multi-file campaign ingest, or CI-007 reporting + lead sheets together.

---

## CI cycle 7 — 26 Nov 2026 ~06:00 (Europe/London)

**CI-007:** Results **Client pack** downloads the existing client activity CSV plus a `.txt` of client-safe lead summaries for qualified opportunities in the same campaign/date filter. No email send; confidential notes omitted.

### Next
CI-003 multi-file / multi-worksheet campaign ingest (largest remaining P1), or CI-004 outreach research reuse.

---

## CI cycle 8 — 26 Nov 2026 ~07:30 (Europe/London)

**CI-003:** Spreadsheet import now merges **every worksheet** in an Excel file (and multiple uploaded files), instead of keeping only the single “best” sheet. Same Base44 Prospect/list APIs; local `xlsx` parse + existing AI extract fallback. Summary feedback shows file/sheet counts.

### Data / security
No schema, secrets, or provider API changes. Import still writes Prospects via existing `bulkCreate`.

### Next
CI-004 Outreach research reuse, or further Import.jsx / NL campaign ingest polish.

---

## CI cycle 8b — 26 Nov 2026 ~09:30 (Europe/London)

James confirmed live Prospecting is **Campaigns → Find prospects → Import existing research → Company list** (`SpreadsheetImportPreview` in Base44 sandbox), not the git-only `CsvAccountsUpload` surface.

### Changes
- Sandbox `SpreadsheetImportPreview` merges every worksheet + multi-file via `accountsFromSheets` / `mergeAccountLists`.
- Dropzone copy: “every worksheet · multiple files”; preview/summary show worksheet counts.
- Synced `campaign-builder/` into git so this path is the source of truth going forward.
- Published live via `base44 site deploy --publish` (bundle `index-CIflvdVW.js`).

---

## Sync fix — 26 Nov 2026 ~09:50 (Europe/London)

**Problem:** Git `cadence-sales` had drifted from the production Cadence Base44 app (`BASE44_APP_ID`) (parallel ProspectStart UI). Edits/demos hit the wrong surface.

**Fix:** Re-synced `cadence-sales/src` (+ `base44/`) from the live eject of the production Cadence Base44 app. Prospecting again uses `CampaignBuilderWorkspace` / Find prospects / Company list. Guardrail rule `.cursor/rules/cadence-live-app-source.mdc` added. No second Base44 app was created.

---

## Checkpoint + UX import — 26 Nov 2026 ~09:55 (Europe/London)

1. Sandbox checkpoint **before UX import** (`6b0802040fe4a123818d2637`).
2. Re-imported CI-003 Company list UX into the production app sandbox (Find prospects path only).
3. Sandbox checkpoint **CI-003 Company list multi-worksheet UX import** (`6b08024b0e74ae5ed82356b1`).
4. `base44 site deploy --publish --build` — live still serves Company list · every worksheet · multiple files.

---

## CI-015 — 26 Nov 2026 ~10:05 (Europe/London)

James reported the Company list still looked unchanged (CI-003 was merge logic + copy). Visible polish on **Campaigns → Find prospects → Import existing research → Company list** only:

- Fanned spreadsheet icons + “Drag and drop or choose file”
- Per-file reading queue with type chips + progress
- Stat tiles (companies / new / worksheets / files) and **Worksheets merged** breakdown
- Clearer section eyebrow/heading; research pack card as “next” step
- Checkpoints: `6b08038085787a512f9e0de8` (before) · `6b08038d6e589fe7ef45645d` (CI-015)
- Live bundle `index-B6_qyEG-.js`

---

## CI-016 — 26 Nov 2026 ~10:25 (Europe/London)

**Root cause of “I can’t see anything”:** Find prospects showed the old four equal Get Started cards plus the legacy brief/company form. Company list UX only appeared after an extra click, so most of the screen never changed.

**Fix (visible on first paint):**
- Campaigns → Find prospects now **opens Import → Company list by default**
- Get Started redesigned: large “Start with the research you already have” / **Open company list** primary card
- Legacy brief/company tools collapsed under “Classic brief & company tools (optional)”
- Fanned worksheet icons always visible (not hover-only)
- Checkpoints: `6b080933…` before · `6b08095a…` CI-016
- Live bundle `index-D0ikBivf.js`

---

## CI-017 — 26 Nov 2026 ~11:15 (Europe/London)

Fluent Find prospects start — less clunky, same core features.

**Kept:** Guide me (pills) · Dictate · Write · Import existing research.

**UX:**
- Four equal start cards again (“How do you want to start?”) — no forced Import landing
- Import is one column: company list → optional “Attach research documents” → compact next-step chips
- Removed duplicate research upload + always-open “Prompt your accounts” stacked under the builder
- Prompt research / more tools collapsed so they do not compete with starting

Checkpoints: `6b0813a9…` before · `6b0813d3…` CI-017

---

## CI-018 — 26 Nov 2026 ~11:25 (Europe/London)

Four-way Find prospects hub matching how James starts work:

1. Import existing research  
2. Describe my campaign (pills / dictate / type)  
3. Continue an existing campaign  
4. Start from a template  

Workflow chips: Start → Companies → Review → Enrich → Call/Outreach → Results.  
Live bundle `index-Cnv1JfxO.js`. Audit: `docs/CADENCE_UX_RELEASE_AUDIT.md`.

---

## CI-019 — 26 Nov 2026 ~12:00 (Europe/London)

Phase 2 guided workflow:

1. Campaign **Recommended next** (add companies / find contacts / activate / call)  
2. Today **what next** strip (callbacks vs build pipeline)  
3. Unified import — removed Import CSV tab; redirects into Find prospects Import  

Live bundle `index-B0J2UY2L.js`.

---

## CI-020 — 26 Nov 2026 ~12:15 (Europe/London)

Overnight cycle. **Today → Dialer one-click resume.**

**Before:** Callers returning to Cadence opened Today, then had to remember which campaign/company they were on and re-navigate Dialer manually (queue position only resumed after reopening the same list).

**After:** Dialer persists a `lastDialResume` snapshot (company, list, campaign name). Today’s **what next** strip shows **Continue at {company}** with **Open Dialer** → `/dialer?list=&company=`. Callbacks still outrank resume.

**Where:** Today (`/app`) → Open Dialer; Dialer saves resume whenever the active company changes.

**Checks:** unit `campaign-next-action.test.mjs` pass · `npm run build` pass · live `index-DyWTON_g.js` with Continue at / Open Dialer / cadence_last_dial_  
Checkpoints: `6b081fa3…` before · `6b081fe0…` CI-020  

**Next:** CI-021 post-enrichment results + next action in place.

---

## CI-021 — 26 Nov 2026 ~15:00 (Europe/London)

Overnight cycle. **Post-enrichment · what next.**

**Before:** Enrichment complete banner only offered “Review results → /prospecting”; batch summary showed metric cards with no guided next step; toast said “Open Prospecting”.

**After:** Shared `enrichmentNextAction` drives banner, batch summary and toast:
- Numbers found → **Start calling** (+ Open Outreach)
- Emails/contacts only → **Open Outreach**
- Mostly failures → **Show needs attention** (filters table when already on Prospecting)

**Where:** Campaigns → Find prospects (after enrichment) · header completion toast  

**Checks:** unit `enrichment-next-action.test.mjs` pass · build pass · live `index-mMKAvHBw.js` with Enrichment · what next · Ready to call  
Rollback SHA: `f590efb` · Checkpoints: `6b084a3b…` before · `6b084a76…` CI-021  

**Next:** CI-022 manager needs-attention rollup on Campaigns.

---

## CI-026 — 26 Nov 2026 ~17:45 (Europe/London)

**BDM Split data** on Campaigns (+ Campaign setup Assign step).

Modes: Even / 50-50 · By territory (UK regions) · By industry · Dictate / describe (rules + Base44 AI fallback).  
Server `assignCampaignCompanies` extended; seed Prospects resolved to Companies when needed.  

Live `index-B7DR3dFn.js`. Rollback `71e466c`.  
**Next:** CI-022 manager needs-attention rollup.

---

## CI-022 — 26 Nov 2026 ~18:05 (Europe/London)

**Manager needs-attention rollup** on Campaigns.

Compact amber strip at the top of Campaigns for managers: companies / contacts / activate / no callers / info requests.  
**Show only these** filters the list. Inline Activate / Split data / Open inbox.

Live `index--5WydKF3.js`. Rollback `cd15bb7`.  
**Next:** CI-027 Split data from Find prospects import next-steps.

---

## CI-028 — 26 Nov 2026 ~18:40 (Europe/London)

**Pilot phone audit** (original Excel vs Cadence Contacts CSV).

Findings: **0 import mobiles replaced**; Lusha filled empty mobiles; additive second mobiles not visible in that export (schema/export gap).

Shipped: persist `lusha_mobile` on Prospect/Contact · ContactPhone candidates · Prospecting **Phone audit CSV** · person card shows Lusha mobile · re-enrich keeps import provenance.

Live `index-DqF9udQx.js`. Rollback `e68284c`.  
**Next:** CI-027 Split data from Find prospects import next-steps.

---

## CI-028b — 26 Nov 2026 ~18:45 (Europe/London)

**Seek extra Lusha mobiles beside existing import numbers** on re-enrich (`force_refresh` / “Also seek extra mobiles…”).

Previously Lusha phone reveal skipped anyone who already had a mobile — so additive seconds never appeared (audit: 0/1088). Import numbers stay primary; extras go to `lusha_mobile`.

Live `index-D0LQ5sRG.js`. Rollback `cb89447`.

---

## CI-029 — 26 Nov 2026 ~18:50 (Europe/London)

**Simplify Enrich phones UX** — same enrichment calls, less clutter.

- Opens on **Maximum Lusha phone search** (every contact + extras beside imports)
- Providers stay visible; Search depth / coverage / missing-only moved under Advanced
- Fixed phone intent resetting to “missing only” (which blocked additive Lusha)

Live `index-uH--n_dp.js`. Rollback `affeb08`.



---

## CI-023 — 26 Nov 2026 ~17:00 (Europe/London)

Zenitech pilot data readiness (two Excel files from James).

**Files analysed**
- `Zenitech Current Clients & Prospects` — 19 unique client names (exclusion / do-not-prospect)
- `B2B Sales Pilot` — 1,634 contacts · 162 companies · mobiles/directs/industries

**Gaps found**
1. Exclusion ICP field existed but was not enforced on discovery/import  
2. Company-list import ignored `Mobile phone`, `Direct Phone Number`, `Primary Industry`, LinkedIn URL, Country  
3. Enrichment could overwrite an existing mobile with a Lusha number  
4. Export had no separate Import mobile / Lusha mobile columns  

**Shipped**
- Exclusion file import on Structured ICP + skip on Company list import + filter in `discoverCompanies`  
- Spreadsheet column aliases + mobile/direct preserved with `phone_source: import`  
- Enrichment keeps existing numbers; stores additional Lusha as `lusha_mobile`  
- Export headers **Import mobile** · **Lusha mobile**  
- Import preview shows industry hints for lookalike ICP  

Live `index-Bp_nqzgH.js`. Rollback `31895f4`.  
**Next:** CI-022 manager needs-attention rollup.

---

## CI-027 — 26 Nov 2026 ~21:05 (Europe/London)

**Split data from Find prospects import next-steps** (same panel).

After spreadsheet import, the emerald “what next?” strip now includes **Split data** (opens the same SplitCampaignData modal as Campaigns). Prompt research / TPS moved under **More** to cut clutter.

Frontend-only UX; reuses existing assignCampaignCompanies path. No credits, secrets, schema, or auth changes.

Live `index-1R3E4eHI.js` on cadence.smartfunction.io. Rollback SHA: `d5624f0`.  
**Next:** CI-024 seed target sectors from imported industries.

---

## CI-024 + CI-034 — 26 Nov 2026 ~22:00 (Europe/London)

**Seed target sectors + Outreach working without mailbox connect.**

### CI-024
- Import preview: **Use as target sectors** merges industry hints into ProspectList ICP `target_sectors` (case-insensitive dedupe).

### CI-034 (pre-email connect)
- Outreach URL deep-links: `?page=&campaign=&brand=` for Prospecting push / enrichment “Open Outreach”.
- Campaign studio opens the pushed campaign; enrichment next-action links to `/outreach?page=campaign_studio`.
- Nav prioritises Campaigns/Drafts when mailbox disconnected; Inbox empty state offers campaign + Mac Mail paths.
- Draft editor shows cited research from `OutreachLead` (`source_lead_id`).
- Push-to-Outreach success: **Open campaign in Outreach** deep-link.
- Copy: campaigns/drafts/Mac Mail first; connect Gmail/Outlook when ready. Sending stays off.

Frontend-only. No OAuth, send, secrets, schema, or credit changes.

Live `index-dbYBU5IZ.js` on cadence.smartfunction.io. Rollback SHA: `e103e49`.  
**Next:** CI-025 phone candidate expansion · CI-035 owner connects email.

---

## CI-025 — 27 Nov 2026 ~00:05 (Europe/London)

**Multi-number ContactPhone candidates always expanded.**

Prospecting table: when a company already shows ≥2 distinct numbers (import + Lusha, mobile + direct, landline + mobile, etc.), **All held numbers** opens by default with Prefer / Confirm / Wrong — no “Number candidates” click. Single-number rows keep the optional toggle. Optional Hide for dense pages.

Frontend-only. Helper `prospectPhoneSignals.js` + unit tests. No credits, secrets, schema, or send.

Live `index-dI9sQ7Ah.js` on cadence.smartfunction.io. Rollback SHA: `5a652cc`.  
**Next:** CI-004 research templates/dictation reuse · CI-035 owner connects email.

---

## CI-004 — 27 Nov 2026 ~03:10 (Europe/London)

**Reuse campaign / Dialer research in Outreach (no re-spend).**

- Company review: **From campaign / Dialer research** chips from `research_facts` + linked `AccountResearch` — **Use this fact** before paid Suggest.
- Draft editor: **Insert into email** on the research aside.
- Restored `accountResearchMatch.js` (orphaned Dialer helper + tests after eject sync).

Frontend + read-only entity fetch. No schema, secrets, send, or forced research credits.

Live `index-dWBVxLKA.js` on cadence.smartfunction.io. Rollback SHA: `4568930`.  
**Next:** CI-035 owner connects email · CI-008 progressive disclosure (optional) · CI-036 saved research instruction templates.

---

## CI-036 — 27 Nov 2026 ~06:10 (Europe/London)

**Shared research briefs on Outreach generate.**

- Outreach draft step loads the same `ResearchBrief` store as Campaign research.
- Quick angles (lead with fact / short ask / follow-up) for empty instructions.
- Tone + intent collapsed behind “Change” (fewer default decisions).
- No second template model; no schema/credits/send changes.

Live `index-2T24xyEc.js` on cadence.smartfunction.io. Rollback SHA: `a4ca1ed`.  
**Next:** CI-035 owner connects email · remaining CI-008 polish only if dense screens still hurt.

---

## Overnight cycle — 27 Nov 2026 ~09:00 (Europe/London)

**No code change.** Highest remaining item is CI-035 (owner mailbox connect). CI-008 is optional P3 and already partially addressed. Per continuous-improvement rule: stop inventing work when nothing meaningful and safe remains.

Live still `index-2T24xyEc.js`.  
**Next:** CI-035 when James connects Gmail/Outlook.

---

## CI-037 — 27 Nov 2026 ~10:00 (Europe/London)

**Lookalike grow from imported seed + client exclusions.**

James needs: find companies like the ones already imported (same ICP/research path), while excluding clients the account already works with.

**Already existed (partial):** exclusions on Structured ICP, `discoverCompanies` block list, Use as target sectors.

**Gaps fixed:**
- `discoverCompanies` now resolves **ProspectList** seed + ICP (was incorrectly using Campaign.id as `list_id`)
- Accepts `prospect_list_id` for Find prospects path
- New **Grow the list** panel on Import: import/paste exclusions, seed sectors from list, Find similar, select & add, then same research prompt
- Post-import CTA **Find similar companies**

No schema/secrets/send. Discovery still uses existing company_discovery allowance when the user clicks Find similar.

Live `index-Bd6RsHtl.js` on cadence.smartfunction.io. Rollback SHA: `a4929fa`.  

**Visibility fix (same day):** production had been overwritten by an older bundle. Redeployed + mounted **Grow the list** on Find prospects whenever a list has companies (not Import-only). Live `index-C7rhMk4F.js`.  

**Next:** CI-035 owner connects email.

---

## CI-038 — 27 Nov 2026 ~11:45 (Europe/London)

**Lookalike batches of 100 + Find 100 more.**

- `discoverCompanies` multi-round (~25×N) with avoid-lists; default/max 100
- Grow panel: append merge, **Find 100 more** / Replace, auto-select new rows
- Live `index-BXszHT55.js`. Rollback SHA: `707ef3d`.

---

## CI-039 — 27 Nov 2026 ~12:05 (Europe/London)

**Import “what next” — one ranked CTA (parity with enrichment).**

Post-import panel had up to seven peer-weight buttons; **Start calling** linked to bare `/dialer` (wrong/empty queue).

- `importNextAction` ranks: fill phones → emails → split (large) → call → grow
- Hero strip: one primary + one secondary; Phones/Emails/Split/TPS/Prompt under **More**
- Dialer deep-link uses `/dialer?list=…` (campaign or list id) — never bare `/dialer`

Frontend-only. Rollback SHA: `707ef3d`. Live `index-D1gqiQmK.js`.

**Next:** CI-035 owner connects email · CI-040 Campaign card More menu.

---

## CI-040 — 27 Nov 2026 ~15:05 (Europe/London)

**Campaign card chrome — fewer peer-weight actions.**

Face: Pause/Activate · Contacts · Push to team.  
**More** menu: Split · Open target list · Data quality · Accounts & notes · Find prospects · admin email-drafts · Delete.

Recommended next strip unchanged. Frontend-only. Rollback SHA: `50f8a69`. Live `index-D92Gva63.js`.

**Next:** CI-035 owner connects email · CI-041 duplicate Enrich CTA.

---

## CI-041 — 27 Nov 2026 ~18:05 (Europe/London)

**One Enrich CTA on Find prospects.**

Removed the full-width Enrich button from the Brief/ICP `<details>` tools column. Table toolbar Enrich (selected / all) remains the single enrichment entry point; SelectiveEnrichDialog wiring unchanged.

Frontend-only. Rollback SHA: `98a8fd0`. Live `index-D-9MX2NG.js`.

**Next:** CI-035 owner connects email · CI-042 Grow panel demote Replace.

---

## CI-042 — 27 Nov 2026 ~21:05 (Europe/London)

**Grow panel — one search decision.**

Primary CTA only: **Find up to 100 similar** → after results, becomes **Find 100 more**. **Replace results** is a ghost secondary (no longer a peer green button).

Frontend-only. Rollback SHA: `aef56a0`. Live `index-MvCkPw1s.js`.

**Next:** CI-035 owner connects email. Stop inventing peer UX polish until friction reported.

---

## Overnight cycle — 28 Nov 2026 ~00:00 (Europe/London)

**No code change.** Active backlog is CI-035 (owner mailbox connect) and parked CI-008. Overnight clutter theme items CI-039–042 are shipped. Per continuous-improvement rule: stop inventing work when nothing meaningful and safe remains.

Live still `index-MvCkPw1s.js`.  
**Next:** CI-035 when James connects Gmail/Outlook · resume P2 only on reported friction.

---

## CI-043 — 30 Nov 2026 ~14:55 (Europe/London)

**Split data back on the campaign card (multi-caller 50/50).**

James: split between callers fifty-fifty, then into their accounts. Feature existed (`assignCampaignCompanies` + Split modal) but CI-040 had tucked **Split data** under More while **Push to team** (single caller) stayed visible.

- **Split data** restored on the card face for managers  
- Push relabelled **Push to one** + modal copy points to Split for multi  
- Split modal copy: Even/50-50 assigns straight into Dialer/Today queues — no second push  

Frontend-only. Rollback SHA: `e90eb66`. Live `index-CaCUgxVK.js`.

**Next:** CI-035 owner mailbox · report further friction.

---

## CI-044 — 30 Nov 2026 ~15:10 (Europe/London)

**Recommended next → Split across team** when a manager has 2+ callers and the campaign is not yet multi-assigned. Opens the same Split modal (Even/50-50). Secondary: Activate or Start calling.

Frontend-only. Rollback SHA: `67db470`. Live `index-DqSV_3LX.js`.

**Next:** CI-035 owner mailbox.

---

## CI-045 + CI-045b — 30 Nov 2026 ~17:05 (Europe/London)

**BDM split/weights + contact-level TPS + push/export path.**

James: push prospecting into caller accounts, inspect activity/missing data, add people; TPS must flag the contact/number (not only the company), red mobiles, Do not call tags, filters, export safe vs unsafe (red for client).

- Weighted % / days split + industry map assign (`splitCampaignData`, `SplitCampaignData`, `assignCampaignCompanies`)
- Push skips TPS-listed; panel “Push into a campaign / caller account” + Accounts link
- Contact-level TPS: red numbers + Do not call tags (`contactScreening`, `ProspectPersonCard`, `PhoneCandidates`); filters use `screeningState`
- Exports: safe-to-call Excel, do-not-call Excel (red cells), full TPS CSV (`tpsExport`)
- Screening also marks matching live Contacts `do_not_call`
- Campaign Accounts: add contact + Contacts company filter / assignment union

Live `index-Dw7iD2I_.js`. `screenProspectsTps` redeployed (auto DNC on listed Contacts).

**Next:** CI-035 owner mailbox · CI-046 Dialer TPS banner.

---

## CI-045c — 30 Nov 2026 ~17:45 (Europe/London)

**TPS export accuracy + toolbar declutter.**

- **Listed** = number on UK TPS/CTPS register; **Do not call** = do not dial that number (listed ⇒ DNC). Company switchboard listed no longer marks every contact as DNC when their mobile/direct is clear.
- Safe / do-not-call Excel packs + full CSV use plain-English call status columns; legend in Excel.
- Prospecting toolbar: **Enrich** + **More options** (Export all, Phone audit, TPS packs) — restores full export set without four side-by-side buttons.

Live `index-zRMKJy0l.js`.

**Next:** CI-035 owner mailbox · CI-046 Dialer TPS banner.

---

## CI-045d + CI-046 + branded boot — 30 Nov 2026 ~18:40 (Europe/London)

**TPS clarity on Prospecting + Dialer compliance + Cadence boot logo.**

- Hover on TPS pills lists which numbers are listed; switchboard turns red when listed; “All held numbers” shows company switchboard/TPS rows (not “for this person”); empty copy → company.
- Dialer: block dial on DNC/TPS contacts, rose banner + **Skip to next account**.
- Boot/auth loading: Cadence logo + wordmark (replaces bare spinner); HTML first-paint splash too.

Live `index-BOFbWUmq.js`.  
**Next:** CI-035 owner mailbox.

---

## Overnight idle — 30 Nov 2026 ~21:00 (Europe/London)

**No code change.** Active backlog is CI-035 (owner mailbox connect) and parked CI-008. TPS/export/Dialer/branded-loading shipped earlier this evening. Per continuous-improvement rule: stop inventing work when nothing meaningful and safe remains.

Live still `index-BOFbWUmq.js`.  
**Next:** CI-035 when James connects Gmail/Outlook · resume P2 only on reported friction.

---

## Overnight idle — 1 Dec 2026 ~00:00 (Europe/London)

**No code change.** Same state: CI-035 owner action · CI-008 parked · nothing meaningful and safe to invent.

Live still `index-BOFbWUmq.js`.  
**Next:** CI-035 owner mailbox.

---

## Overnight idle — 1 Dec 2026 ~03:00 (Europe/London)

**No code change.** CI-035 owner · CI-008 parked · queue empty. Stop inventing polish.

Live still `index-BOFbWUmq.js`.  
**Next:** CI-035 owner mailbox.

---

## Overnight idle — 1 Dec 2026 ~06:00 (Europe/London)

**No code change.** Same backlog; nothing meaningful and safe to invent.

Live still `index-BOFbWUmq.js`.  
**Next:** CI-035 owner mailbox.

---

## Overnight idle — 1 Dec 2026 ~09:00 (Europe/London)

**No code change.** CI-035 owner · CI-008 parked · queue empty. Stop inventing polish.

Live still `index-BOFbWUmq.js`.  
**Next:** CI-035 owner mailbox.

---

## CI-048 — 1 Dec 2026 ~12:00 (Europe/London)

**Today: one primary CTA.**

After CI-019/CI-020, Today stacked a header emerald **Start calling** next to **Today · what next**. On resume that header started a new `prepareCallingSession` while what-next correctly deep-linked to the last company — two emerald primaries, wrong action risk.

- Removed header Start calling — greeting only  
- `todayNextAction` computed once; `TodayNextStep` owns the primary CTA  
- Violet Admin inbox strip only when inbox is *not* already the ranked next  
- Empty-state Find prospects CTA removed (what-next already covers prospect/inbox)  

Frontend-only. Rollback SHA: `513d5e8`. Live `index-CDbqcx4W.js`.

**Next:** CI-035 owner mailbox · stop inventing peer polish until friction reported.

---

## Overnight idle — 1 Dec 2026 ~15:00 (Europe/London)

**No code change.** Scanned Today / Dialer / Campaigns / Prospecting for competing emerald primaries after CI-048 — none remain. Active backlog is CI-035 (owner mailbox) and parked CI-008. Stop inventing polish.

Live still `index-CDbqcx4W.js`.  
**Next:** CI-035 when James connects Gmail/Outlook.

---

## CI-049 — 1 Dec 2026 ~15:15 (Europe/London)

**FullEnrich spreadsheet phones ignored → false “202 missing numbers”.**

James uploaded `FullEnrich-Zenitech Blanks Enriched FE`. File has ~525 `Contact Mobile` values, but Company list import did not recognise:

- header **Contact** (only `contactname` / `fullname` …)
- header **Contact Mobile** (only `mobile` / `mobilephone` …)

So all **202** accounts imported with zero people/phones and Cadence prompted Fill phones (202).

- `spreadsheetAccounts`: map `contact` + `contactmobile`
- Missing-phone next-step counts contact-level numbers too  
- Re-import the sheet after deploy (existing blank prospects are unchanged)

Frontend-only. Rollback SHA: `67e5a5a`. Live `index-DSBs5Oel.js`.

**Next:** CI-035 owner mailbox · re-import Zenitech FullEnrich sheet.

---

## CI-050 — 1 Dec 2026 ~15:20 (Europe/London)

**Prospecting: select all + delete selected.**

James needed to wipe the blank FullEnrich import (202 companies, 0 people) before re-importing. Header select-all existed; bulk delete did not.

- Toolbar **Select all N** + **Delete N selected** (confirm)
- Header checkbox: indeterminate when partial; selects/clears visible filtered rows only
- `deleteMany({ id: { $in } })` with per-id fallback

Frontend-only. Rollback SHA: `3f65219`. Live `index-BlwMkamF.js`.

**Next:** James deletes blank rows → re-imports FullEnrich sheet · CI-035.

---

## Overnight idle — 1 Dec 2026 ~18:00 (Europe/London)

**No code change.** FullEnrich wrong-signal (CI-049) and bulk wipe (CI-050) are live. No competing primaries / false Fill-phones left on the import path. Stop inventing polish.

Live still `index-BlwMkamF.js`.  
**Next:** James Select all → Delete selected → re-import FullEnrich · CI-035 owner mailbox.

---

## Overnight idle — 1 Dec 2026 ~21:00 (Europe/London)

**No code change.** Same state: CI-049/050 live · CI-035 owner · CI-008 parked. No wrong-action clutter remaining.

Live still `index-BlwMkamF.js`.  
**Next:** James re-import FullEnrich · CI-035 owner mailbox.

---

## Overnight idle — 2 Dec 2026 ~00:00 (Europe/London)

**No code change.** Same backlog; nothing meaningful and safe to invent.

Live still `index-BlwMkamF.js`.  
**Next:** James re-import FullEnrich · CI-035 owner mailbox.

---

## Overnight idle — 2 Dec 2026 ~03:00 (Europe/London)

**No code change.** CI-049/050 live · CI-035 owner · CI-008 parked. Daily paths still one primary each. Stop inventing polish.

Live still `index-BlwMkamF.js`.  
**Next:** James re-import FullEnrich · CI-035 owner mailbox.

---

## Overnight idle — 2 Dec 2026 ~06:00 (Europe/London)

**No code change.** Same backlog; nothing meaningful and safe to invent.

Live still `index-BlwMkamF.js`.  
**Next:** James re-import FullEnrich · CI-035 owner mailbox.

---

## Overnight idle — 2 Dec 2026 ~09:00 (Europe/London)

**No code change.** CI-049/050 live · CI-035 owner · CI-008 parked. Stop inventing polish.

Live still `index-BlwMkamF.js`.  
**Next:** James re-import FullEnrich · CI-035 owner mailbox.

---

## Overnight idle — 2 Dec 2026 ~12:00 (Europe/London)

**No code change.** Same backlog; nothing meaningful and safe to invent.

Live still `index-BlwMkamF.js`.  
**Next:** James re-import FullEnrich · CI-035 owner mailbox.

---

## CI-051 — 2 Dec 2026 ~12:35 (Europe/London)

**BDM Oversee callers on campaign Accounts.**

James: open a campaign (e.g. Tunstall) as BDM → see contacts and where JP/Colleen are — currently calling which company — then review previously called people and edit missing data. Not Dialer.

- Campaign card: **Oversee callers** on the face; title links to Accounts for managers  
- `getCampaignAccounts`: assignee + callers rollup + `?caller=` filter  
- Accounts page: live caller strip (15s heartbeat), caller filter chips, previously called + ContactDetailModal edit  
- Prospect table collapsed by default for managers (still available)

Rollback SHA: `e0ad30b`. Bundle: `index-DRhVOQTO.js`.

**Next:** CI-035 owner mailbox · James try Oversee callers on a live campaign.

---

## Overnight idle — 2 Dec 2026 ~09:00 (Europe/London)

**No code change.** Quick scan for wrong-action / competing-primary (fewer decisions, less clutter). Prefer idle unless clear risk.

- **Today / Dialer / Campaigns / Prospecting:** still one ranked emerald primary each (post CI-048–050)  
- **Import next:** ranked fill-phones only when majority missing — FullEnrich mapping live (CI-049)  
- **Excluded:** OAuth/secrets/auth/schema/billing/credits · CI-035 owner · CI-008 parked  

Live still `index-BlwMkamF.js`.  
**Next:** James FullEnrich re-import · CI-035 owner mailbox.

---

## Overnight idle — 2 Dec 2026 ~12:00 (Europe/London)

**No code change.** Quick scan for wrong-action / competing-primary (fewer decisions, less clutter). Prefer idle unless clear risk.

- **Today:** greeting only; single emerald in `TodayNextStep`; inbox strip only when not ranked next  
- **Dialer:** one emerald Dial in call controls; empty/filter states one primary each  
- **Campaigns:** `CampaignNextStep` owns emerald; face Pause/Contacts/Split/Push stay outline  
- **Prospecting / Import next:** Enrich sole toolbar emerald; ranked fill-phones only when majority missing (CI-049/050 live)  
- **Excluded:** OAuth/secrets/auth/schema/billing/credits · CI-035 owner · CI-008 parked  

Live still `index-BlwMkamF.js`.  
**Next:** CI-035 owner mailbox · resume P2 only on reported friction.

---

## CI-052 — 2 Dec 2026 ~15:00 (Europe/London)

**Manager Recommended next → Oversee callers (not Dialer).**

After CI-051, active campaigns still pushed BDMs into Dialer via emerald Recommended next. Wrong action for oversight.

- Managers: primary **Oversee callers** → `/campaigns/:id/accounts`; Dialer secondary  
- Split secondary also **Oversee callers** when campaign is active  
- Callers unchanged: **Start calling**  

Rollback SHA: `e0ad30b`. Live `index-C5v3Ijv9.js`.

**Next:** CI-035 owner mailbox · use Oversee callers on live campaigns.

---

## CI-053 — 3 Dec 2026 ~11:20 (Europe/London)

**Push fresh data into the same campaign; callers see blue Fresh/New until dialled.**

James friction: after a campaign is live, more numbers / richer contact data should land in that same campaign — not a new list — and callers need a clear “this is new” cue.

- Prospecting push into an existing target list marks new/gap-filled contacts `call_status: new` + `data_source: prospect_push`
- Newly added companies auto-assign round-robin to `campaign.assigned_user_ids` (`assignment_method: fresh_push`) so Split is not required again
- Dialer decision-makers + Contacts list: sky blue row + **Fresh data** / **New** badge until first call (`isFreshContact`)
- Fresh contacts sort to the top of the Dialer person list

Rollback: revert `pushProspectsToTargetList`, `freshContact.js`, Dialer/ContactRow/DecisionMakerList/Prospecting. Live `index-CZHe2lGC.js`.

**Next:** CI-035 owner mailbox.

---

## CI-054 — 3 Dec 2026 ~12:05 (Europe/London)

**Identify new contact after left / wrong person — Lusha finds a similar-role replacement.**

James friction: when a caller logs that someone has left (or is the wrong contact), Cadence should source a relevant replacement for that role at the same company.

- New Dialer outcome **Identify new contact** (maps to wrong-person primary)
- Checkbox on Contact has left / Wrong person / Identify new contact: **Find a new contact for this role (Lusha)**
- `findReplacementContact`: Lusha V3 prospecting by company + job title / campaign target roles → enrich → create Contact (`data_source: lusha_replacement`, blue Fresh until dialled)
- Failure toast: *Couldn't find a new relevant contact for this company.*
- Left/wrong contacts get `number_status: wrong_person`

Rollback: remove `findReplacementContact` + OutcomePanel checkbox + Dialer hook. Build → `index-CO270gki.js`.

**Next:** deploy + verify live · CI-035 owner mailbox.

---

## CI-055 — 17 Dec 2026 ~15:40 (Europe/London)

**Outreach Send terminal: personalised drafts → Gmail or a Mac folder command.**

James friction: Outreach could draft, but the workflow died before send. Mailmeteor/GMass pattern is select people → preview each merge → send from Gmail.

- New primary tab **Send**: preview selected drafts, send up to 25 from connected Gmail after explicit confirm (`send_gmail` + `confirm_send`)
- Send uses the drafts chosen in Review or the current campaign, and Gmail sends the saved Cadence wording (including signature and BCC)
- Already-sent drafts stay out of the next send (`sent_at`)
- **Download Mac folder**: zip of unsent `.eml` files + `open-in-mail.command`
- Campaign studio step 5 opens Send for that campaign
- Dialer, Prospecting, Campaigns architecture unchanged

Rollback: revert Send tab, `send_gmail`, Mac zip helpers, and `sent_at`. Build → `index-PVjIDWfM.js`.

**Next:** publish to cadence.smartfunction.io once Cadence Base44 credentials are available, then verify Send.

---

## Overnight idle — 1 Dec 2026 ~15:00 (Europe/London)

**No code change.** Scanned daily paths for duplicate primary CTAs / competing peer emerald buttons (post–CI-048 rule: prefer idle unless clear wrong-action risk).

- **Today:** greeting only; single emerald in `TodayNextStep`; empty-state has no CTA; inbox strip only when not ranked next  
- **Dialer:** one emerald Dial in call controls; empty/filter states one primary each  
- **Campaigns list:** `CampaignNextStep` owns emerald primary; face Pause/Contacts/Split/Push stay outline  
- **Prospecting toolbar:** Enrich sole emerald in action row; Export in menu; Push emerald lives in separate push panel (disabled until selection)  

CI-035 owner · CI-008 parked · stop inventing peer polish until friction reported.

Live still `index-CDbqcx4W.js`.  
**Next:** CI-035 owner mailbox.
