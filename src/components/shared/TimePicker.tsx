import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Clock3 } from 'lucide-react';

const PANEL_WIDTH = 264;
const DIAL_SIZE = 224;
const OUTER_RADIUS = 92;
const INNER_RADIUS = 58;
const pad = (value: number) => String(value).padStart(2, '0');

interface DialMark { value: string; angle: number; radius: number }

// The outer ring holds 01-12 and the inner ring 13-00, so all 24 hours fit on one face.
const HOUR_MARKS: DialMark[] = Array.from({ length: 24 }, (_, index) => ({ value: pad((index + 1) % 24), angle: (index + 1) * 30, radius: index < 12 ? OUTER_RADIUS : INNER_RADIUS }));
const MINUTE_MARKS: DialMark[] = Array.from({ length: 12 }, (_, index) => ({ value: pad(index * 5), angle: index * 30, radius: OUTER_RADIUS }));

function dialPoint(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180;
  return { x: DIAL_SIZE / 2 + radius * Math.sin(radians), y: DIAL_SIZE / 2 - radius * Math.cos(radians) };
}
const KEY_STEP = 5;

/** Accepts 9:00, 09:00, 900 and 0900. Returns HH:mm, or null when it is not a time of day. */
export function parseTime(value: string): string | null {
  const match = /^(\d{1,2}):?(\d{2})$/.exec(value.trim());
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

/** Formats a time as it is typed: 12 becomes 12:, 1230 becomes 12:30 and 9 becomes 09:. */
export function formatTimeInput(value: string): string {
  const typed = value.replace(/[^\d:]/g, '').replace(/^:+/, '');
  const digits = typed.replace(/:/g, '');
  const withColon = /^(\d{1,2}):/.exec(typed);
  let hour: string;
  let rest: string;
  if (withColon && Number(withColon[1]) <= 23) {
    hour = withColon[1].padStart(2, '0');
    rest = digits.slice(withColon[1].length);
  } else if (digits.length < 2 && !(Number(digits) > 2)) {
    return digits;
  } else if (Number(digits[0]) > 2 || Number(digits.slice(0, 2)) > 23) {
    hour = `0${digits[0]}`;
    rest = digits.slice(1);
  } else {
    hour = digits.slice(0, 2);
    rest = digits.slice(2);
  }
  return `${hour}:${Number(rest[0]) > 5 ? '' : rest.slice(0, 2)}`;
}

/** Moves a time by some minutes, staying within the same day. */
export function shiftTime(value: string, minutes: number): string {
  const [hour, minute] = value.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, Math.max(0, hour * 60 + minute + minutes));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export interface TimePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: ReactNode;
  ariaLabel?: string;
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  error?: ReactNode;
  helperText?: ReactNode;
  className?: string;
}

/** Controlled 24-hour time field. Values passed to the caller and forms use HH:mm. */
export function TimePicker({ value, onChange, label, ariaLabel, id, name, required = false, disabled = false, error, helperText, className = '' }: TimePickerProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = `${inputId}-description`;
  const panelId = `${inputId}-panel`;
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastEmitted = useRef(value);
  const [draft, setDraft] = useState(value);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'hour' | 'minute'>('hour');
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const [hour, minute] = value ? value.split(':') : ['', ''];
  const invalid = Boolean(draft) && !parseTime(draft);

  useEffect(() => {
    if (value !== lastEmitted.current) setDraft(value);
    lastEmitted.current = value;
  }, [value]);

  useEffect(() => {
    inputRef.current?.setCustomValidity(invalid ? 'Vui lòng nhập giờ hợp lệ từ 00:00 đến 23:59.' : '');
  }, [invalid]);

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  const updatePosition = useCallback(() => {
    const field = fieldRef.current?.getBoundingClientRect();
    const height = panelRef.current?.offsetHeight ?? 0;
    if (!field) return;
    const below = field.bottom + 6;
    const above = field.top - height - 6;
    const preferred = below + height > window.innerHeight - 8 && field.top > window.innerHeight - field.bottom ? above : below;
    setPosition({
      left: Math.max(8, Math.min(field.left, window.innerWidth - PANEL_WIDTH - 8)),
      top: Math.max(8, Math.min(preferred, window.innerHeight - height - 8)),
    });
  }, []);

  // The panel is portalled so that a scrolling modal body cannot clip it.
  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!fieldRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  function emit(next: string) {
    lastEmitted.current = next;
    onChange(next);
  }

  function select(next: string) {
    setDraft(next);
    emit(next);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      select(value ? shiftTime(value, event.key === 'ArrowUp' ? KEY_STEP : -KEY_STEP) : '08:00');
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === 'Enter' && open && event.target === inputRef.current) {
      event.preventDefault();
      setOpen(false);
    }
  }

  const pickingHour = step === 'hour';
  const marks = pickingHour ? HOUR_MARKS : MINUTE_MARKS;
  const current = pickingHour ? hour : minute;
  // Typed minutes such as 07 have no mark of their own, but the hand still points at them.
  const hand = !current ? null : pickingHour
    ? HOUR_MARKS.find(mark => mark.value === hour) ?? null
    : { value: minute, angle: Number(minute) * 6, radius: OUTER_RADIUS };
  const tip = hand && dialPoint(hand.angle, hand.radius);
  const segmentClass = (active: boolean) => `rounded-lg px-2.5 py-1 transition ${active ? 'bg-brand-pink-light text-brand-highlight' : 'text-ink hover:bg-brand-pink-surface'}`;
  const actionClass = 'rounded-lg px-2 py-1.5 hover:bg-brand-pink-surface';

  // Focus stays on the field while the panel is used; typing and arrow keys cover the keyboard.
  const panel = open && <div
    ref={panelRef}
    id={panelId}
    role="group"
    aria-label="Chọn giờ"
    onMouseDown={event => event.preventDefault()}
    style={{ position: 'fixed', width: PANEL_WIDTH, ...position }}
    className="animate-inv-fade-in z-[1200] max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl border border-border bg-white p-3 shadow-xl"
  >
    <div className="mb-3 flex items-center justify-center gap-1 text-2xl font-semibold tabular-nums">
      <button type="button" tabIndex={-1} aria-label="Chọn giờ trên đồng hồ" aria-pressed={pickingHour} onClick={() => setStep('hour')} className={segmentClass(pickingHour)}>{hour || '--'}</button>
      <span aria-hidden="true" className="text-muted">:</span>
      <button type="button" tabIndex={-1} disabled={!hour} aria-label="Chọn phút trên đồng hồ" aria-pressed={!pickingHour} onClick={() => setStep('minute')} className={`${segmentClass(!pickingHour)} disabled:cursor-not-allowed disabled:opacity-50`}>{minute || '--'}</button>
    </div>
    <div className="relative mx-auto rounded-full bg-brand-pink-surface" style={{ width: DIAL_SIZE, height: DIAL_SIZE }}>
      <svg aria-hidden="true" width={DIAL_SIZE} height={DIAL_SIZE} className="pointer-events-none absolute inset-0 text-button-pastel">
        {tip && <>
          <line x1={DIAL_SIZE / 2} y1={DIAL_SIZE / 2} x2={tip.x} y2={tip.y} stroke="currentColor" strokeWidth={2} />
          <circle cx={tip.x} cy={tip.y} r={marks.some(mark => mark.value === current) ? 16 : 5} fill="currentColor" />
        </>}
        <circle cx={DIAL_SIZE / 2} cy={DIAL_SIZE / 2} r={4} fill="currentColor" />
      </svg>
      {marks.map(mark => {
        const { x, y } = dialPoint(mark.angle, mark.radius);
        const selected = mark.value === current;
        return <button
          key={mark.value}
          type="button"
          tabIndex={-1}
          aria-label={`${mark.value} ${pickingHour ? 'giờ' : 'phút'}`}
          aria-pressed={selected}
          onClick={() => {
            if (pickingHour) { select(`${mark.value}:${minute || '00'}`); setStep('minute'); }
            else { select(`${hour}:${mark.value}`); setOpen(false); }
          }}
          style={{ left: x - 16, top: y - 16 }}
          className={`absolute size-8 rounded-full tabular-nums transition-colors ${mark.radius === INNER_RADIUS ? 'text-xs' : 'text-sm'} ${selected ? 'font-bold text-brand-ink' : `hover:bg-brand-pink-light hover:text-brand-highlight ${mark.radius === INNER_RADIUS ? 'text-muted' : 'text-ink'}`}`}
        >{mark.value}</button>;
      })}
    </div>
    <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-xs font-semibold text-brand-highlight">
      <button type="button" tabIndex={-1} onClick={() => { select(''); setOpen(false); }} className={actionClass}>Xóa</button>
      <button type="button" tabIndex={-1} onClick={() => setOpen(false)} className={actionClass}>Xong</button>
    </div>
  </div>;

  return <div className={`min-w-0 ${className}`} onKeyDown={onKeyDown} onBlur={event => {
    const next = event.relatedTarget as Node | null;
    if (!fieldRef.current?.contains(next) && !panelRef.current?.contains(next)) setOpen(false);
  }}>
    {label && <label htmlFor={inputId} className="mb-2 block text-xs font-medium leading-normal text-ink">{label}</label>}
    <div ref={fieldRef} className={`flex items-center rounded-control border transition-colors focus-within:ring-2 focus-within:ring-brand-pink/25 ${disabled ? 'bg-surface-dashboard opacity-70' : 'bg-white'} ${error ? 'border-state-danger' : open ? 'border-brand-pink-focus' : 'border-border focus-within:border-brand-pink-focus hover:border-brand-lavender'}`}>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={5}
        placeholder="--:--"
        value={draft}
        required={required}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={Boolean(error) || invalid || undefined}
        aria-describedby={error || helperText ? descriptionId : undefined}
        onChange={event => {
          const { value: typed, selectionStart } = event.target;
          // Leave deletions and edits in the middle alone so the colon can be removed and the caret does not jump.
          const next = typed.length > draft.length && selectionStart === typed.length ? formatTimeInput(typed) : typed;
          setDraft(next);
          emit(parseTime(next) ?? '');
        }}
        onBlur={() => { const next = parseTime(draft); if (next) setDraft(next); }}
        className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm leading-normal tabular-nums text-ink outline-none placeholder:text-muted disabled:cursor-not-allowed"
      />
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={`Chọn ${typeof label === 'string' ? label.toLocaleLowerCase('vi-VN') : 'giờ'}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => { triggerRef.current?.focus(); setStep('hour'); setOpen(current => !current); }}
        className="mr-1.5 rounded-lg p-1.5 text-brand-highlight hover:bg-brand-pink-light focus-visible:outline-2 focus-visible:outline-brand-pink-focus disabled:cursor-not-allowed"
      ><Clock3 size={18} aria-hidden="true" /></button>
    </div>
    {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
    {(error || helperText) && <p id={descriptionId} className={`mt-1.5 text-xs ${error ? 'text-state-danger' : 'text-muted'}`}>{error || helperText}</p>}
    {panel && createPortal(panel, document.body)}
  </div>;
}
