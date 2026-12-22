/* Lucian UX/UI Prompt #425 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#425 */

import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import './CtaCard425.css';

export interface CtaCard425Props {
  eyebrow?: string;
  title: string;
  description?: string;
  ctaLabel: string;
  ctaTo: string;
}

export function CtaCard425({
  eyebrow,
  title,
  description,
  ctaLabel,
  ctaTo,
}: CtaCard425Props) {
  const cardRef = useRef<HTMLElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  };

  return (
    <div className="u425">
      <section
        ref={cardRef}
        className="u425-cd"
        onPointerMove={handlePointerMove}
      >
        <i className="b b1" aria-hidden="true" />
        <i className="b b2" aria-hidden="true" />
        <span className="u425-gl" aria-hidden="true" />
        <div className="u425-copy">
          {eyebrow && <span className="u425-eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <Link to={ctaTo} className="u425-go">
          {ctaLabel} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
