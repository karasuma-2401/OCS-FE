/* Lucian UX/UI Prompt #087 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#087 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';
import './ConsignmentProcessTrack.css';

export interface ProcessStepItem {
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export interface ConsignmentProcessTrackProps {
  steps: ReadonlyArray<ProcessStepItem>;
  active: boolean;
}

const STEP_INTERVAL_MS = 500;
const DRIVE_DURATION_MS = 500;
const LOOP_PAUSE_MS = 2000;

export function ConsignmentProcessTrack({ steps, active }: ConsignmentProcessTrackProps) {
  const lineRef = useRef<HTMLSpanElement>(null);
  const [trackWidth, setTrackWidth] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [isMoving, setIsMoving] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line) return;
    const measure = () => setTrackWidth(line.offsetWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(line);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!active || steps.length === 0) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setHasStarted(true);
      setActiveStep(steps.length - 1);
      setIsMoving(false);
      setIsDone(true);
      return;
    }

    let cancelled = false;
    const timers = new Set<number>();

    const schedule = (fn: () => void, delay: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (!cancelled) fn();
      }, delay);
      timers.add(id);
    };

    const runCycle = () => {
      setHasStarted(true);
      setActiveStep(0);
      setIsMoving(false);
      setIsDone(false);

      if (steps.length <= 1) {
        setIsDone(true);
        return;
      }

      for (let step = 1; step < steps.length; step++) {
        schedule(() => {
          setActiveStep(step);
          setIsMoving(true);
          schedule(() => {
            setIsMoving(false);
            if (step === steps.length - 1) {
              setIsDone(true);
              schedule(runCycle, LOOP_PAUSE_MS);
            }
          }, DRIVE_DURATION_MS);
        }, step * STEP_INTERVAL_MS);
      }
    };

    runCycle();

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, [active, steps.length]);

  const maxIndex = Math.max(1, steps.length - 1);
  const progress = hasStarted ? activeStep / maxIndex : 0;
  const truckX = trackWidth * progress;
  const rootClass = `u087${isMoving ? ' is-moving' : ''}${isDone ? ' is-done' : ''}`;

  return (
    <div className={rootClass}>
      <div
        className="u087-trk"
        role="progressbar"
        aria-label="Quy trình ký gửi"
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-valuenow={activeStep + 1}
        aria-valuetext={steps[activeStep]?.title}
      >
        <div className="u087-road" aria-hidden="true">
          <span ref={lineRef} className="u087-line">
            <i style={{ '--p': progress.toFixed(3) } as CSSProperties} />
          </span>
          <span
            className="u087-truck"
            style={{ '--x': `${truckX.toFixed(2)}px` } as CSSProperties}
          >
            <svg viewBox="0 0 44 34">
              <rect x="2" y="6" width="24" height="18" rx="3" fill="var(--ux-accent-2, #FA9BBF)" />
              <path d="M26 11h8l6 7v6H26z" fill="var(--ux-accent, #8D536C)" />
              <path d="M29 13.5h4l3.5 4H29z" fill="var(--ux-surface-2, #F9E9EE)" />
              <circle cx="10" cy="26" r="4" fill="var(--ux-ink, #382F3E)" stroke="var(--ux-surface, #FFFFFF)" strokeWidth="2" />
              <circle cx="33" cy="26" r="4" fill="var(--ux-ink, #382F3E)" stroke="var(--ux-surface, #FFFFFF)" strokeWidth="2" />
              <rect x="6" y="10" width="10" height="3" rx="1.5" fill="#FFFFFF" opacity=".8" />
            </svg>
            <span className="u087-flag">
              <svg viewBox="0 0 14 14">
                <path d="M3 7.4l2.6 2.6L11 4.6" />
              </svg>
            </span>
          </span>
        </div>

        <div className="u087-dots" aria-hidden="true">
          {steps.map(({ number, icon: Icon }, index) => {
            const reached = hasStarted && index <= activeStep;
            return (
              <div
                key={number}
                className={`u087-dot${index === 0 ? ' is-first' : ''}${reached ? ' on' : ''}`}
              >
                <Icon size={19} strokeWidth={1.6} />
                <span className="u087-dot-num">{number}</span>
              </div>
            );
          })}
        </div>
      </div>

      <ol className="u087-steps" aria-label="Các bước ký gửi">
        {steps.map(({ number, title, description }, index) => {
          const shown = hasStarted && index <= activeStep;
          const isCurrent = hasStarted && index === activeStep;
          return (
            <li
              key={number}
              aria-hidden={!shown || undefined}
              className={`u087-step${shown ? ' on new' : ''}${isCurrent ? ' is-current' : ''}`}
            >
              <h3>
                <span className="u087-step-badge" aria-hidden="true">{number}.</span>
                {title}
              </h3>
              <p>{description}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
