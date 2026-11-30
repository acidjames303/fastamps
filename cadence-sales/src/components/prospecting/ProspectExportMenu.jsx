import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Download, Loader2, MoreHorizontal } from "lucide-react";
import { downloadProspectPhoneAuditCsv } from "@/lib/prospectPhoneAuditExport";
import { downloadTpsCsv, downloadTpsExcel } from "@/lib/tpsExport";

async function loadResearchByProspect(listId, seed = {}) {
  const map = { ...seed };
  if (!listId) return map;
  try {
    const records = await base44.entities.AccountResearch.filter(
      { prospect_list_id: listId },
      "-researched_at",
      500,
    );
    // Newest first from the filter; keep first write per prospect_id.
    for (const record of records || []) {
      if (record?.prospect_id && !map[record.prospect_id]) {
        map[record.prospect_id] = record;
      }
    }
  } catch {
    // Export still proceeds with whatever research we already have in memory.
  }
  return map;
}

/**
 * Collapses Export all / phone audit / TPS packs into one Export options menu
 * so the Prospecting toolbar stays light (Enrich stays primary).
 */
export default function ProspectExportMenu({
  listId,
  prospects = [],
  selectedIds = [],
  safeCount = 0,
  listedCount = 0,
  researchByProspect = {},
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scope = selectedIds.length
    ? prospects.filter((p) => selectedIds.includes(p.id))
    : prospects;
  const stamp = () => new Date().toISOString().slice(0, 10);
  const disabled = !prospects.length && !listId;

  const exportAllCsv = async () => {
    if (!listId) {
      setError("Open a prospect list first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data } = await base44.functions.invoke("exportCampaignData", { list_id: listId });
      if (data?.error) throw new Error(data.error);
      const url = URL.createObjectURL(new Blob([data.csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = data.filename || `cadence-export-${stamp()}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.response?.data?.error || e.message || "Export failed");
    } finally {
      setBusy(false);
    }
  };

  const exportTps = async (mode, asExcel) => {
    setBusy(true);
    setError("");
    try {
      const research = await loadResearchByProspect(listId, researchByProspect);
      if (asExcel) {
        downloadTpsExcel(
          scope,
          mode,
          mode === "safe"
            ? `cadence-safe-to-call-${stamp()}.xlsx`
            : `cadence-do-not-call-tps-${stamp()}.xlsx`,
          research,
        );
      } else {
        downloadTpsCsv(scope, mode, `cadence-tps-full-${stamp()}.csv`, research);
      }
    } catch (e) {
      setError(e.message || "Export failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className="rounded-full border-slate-300"
            disabled={disabled || busy}
          >
            {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <MoreHorizontal className="w-4 h-4 mr-2" />}
            Export options
            <ChevronDown className="w-4 h-4 ml-1 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80">
          <DropdownMenuLabel className="text-xs text-slate-500 font-normal leading-snug">
            <span className="font-semibold text-slate-700">Listed</span> = number on UK TPS/CTPS register.
            {" "}
            <span className="font-semibold text-slate-700">Do not call</span> = do not dial that number
            (listed means do not call). Safe to call Excel includes research notes.
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-slate-400">Exports</DropdownMenuLabel>
          <DropdownMenuItem
            disabled={!listId || busy}
            onSelect={(e) => { e.preventDefault(); exportAllCsv(); }}
          >
            <Download className="w-4 h-4 mr-2" /> Export all CSV
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!prospects.length || busy}
            onSelect={() => downloadProspectPhoneAuditCsv(scope, `cadence-phone-audit-${stamp()}.csv`)}
          >
            <Download className="w-4 h-4 mr-2" /> Phone audit CSV
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-slate-400">TPS / CTPS packs</DropdownMenuLabel>
          <DropdownMenuItem
            disabled={!safeCount || busy}
            className="text-emerald-800 focus:text-emerald-900"
            onSelect={(e) => { e.preventDefault(); exportTps("safe", true); }}
          >
            <Download className="w-4 h-4 mr-2" /> Safe to call + research (Excel)
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!listedCount || busy}
            className="text-rose-800 focus:text-rose-900"
            onSelect={(e) => { e.preventDefault(); exportTps("listed", true); }}
          >
            <Download className="w-4 h-4 mr-2" /> Do not call — TPS/CTPS
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={(!safeCount && !listedCount) || busy}
            onSelect={(e) => { e.preventDefault(); exportTps("all", false); }}
          >
            <Download className="w-4 h-4 mr-2" /> Full TPS status CSV
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error ? <p role="alert" className="text-xs text-destructive max-w-sm">{error}</p> : null}
    </div>
  );
}
