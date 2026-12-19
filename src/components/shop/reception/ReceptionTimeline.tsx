import { Check } from 'lucide-react';

interface ReceptionTimelineProps {
  steps: readonly string[];
  current: number;
  onBack: (step: number) => void;
  disabled?: boolean;
  canReturn?: (step: number) => boolean;
}

/** Progress is navigable only towards earlier, available steps. */
export function ReceptionTimeline({ steps, current, onBack, disabled = false, canReturn }: ReceptionTimelineProps) {
  return <nav aria-label="Tiến trình tiếp nhận" className="overflow-x-auto py-1">
    <ol className="flex w-full min-w-max items-start">
      {steps.map((label, index) => {
        const complete = index < current;
        const active = index === current;
        const canNavigate = complete && !disabled && (canReturn?.(index) ?? true);
        return <li key={label} className="relative min-w-36 flex-1">
          {index < steps.length - 1 && <span aria-hidden="true" className={`absolute left-[calc(50%+1.25rem)] right-[calc(-50%+1.25rem)] top-4 h-px ${complete ? 'bg-state-success-border' : 'bg-border'}`} />}
          <button type="button" aria-current={active ? 'step' : undefined} disabled={!canNavigate} onClick={() => { if (canNavigate) onBack(index); }} className={`relative flex w-full flex-col items-center gap-2 rounded-lg px-1 text-center text-sm focus-visible:outline-2 focus-visible:outline-brand-pink-focus ${canNavigate ? 'group cursor-pointer transition-colors duration-200 hover:text-state-success-strong focus-visible:text-state-success-strong'  : 'cursor-default'} ${active ? 'font-bold text-brand-ink' : complete ? 'font-semibold text-text-secondary' : 'text-muted'}`}>
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${active ? 'border-brand-highlight bg-brand-pink-light text-brand-highlight' : complete ? 'border-state-success-border bg-state-success-soft text-state-success-strong' : 'border-border bg-white text-muted'} ${canNavigate ? 'transition-all duration-200 group-hover:scale-110 group-hover:border-state-success-strong group-hover:bg-state-success-soft group-hover:text-state-success-strong group-hover:shadow-sm group-focus-visible:border-state-success-strong group-focus-visible:bg-state-success-soft group-focus-visible:text-state-success-strong motion-reduce:transition-none motion-reduce:group-hover:scale-100' : ''}`}>
              {complete ? <Check size={16} aria-hidden="true" /> : index + 1}
            </span>
            <span>{label}</span>
          </button>
        </li>;
      })}
    </ol>
  </nav>;
}
