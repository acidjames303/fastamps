import React, { useCallback, useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { BadgeCheck, Check, Loader2, Phone, PhoneOff, Smartphone, Star, X } from "lucide-react";
import LushaBadge, { isLushaSource } from "@/components/phones/LushaBadge";
import { mergeHeldNumbers } from "@/lib/prospectHeldNumbers";

const TYPE_LABEL = {
  mobile: "Mobile",
  direct: "Direct",
  switchboard: "Switchboard",
  geographic: "Landline",
  non_geographic: "Non-geographic",
  premium: "Premium",
  unknown: "Number",
  invalid: "Unusable",
};

const SCREENING_TONE = {
  safe: "bg-emerald-50 text-emerald-700 border-emerald-200",
  listed: "bg-rose-50 text-rose-700 border-rose-200",
  unavailable: "bg-amber-50 text-amber-700 border-amber-200",
  not_applicable: "bg-slate-100 text-slate-500 border-slate-200",
  not_checked: "bg-slate-100 text-slate-500 border-slate-200",
};

const SCREENING_LABEL = {
  safe: "TPS clear",
  listed: "Do not call — TPS/CTPS",
  unavailable: "No verdict",
  not_applicable: "Not UK — not screened",
  not_checked: "Not screened",
};

const SCREENING_TITLE = {
  safe: "This number was checked and is clear on TPS/CTPS — safe to call.",
  listed: "This number is on the UK TPS or CTPS register. Do not dial it.",
  unavailable: "The screening provider could not return a verdict for this number.",
  not_applicable: "Not a UK number — TPS/CTPS screening does not apply.",
  not_checked: "This number has not been TPS/CTPS checked yet.",
};

const PROSPECT_PHONE_TYPE = {
  mobile: "mobile",
  direct: "geographic",
  geographic: "geographic",
  non_geographic: "non_geographic",
  switchboard: "switchboard",
  premium: "premium",
  unknown: "unknown",
};

// Every number Cadence holds for this company account. ContactPhone rows merge
// with switchboard / TPS results so listed numbers always appear in red.
export default function PhoneCandidates({ prospect, onPreferred }) {
  const [apiRows, setApiRows] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!prospect?.id) {
      setApiRows([]);
      return;
    }
    try {
      const found = await base44.entities.ContactPhone.filter({ prospect_id: prospect.id }, "-created_date", 100);
      setApiRows(Array.isArray(found) ? found : found?.items || []);
    } catch (e) {
      setError(e?.message || "Could not load the numbers.");
      setApiRows([]);
    }
  }, [prospect?.id]);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(
    () => mergeHeldNumbers(prospect, apiRows || []),
    [prospect, apiRows],
  );

  const decide = async (row, action) => {
    if (row.synthetic || !row.id || String(row.id).startsWith("prospect:")) return;
    setBusyId(row.id);
    setError("");
    try {
      const at = new Date().toISOString();
      const entry = { at, by_user_id: prospect.created_by_id || "", action };
      const status = action === "prefer" ? "preferred" : action === "confirm" ? "confirmed" : "wrong";
      await base44.entities.ContactPhone.update(row.id, {
        status,
        decided_at: at,
        audit: [...(Array.isArray(row.audit) ? row.audit : []), entry],
      });
      if (action === "prefer") {
        await base44.entities.Prospect.update(prospect.id, {
          phone: row.value,
          phone_type: PROSPECT_PHONE_TYPE[row.phone_type] || "unknown",
          phone_status: "manually_confirmed",
          phone_source: row.source,
          phone_verified_at: at,
        });
        await onPreferred?.(prospect.id);
      }
      await load();
    } catch (e) {
      setError(e?.message || "Could not save that choice.");
    } finally {
      setBusyId("");
    }
  };

  // Show prospect/TPS numbers immediately; spinner only when we have nothing yet.
  if (apiRows === null && rows.length === 0) {
    return (
      <p className="flex items-center gap-1.5 px-1 py-1 text-[11px] text-slate-400">
        <Loader2 className="h-3 w-3 animate-spin" /> Loading company numbers…
      </p>
    );
  }

  if (!rows.length) {
    return (
      <p className="px-1 py-1 text-[11px] text-slate-400">
        No numbers held for this company yet.
      </p>
    );
  }

  return (
    <div className="space-y-1.5 rounded-xl bg-slate-50 p-2">
      {error && <p role="alert" className="text-[11px] text-rose-600">{error}</p>}
      {apiRows === null && (
        <p className="flex items-center gap-1.5 px-1 text-[10px] text-slate-400">
          <Loader2 className="h-3 w-3 animate-spin" /> Checking stored number candidates…
        </p>
      )}
      {rows.map((row) => {
        const listed = row.screening_status === "listed";
        const canDecide = !row.synthetic && row.id && !String(row.id).startsWith("prospect:");
        return (
          <div
            key={row.id}
            title={SCREENING_TITLE[row.screening_status] || SCREENING_TITLE.not_checked}
            className={`flex flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 ${
              listed ? "border border-rose-200 bg-rose-50" : "bg-white"
            }`}
          >
            <a
              href={`tel:${String(row.normalised || row.value).replace(/\s+/g, "")}`}
              className={`inline-flex items-center gap-1 font-mono text-xs font-semibold ${
                row.status === "wrong"
                  ? "text-slate-400 line-through"
                  : listed
                    ? "text-rose-700"
                    : isLushaSource(row.source)
                      ? "text-purple-800 hover:text-purple-950"
                      : "text-slate-800 hover:text-emerald-600"
              }`}
            >
              {row.phone_type === "mobile"
                ? <Smartphone className={`h-3 w-3 ${listed ? "text-rose-700" : isLushaSource(row.source) ? "text-purple-700" : "text-emerald-600"}`} />
                : <Phone className={`h-3 w-3 ${listed ? "text-rose-700" : ""}`} />}
              {row.value}
            </a>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
              {row.role || TYPE_LABEL[row.phone_type] || "Number"}
            </span>
            <span
              title={SCREENING_TITLE[row.screening_status] || SCREENING_TITLE.not_checked}
              className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${SCREENING_TONE[row.screening_status] || SCREENING_TONE.not_checked}`}
            >
              {listed ? <PhoneOff className="h-3 w-3" /> : null}
              {SCREENING_LABEL[row.screening_status] || "Not screened"}
            </span>
            {isLushaSource(row.source) ? <LushaBadge /> : row.source && row.source !== "company" && row.source !== "tps_check" ? (
              <span className="text-[10px] text-slate-400">{row.source}</span>
            ) : null}
            {row.status === "preferred" && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                <Star className="h-3 w-3" /> Preferred
              </span>
            )}
            {row.status === "confirmed" && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                <BadgeCheck className="h-3 w-3" /> Confirmed
              </span>
            )}
            {row.status === "wrong" && <span className="text-[10px] text-rose-600">Marked wrong</span>}
            {canDecide && (
              <span className="ml-auto flex items-center gap-1">
                {busyId === row.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                ) : (
                  <>
                    {row.status !== "preferred" && !listed && (
                      <button
                        type="button"
                        onClick={() => decide(row, "prefer")}
                        className="rounded-full px-2 py-0.5 text-[10px] text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                      >
                        Use this number
                      </button>
                    )}
                    {row.status !== "confirmed" && (
                      <button
                        type="button"
                        onClick={() => decide(row, "confirm")}
                        aria-label="Mark this number confirmed"
                        className="rounded-full p-1 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    )}
                    {row.status !== "wrong" && (
                      <button
                        type="button"
                        onClick={() => decide(row, "wrong")}
                        aria-label="Mark this number wrong"
                        className="rounded-full p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </span>
            )}
          </div>
        );
      })}
      <p className="px-1 text-[10px] text-slate-400">
        Hover a TPS tag for the meaning. Red numbers are on TPS/CTPS — do not dial them. Other numbers at the company may still be safe.
      </p>
    </div>
  );
}
