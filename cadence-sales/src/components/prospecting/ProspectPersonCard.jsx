import React from "react";
import { BadgeCheck, Mail, Phone, PhoneOff, Smartphone } from "lucide-react";
import { isUkMobileNumber } from "@/lib/enrichmentRun";
import LushaBadge, { isLushaSource } from "@/components/phones/LushaBadge";
import { contactHasListedNumber, isNumberListed } from "@/lib/contactScreening";

function NumberLine({
  href,
  icon: Icon,
  label,
  value,
  listed = false,
  lusha = false,
  importBadge = false,
  tone = "emerald",
}) {
  if (!value) return null;
  const color = listed
    ? "text-rose-700"
    : lusha
      ? "text-purple-700"
      : tone === "slate"
        ? "text-slate-700"
        : "text-emerald-700";
  return (
    <a
      href={href}
      className={`flex items-center gap-1.5 text-sm font-medium hover:underline ${color}`}
    >
      <Icon className={`w-3.5 h-3.5 flex-none ${listed ? "text-rose-700" : lusha ? "text-purple-700" : tone === "slate" ? "text-slate-500" : ""}`} />
      <span className={listed ? "font-semibold" : ""}>{label} · {value}</span>
      {listed ? (
        <span className="inline-flex items-center gap-0.5 rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
          <PhoneOff className="h-3 w-3" /> Do not call
        </span>
      ) : lusha ? (
        <LushaBadge />
      ) : importBadge ? (
        <span className="text-[10px] font-medium text-slate-500">Import</span>
      ) : null}
    </a>
  );
}

// One named person from enrichment — everything visible, no collapse.
// TPS/CTPS-listed mobiles render red with a Do not call tag beside the person.
export default function ProspectPersonCard({ contact, prospect = null }) {
  const name = contact?.name || "Unknown person";
  const title = contact?.title || "";
  const mobile = [contact?.mobile, contact?.phone].find((n) => isUkMobileNumber(n)) || "";
  const lushaMobile = contact?.lusha_mobile && isUkMobileNumber(contact.lusha_mobile)
    && contact.lusha_mobile.replace(/\D/g, "") !== String(mobile).replace(/\D/g, "")
    ? contact.lusha_mobile
    : "";
  const direct = contact?.direct_dial
    || ([contact?.phone, contact?.mobile].find((n) => n && !isUkMobileNumber(n)) || "");
  const email = contact?.email || "";
  const primaryIsLusha = isLushaSource(contact?.phone_source);
  const blocked = contactHasListedNumber(prospect, contact);
  const mobileListed = isNumberListed(prospect, mobile);
  const lushaListed = isNumberListed(prospect, lushaMobile);
  const directListed = isNumberListed(prospect, direct);

  return (
    <div className={`rounded-xl border px-3 py-2.5 space-y-1.5 ${
      blocked ? "border-rose-200 bg-rose-50/70" : "border-slate-200 bg-slate-100"
    }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900 leading-snug">{name}</p>
          {title ? <p className="text-xs text-slate-600 mt-0.5">{title}</p> : null}
        </div>
        {blocked ? (
          <span
            title="This person's mobile or direct dial is on the UK TPS/CTPS register. Do not dial their red number. Other people at the company may still be safe to call."
            className="inline-flex cursor-help items-center gap-1 rounded-full border border-rose-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-700"
          >
            <PhoneOff className="h-3 w-3" /> Do not call — TPS/CTPS
          </span>
        ) : null}
      </div>

      <div className="space-y-1">
        {mobile ? (
          <NumberLine
            href={`tel:${mobile.replace(/\s+/g, "")}`}
            icon={Smartphone}
            label="Mobile"
            value={mobile}
            listed={mobileListed}
            lusha={primaryIsLusha && !mobileListed}
            importBadge={!primaryIsLusha && contact?.phone_source === "import"}
          />
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-amber-700">
            <Smartphone className="w-3.5 h-3.5 flex-none" />
            No mobile yet
          </p>
        )}

        {lushaMobile ? (
          <NumberLine
            href={`tel:${lushaMobile.replace(/\s+/g, "")}`}
            icon={Smartphone}
            label="Lusha"
            value={lushaMobile}
            listed={lushaListed}
            lusha={!lushaListed}
          />
        ) : null}

        {direct ? (
          <NumberLine
            href={`tel:${direct.replace(/\s+/g, "")}`}
            icon={Phone}
            label="Direct"
            value={direct}
            listed={directListed}
            tone="slate"
          />
        ) : null}

        {email ? (
          <a
            href={`mailto:${email}?subject=Following up from our call`}
            className="flex items-start gap-1.5 text-xs text-blue-700 hover:underline break-all"
          >
            <Mail className="w-3.5 h-3.5 flex-none mt-0.5" />
            <span>
              {email}
              {contact.email_status === "verified" && (
                <BadgeCheck className="w-3.5 h-3.5 inline ml-1 text-emerald-600 align-text-bottom" />
              )}
              {contact.email_status === "inferred" && (
                <span className="ml-1 text-amber-700 no-underline">· inferred, unverified</span>
              )}
            </span>
          </a>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Mail className="w-3.5 h-3.5 flex-none" />
            No email yet
          </p>
        )}
      </div>
    </div>
  );
}
