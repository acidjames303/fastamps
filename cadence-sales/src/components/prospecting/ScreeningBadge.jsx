import React from "react";
import { ShieldCheck, PhoneOff, AlertTriangle } from "lucide-react";
import { screeningState } from "@/lib/screeningStatus";
import { listedNumbersHoverText } from "@/lib/prospectHeldNumbers";

// Company-level TPS/CTPS summary. Hover explains which numbers are listed.
// "Has TPS/CTPS numbers" ≠ every contact is blocked — only red numbers are.
export default function ScreeningBadge({ prospect, className = "" }) {
  const state = screeningState(prospect);
  const until = prospect?.tps_ctps_valid_until
    ? new Date(prospect.tps_ctps_valid_until).toLocaleDateString("en-GB")
    : "";

  if (state === "safe") {
    return (
      <span
        title={[
          "All checked numbers at this company are clear on UK TPS/CTPS.",
          "Safe to call the numbers shown for people at this account.",
          until ? `Valid until ${until}` : "",
        ].filter(Boolean).join("\n")}
        className={`inline-flex cursor-help items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ${className}`}
      >
        <ShieldCheck className="w-3 h-3" /> All numbers clear
      </span>
    );
  }

  if (state === "listed") {
    return (
      <span
        title={listedNumbersHoverText(prospect)}
        className={`inline-flex cursor-help items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700 ${className}`}
      >
        <PhoneOff className="w-3 h-3" /> Has TPS/CTPS numbers
      </span>
    );
  }

  if (state === "expired") {
    return (
      <span
        title={[
          "The previous TPS/CTPS check has expired — re-screen before calling.",
          until ? `Last valid until ${until}` : "",
        ].filter(Boolean).join("\n")}
        className={`inline-flex cursor-help items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ${className}`}
      >
        <AlertTriangle className="w-3 h-3" /> Check expired — re-screen
      </span>
    );
  }

  if (state === "changed") {
    return (
      <span
        title="A number on this company changed after the last TPS/CTPS check — re-screen before calling."
        className={`inline-flex cursor-help items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ${className}`}
      >
        <AlertTriangle className="w-3 h-3" /> Numbers changed — re-screen
      </span>
    );
  }

  if (state === "unavailable") {
    return (
      <span
        title="121 Prodata did not return a usable TPS/CTPS result for these numbers."
        className={`inline-flex cursor-help items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ${className}`}
      >
        <AlertTriangle className="w-3 h-3" /> Check unavailable
      </span>
    );
  }

  return (
    <span
      title="This company has not been TPS/CTPS screened yet."
      className={`inline-flex cursor-help items-center gap-1 text-[10px] text-slate-400 ${className}`}
    >
      TPS/CTPS not checked
    </span>
  );
}
