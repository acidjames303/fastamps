# Real-world beta clean slate

Updated: 2026-12-02 (Europe/London)

## What was cleared (data only — no architecture changes)

| Entity | Result |
| --- | --- |
| Installer profiles | **0** remaining (fresh list / empty leaderboard) |
| Install claims | **0** |
| Voucher requests | **0** |
| Installer notifications | **0** |
| Reward review audits | cleared |
| Test auth users | removed |

Chargers that had been linked to deleted test claims were reset to `available`.

## Admins retained

- JP Riches admin account (No Idea Presents) — role `admin`
- Kara FastAmps admin account — role `admin`

Also retained as non-admin login users (no installer profiles): JP-related personal addresses used historically for testing. They can re-complete installer onboarding if needed.

## Untouched for beta

- App architecture, functions, schemas, SPA routes
- Parr Electrical + Edmundson Huddersfield CSV charger batches (serial/PIN sticker claims)
- Active programmes: `fastamps-direct-pilot`, `parr-electrical-beta`, `edmundson-huddersfield-beta`

## Fresh joiners

New beta installers appear on Admin → Installers only after they create an account and complete onboarding. Leaderboard stays empty until they have installs/referrals.
