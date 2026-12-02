# Two-installer dual-wholesaler pilot

Updated: 2026-12-01 (Europe/London)

## Intent

Go live with **two high-volume installers** who buy FastAmps chargers through **two different wholesalers**.

- **Not** a Links Electrical Shrewsbury rollout.
- Links programme record stays **draft** / invitation disabled unless JP explicitly authorises it later.
- Incentives: photo claim → admin approve → installer redemption request → **manual voucher send** (Giftbit live still blocked for V1).

## End-to-end flow

1. **Installer accounts**  
   Each installer opens https://connect.fastamps.com/welcome → Join (or `/invite/fastamps-direct-pilot` once that programme is active) → complete onboarding with their wholesaler + branch.

2. **Codes land with JP**  
   Serial / PIN / QR codes for stock those installers will fit.

3. **JP uploads codes**  
   Admin → QR batches (`/admin/chargers`) → import CSV via `import-charger-batch`.  
   Set `supplied_to_name_raw` / branch (or distribution fields) to the correct wholesaler — **do not** label them as Links Shrewsbury unless they truly are.

4. **Activate programme (if using invite)**  
   Admin → Programmes → activate **FastAmps Direct Installer Pilot** (or a wholesaler-specific programme you created).  
   Requires `confirm_activation=true` after codes are imported.

5. **Installers claim (sticker-first — no branch QR required)**  
   Register install → **type serial + six-digit PIN from the stickers** → camera opens for  
   (1) serial/PIN sticker photo and (2) fitted EV charger photo → submit.  
   QR scan is optional only if a label has a QR. Membership must be `active`.  
   Approval registers the extra warranty year (3 → 4) and the £10 reward.

6. **JP reviews**  
   Admin → Review installs → Approve / Needs info / Reject.  
   Approvals notify the installer (in-app + email).

7. **Issue incentives**  
   After **three unique approved installs**, installer requests redemption in Wallet.  
   Admin → Vouchers → **Mark as sent manually** (or Giftbit only when deliberately enabled later).

## Programme codes

| Code | Role |
| --- | --- |
| `fastamps-direct-pilot` | Shared pilot invitation (ensure via Admin Programmes) |
| `links-electrical-shrewsbury` | **Not current path** — stays draft |
| Custom `create_programme` | Optional per-wholesaler invite when names are known |

## Safety checks

- `ops:verify-release` fails if Links invite reports `active: true`.
- Claim API blocks Links-Shrewsbury-tagged chargers while that programme is not active — other wholesaler stock is unaffected.
- Giftbit live payout cannot be enabled via `update_programme`.

## Live real-world beta batches (2026-12-02)

| Batch | Count | Status | Serial range (examples) |
| --- | --- | --- | --- |
| `CSV Parr Electrical` | 27 | all `available`, `qr_generated=true` | `100004596` … `100004658` |
| `CSV Edmundson Electrical Huddersfield` | 32 | all `available`, `qr_generated=true` | `100004373` … `100004572` |

Verified 2026-12-02 (Europe/London): **59/59** serial+PIN pairs resolve via `resolve-charger-claim` for a signed-in installer. Wrong PIN rejected. Not demo. Links gate does not apply.

Wholesaler supply fields were backfilled from batch names for admin review:
- Parr Electrical
- Edmundson Electrical – Huddersfield

Active programmes:
- `fastamps-direct-pilot`
- `parr-electrical-beta`
- `edmundson-huddersfield-beta`

Installer path: type sticker serial+PIN → photo stickers → photo fitted charger → admin approve → warranty 3→4 years + reward.

## When wholesaler names arrive

1. Create two draft programmes (or rename notes on Direct Pilot).  
2. Import each installer’s codes with matching wholesaler fields.  
3. Activate the pilot programme.  
4. Send invite URLs / QR to the two installers.  
5. Run one end-to-end photo claim on a non-payable QA code first if needed, then genuine codes.
