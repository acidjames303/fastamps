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

/**
 * Collapses Export all / phone audit / TPS packs into one More options menu
 * so the Prospecting toolbar stays light (Enrich stays primary).
 */
export default function ProspectExportMenu({
  listId,
  prospects = [],
  selectedIds = [],
  safeCount = 0,
  listedCount = 0,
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
            More options
            <ChevronDown className="w-4 h-4 ml-1 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80">
          <DropdownMenuLabel className="text-xs text-slate-500 font-normal leading-snug">
            <span className="font-semibold text-slate-700">Listed</span> = number on UK TPS/CTPS register.
            {" "}
            <span className="font-semibold text-slate-700">Do not call</span> = do not dial that number
            (listed means do not call). Company switchboard can be listed while a mobile is still clear.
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
            disabled={!prospects.length}
            onSelect={() => downloadProspectPhoneAuditCsv(scope, `cadence-phone-audit-${stamp()}.csv`)}
          >
            <Download className="w-4 h-4 mr-2" /> Phone audit CSV
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-slate-400">TPS / CTPS packs</DropdownMenuLabel>
          <DropdownMenuItem
            disabled={!safeCount}
            className="text-emerald-800 focus:text-emerald-900"
            onSelect={() => downloadTpsExcel(scope, "safe", `cadence-safe-to-call-${stamp()}.xls`)}
          >
            <Download className="w-4 h-4 mr-2" /> Safe to call (Excel)
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!listedCount}
            className="text-rose-800 focus:text-rose-900"
            onSelect={() => downloadTpsExcel(scope, "listed", `cadence-do-not-call-tps-${stamp()}.xls`)}
          >
            <Download className="w-4 h-4 mr-2" /> Do not call — TPS/CTPS (red)
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!safeCount && !listedCount}
            onSelect={() => downloadTpsCsv(scope, "all", `cadence-tps-full-${stamp()}.csv`)}
          >
            <Download className="w-4 h-4 mr-2" /> Full TPS status CSV
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error ? <p role="alert" className="text-xs text-destructive max-w-sm">{error}</p> : null}
    </div>
  );
}
