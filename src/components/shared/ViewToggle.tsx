import type { ReactNode } from 'react';
import { joinClasses } from './joinClasses';

export interface ViewToggleOption<T extends string> { value: T; label: string; icon?: ReactNode; title?: string }
export interface ViewToggleProps<T extends string> {
  options: readonly ViewToggleOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  /** Cùng chiều cao với Button và Input cùng cỡ để đặt chung một hàng. */
  size?: 'sm' | 'md';
  className?: string;
}

/** Cụm nút chuyển chế độ xem, phần đang chọn trượt sang ô mới. */
export function ViewToggle<T extends string>({ options, value, onChange, ariaLabel, size = 'md', className }: ViewToggleProps<T>) {
  const index = Math.max(0, options.findIndex(option => option.value === value));
  return <div role="group" aria-label={ariaLabel} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    className={joinClasses('relative grid shrink-0 rounded-control border border-border bg-surface-dashboard p-1', size === 'sm' ? 'h-9' : 'h-11', className)}>
    <span aria-hidden="true" style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-md bg-white shadow-2xs transition-transform duration-200 ease-out motion-reduce:transition-none" />
    {options.map(option => <button key={option.value} type="button" aria-pressed={option.value === value} title={option.title} onClick={() => onChange(option.value)}
      className={joinClasses('relative z-10 inline-flex h-full cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-highlight',
        option.value === value ? 'text-brand-ink' : 'text-text-secondary hover:text-brand-ink')}>
      {option.icon}{option.label}
    </button>)}
  </div>;
}
