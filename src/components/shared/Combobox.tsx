import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, LoaderCircle, Plus } from 'lucide-react';

export interface ComboboxOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** Options of one group must be adjacent. */
  group?: string;
}

export interface ComboboxProps {
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  /** Accessible name when no visible label is provided. */
  ariaLabel?: string;
  label?: ReactNode;
  placeholder?: string;
  disabled?: boolean;
  name?: string;
  id?: string;
  error?: ReactNode;
  helperText?: ReactNode;
  className?: string;
  surfaceClassName?: string;
  menuClassName?: string;
  size?: 'sm' | 'md';
  /** Let the user type to filter the options. */
  searchable?: boolean;
  /**
   * Let the user type and offer to add the text when no option has that name.
   * The caller selects the new value and reports failures; rejecting keeps the text for correction.
   */
  onCreate?: (text: string) => void | Promise<void>;
  /** What is being added, e.g. "thương hiệu". */
  createLabel?: string;
  /** Also offer to add before anything is typed, for values entered in a separate dialog. */
  createOnEmpty?: boolean;
  maxLength?: number;
  /** Shown when the typed text matches nothing and cannot be added. */
  noMatchText?: string;
  /** 'grid' suits many short options such as sizes. */
  layout?: 'list' | 'grid';
}

type MenuItem = ComboboxOption & { create?: boolean };

const foldCase = (text: string) => text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi-VN');
const foldAccents = (text: string) => foldCase(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/** A controlled combobox with keyboard and form support; select-only unless searchable or onCreate is set. */
export function Combobox({ options, value, onChange, ariaLabel, label, placeholder = 'Chọn một mục', disabled = false, name, id, error, helperText, className, surfaceClassName = 'bg-white', menuClassName = 'max-h-60', size = 'md', searchable = false, onCreate, createLabel = 'mục', createOnEmpty = false, maxLength, noMatchText = 'Không tìm thấy mục phù hợp', layout = 'list' }: ComboboxProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listId = `${inputId}-list`;
  const descriptionId = `${inputId}-description`;
  const rootRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef('');
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Text being typed; null shows the selected label.
  const [query, setQuery] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [placement, setPlacement] = useState<'bottom' | 'top'>('bottom');
  const [menuPosition, setMenuPosition] = useState<{ left: number; width: number; top?: number; bottom?: number } | null>(null);
  const editable = searchable || Boolean(onCreate);
  const selected = options.find((option) => option.value === value);
  const findExact = (text: string) => options.find((option) => !option.disabled && foldCase(option.label) === foldCase(text));

  function itemsFor(text: string): MenuItem[] {
    const search = foldAccents(text);
    const matches = search ? options.filter((option) => foldAccents(option.label).includes(search)) : options;
    if (!onCreate || (search ? findExact(text) : !createOnEmpty)) return matches;
    return [...matches, { value: '__create__', label: search ? `Thêm ${createLabel} "${text.trim()}"` : `Thêm ${createLabel} mới`, create: true }];
  }

  const items: MenuItem[] = editable ? itemsFor(query ?? '') : options;
  const selectedIndex = items.findIndex((option) => option.value === value);

  const updateMenuPosition = useCallback(() => {
    const control = controlRef.current;
    if (!control || typeof window === 'undefined') return;
    const rect = control.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const nextPlacement = spaceBelow < 240 && spaceAbove > spaceBelow ? 'top' : 'bottom';
    const minWidth = size === 'sm' ? 144 : 176;
    const maxWidth = Math.max(0, window.innerWidth - 16);
    const width = Math.min(Math.max(rect.width, minWidth), maxWidth || rect.width);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setPlacement(nextPlacement);
    setMenuPosition(
      nextPlacement === 'top'
        ? { left, width, bottom: window.innerHeight - rect.top + 6 }
        : { left, width, top: rect.bottom + 6 },
    );
  }, [size]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!rootRef.current?.contains(target) && !listRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const onScrollOrResize = (event: Event) => {
      if (event.type === 'scroll' && listRef.current?.contains(event.target as Node | null)) {
        return;
      }
      updateMenuPosition();
    };
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => () => { if (searchTimer.current) clearTimeout(searchTimer.current); }, []);

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  useEffect(() => {
    if (!open || active < 0) return;
    const list = listRef.current;
    const optionEl = document.getElementById(`${listId}-option-${active}`);
    if (!list || !optionEl) return;
    const top = optionEl.offsetTop;
    const bottom = top + optionEl.offsetHeight;
    if (top < list.scrollTop) {
      list.scrollTop = top;
    } else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }, [open, active, listId]);

  function enabledFrom(start: number, direction: 1 | -1) {
    if (!items.length) return -1;
    for (let offset = 0; offset < items.length; offset++) {
      const index = (start + direction * offset + items.length * 2) % items.length;
      if (!items[index].disabled) return index;
    }
    return -1;
  }

  function showMenu() {
    updateMenuPosition();
    const initial = selectedIndex >= 0 && !items[selectedIndex].disabled ? selectedIndex : enabledFrom(0, 1);
    setActive(initial);
    setOpen(true);
  }

  function choose(index: number) {
    const option = items[index];
    if (!option || option.disabled || creating) return;
    if (option.create) { void create(); return; }
    onChange(option.value);
    setOpen(false);
    setQuery(null);
    controlRef.current?.focus();
  }

  async function create() {
    if (!onCreate) return;
    setCreating(true);
    try {
      await onCreate((query ?? '').trim());
      setOpen(false);
      setQuery(null);
    } catch {
      // The caller has reported the failure; keep the text so it can be corrected.
    } finally { setCreating(false); }
  }

  function onType(text: string) {
    setQuery(text);
    const next = itemsFor(text);
    const exact = findExact(text);
    setActive(!text.trim() ? -1 : exact ? next.indexOf(exact) : next.findIndex((option) => !option.disabled));
    updateMenuPosition();
    setOpen(true);
  }

  /** Leaving the field accepts an exact name or a cleared field, and otherwise restores the selection. */
  function settleText() {
    if (query === null || creating) return;
    const exact = findExact(query);
    if (!query.trim()) { if (value) onChange(''); }
    else if (exact && exact.value !== value) onChange(exact.value);
    setQuery(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) { showMenu(); return; }
      setActive(enabledFrom(active < 0 ? (direction === 1 ? 0 : items.length - 1) : active + direction, direction));
    } else if (!editable && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      if (!open) setOpen(true);
      setActive(enabledFrom(event.key === 'Home' ? 0 : items.length - 1, event.key === 'Home' ? 1 : -1));
    } else if (event.key === 'Enter' || (!editable && event.key === ' ')) {
      event.preventDefault();
      if (open) choose(active); else showMenu();
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      // Close only the menu, not the dialog around it.
      event.stopPropagation();
      setOpen(false);
      setQuery(null);
    } else if (event.key === 'Tab') {
      setOpen(false);
    } else if (!editable && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const prefix = `${searchRef.current}${event.key}`.toLocaleLowerCase('vi-VN');
      searchRef.current = prefix;
      if (searchTimer.current) clearTimeout(searchTimer.current);
      searchTimer.current = setTimeout(() => { searchRef.current = ''; }, 700);
      const index = options.findIndex((option) => !option.disabled && option.label.toLocaleLowerCase('vi-VN').startsWith(prefix));
      if (index >= 0) { setActive(index); setOpen(true); }
    }
  }

  const menuList = open && (
    <ul
      ref={listRef}
      id={listId}
      role="listbox"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : inputId}
      style={typeof document !== 'undefined' && menuPosition ? {
        position: 'fixed',
        left: `${menuPosition.left}px`,
        width: `${menuPosition.width}px`,
        ...(menuPosition.top !== undefined ? { top: `${menuPosition.top}px` } : { bottom: `${menuPosition.bottom}px` }),
      } : undefined}
      className={`animate-inv-fade-in z-[1200] ${menuClassName} overflow-y-auto rounded-xl border border-border ${surfaceClassName} p-1.5 shadow-lg ${layout === 'grid' ? 'grid grid-cols-4 gap-1' : ''} ${
        typeof document !== 'undefined' && menuPosition
          ? 'fixed'
          : `absolute w-full max-w-[calc(100vw-2rem)] ${size === 'sm' ? 'min-w-36' : 'min-w-44'} ${placement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`
      }`}
    >
      {items.length === 0 && <li className="col-span-full px-3 py-2 text-sm text-muted">{query?.trim() ? noMatchText : 'Không có lựa chọn'}</li>}
      {items.map((option, index) => <Fragment key={option.value}>
        {option.group && option.group !== items[index - 1]?.group && <li role="presentation" className="col-span-full px-3 pb-1 pt-2 text-xs font-semibold text-muted">{option.group}</li>}
        <li
        id={`${listId}-option-${index}`}
        role="option"
        tabIndex={-1}
        aria-selected={option.value === value}
        aria-disabled={option.disabled || undefined}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => { if (!option.disabled) setActive(index); }}
        onClick={() => choose(index)}
        className={`flex items-center gap-2 rounded-lg transition-all duration-150 ease-out select-none ${option.create ? 'col-span-full text-brand-highlight' : layout === 'grid' ? 'justify-center !px-1 text-center' : 'justify-between'} ${option.create && items.length > 1 ? 'mt-1 border-t border-border/70' : ''} ${size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2.5 text-sm'} ${
          option.disabled
            ? 'cursor-not-allowed text-muted/50'
            : `cursor-pointer active:scale-[0.98] ${
                active === index
                  ? `bg-brand-pink-surface text-brand-highlight font-semibold shadow-xs ${layout === 'grid' ? '' : 'translate-x-1'}`
                  : option.value === value
                    ? 'bg-brand-pink-surface/60 text-brand-highlight font-medium'
                    : `text-ink hover:bg-brand-pink-surface/40 hover:text-brand-highlight ${layout === 'grid' ? '' : 'hover:translate-x-0.5'}`
              }`
        }`}
      >
        {option.create && (creating
          ? <LoaderCircle size={16} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          : <Plus size={16} className="shrink-0" aria-hidden="true" />)}
        <span className="min-w-0 break-words">{option.label}</span>
        {layout === 'list' && !option.create && option.value === value && (
          <Check size={size === 'sm' ? 14 : 16} className="shrink-0 text-brand-highlight animate-inv-pop" aria-hidden="true" />
        )}
      </li></Fragment>)}
    </ul>
  );

  const controlProps = {
    id: inputId,
    role: 'combobox',
    'aria-label': ariaLabel,
    'aria-expanded': open,
    'aria-haspopup': 'listbox',
    'aria-controls': open ? listId : undefined,
    'aria-activedescendant': open && active >= 0 && active < items.length ? `${listId}-option-${active}` : undefined,
    'aria-invalid': Boolean(error) || undefined,
    'aria-describedby': error || helperText ? descriptionId : undefined,
    disabled,
    onKeyDown,
  } as const;
  const controlClass = `w-full border ${surfaceClassName} text-left text-ink outline-none transition focus-visible:ring-2 focus-visible:ring-brand-pink/40 disabled:cursor-not-allowed disabled:bg-surface-dashboard disabled:opacity-70 ${size === 'sm' ? 'min-h-7 rounded-lg px-2.5 py-1 text-[11px] font-semibold' : 'h-11 min-h-11 rounded-xl px-3.5 py-2.5 text-sm'} ${error ? 'border-state-danger' : open ? 'border-brand-pink-focus' : 'border-border hover:border-brand-pink-focus'}`;
  const chevronClass = `shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`;

  return (
    <div
      ref={rootRef}
      className={className}
      onBlur={(event) => {
        const related = event.relatedTarget as Node | null;
        if (!event.currentTarget.contains(related) && !listRef.current?.contains(related)) {
          setOpen(false);
          settleText();
        }
      }}
    >
      {label && <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold leading-4 text-ink">{label}</label>}
      <div className="relative">
        {editable ? <>
          <input
            {...controlProps}
            ref={controlRef as Ref<HTMLInputElement>}
            type="text"
            autoComplete="off"
            aria-autocomplete="list"
            aria-busy={creating || undefined}
            readOnly={creating}
            maxLength={maxLength}
            placeholder={placeholder}
            value={query ?? selected?.label ?? ''}
            onClick={(event) => { if (!open) { showMenu(); event.currentTarget.select(); } }}
            onChange={(event) => onType(event.target.value)}
            className={`${controlClass} truncate !pr-9 placeholder:text-muted placeholder:opacity-100`}
          />
          <ChevronDown size={size === 'sm' ? 13 : 16} aria-hidden="true" className={`pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 ${chevronClass}`} />
        </> : <button
          {...controlProps}
          ref={controlRef as Ref<HTMLButtonElement>}
          type="button"
          onClick={() => { if (open) setOpen(false); else showMenu(); }}
          className={`flex items-center justify-between ${size === 'sm' ? 'gap-1.5' : 'gap-3'} ${controlClass}`}
        >
          <span className={selected ? 'min-w-0 truncate' : 'min-w-0 truncate text-muted'}>{selected?.label ?? placeholder}</span>
          <ChevronDown size={size === 'sm' ? 13 : 16} aria-hidden="true" className={chevronClass} />
        </button>}
        {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
        {menuList && (typeof document !== 'undefined' && menuPosition ? createPortal(menuList, document.body) : menuList)}
      </div>
      {(error || helperText) && <p id={descriptionId} className={`mt-1.5 text-xs ${error ? 'text-state-danger' : 'text-muted'}`}>{error || helperText}</p>}
    </div>
  );
}
