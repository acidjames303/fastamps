import { base44 } from '@/api/base44Client';
import { WHOLESALER_DIRECTORY_FALLBACK } from '@/lib/wholesalerDirectoryFallback';

let cachePromise = null;

function uniqueSorted(values) {
  return [...new Set(values.map((value) => String(value || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'en-GB', { sensitivity: 'base' }));
}

function fromFallback() {
  return {
    companies: uniqueSorted(WHOLESALER_DIRECTORY_FALLBACK.map((row) => row.wholesaler_name)),
    branches: WHOLESALER_DIRECTORY_FALLBACK.map((row) => ({
      wholesaler: row.wholesaler_name,
      branch: row.branch_name,
      town: row.town || '',
    })),
  };
}

/**
 * Load wholesaler/branch terms once for inline autocomplete.
 * Falls back to curated list if the live directory call fails.
 */
export function loadWholesalerAutocompleteDirectory() {
  if (!cachePromise) {
    cachePromise = (async () => {
      try {
        const response = await base44.functions.invoke('search-wholesaler-branches', {
          autocomplete: true,
          limit: 5000,
        });
        const data = response?.data || response || {};
        const companies = uniqueSorted(data.companies || []);
        const branches = Array.isArray(data.branches) ? data.branches : [];
        const fallback = fromFallback();
        return {
          companies: uniqueSorted([...fallback.companies, ...companies]),
          branches: [...fallback.branches, ...branches],
        };
      } catch {
        return fromFallback();
      }
    })();
  }
  return cachePromise;
}

/**
 * Find the best prefix completion for typed text.
 * Returns the full completed string, or null when nothing clear matches.
 */
export function bestPrefixCompletion(typed, candidates) {
  const needle = String(typed || '');
  if (!needle.trim() || needle.length < 1) return null;
  const lower = needle.toLocaleLowerCase('en-GB');
  const matches = (candidates || [])
    .map((candidate) => String(candidate || ''))
    .filter((candidate) => candidate.toLocaleLowerCase('en-GB').startsWith(lower));
  if (!matches.length) return null;
  // Prefer exact casing of shortest clear match, then active-looking short names.
  matches.sort((a, b) => a.length - b.length || a.localeCompare(b, 'en-GB'));
  const best = matches[0];
  if (best.toLocaleLowerCase('en-GB') === lower) return null;
  // Preserve what the user already typed; only append the remainder.
  return `${needle}${best.slice(needle.length)}`;
}

export function branchCandidatesForCompany(directory, company) {
  const rows = directory?.branches || [];
  const companyNeedle = String(company || '').trim().toLocaleLowerCase('en-GB');
  const filtered = companyNeedle
    ? rows.filter((row) => String(row.wholesaler || '').toLocaleLowerCase('en-GB').includes(companyNeedle)
      || companyNeedle.includes(String(row.wholesaler || '').toLocaleLowerCase('en-GB')))
    : rows;
  const names = uniqueSorted([
    ...filtered.map((row) => row.branch),
    ...filtered.map((row) => row.town),
  ]);
  return names;
}
