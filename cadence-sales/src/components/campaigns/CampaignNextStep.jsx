import React from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, ClipboardList, Phone, Split, Target, Upload, Users } from "lucide-react";
import { campaignNextAction } from "@/lib/campaignNextAction";

const ICONS = {
  add_companies: Upload,
  find_contacts: Target,
  split_team: Split,
  activate: Users,
  oversee_callers: ClipboardList,
  start_calling: Phone,
  waiting_companies: Target,
  waiting_contacts: Users,
};

// One recommended next step for a campaign card — secondary actions stay available nearby.
export default function CampaignNextStep({
  campaign,
  companies = 0,
  contacts = 0,
  canProspect = false,
  isManager = false,
  callerCount = 0,
  assignedCallerCount = 0,
  onActivate,
  onSplit,
  activating = false,
}) {
  const navigate = useNavigate();
  const next = campaignNextAction({
    companies,
    contacts,
    status: campaign?.status,
    canProspect,
    isManager,
    campaignId: campaign?.id || "",
    callerCount,
    assignedCallerCount,
  });
  const Icon = ICONS[next.id] || ArrowRight;

  const runPrimary = () => {
    if (next.action === "activate") onActivate?.(campaign);
    else if (next.action === "split") onSplit?.(campaign);
    else if (next.href) navigate(next.href);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
      <div className="min-w-0 flex items-start gap-3">
        <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-white text-emerald-700 border border-emerald-100">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">Recommended next</p>
          <p className="text-sm font-semibold text-slate-900">{next.label}</p>
          <p className="text-xs text-slate-600">{next.detail}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {(next.action || next.href) && next.label && (
          <Button
            size="sm"
            disabled={activating && next.action === "activate"}
            onClick={runPrimary}
            className="rounded-full bg-emerald-600 hover:bg-emerald-500"
          >
            {activating && next.action === "activate" ? "Activating…" : next.label}
            {next.href && <ArrowRight className="ml-1 h-3.5 w-3.5" />}
          </Button>
        )}
        {next.secondaryHref && next.secondaryLabel && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(next.secondaryHref)}
            className="rounded-full border-emerald-300 bg-white"
          >
            {next.secondaryLabel}
          </Button>
        )}
        {next.secondaryAction === "activate" && !next.secondaryHref && (
          <Button
            size="sm"
            variant="outline"
            disabled={activating}
            onClick={() => onActivate?.(campaign)}
            className="rounded-full border-emerald-300 bg-white"
          >
            {activating ? "Activating…" : (next.secondaryLabel || "Activate")}
          </Button>
        )}
      </div>
    </div>
  );
}
