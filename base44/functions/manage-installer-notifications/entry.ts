import { createClientFromRequest } from "npm:@base44/sdk";

/**
 * Installer notification inbox helpers.
 * action: list | mark_read | mark_all_read | register_push_token
 */
Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);
  try {
    const user = await base44.auth.me();
    if (!user?.email) {
      return Response.json({ error: "Sign in required." }, { status: 401 });
    }
    const email = String(user.email).toLowerCase();
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "list");

    if (action === "list") {
      const rows = await base44.asServiceRole.entities.InstallerNotification.filter(
        { installer_email: email },
        "-created_date",
        50,
      );
      const unread = rows.filter((row: any) => !row.read_at).length;
      return Response.json({ success: true, notifications: rows, unread });
    }

    if (action === "mark_read") {
      const id = String(body.notification_id || "").trim();
      if (!id) return Response.json({ error: "notification_id required." }, { status: 400 });
      const row = await base44.asServiceRole.entities.InstallerNotification.get(id);
      if (!row || String(row.installer_email || "").toLowerCase() !== email) {
        return Response.json({ error: "Notification not found." }, { status: 404 });
      }
      const updated = await base44.asServiceRole.entities.InstallerNotification.update(id, {
        read_at: row.read_at || new Date().toISOString(),
      });
      return Response.json({ success: true, notification: updated });
    }

    if (action === "mark_all_read") {
      const rows = await base44.asServiceRole.entities.InstallerNotification.filter({ installer_email: email });
      const now = new Date().toISOString();
      let updatedCount = 0;
      for (const row of rows) {
        if (row.read_at) continue;
        await base44.asServiceRole.entities.InstallerNotification.update(row.id, { read_at: now });
        updatedCount += 1;
      }
      return Response.json({ success: true, updated: updatedCount });
    }

    if (action === "register_push_token") {
      // Store-ready hook for Capacitor / native wrappers. No live push send yet.
      const platform = String(body.platform || "unknown").toLowerCase();
      const provider = String(body.provider || "none").toLowerCase();
      const deviceToken = String(body.device_token || "").trim();
      if (!deviceToken) {
        return Response.json({
          success: true,
          registered: false,
          message: "No device token supplied. Native store wrappers can call this after FCM/APNs registration.",
        });
      }
      const existing = await base44.asServiceRole.entities.DevicePushRegistration.filter({
        installer_email: email,
        device_token: deviceToken,
      });
      const payload = {
        installer_email: email,
        platform: ["ios", "android", "web", "unknown"].includes(platform) ? platform : "unknown",
        provider: ["fcm", "apns", "web_push", "none"].includes(provider) ? provider : "none",
        device_token: deviceToken,
        app_version: String(body.app_version || "").trim() || undefined,
        enabled: body.enabled !== false,
        last_seen_at: new Date().toISOString(),
        notes: "Registered from client; live push delivery not enabled until provider credentials are configured.",
      };
      const saved = existing[0]
        ? await base44.asServiceRole.entities.DevicePushRegistration.update(existing[0].id, payload)
        : await base44.asServiceRole.entities.DevicePushRegistration.create(payload);
      return Response.json({ success: true, registered: true, registration: saved });
    }

    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("manage-installer-notifications failed", error);
    return Response.json({ error: error?.message || "Unable to manage notifications." }, { status: 500 });
  }
});
