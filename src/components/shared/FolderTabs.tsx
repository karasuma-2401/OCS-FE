import { Fragment } from 'react';

export interface FolderTab<T extends string> { id: T; label: string }
export interface FolderTabsProps<T extends string> {
  tabs: readonly FolderTab<T>[];
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}

const RIGHT_SHAPE = 'M 0,0 C 12,0 16,14 20,26 C 24,38 25,48 28,48 L 0,48 Z';
const RIGHT_EDGE = 'M 0,0.5 C 12,0.5 16,14 20,26 C 24,38 25,47.5 28,47.5';
const LEFT_SHAPE = 'M 24,0 C 14,0 10,14 6,26 C 2,38 1,48 0,48 L 24,48 Z';
const LEFT_EDGE = 'M 0,47.5 C 1,47.5 2,38 6,26 C 10,14 14,0.5 24,0.5';

function Wing({ side, active }: { side: 'left' | 'right'; active: boolean }) {
  const right = side === 'right';
  return <div className={`pointer-events-none absolute top-0 h-full ${right ? 'right-[-27px] w-7' : 'left-[-23px] w-6'} ${active ? 'z-30' : ''}`}>
    <svg className="h-full w-full overflow-visible" viewBox={right ? '0 0 28 48' : '0 0 24 48'} preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path d={right ? RIGHT_SHAPE : LEFT_SHAPE} fill={active ? 'var(--color-surface-default)' : 'var(--color-brand-pink-light)'}
        className={active ? undefined : 'transition-colors group-hover:fill-brand-pink-hover-soft'} />
      {active && <path d={right ? RIGHT_EDGE : LEFT_EDGE} stroke="var(--color-brand-lavender)" strokeOpacity="0.4" strokeWidth="1" strokeLinecap="round" />}
    </svg>
  </div>;
}

/** Tab dạng bìa hồ sơ, đặt ngay trên một Card có `!rounded-tl-none !bg-surface-default`. */
export function FolderTabs<T extends string>({ tabs, value, onChange, ariaLabel }: FolderTabsProps<T>) {
  // Nhiều tab thì thu gọn lề để vừa màn hình hẹp hơn.
  const crowded = tabs.length > 2;
  return <div className="relative z-10 -mb-px flex items-end overflow-x-auto overflow-y-hidden pr-8 [scrollbar-width:none]" role="tablist" aria-label={ariaLabel}>
    {tabs.map((tab, index) => {
      const active = tab.id === value;
      const first = index === 0;
      return <Fragment key={tab.id}>
        {!first && <div className="w-7 shrink-0 sm:w-8" />}
        <button
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(tab.id)}
          className={`group relative inline-flex shrink-0 cursor-pointer select-none items-center gap-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-highlight ${crowded ? 'px-4 xl:px-7' : 'px-5 sm:px-7'} ${active
            ? 'z-20 h-12 font-bold text-brand-ink'
            : 'z-10 h-11 font-medium text-brand-highlight hover:text-brand-ink'}`}
        >
          <div className={`absolute inset-0 transition-colors ${active
            ? `border-t border-brand-lavender/40 bg-surface-default drop-shadow-[0_-2px_3px_rgba(0,0,0,0.08)] ${first ? 'rounded-tl-2xl border-l' : ''}`
            : 'rounded-tl-2xl bg-brand-pink-light group-hover:bg-brand-pink-hover-soft'}`}>
            {active && !first && <Wing side="left" active />}
            <Wing side="right" active={active} />
            {/* Che đường viền giữa tab đang chọn và Card bên dưới */}
            {active && <div className={`pointer-events-none absolute -bottom-[2px] right-[-27px] z-20 h-[3px] bg-surface-default ${first ? 'left-[1px]' : 'left-[-23px]'}`} />}
          </div>
          <span className="relative z-30 whitespace-nowrap text-xs sm:text-sm">{tab.label}</span>
        </button>
      </Fragment>;
    })}
  </div>;
}
