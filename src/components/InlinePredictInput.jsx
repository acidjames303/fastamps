import { useLayoutEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { bestPrefixCompletion } from '@/lib/wholesalerAutocomplete';

/**
 * Single-field inline prediction: type a prefix, get directory casing + remainder selected.
 * Free-text always allowed (Backspace/Delete skips the next completion).
 * When the typed value already equals a finished place name, prediction stops — no clunky re-append.
 */
export default function InlinePredictInput({
  value = '',
  onChange,
  candidates = [],
  minChars = 1,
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
    const node = event.target;
    const typed = node.value;
    // Only predict when the caret is at the end (not mid-edit).
    const caretAtEnd = node.selectionStart === typed.length && node.selectionEnd === typed.length;
    if (skipComplete.current || !caretAtEnd) {
      skipComplete.current = false;
      onChange?.(typed);
      return;
    }
    const completed = bestPrefixCompletion(typed, candidates, { minChars });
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
    if (event.key === 'Backspace' || event.key === 'Delete' || event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      skipComplete.current = true;
    }
    // Accept the current suggestion as-is (clear selection) without extending further.
    if (event.key === 'Escape' || event.key === 'Enter' || event.key === 'Tab') {
      const node = inputRef.current;
      if (node && node.selectionStart !== node.selectionEnd) {
        const end = node.selectionEnd;
        requestAnimationFrame(() => {
          try {
            node.setSelectionRange(end, end);
          } catch {
            // ignore
          }
        });
      }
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
