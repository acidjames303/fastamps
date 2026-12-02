import React from "react";
import { CADENCE_LOGO_URL } from "@/lib/brand";

/**
 * Full-screen branded boot / auth loading — logo first, then Cadence wordmark,
 * then a quiet emerald ring. Replaces the bare slate spinner.
 */
export default function CadenceLoading({ message = "Loading Cadence…" }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-5">
        <div className="relative">
          <img
            src={CADENCE_LOGO_URL}
            alt="Cadence"
            width={72}
            height={72}
            className="h-[72px] w-[72px] rounded-2xl shadow-sm"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -inset-2 rounded-[1.25rem] border-2 border-emerald-500/25 border-t-emerald-600 animate-spin"
          />
        </div>
        <div className="text-center">
          <p className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Cadence<span className="text-emerald-600">.</span>
          </p>
          <p className="mt-1.5 text-sm text-slate-500">{message}</p>
        </div>
      </div>
    </div>
  );
}
