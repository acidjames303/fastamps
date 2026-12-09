import { useLayoutEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { bestPrefixCompletion } from '@/lib/wholesalerAutocomplete';

/**
 * Single-field inline prediction: type a prefix, get directory casing + remainder selected.
 * Free-text always allowed (Backspace/Delete skips the next completion).
 */
export default function InlinePredictInput({
  value = '',
  onChange,
  candidates = [],
  id,
  className,
  placeholder,
  required = false,
  autoComplete = 'off',
}) {
  const inputRef = useRef(null);
  const skipComplete = useRef(false);
  const pendingSelect = useRef(null);
  const current = String(value || '');

  useLayoutEffect(() => {
    const pending = pendingSelect.current;
    if (!pending) return;
    pendingSelect.current = null;
    const node = inputRef.current;
    if (!node) return;
    try {
      node.setSelectionRange(pending.start, pending.end);
    } catch {
      // Some browsers ignore selection on unfocused inputs.
    }
  }, [current]);

  const handleChange = (event) => {
    const typed = event.target.value;
    if (skipComplete.current) {
      skipComplete.current = false;
      onChange?.(typed);
      return;
    }
    const completed = bestPrefixCompletion(typed, candidates);
    if (!completed || completed === typed) {
      onChange?.(typed);
      return;
    }
    const caseOnly = completed.toLocaleLowerCase('en-GB') === typed.toLocaleLowerCase('en-GB');
    pendingSelect.current = {
      start: caseOnly ? completed.length : typed.length,
      end: completed.length,
    };
    onChange?.(completed);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Backspace' || event.key === 'Delete') {
      skipComplete.current = true;
    }
  };

  return (
    <Input
      ref={inputRef}
      id={id}
      className={className}
      value={current}
      autoComplete={autoComplete}
      autoCorrect="off"
      spellCheck={false}
      placeholder={placeholder}
      required={required}
      onKeyDown={onKeyDown}
      onChange={handleChange}
    />
  );
}
