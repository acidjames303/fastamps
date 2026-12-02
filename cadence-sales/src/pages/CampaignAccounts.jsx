import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Loader2, RefreshCw, Building2, Users, StickyNote, Phone, UserPlus,
} from "lucide-react";
import EmailGatherBar from "@/components/campaigns/accounts/EmailGatherBar";
import CallerNotesPanel from "@/components/campaigns/CallerNotesPanel";
import CampaignCallerOversight from "@/components/campaigns/CampaignCallerOversight";
import Prospecting from "@/pages/Prospecting";
import AddContactDialog from "@/components/dialer/AddContactDialog";
import { isManagerRole } from "@/lib/roleLabels";

// BDM oversight + campaign accounts in one place: live callers, previously called,
// editable contacts, then the shared prospect table. No Dialer for managers here.
export default function CampaignAccounts() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const isManager = isManagerRole(user?.app_role);
  const callerFilter = searchParams.get("caller") || "";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addForCompany, setAddForCompany] = useState(null);
  const [addCompanyId, setAddCompanyId] = useState("");
  const [showProspectTable, setShowProspectTable] = useState(!isManager);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("getCampaignAccounts", {
        campaign_id: id,
        caller_user_id: callerFilter || undefined,
      });
      setData(res.data || res);
    } catch (e) {
      setError(e?.response?.data?.error || e.message || "Could not load the accounts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id, callerFilter]);

  const setCallerFilter = (userId) => {
    const next = new URLSearchParams(searchParams);
    if (userId) next.set("caller", userId);
    else next.delete("caller");
    setSearchParams(next, { replace: true });
  };

  if (loading && !data) {
    return <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
  }
  if (error && !data) return <p className="text-sm text-rose-600">{error}</p>;

  const accounts = data?.accounts || [];
  const callers = data?.callers || [];
  const totals = data?.totals || { accounts: 0, people: 0, emails: 0, notes: 0, called: 0 };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/campaigns")} className="text-slate-400 hover:text-slate-900 transition" aria-label="Back to campaigns">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-900">
              {isManager ? "Oversee callers" : "Campaign accounts"}
            </h1>
            <p className="text-sm text-slate-500">
              {data?.campaign?.name || "Campaign"}
              {isManager
                ? " · see who is calling, review history, and fill missing data"
                : " · one table for this campaign's list"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="rounded-full" asChild>
            <Link to={`/contacts?campaign=${encodeURIComponent(id)}`}>
              <Users className="w-4 h-4 mr-1.5" /> All contacts
            </Link>
          </Button>
          {isManager && (
            <Button variant="outline" size="sm" className="rounded-full" asChild>
              <Link to="/team"><Users className="w-4 h-4 mr-1.5" /> Team board</Link>
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={load} title="Refresh" disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={Building2} label="Accounts" value={totals.accounts} />
        <Stat icon={Phone} label="Accounts called" value={totals.called} />
        <Stat icon={Users} label="People" value={totals.people} />
        <Stat icon={StickyNote} label="Notes to read" value={totals.notes} />
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      <CampaignCallerOversight
        campaignId={id}
        accounts={accounts}
        callers={callers}
        callerFilter={callerFilter}
        onCallerFilterChange={setCallerFilter}
        onChanged={load}
        isManager={isManager}
      />

      <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-emerald-900">Add a person to a live account</p>
          <p className="text-xs text-emerald-800">
            New contacts join this campaign automatically. If the account is already split to a caller, it lands in their queue.
          </p>
        </div>
        <select
          value={addCompanyId}
          onChange={(e) => setAddCompanyId(e.target.value)}
          className="rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-sm text-slate-700 max-w-[16rem]"
        >
          <option value="">Choose company…</option>
          {(accounts || []).map((account) => (
            <option key={account.id || account.company_id} value={account.id || account.company_id}>
              {account.name || account.company_name}
              {account.assigned_user_name ? ` · ${account.assigned_user_name}` : ""}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          className="rounded-full bg-emerald-600 hover:bg-emerald-500"
          disabled={!addCompanyId}
          onClick={() => {
            const account = (accounts || []).find((row) => (row.id || row.company_id) === addCompanyId);
            setAddForCompany({
              id: addCompanyId,
              name: account?.name || account?.company_name || "Company",
            });
          }}
        >
          <UserPlus className="w-4 h-4 mr-1.5" /> Add contact
        </Button>
      </div>

      <EmailGatherBar accounts={accounts} campaignName={data?.campaign?.name} />
      <CallerNotesPanel accounts={accounts} />

      {isManager ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-4">
          <button
            type="button"
            onClick={() => setShowProspectTable((v) => !v)}
            className="text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            {showProspectTable ? "Hide" : "Show"} full prospect table (enrich / TPS / export)
          </button>
          {showProspectTable && (
            <div className="mt-3">
              <Prospecting embedded campaignId={id} />
            </div>
          )}
        </div>
      ) : (
        <Prospecting embedded campaignId={id} />
      )}

      <AddContactDialog
        open={!!addForCompany}
        company={addForCompany}
        campaignId={id}
        onClose={() => setAddForCompany(null)}
        onAdded={() => {
          setAddForCompany(null);
          load();
        }}
      />
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <Icon className="w-4 h-4 mb-2 text-slate-400" />
      <div className="text-2xl font-semibold text-slate-900">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}
