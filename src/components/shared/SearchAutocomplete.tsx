/* Lucian UX/UI Prompt #429 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#429 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './SearchAutocomplete.css';

export type SearchSuggestionKind = 'product' | 'category' | 'doc' | 'project' | 'job' | 'person';

export interface SearchSuggestion {
  id: string;
  label: string;
  meta?: string;
  kind?: SearchSuggestionKind;
}

export interface SearchAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: SearchSuggestion[];
  onSelect?: (suggestion: SearchSuggestion) => void;
  placeholder?: string;
  ariaLabel?: string;
  emptyText?: string;
  maxSuggestions?: number;
  className?: string;
}

function renderHighlighted(text: string, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q);
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function SuggestionIcon({ kind, label }: { kind?: SearchSuggestionKind; label: string }) {
  if (kind === 'person') {
    return (
      <span className="u429-ic is-av" aria-hidden="true">
        {label.charAt(0).toUpperCase()}
      </span>
    );
  }
  if (kind === 'category' || kind === 'project') {
    return (
      <span className="u429-ic" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
          <path d="M8.5 8v8M12 8v5M15.5 8v3" />
        </svg>
      </span>
    );
  }
  if (kind === 'job') {
    return (
      <span className="u429-ic" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <rect x="3.5" y="7" width="17" height="12.5" rx="2.5" />
          <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
        </svg>
      </span>
    );
  }
  if (kind === 'doc') {
    return (
      <span className="u429-ic" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h4" />
        </svg>
      </span>
    );
  }
  return (
    <span className="u429-ic" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
        <line x1="7" y1="7" x2="7.01" y2="7" />
      </svg>
    </span>
  );
}

export function SearchAutocomplete({
  value,
  onChange,
  suggestions,
  onSelect,
  placeholder = 'Tìm kiếm sản phẩm...',
  ariaLabel = 'Tìm kiếm sản phẩm',
  emptyText = 'Không có gợi ý phù hợp',
  maxSuggestions = 4,
  className = '',
}: SearchAutocompleteProps) {
  const uid = useId();
  const listboxId = `${uid}-lb`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pillRef = useRef<HTMLElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [jumpPill, setJumpPill] = useState(false);

  const isMac = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  }, []);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return [];
    return suggestions
      .filter((s) => {
        const labelMatch = s.label.toLowerCase().includes(q);
        const metaMatch = s.meta ? s.meta.toLowerCase().includes(q) : false;
        return labelMatch || metaMatch;
      })
      .sort((a, b) => {
        const aStarts = a.label.toLowerCase().indexOf(q) === 0 ? 0 : 1;
        const bStarts = b.label.toLowerCase().indexOf(q) === 0 ? 0 : 1;
        return aStarts - bStarts;
      })
      .slice(0, maxSuggestions);
  }, [value, suggestions, maxSuggestions]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'f') return;
      const input = inputRef.current;
      // A second press, or a press inside a dialog, falls through to the browser's own find bar.
      if (!input || document.activeElement === input || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      input.focus();
      input.select();
    };
    document.addEventListener('keydown', onGlobalKeyDown);
    return () => document.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (!pillRef.current) return;
    if (jumpPill) {
      pillRef.current.style.transition = 'none';
      void pillRef.current.offsetWidth;
    }
    pillRef.current.style.setProperty('--py', `${Math.max(0, activeIndex) * 40}px`);
    pillRef.current.style.setProperty('--po', activeIndex >= 0 ? '1' : '0');
    if (jumpPill) {
      void pillRef.current.offsetWidth;
      pillRef.current.style.transition = '';
      setJumpPill(false);
    }
  }, [activeIndex, jumpPill]);

  const openList = (nextFiltered: SearchSuggestion[]) => {
    if (!isOpen) setJumpPill(true);
    setIsOpen(true);
    setActiveIndex(nextFiltered.length > 0 ? 0 : -1);
  };

  const handleInputChange = (nextValue: string) => {
    onChange(nextValue);
    const q = nextValue.trim().toLowerCase();
    if (!q) {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }
    const nextList = suggestions
      .filter(
        (s) =>
          s.label.toLowerCase().includes(q) ||
          (s.meta ? s.meta.toLowerCase().includes(q) : false)
      )
      .slice(0, maxSuggestions);
    openList(nextList);
  };

  const handleChoose = (idx: number) => {
    const item = filtered[idx];
    if (!item) return;
    onChange(item.label);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelect?.(item);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && filtered.length > 0) {
      e.preventDefault();
      if (!isOpen) {
        openList(filtered);
        return;
      }
      setJumpPill(false);
      setActiveIndex((prev) => (prev + (e.key === 'ArrowDown' ? 1 : -1) + filtered.length) % filtered.length);
    } else if (e.key === 'Enter' && isOpen && activeIndex >= 0) {
      e.preventDefault();
      handleChoose(activeIndex);
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const liveText = useMemo(() => {
    if (!isOpen || !value.trim()) return '';
    return filtered.length > 0 ? `${filtered.length} gợi ý` : emptyText;
  }, [isOpen, value, filtered.length, emptyText]);

  return (
    <div
      ref={rootRef}
      className={`u429${isOpen ? ' is-open' : ''}${className ? ` ${className}` : ''}`}
      onBlur={(e) => {
        if (e.relatedTarget && !rootRef.current?.contains(e.relatedTarget as Node)) {
          setIsOpen(false);
          setActiveIndex(-1);
        }
      }}
    >
      <div className="u429-w">
        <label className="u429-f">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m20 20-4.2-4.2" />
          </svg>
          <input
            ref={inputRef}
            className="u429-in"
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-autocomplete="list"
            aria-controls={listboxId}
            aria-activedescendant={isOpen && activeIndex >= 0 ? `${uid}-opt-${activeIndex}` : undefined}
            aria-label={ariaLabel}
            placeholder={placeholder}
            value={value}
            onChange={(e) => handleInputChange(e.target.value)}
            onClick={() => {
              if (!isOpen && value.trim()) {
                openList(filtered);
              }
            }}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="u429-kb" aria-hidden="true">
            {isMac ? '⌘F' : 'Ctrl F'}
          </kbd>
        </label>

        <div
          className="u429-dd"
          onMouseDown={(e) => {
            e.preventDefault();
          }}
        >
          <i ref={pillRef} className="u429-pill" aria-hidden="true" />
          <div id={listboxId} className="u429-lb" role="listbox">
            {filtered.length > 0 ? (
              filtered.map((item, idx) => (
                <div
                  key={item.id}
                  id={`${uid}-opt-${idx}`}
                  className="u429-o"
                  role="option"
                  aria-selected={idx === activeIndex}
                  style={{ '--i': idx } as React.CSSProperties}
                  onPointerMove={() => {
                    if (idx !== activeIndex) {
                      setJumpPill(false);
                      setActiveIndex(idx);
                    }
                  }}
                  onClick={() => handleChoose(idx)}
                >
                  <SuggestionIcon kind={item.kind} label={item.label} />
                  <span className="u429-t">{renderHighlighted(item.label, value)}</span>
                  {item.meta && <span className="u429-m">{item.meta}</span>}
                  <span className="u429-en" aria-hidden="true">
                    ↵
                  </span>
                </div>
              ))
            ) : (
              <div className="u429-no">{emptyText}</div>
            )}
          </div>
        </div>
      </div>
      <p className="u429-live" role="status">
        {liveText}
      </p>
    </div>
  );
}
