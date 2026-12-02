# FastAmps Connect — App Store / Play Store readiness

Updated: 2026-12-01 (Europe/London)

## What is live now (web + PWA)

| Capability | Status | Notes |
| --- | --- | --- |
| Claim approve / reject / needs-info → installer email | **Live** | `notify-installer` via Base44 SendEmail (best-effort) |
| In-app notification inbox | **Live** | Bell + `/notifications`; `InstallerNotification` entity |
| Offline install *drafts* | **Live** | IndexedDB queue → syncs through `submit-install-claim-v2` only |
| PWA installability | **Live** | `manifest.json` + lightweight `sw.js` shell cache |
| Native FCM / APNs push | **Hook only** | `DevicePushRegistration` + `register_push_token` — no live send until store wrappers + provider credentials |
| Giftbit / Links activation | **Blocked** | Unchanged V1 commercial rule |

## Commercial go-live (parallel)

Current commercial path is the **two-installer dual-wholesaler pilot**, not Links Electrical.
See `docs/ops/TWO_INSTALLER_PILOT.md`.

## Store path (next steps after this merge)

1. Wrap the published PWA with Capacitor (or equivalent) for iOS + Android.
2. Configure FCM (Android) and APNs (iOS) credentials in the native projects.
3. On app launch after auth, call `manage-installer-notifications` with `action: register_push_token`.
4. Extend `notify-installer` to deliver to registered tokens (keep email + in-app).
5. Submit to App Store Connect / Google Play Console with privacy labels matching `/privacy`.

## Safety invariants (do not relax)

- Offline drafts never approve claims, never issue rewards, never bypass the claim API.
- Monitoring (`ops:health`, `ops:verify-release`, CI) stays independent of AI.
- Deploy only via `deploy-preserve.mjs` so schemas/SPA are not wiped.

## Verify after deploy

```bash
npm run ops:verify-release
npm run ops:security-smoke
```

Manual: approve a demo claim → installer sees inbox row + email → reject/needs-info likewise.
