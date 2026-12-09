import { createClientFromRequest } from "npm:@base44/sdk";

type Recipient = {
  email?: string;
  first_name?: string;
  full_name?: string;
  name?: string;
};

const PRE_REGISTER_URL = "https://connect.fastamps.com/pre-register";

function greetingName(recipient: Recipient) {
  const first = String(recipient.first_name || "").trim();
  if (first) return first;
  const full = String(recipient.full_name || recipient.name || "").trim();
  if (full) return full.split(/\s+/)[0];
  return "there";
}

function renderWelcomeHtml(firstName: string) {
  const safe = firstName.replace(/[<>&]/g, (ch) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
  }[ch] || ch));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Register your interest in FastAmps Connect</title>
</head>
<body style="padding:0;margin:0;width:100%;background-color:#061b2e;color:#f7faff;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background-color:#061b2e;">
<tr><td align="center" style="padding:40px 18px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="width:560px;max-width:100%;border-collapse:separate;border-spacing:0;border:1px solid #294762;border-radius:20px;background-color:#0b2238;overflow:hidden;">
<tr><td align="center" style="padding:40px 36px 30px;background-color:#071d31;border-bottom:1px solid #25425d;">
  <p style="margin:0;font-size:11px;letter-spacing:3px;color:#2588ff;font-weight:700;">FASTAMPS CONNECT</p>
</td></tr>
<tr><td style="padding:38px 42px 40px;">
  <h1 style="margin:0 0 12px;font-size:26px;line-height:32px;color:#ffffff;">REGISTER YOUR INTEREST</h1>
  <p style="margin:0 0 18px;color:#d0dfee;font-size:15px;line-height:25px;">Hi ${safe},</p>
  <p style="margin:0 0 18px;color:#d0dfee;font-size:15px;line-height:25px;">FastAmps Connect is inviting selected UK installers to register their interest in our installer rewards programme.</p>
  <p style="margin:0 0 18px;color:#d0dfee;font-size:15px;line-height:25px;">Pre-registration takes a few minutes. Tell us about your business and preferred wholesaler branch. We’ll notify you when the programme is available for you.</p>
  <p style="margin:0 0 24px;color:#aabfd5;font-size:13px;line-height:21px;">This email is an invitation to register interest only. It does not activate rewards or approve any installation claim.</p>
  <a href="${PRE_REGISTER_URL}" style="display:inline-block;background:#0878FF;color:#ffffff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:700;">Pre-register for FastAmps Connect</a>
</td></tr>
<tr><td align="center" style="padding:23px 20px 30px;background-color:#071d31;border-top:1px solid #25425d;">
  <a href="${PRE_REGISTER_URL}" style="font-size:12px;color:#5aa3ff;text-decoration:none;">${PRE_REGISTER_URL}</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function renderWelcomeText(firstName: string) {
  return [
    `Hi ${firstName},`,
    "",
    "FastAmps Connect is inviting selected UK installers to register their interest in our installer rewards programme.",
    "",
    "Pre-registration takes a few minutes. Tell us about your business and preferred wholesaler branch. We'll notify you when the programme is available for you.",
    "",
    "This email is an invitation to register interest only. It does not activate rewards or approve any installation claim.",
    "",
    `Pre-register here: ${PRE_REGISTER_URL}`,
    "",
    "FastAmps Connect",
  ].join("\n");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);
  try {
    const user = await base44.auth.me();
    if (!user?.email || user.role !== "admin") {
      return Response.json({ error: "Administrator access required." }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const recipientsRaw = Array.isArray(body.recipients) ? body.recipients : [];
    if (!recipientsRaw.length) {
      return Response.json({ error: "recipients array is required." }, { status: 400 });
    }

    const dryRun = Boolean(body.dry_run);
    const results = [];

    for (const raw of recipientsRaw) {
      const recipient = (raw || {}) as Recipient;
      const email = String(recipient.email || "").trim().toLowerCase();
      const first = greetingName(recipient);
      if (!email || !email.includes("@")) {
        results.push({ email, first_name: first, ok: false, error: "invalid_email" });
        continue;
      }

      if (dryRun) {
        results.push({ email, first_name: first, ok: true, dry_run: true });
        continue;
      }

      try {
        try {
          await base44.asServiceRole.integrations.Core.SendEmail({
            to: email,
            from_name: "FastAmps Connect",
            subject: "Register your interest in FastAmps Connect",
            template_name: "PreRegistrationWelcome",
            variables: { first_name: first },
          });
          results.push({ email, first_name: first, ok: true, mode: "template" });
        } catch (templateError) {
          await base44.asServiceRole.integrations.Core.SendEmail({
            to: email,
            from_name: "FastAmps Connect",
            subject: "Register your interest in FastAmps Connect",
            html: renderWelcomeHtml(first),
          });
          results.push({
            email,
            first_name: first,
            ok: true,
            mode: "html_fallback",
            template_error: String((templateError as Error)?.message || templateError || "").slice(0, 180),
          });
        }
      } catch (sendError) {
        results.push({
          email,
          first_name: first,
          ok: false,
          error: String((sendError as Error)?.message || sendError || "send_failed").slice(0, 240),
        });
      }
    }

    return Response.json({
      success: results.every((row) => row.ok),
      sent: results.filter((row) => row.ok && !row.dry_run).length,
      failed: results.filter((row) => !row.ok).length,
      results,
    });
  } catch (error) {
    console.error("send-preregistration-welcome failed", error);
    return Response.json({ error: "Unable to send pre-registration emails." }, { status: 500 });
  }
});
