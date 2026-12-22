import type { ReactNode } from 'react';

export interface PageHeaderCardProps {
  icon: ReactNode;
  title: ReactNode;
  description: ReactNode;
  actions?: ReactNode;
  titleId?: string;
}

export function PageHeaderCard({ icon, title, description, actions, titleId }: PageHeaderCardProps) {
  return (
    <header className="border-b border-border/70 pb-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-1 shrink-0 text-brand-highlight" aria-hidden="true">{icon}</span>
          <div className="flex flex-col gap-1">
            <h1 id={titleId} className="text-2xl font-semibold leading-tight text-brand-ink sm:text-[1.75rem]">{title}</h1>
            <p className="text-sm leading-normal text-muted">{description}</p>
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2 self-start sm:self-auto">{actions}</div>}
      </div>
    </header>
  );
}
