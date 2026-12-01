import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * Create an in-app installer notification and best-effort email.
 * Native FCM/APNs is prepared via DevicePushRegistration but not sent until
 * store wrappers + provider credentials are configured.
 *
 * Body:
 *  - installer_email (required unless claim_id provided)
 *  - kind, title, body, claim_id?, serial_number?, deep_link?
 *  - send_email?: boolean (default true)
 */
Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);
  try {
    const user = await base44.auth.me();
    if (!user?.email) {
      return Response.json({ error: "Authentication required." }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    let installerEmail = String(body.installer_email || "").trim().toLowerCase();
    let serialNumber = String(body.serial_number || "").trim();
    const claimId = String(body.claim_id || "").trim();
    const kind = String(body.kind || "system").trim();
    let title = String(body.title || "").trim();
    let message = String(body.body || "").trim();
    let deepLink = String(body.deep_link || "/installs").trim() || "/installs";
    const sendEmail = body.send_email !== false;

    if (claimId) {
      const claim = await base44.asServiceRole.entities.InstallClaim.get(claimId);
      if (!claim) {
        return Response.json({ error: "Claim not found." }, { status: 404 });
      }
      installerEmail = installerEmail || String(claim.installer_email || "").trim().toLowerCase();
      serialNumber = serialNumber || String(claim.serial_number || "").trim();
    }

    if (!installerEmail) {
      return Response.json({ error: "installer_email is required." }, { status: 400 });
    }

    // Installers may only create/read their own notifications via other endpoints;
    // this writer is admin or service-assisted from admin review flows.
    const isAdmin = user.role === "admin";
    const isSelf = String(user.email || "").toLowerCase() === installerEmail;
    if (!isAdmin && !isSelf) {
      return Response.json({ error: "Not allowed." }, { status: 403 });
    }
    if (!isAdmin && isSelf && !["system", "welcome"].includes(kind)) {
      return Response.json({ error: "Installers cannot create claim review notifications." }, { status: 403 });
    }

    if (!title || !message) {
      const defaults: Record<string, { title: string; body: string; deep_link: string }> = {
        claim_approved: {
          title: "Installation approved",
          body: serialNumber
            ? `Your FastAmps install for ${serialNumber} has been approved. Your reward is now available in your wallet subject to programme rules.`
            : "Your FastAmps installation has been approved.",
          deep_link: "/earnings",
        },
        claim_rejected: {
          title: "Installation not approved",
          body: serialNumber
            ? `Your FastAmps install for ${serialNumber} was not approved. Open Installs for details.`
            : "Your FastAmps installation was not approved.",
          deep_link: "/installs",
        },
        claim_needs_information: {
          title: "More information needed",
          body: serialNumber
            ? `FastAmps needs more information for install ${serialNumber}. Open Installs to review the note.`
            : "FastAmps needs more information about your installation.",
          deep_link: "/installs",
        },
      };
      const preset = defaults[kind];
      if (preset) {
        title = title || preset.title;
        message = message || preset.body;
        deepLink = body.deep_link ? deepLink : preset.deep_link;
      }
    }

    if (!title || !message) {
      return Response.json({ error: "title and body are required." }, { status: 400 });
    }

    const notification = await base44.asServiceRole.entities.InstallerNotification.create({
      installer_email: installerEmail,
      kind,
      title,
      body: message,
      claim_id: claimId || undefined,
      serial_number: serialNumber || undefined,
      deep_link: deepLink,
      email_attempted: false,
      email_sent: false,
      push_attempted: false,
      push_sent: false,
    });

    let emailSent = false;
    if (sendEmail) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: installerEmail,
          from_name: "FastAmps Connect",
          subject: title,
          body: [
            message,
            "",
            serialNumber ? `Charger serial: ${serialNumber}` : null,
            `Open FastAmps Connect: https://connect.fastamps.com${deepLink.startsWith("/") ? deepLink : `/${deepLink}`}`,
            "",
            "FastAmps Connect",
          ].filter(Boolean).join("\n"),
        });
        emailSent = true;
        await base44.asServiceRole.entities.InstallerNotification.update(notification.id, {
          email_attempted: true,
          email_sent: true,
        });
      } catch (emailError) {
        console.error("notify-installer email failed", emailError);
        await base44.asServiceRole.entities.InstallerNotification.update(notification.id, {
          email_attempted: true,
          email_sent: false,
        });
      }
    }

    // Future native push: look up DevicePushRegistration rows and send via FCM/APNs.
    const registrations = await base44.asServiceRole.entities.DevicePushRegistration.filter({
      installer_email: installerEmail,
      enabled: true,
    });
    const pushReady = registrations.some((row: any) =>
      row.device_token && ["fcm", "apns", "web_push"].includes(row.provider) && row.provider !== "none"
    );

    return Response.json({
      success: true,
      notification_id: notification.id,
      email_sent: emailSent,
      push: {
        ready: pushReady,
        registrations: registrations.length,
        sent: false,
        note: pushReady
          ? "Device tokens are registered, but live FCM/APNs sending is not configured yet."
          : "No native push tokens registered. In-app + email notifications are active.",
      },
    });
  } catch (error) {
    console.error("notify-installer failed", error);
    return Response.json({ error: error?.message || "Notification failed." }, { status: 500 });
  }
});
