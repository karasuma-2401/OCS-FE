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

function Wing({ side, edge = false }: { side: 'left' | 'right'; edge?: boolean }) {
  const right = side === 'right';
  return <svg className={`absolute top-0 h-full overflow-visible ${right ? 'right-[-27px] w-7' : 'left-[-23px] w-6'}`}
    viewBox={right ? '0 0 28 48' : '0 0 24 48'} preserveAspectRatio="none" fill="none">
    <path d={right ? RIGHT_SHAPE : LEFT_SHAPE} fill="currentColor" />
    {edge && <path d={right ? RIGHT_EDGE : LEFT_EDGE} stroke="var(--color-brand-lavender)" strokeOpacity="0.4" strokeWidth="1" strokeLinecap="round" />}
  </svg>;
}

/**
 * Hình tab đang chọn là một khối trọn vẹn (thân và cạnh cong) trượt lên từ Card, che tab thường
 * bên dưới; không đổi màu từng phần nên không lộ các mảnh ghép khi chuyển.
 */
function TabShape({ active, first }: { active: boolean; first: boolean }) {
  return <>
    <span aria-hidden="true" className={`pointer-events-none absolute inset-0 text-brand-pink-light group-hover:text-brand-pink-hover-soft ${active
      ? 'opacity-0 transition-opacity delay-200 duration-0' : 'transition-colors duration-200'}`}>
      <span className="absolute inset-0 rounded-tl-2xl bg-current" />
      <Wing side="right" />
    </span>
    <span aria-hidden="true" className="pointer-events-none absolute -inset-x-7 -bottom-[2px] top-0 overflow-hidden">
      <span className={`absolute inset-x-7 bottom-[2px] top-0 text-surface-default transition-transform duration-200 ease-out motion-reduce:transition-none ${active ? '' : 'translate-y-[calc(100%+4px)]'}`}>
        <span className={`absolute inset-0 border-t border-brand-lavender/40 bg-current ${first ? 'rounded-tl-2xl border-l' : ''}`} />
        {/* Che đường viền giữa tab đang chọn và Card bên dưới */}
        <span className={`absolute -bottom-[2px] right-[-27px] h-[3px] bg-current ${first ? 'left-px' : 'left-[-23px]'}`} />
        {!first && <Wing side="left" edge />}
        <Wing side="right" edge />
      </span>
    </span>
  </>;
}

/** Tab dạng bìa hồ sơ, đặt ngay trên một Card có `!rounded-tl-none !bg-surface-default`. */
export function FolderTabs<T extends string>({ tabs, value, onChange, ariaLabel }: FolderTabsProps<T>) {
  // Nhiều tab thì thu gọn lề để vừa màn hình hẹp hơn.
  const crowded = tabs.length > 2;
  // Giữ chiều cao của tab đang chọn; nếu không, lúc hai tab đổi chiều cao thì Card bên dưới bị nhích theo.
  return <div className="relative z-10 -mb-px flex min-h-12 items-end overflow-x-auto overflow-y-hidden pr-8 [scrollbar-width:none]" role="tablist" aria-label={ariaLabel}>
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
          className={`group relative inline-flex shrink-0 cursor-pointer select-none items-center transition-[height,color] duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-highlight ${crowded ? 'px-4 xl:px-7' : 'px-5 sm:px-7'} ${active
            ? 'z-20 h-12 font-bold text-brand-ink'
            : 'z-10 h-11 font-medium text-brand-highlight hover:text-brand-ink'}`}
        >
          <TabShape active={active} first={first} />
          {/* Phần ẩn giữ sẵn bề rộng chữ đậm để các tab không xê dịch khi chuyển */}
          <span data-label={tab.label} className="relative whitespace-nowrap text-center text-xs after:invisible after:block after:h-0 after:overflow-hidden after:font-bold after:content-[attr(data-label)] sm:text-sm">{tab.label}</span>
        </button>
      </Fragment>;
    })}
  </div>;
}
