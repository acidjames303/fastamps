import React, { useEffect, useMemo, useState } from "react";
import { Download, Mail, RefreshCw, Send, ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { draftText, downloadBlob, draftsToMacFolder } from "@/lib/outreachExport";
import { zipStore } from "@/lib/zipStore";

const primary =
  "inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50";
const secondary =
  "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";

function sentKey(brand) {
  return `cadence-outreach-sent:${brand || "workspace"}`;
}

function readLocalSent(brand) {
  try {
    const raw = JSON.parse(localStorage.getItem(sentKey(brand)) || "[]");
    return Array.isArray(raw) ? raw.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writeLocalSent(brand, ids) {
  try {
    localStorage.setItem(sentKey(brand), JSON.stringify([...new Set(ids)].slice(-500)));
  } catch {
    /* private mode */
  }
}

function alreadySent(d, localSent) {
  return !!(d?.sent_at || localSent.includes(d?.id));
}

function readyDraft(d, localSent) {
  return !alreadySent(d, localSent) && !!(d?.recipient_to && d?.subject && draftText(d) && !d.identity_warning);
}

export default function OutreachSendTerminal({
  brand,
  brandLabel,
  mailStatus,
  initialSelectedIds = [],
  campaignId = "",
  onConnectMailbox,
  onOpenCampaigns,
}) {
  const [drafts, setDrafts] = useState([]);
  const [selected, setSelected] = useState([]);
  const [previewId, setPreviewId] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showAll, setShowAll] = useState(!campaignId);
  const [localSent, setLocalSent] = useState(() => readLocalSent(brand));
  const gmail = mailStatus?.providers?.gmail;

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const output = [];
      for (let page = 0; page < 201; page += 1) {
        const response = await base44.functions.invoke("exportOutreachDrafts", { brand_key: brand, page });
        const data = response.data || response;
        if (!data.ok) throw new Error(data.error || "Could not load drafts.");
        output.push(...(data.drafts || []));
        if (!data.has_more) break;
      }
      const remembered = readLocalSent(brand);
      setLocalSent(remembered);
      setDrafts(output);
      const inCampaign = campaignId ? output.filter((d) => d.campaign_id === campaignId) : output;
      const pool = campaignId && !showAll && inCampaign.length ? inCampaign : output;
      const handed = initialSelectedIds.filter((id) => pool.some((d) => d.id === id && readyDraft(d, remembered)));
      setSelected(handed.slice(0, 25));
      setPreviewId(handed[0] || pool.find((d) => readyDraft(d, remembered))?.id || pool[0]?.id || "");
      if (campaignId && !inCampaign.length) {
        setNotice("No drafts are tagged to this campaign yet. Showing this workspace so you can still choose who to email.");
      }
    } catch (e) {
      setError(e.message || "Could not load drafts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setDrafts([]);
    setSelected([]);
    setPreviewId("");
    setNotice("");
    setError("");
    setShowAll(!campaignId);
    setLocalSent(readLocalSent(brand));
    load();
    // brand, campaign and the drafts handed over from Review reload this terminal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand, campaignId, initialSelectedIds.join("|")]);

  const campaignDrafts = useMemo(
    () => (campaignId ? drafts.filter((d) => d.campaign_id === campaignId) : drafts),
    [drafts, campaignId],
  );
  const visible = campaignId && !showAll && campaignDrafts.length ? campaignDrafts : drafts;
  const ready = useMemo(() => visible.filter((d) => readyDraft(d, localSent)), [visible, localSent]);
  const sentCount = visible.filter((d) => alreadySent(d, localSent)).length;
  const blocked = visible.length - ready.length - sentCount;
  const chosen = ready.filter((d) => selected.includes(d.id));
  const preview = visible.find((d) => d.id === previewId) || chosen[0] || ready[0] || null;

  const toggle = (id) => {
    setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(0, 25)));
  };

  const downloadMacFolder = () => {
    try {
      if (!chosen.length) throw new Error("Select at least one ready email.");
      const files = draftsToMacFolder(chosen.slice(0, 50));
      const bytes = zipStore(files);
      downloadBlob("cadence-outreach-mac.zip", new Blob([bytes], { type: "application/zip" }));
      setNotice("Mac folder downloaded. Unzip it, then double-click open-in-mail.command or run it in Terminal. Nothing has been sent.");
    } catch (e) {
      setError(e.message || "Could not prepare the Mac folder.");
    }
  };

  const sendGmail = async () => {
    if (!gmail?.connected) {
      setError("Connect Gmail first.");
      onConnectMailbox?.();
      return;
    }
    if (!chosen.length) {
      setError("Select at least one ready email.");
      return;
    }
    const from = gmail.email || "your Gmail";
    if (!window.confirm(
      `Send ${chosen.length} personalised email${chosen.length === 1 ? "" : "s"} from ${from}?\n\nThis sends the saved Cadence wording immediately from Gmail. Check recipients and preview first.`,
    )) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await base44.functions.invoke("manageEmailMailbox", {
        action: "send_gmail",
        confirm_send: true,
        campaign_id: campaignId || undefined,
        draft_ids: chosen.slice(0, 25).map((d) => d.id),
      });
      const data = response.data || response;
      if (data.needs_connect) throw new Error(data.error || "Reconnect Gmail.");
      if (!data.ok && !data.sent) throw new Error(data.error || "Gmail send failed.");
      const sentIds = (data.results || []).filter((r) => r.ok).map((r) => r.id).filter(Boolean);
      if (sentIds.length) {
        const next = [...localSent, ...sentIds];
        setLocalSent(next);
        writeLocalSent(brand, next);
        setSelected((ids) => ids.filter((id) => !sentIds.includes(id)));
        setDrafts((rows) => rows.map((d) => (sentIds.includes(d.id) ? { ...d, sent_at: new Date().toISOString() } : d)));
      }
      const failNotes = (data.results || []).filter((r) => !r.ok).map((r) => `${r.to || r.id}: ${r.error}`).join(" ");
      setNotice(`${data.message || `${data.sent} sent.`}${failNotes ? ` ${failNotes}` : ""}`);
      if (data.failed) setError(`${data.failed} email${data.failed === 1 ? "" : "s"} did not send.`);
    } catch (e) {
      setError(e.message || "Gmail send failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Send terminal</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">Send personalised emails from {brandLabel || brand}</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Select the people you want to email, preview each personalised draft, then send from your Gmail — or download a Mac folder and run one command.
          </p>
        </div>
        <button type="button" className={secondary} onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Reload drafts
        </button>
      </div>

      <ol className="grid gap-2 sm:grid-cols-4 text-xs text-slate-600">
        <li className="rounded-xl bg-slate-50 px-3 py-2"><strong className="text-slate-900">1. People</strong><br />Campaign contacts or a spreadsheet</li>
        <li className="rounded-xl bg-slate-50 px-3 py-2"><strong className="text-slate-900">2. Drafts</strong><br />Personalised from the template</li>
        <li className="rounded-xl bg-slate-50 px-3 py-2"><strong className="text-slate-900">3. Preview</strong><br />Check name, company, wording</li>
        <li className="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-900"><strong>4. Send</strong><br />Gmail now, or Mac folder</li>
      </ol>

      {!gmail?.connected && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Gmail is not connected on this login. Connect it under Mailboxes, or use the Mac folder instead.
          <button type="button" className="ml-2 font-semibold underline" onClick={onConnectMailbox}>Connect Gmail</button>
        </div>
      )}
      {gmail?.connected && (
        <p className="text-sm text-slate-600">Sending as <strong>{gmail.email}</strong>. Up to 25 selected emails per Gmail send. Cadence sends the saved draft, including signature.</p>
      )}

      {campaignId && campaignDrafts.length > 0 && (
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          Show every draft in this workspace, not only this campaign
        </label>
      )}

      {!!error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {!!notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {sentCount > 0 && (
        <p className="text-xs text-slate-600">{sentCount} already sent from this login. They stay out of the next send.</p>
      )}
      {blocked > 0 && (
        <p className="text-xs text-amber-800">{blocked} draft{blocked === 1 ? "" : "s"} need a recipient, wording, or identity check before they can be sent.</p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr),minmax(0,1fr)]">
        <div className="rounded-xl border border-slate-200 min-h-[280px]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={ready.length > 0 && ready.slice(0, 25).every((d) => selected.includes(d.id))}
                onChange={(e) => setSelected(e.target.checked ? ready.slice(0, 25).map((d) => d.id) : [])}
              />
              Select ready ({Math.min(ready.length, 25)} of {ready.length})
            </label>
            {!visible.length && !loading && (
              <button type="button" className="text-xs font-semibold text-emerald-700 underline" onClick={onOpenCampaigns}>
                Build drafts from a campaign
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-auto">
            {loading ? <p className="p-4 text-sm text-slate-500">Loading drafts…</p> : visible.map((d) => (
              <div key={d.id} className={`flex items-start gap-2 border-b border-slate-100 px-3 py-2 ${previewId === d.id ? "bg-emerald-50/60" : ""}`}>
                <input type="checkbox" className="mt-1" checked={selected.includes(d.id)} disabled={!readyDraft(d, localSent)} onChange={() => toggle(d.id)} />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setPreviewId(d.id)}>
                  <p className="truncate text-sm font-medium text-slate-900">{d.subject || "(No subject)"}</p>
                  <p className="truncate text-xs text-slate-500">{d.recipient_to || "No recipient"}</p>
                  {alreadySent(d, localSent) && <p className="text-[11px] text-emerald-800">Sent</p>}
                  {!alreadySent(d, localSent) && !readyDraft(d, localSent) && <p className="text-[11px] text-amber-800">Not ready to send</p>}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 space-y-2 min-h-[280px]">
          {preview ? (
            <>
              <p className="text-xs text-slate-500">Preview</p>
              <p className="text-sm font-semibold text-slate-900">{preview.subject}</p>
              <p className="text-xs text-slate-600">To: {preview.recipient_to}</p>
              {!!preview.recipient_cc && <p className="text-xs text-slate-600">Cc: {preview.recipient_cc}</p>}
              {!!preview.recipient_bcc && <p className="text-xs text-slate-600">Bcc: {preview.recipient_bcc}</p>}
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700">{draftText(preview)}</pre>
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a draft to preview the personalised email.</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={busy || !chosen.length} onClick={sendGmail}>
          <Send className="h-4 w-4" /> Send {chosen.length || ""} from Gmail
        </button>
        <button type="button" className={secondary} disabled={!chosen.length} onClick={downloadMacFolder}>
          <Download className="h-4 w-4" /> Download Mac folder
        </button>
        <button type="button" className={secondary} disabled={!gmail?.connected} onClick={onConnectMailbox}>
          <Mail className="h-4 w-4" /> Mailboxes
        </button>
      </div>
      <p className="flex items-start gap-2 text-xs text-slate-500">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none" />
        Gmail send happens only after you confirm. The Mac folder creates unsent Apple Mail drafts; you send those from Mail.
      </p>
    </section>
  );
}
