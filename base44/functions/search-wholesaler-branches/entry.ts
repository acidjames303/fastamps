import { createClientFromRequest } from "npm:@base44/sdk";

const PAGE = 200;

/** Pilot / curated branches that must surface even if missing from the imported directory. */
const CURATED_BRANCHES = [
  {
    id: "curated-parr-electrical",
    wholesaler_name: "Parr Electrical",
    branch_name: "Parr Electrical",
    town: "",
    postcode: "",
    county: "",
    programme_availability: "active",
    approved_aliases: ["Parr", "Parr Electrical"],
  },
  {
    id: "curated-edmundson-huddersfield",
    wholesaler_name: "Edmundson Electrical",
    branch_name: "Huddersfield",
    town: "Huddersfield",
    postcode: "HD1",
    county: "West Yorkshire",
    programme_availability: "active",
    approved_aliases: ["Edmundson Huddersfield", "Edmundson Electrical Huddersfield"],
  },
];

function haystack(branch: Record<string, unknown>) {
  return [
    branch.wholesaler_name,
    branch.branch_name,
    branch.town,
    branch.postcode,
    branch.county,
    ...(Array.isArray(branch.approved_aliases) ? branch.approved_aliases : []),
  ]
    .map((value) => String(value || "").toLowerCase())
    .join(" ");
}

function dedupeBranches(rows: Record<string, unknown>[]) {
  const seen = new Set<string>();
  const out: Record<string, unknown>[] = [];
  for (const row of rows) {
    const key = `${String(row.wholesaler_name || "").toLowerCase()}|${String(row.branch_name || "").toLowerCase()}`;
    if (!row.wholesaler_name || !row.branch_name || seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);
  try {
    // Public pre-registration needs directory search without admin role.
    const body = await req.json().catch(() => ({}));
    const query = String(body.query || "").trim().toLowerCase();
    const autocomplete = body.autocomplete === true;
    const limit = autocomplete
      ? Math.min(Math.max(Number(body.limit) || 5000, 1), 5000)
      : Math.min(Math.max(Number(body.limit) || 12, 1), 40);

    const branches: Record<string, unknown>[] = [...CURATED_BRANCHES];
    for (let skip = 0; skip < 5000; skip += PAGE) {
      const page = await base44.asServiceRole.entities.WholesalerBranch.list("-created_date", PAGE, skip);
      if (!Array.isArray(page) || !page.length) break;
      branches.push(...page);
      if (page.length < PAGE) break;
    }

    const unique = dedupeBranches(branches);

    if (autocomplete) {
      const companies = [...new Set(unique.map((row) => String(row.wholesaler_name || "").trim()).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b));
      return Response.json({
        companies,
        branches: unique.map((row) => ({
          wholesaler: row.wholesaler_name,
          branch: row.branch_name,
          town: row.town || "",
          postcode: row.postcode || "",
        })),
        total_directory: unique.length,
      });
    }

    const tokens = query.split(/\s+/).filter(Boolean);
    const matched = (!query
      ? unique
      : unique.filter((branch) => {
        const text = haystack(branch);
        // Match when every search token appears somewhere in the branch record.
        return tokens.every((token) => text.includes(token));
      })
    );

    const filtered = matched
      .sort((a, b) => {
        const rank = (row: Record<string, unknown>) => {
          const availability = String(row.programme_availability || "not_available");
          if (availability === "active") return 0;
          if (availability === "planned") return 1;
          return 2;
        };
        return rank(a) - rank(b);
      })
      .slice(0, limit)
      .map((branch) => ({
        id: branch.id,
        wholesaler_name: branch.wholesaler_name,
        branch_name: branch.branch_name,
        town: branch.town || "",
        postcode: branch.postcode || "",
        county: branch.county || "",
        programme_availability: branch.programme_availability || "not_available",
        label: `${branch.wholesaler_name} – ${branch.branch_name}`,
      }));

    return Response.json({ results: filtered, total_directory: unique.length });
  } catch (error) {
    console.error("search-wholesaler-branches failed", error);
    return Response.json({ error: error?.message || "Wholesaler search failed." }, { status: 500 });
  }
});
