import { resolveTenant } from '../../shared/tenantAuth.ts';
import { assertCompanyOwned, assertListOwned } from '../../shared/ownership.ts';
import { getOrgCredentials } from '../../shared/providerCredentials.ts';
import { checkAllowance, recordUsage, isoPlusDays } from '../../shared/costControl.ts';
import { recordAttempt } from '../../shared/researchJob.ts';
import { lushaProspectByRole, lushaRevealProspectHit } from '../../shared/lushaProspecting.ts';

function normName(value: string) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function replacementRoleTitles({ jobTitle = '', campaignRoles = [] }: { jobTitle?: string; campaignRoles?: string[] }) {
  const titles: string[] = [];
  const push = (raw: string) => {
    const t = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!t) return;
    if (titles.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    titles.push(t);
  };
  push(jobTitle);
  for (const role of campaignRoles || []) push(role);
  return titles.slice(0, 6);
}

// After a caller marks someone as left / wrong / identify-new, find a
// similar-role replacement at the same company via Lusha prospecting + enrich.
export default async function (req) {
  try {
    const { base44, user, org } = await resolveTenant(req);
    const body = await req.json().catch(() => ({}));
    const companyId = String(body.company_id || '').trim();
    const contactId = String(body.contact_id || '').trim();
    const campaignId = String(body.campaign_id || '').trim();
    if (!companyId) return Response.json({ error: 'company_id required' }, { status: 400 });

    const company = await assertCompanyOwned(base44, org, companyId);
    let campaign = null;
    if (campaignId) {
      campaign = await assertListOwned(base44, org, campaignId).catch(() => null);
    }

    const leftContact = contactId
      ? await base44.asServiceRole.entities.Contact.get(contactId).catch(() => null)
      : null;
    if (leftContact && leftContact.organisation_id !== org.id) {
      return Response.json({ error: 'Contact not found.' }, { status: 404 });
    }

    const jobTitles = replacementRoleTitles({
      jobTitle: leftContact?.job_title || '',
      campaignRoles: Array.isArray(campaign?.target_roles) ? campaign.target_roles : [],
    });
    if (!jobTitles.length) {
      return Response.json({
        found: false,
        message: "Couldn't find a new relevant contact for this company — no job title to match.",
      });
    }

    const creds = await getOrgCredentials(base44, org);
    const lushaKey = (creds.get('LUSHA_API_KEY') || '').trim();
    if (!lushaKey) {
      return Response.json({
        found: false,
        message: "Couldn't find a new relevant contact for this company — Lusha is not connected.",
      });
    }

    await checkAllowance(base44, org, 'people_search', 1).catch(() => null);

    const search = await lushaProspectByRole(lushaKey, {
      companyName: company.name,
      domain: company.domain || '',
      jobTitles,
      pageSize: 15,
    });

    if (!search.ok) {
      return Response.json({
        found: false,
        message: search.message || "Couldn't find a new relevant contact for this company.",
      });
    }

    const existing = await base44.asServiceRole.entities.Contact.filter(
      { organisation_id: org.id, company_id: company.id }, '-created_date', 300,
    ).catch(() => []);
    const knownNames = new Set((existing || []).map((c) => normName(c.full_name)).filter(Boolean));
    if (leftContact?.full_name) knownNames.add(normName(leftContact.full_name));

    const candidates = (search.hits || []).filter((h) => h.name && !knownNames.has(normName(h.name)));
    // Prefer people Lusha says have phones; otherwise take the first unseen name.
    const pick = candidates.find((h) => h.hasPhones) || candidates[0] || null;
    if (!pick) {
      await recordAttempt(base44, {
        organisation_id: org.id,
        target_list_id: campaignId || '',
        company_id: company.id,
        contact_id: contactId || '',
        provider: 'lusha',
        enrichment_type: 'replacement_search',
        status: 'not_found',
        estimated_cost: 1,
        safe_error_message: search.message || 'No new contact found',
        expires_at: isoPlusDays(7),
      }).catch(() => {});
      return Response.json({
        found: false,
        message: "Couldn't find a new relevant contact for this company.",
        searched_titles: jobTitles,
      });
    }

    await checkAllowance(base44, org, 'phone_enrichment', 1).catch(() => null);
    const revealed = await lushaRevealProspectHit(lushaKey, pick, {
      name: company.name,
      domain: company.domain || '',
    });

    // Owner follows campaign assignment when present.
    let ownerUserId = user.id;
    if (campaignId) {
      const assignment = await base44.asServiceRole.entities.CampaignAssignment.filter(
        { campaign_id: campaignId, company_id: company.id, organisation_id: org.id },
        '-assigned_at',
        5,
      ).catch(() => []);
      const active = (assignment || []).find((row) =>
        row.assigned_user_id && !['completed', 'removed', 'suppressed'].includes(row.status),
      );
      if (active?.assigned_user_id) ownerUserId = active.assigned_user_id;
    }

    const nowIso = new Date().toISOString();
    const contact = await base44.asServiceRole.entities.Contact.create({
      full_name: pick.name,
      job_title: pick.jobTitle || jobTitles[0] || '',
      company: company.name,
      company_id: company.id,
      phone: revealed.phone || '',
      email: revealed.email || '',
      linkedin: pick.linkedin || '',
      website: company.website || '',
      industry: company.industry || '',
      employee_range: company.employee_range || '',
      number_status: revealed.phone ? 'untested' : 'untested',
      call_status: 'new',
      source: 'lusha',
      data_source: 'lusha_replacement',
      source_collected_at: nowIso,
      phone_source: revealed.phone ? 'lusha' : '',
      lusha_id: revealed.lusha_id || pick.id || '',
      campaign_id: campaignId || '',
      lawful_basis: 'legitimate_interest',
      organisation_id: org.id,
      owner_user_id: ownerUserId,
      notes: `Found as replacement for ${leftContact?.full_name || 'previous contact'} (${jobTitles[0] || 'similar role'}).`,
    });

    if (campaignId) {
      const members = await base44.asServiceRole.entities.TargetListMember.filter(
        { target_list_id: campaignId, company_id: company.id, organisation_id: org.id },
        '-created_date',
        5,
      ).catch(() => []);
      if (!(members || []).length) {
        await base44.asServiceRole.entities.TargetListMember.create({
          organisation_id: org.id,
          target_list_id: campaignId,
          company_id: company.id,
          contact_id: contact.id,
          added_by_user_id: user.id,
          source: 'replacement_contact',
        }).catch(() => {});
      }
    }

    // Mark the left / wrong person so diallers don't keep treating them as current.
    if (leftContact?.id) {
      await base44.asServiceRole.entities.Contact.update(leftContact.id, {
        number_status: leftContact.number_status === 'dnc' ? leftContact.number_status : 'wrong_person',
      }).catch(() => {});
    }

    await recordAttempt(base44, {
      organisation_id: org.id,
      target_list_id: campaignId || '',
      company_id: company.id,
      contact_id: contact.id,
      provider: 'lusha',
      enrichment_type: 'replacement_search',
      status: revealed.phone ? 'successful' : 'partial',
      fields_returned: [contact.full_name, contact.job_title, revealed.phone ? 'phone' : ''].filter(Boolean),
      estimated_cost: 1,
      actual_cost: 1,
      expires_at: isoPlusDays(180),
    }).catch(() => {});

    await recordUsage(base44, {
      organisation_id: org.id,
      user_id: user.id,
      target_list_id: campaignId || '',
      event_type: 'phone_enrichment',
      provider: 'lusha',
      quantity: 1,
      estimated_cost: 1,
      actual_cost: 1,
      related_record_id: contact.id,
      source_function: 'findReplacementContact',
    }).catch(() => {});

    return Response.json({
      found: true,
      contact,
      contact_id: contact.id,
      phone: revealed.phone || '',
      email: revealed.email || '',
      message: revealed.phone
        ? `New contact ${contact.full_name} added — ready to dial.`
        : `New contact ${contact.full_name} added — no phone found yet.`,
      searched_titles: jobTitles,
    });
  } catch (error) {
    const status = error.status && error.status >= 400 && error.status < 500 ? error.status : 500;
    return Response.json({
      found: false,
      error: error.message || "Couldn't find a new relevant contact for this company.",
      message: error.message || "Couldn't find a new relevant contact for this company.",
    }, { status });
  }
}
