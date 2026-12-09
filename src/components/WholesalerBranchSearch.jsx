import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  bestPrefixCompletion,
  branchCandidatesForCompany,
  loadWholesalerAutocompleteDirectory,
} from '@/lib/wholesalerAutocomplete';

/**
 * Inline autocomplete (no blocking dropdown):
 * type "CE" → completes to "CEF" with the remainder selected;
 * type "Birmi" → completes to "Birmingham".
 * Keep typing to replace the suggestion, or leave a free-text value if nothing matches.
 */
export default function WholesalerBranchSearch({
  wholesaler = '',
  branch = '',
  onChange,
  idPrefix,
  label = 'Preferred wholesaler and exact branch',
  hint = 'Start typing and we finish known names for you (CE → CEF, Birmi → Birmingham). You can always keep typing your own value.',
  required = false,
}) {
  const reactId = useId();
  const prefix = idPrefix || `wholesaler-${reactId.replace(/:/g, '')}`;
  const wholesalerId = `${prefix}-company`;
  const branchId = `${prefix}-branch`;

  const [directory, setDirectory] = useState({ companies: [], branches: [] });
  const companyRef = useRef(null);
  const branchRef = useRef(null);
  const skipCompanyComplete = useRef(false);
  const skipBranchComplete = useRef(false);
  const pendingSelect = useRef(null);

  useEffect(() => {
    let cancelled = false;
    loadWholesalerAutocompleteDirectory().then((data) => {
      if (!cancelled) setDirectory(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const companyValue = String(wholesaler || '');
  const branchValue = String(branch || '');
  const branchOptions = useMemo(
    () => branchCandidatesForCompany(directory, companyValue),
    [directory, companyValue],
  );

  useLayoutEffect(() => {
    const pending = pendingSelect.current;
    if (!pending) return;
    pendingSelect.current = null;
    const node = pending.field === 'company' ? companyRef.current : branchRef.current;
    if (!node) return;
    try {
      node.setSelectionRange(pending.start, pending.end);
    } catch {
      // Some browsers ignore selection on unfocused inputs.
    }
  }, [companyValue, branchValue]);

  const emit = (nextWholesaler, nextBranch) => {
    onChange?.({
      wholesaler: nextWholesaler,
      branch: nextBranch,
    });
  };

  const applyCompletion = (field, typed, candidates) => {
    const completed = bestPrefixCompletion(typed, candidates);
    if (!completed || completed === typed) return null;
    const caseOnly = completed.toLocaleLowerCase('en-GB') === typed.toLocaleLowerCase('en-GB');
    // Predictive remainder stays selected; case-only corrections leave the caret at the end.
    pendingSelect.current = {
      field,
      start: caseOnly ? completed.length : typed.length,
      end: completed.length,
    };
    return completed;
  };

  const onCompanyChange = (event) => {
    const typed = event.target.value;
    const caretAtEnd = event.target.selectionStart === typed.length && event.target.selectionEnd === typed.length;
    if (skipCompanyComplete.current || !caretAtEnd) {
      skipCompanyComplete.current = false;
      emit(typed, branchValue);
      return;
    }
    const completed = applyCompletion('company', typed, directory.companies || []);
    emit(completed || typed, branchValue);
  };

  const onBranchChange = (event) => {
    const typed = event.target.value;
    const caretAtEnd = event.target.selectionStart === typed.length && event.target.selectionEnd === typed.length;
    if (skipBranchComplete.current || !caretAtEnd) {
      skipBranchComplete.current = false;
      emit(companyValue, typed);
      return;
    }
    const completed = applyCompletion('branch', typed, branchOptions);
    emit(companyValue, completed || typed);
  };

  const markSkipOnDelete = (field) => (event) => {
    if (event.key === 'Backspace' || event.key === 'Delete' || event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (field === 'company') skipCompanyComplete.current = true;
      else skipBranchComplete.current = true;
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label>{label}{required ? ' *' : ''}</Label>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={wholesalerId}>Wholesaler company</Label>
          <Input
            ref={companyRef}
            id={wholesalerId}
            className="h-12"
            value={companyValue}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="e.g. CEF"
            onKeyDown={markSkipOnDelete('company')}
            onChange={onCompanyChange}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={branchId}>Exact branch</Label>
          <Input
            ref={branchRef}
            id={branchId}
            className="h-12"
            value={branchValue}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="e.g. Birmingham"
            onKeyDown={markSkipOnDelete('branch')}
            onChange={onBranchChange}
          />
        </div>
      </div>
    </div>
  );
}
