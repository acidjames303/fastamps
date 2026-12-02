import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import {
  ArrowRight, Loader2, Phone, Pencil, UserRound,
} from "lucide-react";
import { LIVE_STATUS_LABEL, LIVE_STATUS_TONE } from "@/lib/roleLabels";
import ContactDetailModal from "@/components/contacts/ContactDetailModal";

/**
 * BDM oversight strip for one campaign: live caller status, caller filter,
 * and previously called accounts with editable contacts — without opening Dialer.
 */
export default function CampaignCallerOversight({
  campaignId,
  accounts = [],
  callers = [],
  callerFilter = "",
  onCallerFilterChange,
  onChanged,
  isManager = false,
}) {
  const [workload, setWorkload] = useState(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [editContact, setEditContact] = useState(null);

  const loadLive = useCallback(async () => {
    if (!isManager || !campaignId) return;
    setLoadingLive(true);
    try {
      const res = await base44.functions.invoke("getTeamWorkload", { campaign_id: campaignId });
      setWorkload(res.data || res);
    } catch {
      /* keep last snapshot */
    } finally {
      setLoadingLive(false);
    }
  }, [campaignId, isManager]);

  useEffect(() => {
    loadLive();
    if (!isManager) return undefined;
    const id = setInterval(loadLive, 15000);
    return () => clearInterval(id);
  }, [loadLive, isManager]);

  const liveByUser = useMemo(() => {
    const map = new Map();
    for (const row of workload?.callers || workload?.team || []) {
      if (row?.user_id) map.set(row.user_id, row);
    }
    return map;
  }, [workload]);

  // Prefer assignees from accounts API; fall back to live team on this campaign.
  const callerChips = useMemo(() => {
    if (callers.length) return callers;
    const ids = new Set();
    const list = [];
    for (const row of workload?.callers || []) {
      if (!row?.user_id || ids.has(row.user_id)) continue;
      if ((row.assigned_campaign_ids || []).includes(campaignId) || row.accounts_assigned > 0) {
        ids.add(row.user_id);
        list.push({
          user_id: row.user_id,
          name: row.name,
          accounts: row.accounts_assigned || row.remaining || 0,
          called: row.completed || 0,
          in_progress: row.live_status === "in_call" ? 1 : 0,
        });
      }
    }
    return list;
  }, [callers, workload, campaignId]);

  const previouslyCalled = useMemo(
    () => (accounts || [])
      .filter((a) => (a.calls || 0) > 0 || a.last_contact_at)
      .slice(0, 40),
    [accounts],
  );

  if (!isManager) return null;

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-white to-sky-50/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-700">
              Callers on this campaign
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Live status from Dialer heartbeat — who is calling which account right now.
            </p>
          </div>
          <Button variant="ghost" size="sm" className="rounded-full" onClick={loadLive} disabled={loadingLive}>
            {loadingLive ? <Loader2 className="w-4 h-4 animate-spin" /> : "Refresh"}
          </Button>
        </div>

        {callerChips.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">
            No callers assigned yet. Split or Push this campaign from Campaigns first.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {callerChips.map((caller) => {
              const live = liveByUser.get(caller.user_id);
              const status = live?.live_status || "offline";
              const detail = live?.activity_detail || "";
              const active = callerFilter === caller.user_id;
              return (
                <button
                  key={caller.user_id}
                  type="button"
                  onClick={() => onCallerFilterChange?.(active ? "" : caller.user_id)}
                  className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
                    active
                      ? "border-sky-400 bg-sky-50 ring-1 ring-sky-200"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{caller.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${LIVE_STATUS_TONE[status] || LIVE_STATUS_TONE.offline}`}>
                      {LIVE_STATUS_LABEL[status] || status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {status === "in_call" && detail
                      ? <>Currently calling <span className="font-medium text-slate-900">{detail}</span></>
                      : status === "logging" && detail
                        ? <>Logging · {detail}</>
                        : `${caller.accounts || 0} accounts · ${caller.called || 0} called`}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <Link
                      to={`/team/${caller.user_id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center text-sky-700 hover:text-sky-900 font-medium"
                    >
                      Open caller book <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                    </Link>
                    {active && <span className="text-sky-700">Filtered to this caller</span>}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {callerFilter && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => onCallerFilterChange?.("")}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Clear caller filter
            </button>
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">Previously called</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Review outcomes and fill missing data — click a person to edit.
            </p>
          </div>
          <span className="text-xs text-slate-400">{previouslyCalled.length} account{previouslyCalled.length === 1 ? "" : "s"}</span>
        </div>

        {previouslyCalled.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">No calls logged on this campaign yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {previouslyCalled.map((account) => (
              <div key={account.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{account.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {account.assigned_user_name ? (
                        <><UserRound className="w-3 h-3 inline mr-1" />{account.assigned_user_name} · </>
                      ) : null}
                      {account.calls || 0} call{(account.calls || 0) === 1 ? "" : "s"}
                      {account.conversations ? ` · ${account.conversations} conversation${account.conversations === 1 ? "" : "s"}` : ""}
                      {account.last_contact_at
                        ? ` · last ${new Date(account.last_contact_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`
                        : ""}
                    </p>
                  </div>
                  {account.assignment_status === "in_progress" && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      In progress
                    </span>
                  )}
                </div>

                {(account.contacts || []).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {account.contacts.map((person) => (
                      <button
                        key={person.id || person.name}
                        type="button"
                        onClick={() => setEditContact({
                          id: person.id,
                          full_name: person.name || "",
                          job_title: person.title || "",
                          phone: person.phone || "",
                          email: person.email || "",
                          notes: "",
                          company: account.name,
                        })}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
                        title="Edit contact details"
                      >
                        <Pencil className="w-3 h-3 text-slate-400" />
                        <span className="font-medium">{person.name || "Unknown"}</span>
                        {person.phone ? (
                          <span className="text-slate-400 inline-flex items-center gap-0.5">
                            <Phone className="w-3 h-3" />{person.phone}
                          </span>
                        ) : (
                          <span className="text-amber-600">No phone</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {(account.notes || []).slice(0, 2).map((note) => (
                  <p key={note.id} className="mt-2 text-xs text-slate-500 border-l-2 border-slate-200 pl-2">
                    {note.caller ? <span className="font-medium text-slate-700">{note.caller}: </span> : null}
                    {note.text}
                  </p>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <ContactDetailModal
        key={editContact?.id || "none"}
        contact={editContact}
        open={!!editContact}
        onOpenChange={(open) => { if (!open) setEditContact(null); }}
        onSaved={() => {
          setEditContact(null);
          onChanged?.();
        }}
      />
    </div>
  );
}
