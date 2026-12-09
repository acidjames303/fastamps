import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, Store } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { searchWholesalerFallback } from '@/lib/wholesalerDirectoryFallback';

function mergeDirectoryResults(live, fallback, limit = 12) {
  const seen = new Set();
  const merged = [];
  for (const row of [...(fallback || []), ...(live || [])]) {
    const key = `${String(row.wholesaler_name || '').toLowerCase()}|${String(row.branch_name || '').toLowerCase()}`;
    if (!row.wholesaler_name || !row.branch_name || seen.has(key)) continue;
    seen.add(key);
    merged.push({
      ...row,
      label: row.label || `${row.wholesaler_name} – ${row.branch_name}`,
    });
  }
  merged.sort((a, b) => {
    const rank = (row) => (row.programme_availability === 'active' ? 0 : row.programme_availability === 'planned' ? 1 : 2);
    return rank(a) - rank(b);
  });
  return merged.slice(0, limit);
}

async function searchDirectory(needle, limit = 12) {
  const query = String(needle || '').trim();
  if (query.length < 2) return [];
  try {
    const response = await base44.functions.invoke('search-wholesaler-branches', {
      query,
      limit,
    });
    const live = response?.data?.results || response?.results || [];
    return mergeDirectoryResults(live, searchWholesalerFallback(query, limit), limit);
  } catch {
    return searchWholesalerFallback(query, limit);
  }
}

function SuggestionList({
  open,
  loading,
  results,
  emptyLabel,
  listId,
  onPick,
}) {
  if (!open) return null;
  return (
    <div
      id={listId}
      role="listbox"
      className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-border bg-[#0a2037] shadow-xl"
    >
      {loading ? (
        <div className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Searching directory…
        </div>
      ) : null}
      {!loading && results.length > 0 ? (
        <ul className="divide-y divide-border">
          {results.map((item) => (
            <li key={item.id || item.label}>
              <button
                type="button"
                role="option"
                className="w-full px-4 py-3 text-left transition-colors hover:bg-primary/15"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(item)}
              >
                <div className="flex items-start gap-2">
                  <Store className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <div className="text-sm font-medium text-foreground">{item.label}</div>
                    {(item.town || item.postcode) ? (
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {[item.town, item.postcode].filter(Boolean).join(' · ')}
                      </div>
                    ) : null}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!loading && results.length === 0 ? (
        <div className="px-4 py-3 text-sm text-muted-foreground">{emptyLabel}</div>
      ) : null}
    </div>
  );
}

/**
 * Inline predictive wholesaler + branch fields backed by the directory.
 * Typing in either field shows selectable suggestions that fill both values.
 */
export default function WholesalerBranchSearch({
  wholesaler = '',
  branch = '',
  onChange,
  idPrefix,
  label = 'Preferred wholesaler and exact branch',
  hint = 'Start typing a company or branch/town — pick a suggestion to autofill both fields.',
  required = false,
}) {
  const reactId = useId();
  const prefix = idPrefix || `wholesaler-${reactId.replace(/:/g, '')}`;
  const wholesalerId = `${prefix}-company`;
  const branchId = `${prefix}-branch`;
  const wholesalerListId = `${prefix}-company-list`;
  const branchListId = `${prefix}-branch-list`;

  const [activeField, setActiveField] = useState(null); // 'wholesaler' | 'branch' | null
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const blurTimer = useRef(null);

  const companyValue = String(wholesaler || '');
  const branchValue = String(branch || '');
  const selectedLabel = useMemo(() => {
    if (companyValue.trim() && branchValue.trim()) return `${companyValue.trim()} – ${branchValue.trim()}`;
    return '';
  }, [companyValue, branchValue]);

  useEffect(() => () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
  }, []);

  useEffect(() => {
    if (!activeField) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    const needle = activeField === 'wholesaler' ? companyValue : branchValue;
    if (needle.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    const handle = setTimeout(async () => {
      const next = await searchDirectory(needle, 12);
      if (!cancelled) {
        setResults(next);
        setLoading(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [activeField, companyValue, branchValue]);

  const emit = (nextWholesaler, nextBranch) => {
    onChange?.({
      wholesaler: nextWholesaler,
      branch: nextBranch,
    });
  };

  const pickSuggestion = (item) => {
    emit(item.wholesaler_name || '', item.branch_name || '');
    setActiveField(null);
    setResults([]);
    setLoading(false);
  };

  const showSuggestions = Boolean(activeField)
    && String(activeField === 'wholesaler' ? companyValue : branchValue).trim().length >= 2;

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label>{label}{required ? ' *' : ''}</Label>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>

      {selectedLabel ? (
        <div className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm flex items-start gap-2">
          <Store className="h-4 w-4 mt-0.5 text-primary shrink-0" />
          <div>
            <div className="font-medium">{selectedLabel}</div>
            <button
              type="button"
              className="mt-1 text-xs text-primary hover:underline"
              onClick={() => emit('', '')}
            >
              Clear selection
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="relative space-y-2">
          <Label htmlFor={wholesalerId}>Wholesaler company</Label>
          <Input
            id={wholesalerId}
            className="h-12"
            value={companyValue}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={activeField === 'wholesaler' && showSuggestions}
            aria-controls={wholesalerListId}
            aria-autocomplete="list"
            placeholder="e.g. CEF, Edmundson, Parr"
            onFocus={() => {
              if (blurTimer.current) clearTimeout(blurTimer.current);
              setActiveField('wholesaler');
            }}
            onBlur={() => {
              blurTimer.current = setTimeout(() => setActiveField(null), 150);
            }}
            onChange={(event) => {
              setActiveField('wholesaler');
              emit(event.target.value, branchValue);
            }}
          />
          <SuggestionList
            open={activeField === 'wholesaler' && showSuggestions}
            loading={loading && activeField === 'wholesaler'}
            results={results}
            listId={wholesalerListId}
            emptyLabel="No company match yet — keep typing or enter the name manually."
            onPick={pickSuggestion}
          />
        </div>

        <div className="relative space-y-2">
          <Label htmlFor={branchId}>Exact branch</Label>
          <Input
            id={branchId}
            className="h-12"
            value={branchValue}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={activeField === 'branch' && showSuggestions}
            aria-controls={branchListId}
            aria-autocomplete="list"
            placeholder="e.g. Birmingham, Huddersfield"
            onFocus={() => {
              if (blurTimer.current) clearTimeout(blurTimer.current);
              setActiveField('branch');
            }}
            onBlur={() => {
              blurTimer.current = setTimeout(() => setActiveField(null), 150);
            }}
            onChange={(event) => {
              setActiveField('branch');
              emit(companyValue, event.target.value);
            }}
          />
          <SuggestionList
            open={activeField === 'branch' && showSuggestions}
            loading={loading && activeField === 'branch'}
            results={results}
            listId={branchListId}
            emptyLabel="No branch/town match yet — keep typing or enter the branch manually."
            onPick={pickSuggestion}
          />
        </div>
      </div>
    </div>
  );
}
