// Lusha V3 prospecting: find people at a company by job title, then enrich
 // by id. Search returns lightweight previews; enrich/search-and-enrich reveals phones.
import { LUSHA_BASE, lushaSearchAndEnrich, pickPersonNumber, pickWorkEmail } from './lusha.ts';

export interface ProspectingHit {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  linkedin: string;
  companyName: string;
  companyDomain: string;
  hasPhones: boolean;
}

function jobTitleText(raw: any): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw.trim();
  return String(raw.title || '').trim();
}

function fullName(row: any): string {
  const first = String(row?.firstName || '').trim();
  const last = String(row?.lastName || '').trim();
  const joined = [first, last].filter(Boolean).join(' ').trim();
  return joined || String(row?.name || '').trim();
}

/** Search Lusha for contacts at this company matching the given job titles. */
export async function lushaProspectByRole(
  apiKey: string,
  opts: {
    companyName?: string;
    domain?: string;
    jobTitles: string[];
    pageSize?: number;
  },
): Promise<{ ok: boolean; message: string; hits: ProspectingHit[]; status?: number }> {
  const titles = [...new Set((opts.jobTitles || []).map((t) => String(t || '').trim()).filter(Boolean))].slice(0, 6);
  if (!titles.length) {
    return { ok: false, message: 'No job title available to search for a replacement.', hits: [] };
  }

  const companiesInclude: Record<string, string[]> = {};
  if (opts.domain) companiesInclude.domains = [String(opts.domain).replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase()];
  if (opts.companyName) companiesInclude.names = [String(opts.companyName).trim()];
  if (!companiesInclude.domains && !companiesInclude.names) {
    return { ok: false, message: 'Company name or domain is required for Lusha prospecting.', hits: [] };
  }

  let res: Response;
  try {
    res = await fetch(`${LUSHA_BASE}/contacts/prospecting`, {
      method: 'POST',
      headers: { api_key: apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pagination: { page: 0, size: Math.min(Math.max(opts.pageSize || 10, 10), 50) },
        filters: {
          contacts: {
            include: {
              jobTitles: titles,
              existingDataPoints: ['phone', 'mobile_phone', 'direct_phone', 'work_phone'],
            },
          },
          companies: { include: companiesInclude },
        },
        options: { excludeDnc: true },
      }),
    });
  } catch {
    return { ok: false, message: 'Lusha prospecting could not be reached (network error).', hits: [] };
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      message: body?.message || `Lusha prospecting failed (HTTP ${res.status}).`,
      hits: [],
      status: res.status,
    };
  }

  const rows = Array.isArray(body?.results) ? body.results : (Array.isArray(body?.contacts) ? body.contacts : []);
  const hits: ProspectingHit[] = rows.map((row: any) => {
    const name = fullName(row);
    const has = Array.isArray(row?.has) ? row.has : [];
    const canReveal = Array.isArray(row?.canReveal) ? row.canReveal : [];
    const hasPhones = has.some((h: string) => /phone/i.test(h))
      || canReveal.some((c: any) => /phone/i.test(String(c?.field || '')));
    return {
      id: String(row?.id || row?.contactId || ''),
      name,
      firstName: String(row?.firstName || '').trim(),
      lastName: String(row?.lastName || '').trim(),
      jobTitle: jobTitleText(row?.jobTitle) || String(row?.jobTitle || '').trim(),
      linkedin: String(row?.socialLinks?.linkedin || row?.linkedinUrl || row?.linkedin || '').trim(),
      companyName: String(row?.company?.name || row?.companyName || '').trim(),
      companyDomain: String(row?.company?.domain || row?.fqdn || '').trim(),
      hasPhones,
    };
  }).filter((h) => h.name && (h.id || h.linkedin));

  return {
    ok: true,
    message: hits.length ? `Lusha found ${hits.length} candidate(s).` : 'No matching contacts in Lusha for this role.',
    hits,
  };
}

/** Reveal phone (and email when available) for a prospecting hit via search-and-enrich. */
export async function lushaRevealProspectHit(
  apiKey: string,
  hit: ProspectingHit,
  company: { name?: string; domain?: string },
): Promise<{ phone: string; email: string; lusha_id: string; message: string }> {
  const named = hit.name || [hit.firstName, hit.lastName].filter(Boolean).join(' ').trim();
  const response = await lushaSearchAndEnrich(apiKey, {
    contacts: [{
      name: named,
      title: hit.jobTitle,
      linkedin: hit.linkedin,
      lusha_id: hit.id,
    }],
    company: { name: company.name || hit.companyName || '', domain: company.domain || hit.companyDomain || '' },
    reveal: ['phones', 'emails'],
  });
  const person = response.results?.[0];
  const phone = pickPersonNumber(person?.phones || [])?.number || '';
  const email = pickWorkEmail(person?.emails || [])?.email || '';
  return {
    phone,
    email,
    lusha_id: person?.lusha_id || hit.id || '',
    message: person?.message || response.message || '',
  };
}
