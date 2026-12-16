import { createClientFromRequest } from "npm:@base44/sdk";

const UNNAMED_BATCH = "No batch reference";
const RESERVED = new Set(["all", UNNAMED_BATCH]);

type ChargerRow = {
  id?: string;
  batch_reference?: string;
  is_demo?: boolean;
  demo_label?: string;
  serial_number?: string;
  pin_code?: string;
  claim_token?: string;
  claim_status?: string;
};

function normalizeName(value: unknown) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function batchKey(charger: ChargerRow) {
  return String(charger?.batch_reference || "").trim() || UNNAMED_BATCH;
}

function demoPreserveFields(charger: ChargerRow, oldName: string) {
  const tradeShow = oldName.toUpperCase().startsWith("TRADE-SHOW");
  const homeBeta = oldName.startsWith("HOME-BETA");
  if (!tradeShow && !homeBeta) return {};
  return {
    is_demo: true,
    demo_label: charger.demo_label || (tradeShow ? "TRADE-SHOW" : "HOME-BETA"),
  };
}

async function listAllChargers(db: ReturnType<typeof createClientFromRequest>) {
  const all: ChargerRow[] = [];
  const pageSize = 2000;
  for (let i = 0; i < 100; i++) {
    const page = await db.asServiceRole.entities.Charger.list("-created_date", pageSize, i * pageSize);
    if (!Array.isArray(page)) throw new Error("Failed to read the complete charger register.");
    all.push(...page);
    if (page.length < pageSize) return all;
  }
  throw new Error("The charger register is too large to rename safely.");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const db = createClientFromRequest(req);
  try {
    const admin = await db.auth.me();
    if (!admin?.email || admin.role !== "admin") {
      return Response.json({ error: "FastAmps admin access required." }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const oldName = normalizeName(body.old_name);
    const newName = normalizeName(body.new_name);

    if (!oldName || oldName === "all") {
      return Response.json({ error: "Choose a saved batch to rename." }, { status: 400 });
    }
    if (!newName) {
      return Response.json({ error: "Enter a new batch name." }, { status: 400 });
    }
    if (newName === oldName) {
      return Response.json({ error: "Enter a different batch name." }, { status: 400 });
    }
    if (RESERVED.has(newName)) {
      return Response.json({ error: "That name is reserved. Choose a different batch name." }, { status: 400 });
    }
    if (newName.length > 120) {
      return Response.json({ error: "Keep the batch name to 120 characters or fewer." }, { status: 400 });
    }

    const chargers = await listAllChargers(db);
    const batch = chargers.filter((charger) => batchKey(charger) === oldName);
    if (!batch.length) {
      return Response.json({ error: `No QR records were found for “${oldName}”.` }, { status: 404 });
    }

    const clash = chargers.some((charger) => batchKey(charger) === newName);
    if (clash) {
      return Response.json({ error: `A batch named “${newName}” already exists. Choose a different name.` }, { status: 409 });
    }

    const before = batch.map((charger) => ({
      id: charger.id,
      serial_number: charger.serial_number,
      pin_code: charger.pin_code,
      claim_token: charger.claim_token,
      claim_status: charger.claim_status,
    }));

    let updated = 0;
    for (const charger of batch) {
      if (!charger.id) continue;
      // Title only. Never rewrite serials, PINs, claim tokens, QR URLs, or claim status.
      await db.asServiceRole.entities.Charger.update(charger.id, {
        batch_reference: newName,
        ...demoPreserveFields(charger, oldName),
      });
      updated += 1;
    }

    const after = await listAllChargers(db);
    const renamed = after.filter((charger) => batchKey(charger) === newName);
    for (const original of before) {
      const current = renamed.find((row) => row.id === original.id);
      if (!current) {
        return Response.json({
          error: "A charger left the renamed batch unexpectedly. Refresh before using the library.",
        }, { status: 409 });
      }
      if (
        current.serial_number !== original.serial_number
        || current.pin_code !== original.pin_code
        || current.claim_token !== original.claim_token
        || current.claim_status !== original.claim_status
      ) {
        return Response.json({
          error: "Rename safety check failed: a QR identity field changed. No further action was taken after this check.",
        }, { status: 500 });
      }
    }

    return Response.json({
      success: true,
      old_name: oldName,
      new_name: newName,
      updated,
      serials_unchanged: true,
      pins_unchanged: true,
      claim_tokens_unchanged: true,
    });
  } catch (error) {
    console.error("rename-charger-batch", error);
    return Response.json({
      error: error instanceof Error ? error.message : "The batch could not be renamed.",
    }, { status: 500 });
  }
});
