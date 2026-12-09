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

function normaliseCompletionCandidates(candidates) {
  return (candidates || []).map((candidate) => {
    if (Array.isArray(candidate)) {
      return { name: String(candidate[0] || ''), tier: Number(candidate[1]) || 9 };
    }
    if (candidate && typeof candidate === 'object' && candidate.name) {
      return { name: String(candidate.name || ''), tier: Number(candidate.tier) || 9 };
    }
    return { name: String(candidate || ''), tier: 9 };
  }).filter((candidate) => candidate.name);
}

/**
 * Find the best prefix completion for typed text.
 * Returns the directory's properly capitalised form (e.g. w → Wolverhampton,
 * cef → CEF), or null when nothing clear matches / already correct.
 *
 * Seamless rules:
 * - If the typed value already equals a candidate (any case), only correct casing.
 *   Never extend "Bedford" into "Bedford Park".
 * - Otherwise suggest the best longer prefix match (prefer lower tier / shorter).
 * - `minChars` delays prediction so "b" doesn't snap to tiny place names.
 */
export function bestPrefixCompletion(typed, candidates, { minChars = 1 } = {}) {
  const needle = String(typed || '');
  if (!needle.trim() || needle.length < Math.max(1, minChars)) return null;
  const lower = needle.toLocaleLowerCase('en-GB');
  const list = normaliseCompletionCandidates(candidates);
  if (!list.length) return null;

  const exact = list.find((candidate) => candidate.name.toLocaleLowerCase('en-GB') === lower);
  if (exact) {
    // Finished the word: fix casing only; do not append a longer sibling.
    return exact.name === needle ? null : exact.name;
  }

  const matches = list.filter((candidate) => candidate.name.toLocaleLowerCase('en-GB').startsWith(lower));
  if (!matches.length) return null;
  matches.sort((a, b) => (
    a.tier - b.tier
    || a.name.length - b.name.length
    || a.name.localeCompare(b.name, 'en-GB')
  ));
  const best = matches[0].name;
  if (best === needle) return null;
  return best;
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

const LOOKS_LIKE_COMPANY = /\b(electrical|ltd|limited|supplies|wholesale|wholesaler)\b/i;

/**
 * Town/city suggestions from the wholesaler directory (town + place-like branch names).
 */
export function townCandidatesFromDirectory(directory) {
  const rows = directory?.branches || [];
  return uniqueSorted([
    ...rows.map((row) => row.town),
    ...rows.map((row) => row.branch),
  ].filter((name) => {
    const value = String(name || '').trim();
    return value.length >= 2 && !LOOKS_LIKE_COMPANY.test(value);
  }));
}
