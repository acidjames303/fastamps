import React, { useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Loader2, PhoneOff, CircleSlash, AlertTriangle } from "lucide-react";
import PushProgress from "@/components/PushProgress";
import ProdataConnectionStatus from "@/components/prospecting/ProdataConnectionStatus";
import { screeningState } from "@/lib/screeningStatus";

const CHUNK = 100;

const FILTER_FOR = {
  safe: "screened_safe",
  listed: "screened_listed",
  unchecked: "screened_unchecked",
  expired: "screened_unchecked",
};

function Chip({ icon: Icon, label, tone, active, onClick, title }) {
  const tones = {
    emerald: active
      ? "border-emerald-700 bg-emerald-700 text-white ring-2 ring-emerald-300"
      : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
    rose: active
      ? "border-rose-700 bg-rose-700 text-white ring-2 ring-rose-300"
      : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
    amber: active
      ? "border-amber-700 bg-amber-700 text-white ring-2 ring-amber-300"
      : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
    slate: active
      ? "border-slate-700 bg-slate-700 text-white ring-2 ring-slate-300"
      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${tones[tone]}`}
    >
      <Icon className="w-3 h-3" /> {label}
    </button>
  );
}

// Optional TPS / CTPS screening for a prospecting list. The BDM decides whether
// to run it; results are stored on each prospect so they can be filtered and
// only the safe accounts selected for pushing.
export default function TpsScreeningPanel({
  listId,
  prospects = [],
  selectedIds = [],
  onScreened,
  activeFilter = "all",
  onFilterChange,
}) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [connection, setConnection] = useState(null);
  const [statusKey, setStatusKey] = useState(0);

  const counts = useMemo(() => {
    const states = prospects.map((p) => screeningState(p));
    return {
      safe: states.filter((s) => s === "safe").length,
      listed: states.filter((s) => s === "listed").length,
      expired: states.filter((s) => s === "expired" || s === "changed").length,
      unchecked: states.filter((s) => s === "unchecked" || s === "unavailable").length,
    };
  }, [prospects]);

  const disconnected = connection && connection.connected === false;

  const toggleFilter = (kind) => {
    if (!onFilterChange) return;
    const next = FILTER_FOR[kind];
    onFilterChange(activeFilter === next ? "all" : next);
  };

  const run = async (ids) => {
    if (!ids.length || running) return;
    setRunning(true);
    setError("");
    setNote("");
    setProgress({ done: 0, total: ids.length });
    const totals = { safe: 0, listed: 0, unavailable: 0, suppressed: 0 };
    try {
      for (let i = 0; i < ids.length; i += CHUNK) {
        const chunk = ids.slice(i, i + CHUNK);
        const res = await base44.functions.invoke("screenProspectsTps", { list_id: listId, prospect_ids: chunk });
        const data = res?.data || res;
        if (data?.error) throw new Error(data.error);
        totals.safe += data?.safe || 0;
        totals.listed += data?.listed || 0;
        totals.unavailable += data?.unavailable || 0;
        totals.suppressed += data?.suppressed || 0;
        setProgress({ done: Math.min(i + CHUNK, ids.length), total: ids.length });
      }
      setNote(
        `Checked ${ids.length} account${ids.length === 1 ? "" : "s"} — ${totals.safe} all-clear, ${totals.listed} have TPS/CTPS numbers, ${totals.unavailable} could not be verified.` +
          (totals.suppressed ? ` ${totals.suppressed} number${totals.suppressed === 1 ? " was" : "s were"} on our do-not-call list.` : ""),
      );
      setStatusKey((k) => k + 1);
      await onScreened?.();
    } catch (e) {
      setError(e?.response?.data?.error || e.message || "Could not run the TPS/CTPS check.");
    } finally {
      setRunning(false);
      setProgress(null);
    }
  };

  if (!listId || prospects.length === 0) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-slate-600" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900">TPS &amp; CTPS screening</p>
            <p className="text-xs text-slate-500 mt-0.5 max-w-lg">
              Each number is checked on its own. A company can show “has TPS/CTPS numbers” (often the switchboard)
              while a contact’s mobile is still safe to call — only red / Do not call numbers are blocked.
              Click a count below to filter the list.
            </p>
            <div className="mt-2">
              <ProdataConnectionStatus refreshKey={statusKey} onStatus={setConnection} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => run(selectedIds)}
            disabled={running || selectedIds.length === 0 || disconnected}
          >
            Check selected ({selectedIds.length})
          </Button>
          <Button
            size="sm"
            className="rounded-full bg-slate-900 hover:bg-slate-800"
            onClick={() => run(prospects.map((p) => p.id))}
            disabled={running || disconnected}
          >
            {running ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />}
            {running ? "Checking…" : `Check all ${prospects.length}`}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip
          icon={ShieldCheck}
          tone="emerald"
          label={`${counts.safe} safe to call`}
          active={activeFilter === "screened_safe"}
          onClick={() => toggleFilter("safe")}
          title="Show companies where every checked number is clear"
        />
        <Chip
          icon={PhoneOff}
          tone="rose"
          label={`${counts.listed} on TPS/CTPS`}
          active={activeFilter === "screened_listed"}
          onClick={() => toggleFilter("listed")}
          title="Show companies that have at least one number on TPS/CTPS — check people cards for who is actually do-not-call"
        />
        {counts.expired > 0 && (
          <Chip
            icon={AlertTriangle}
            tone="amber"
            label={`${counts.expired} check expired or out of date`}
            active={activeFilter === "screened_unchecked"}
            onClick={() => toggleFilter("expired")}
            title="Show companies that need re-screening"
          />
        )}
        <Chip
          icon={CircleSlash}
          tone="slate"
          label={`${counts.unchecked} not checked`}
          active={activeFilter === "screened_unchecked" && counts.expired === 0}
          onClick={() => toggleFilter("unchecked")}
          title="Show companies not yet TPS/CTPS checked"
        />
      </div>

      {running && progress && (
        <PushProgress label="Checking numbers with 121 Prodata…" done={progress.done} total={progress.total} />
      )}
      {note && <p className="text-xs text-emerald-700">{note}</p>}
      {note && <p className="text-xs text-slate-500">Any number that could not be verified is not counted as safe to call.</p>}
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
