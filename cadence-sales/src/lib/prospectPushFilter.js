/** Drop TPS/CTPS-listed prospects before a push attempt. */
export function filterCallableProspectIds(prospects = [], prospectIds = []) {
  const byId = new Map((prospects || []).map((p) => [p.id, p]));
  const callable = [];
  const listed = [];
  for (const id of prospectIds || []) {
    const row = byId.get(id);
    if (row?.tps_ctps_status === "listed") listed.push(id);
    else callable.push(id);
  }
  return { callable, listed };
}
