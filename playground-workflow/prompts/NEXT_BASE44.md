# Base44 prompt — Meeting prep capture (publish)

**Feature:** When a visitor dictates or writes a workflow, capture those transcriptions/notes. When they book a call or project, save and email James the **full original workflow** plus **SmartFunction’s suggested workflow** so he is prepared for the meeting.

## Required behaviour
1. **Session capture while mapping**
   - Accumulate every dictate final transcript (step name/description, Dictate flow, lead/call form fields) into `sessionNotes.dictateTranscripts[]` with `{ at, source, text }`.
   - Keep written notes from goal / requirements / preferredTimes / existingSystems as `sessionNotes.formNotes`.
2. **On every successful `call_request` or `project` submit** (`submitWorkflowLead`):
   - Persist to `WorkflowLead` (add fields if missing):
     - `originalWorkflow` (map JSON — already sent)
     - `improvedWorkflow` (suggested map — already sent)
     - `originalWorkflowTranscript` — human-readable prose of the visitor’s map (ordered steps: label, kind, description, tools)
     - `suggestedWorkflowTranscript` — same for `improvedWorkflow`
     - `dictateTranscripts` — raw speech finals from the session
     - `sessionNotes` — form notes + free text
     - existing contact/booking fields unchanged
   - Email James (`jp@smartfunction.io` or current owner notify address) with clear sections:
     1. Contact + booking details
     2. **Original workflow (visitor)** — prose transcript + step list
     3. **Dictate / notes** — all captured transcripts and form notes
     4. **SmartFunction suggested workflow** — prose + recommendations/assumptions/summary
   - Visitor confirmation email can stay short; owner email must include the full prep pack.
3. **UI (minimal)**
   - Keep Dictate controls as in 152.
   - Optional one-line under analysis paths: “Your map and SmartFunction’s suggestion are saved with your booking so we can prepare for the meeting.”
   - Do not change canvasY, hero, templates, or model behaviour.

## Files to touch
- `src/hooks/use-dictate.js` — expose final transcripts to a session collector
- `src/routes/_site/playground.jsx` — sessionNotes state; pass into submit payload
- `src/components/playground/LeadForm.jsx` / `CallRequestForm.jsx` / Dictate flow — append transcripts
- `src/lib/playground-fns.js` (or server fn that backs `submitWorkflowLead`) — persist + owner email body
- `base44/entities/WorkflowLead.jsonc` — new optional fields

## Out of scope
Stickman, new templates, brand redesign, remasure-hold UI polish.
