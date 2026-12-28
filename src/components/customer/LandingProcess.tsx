import { useEffect, useRef, useState } from 'react';
import { consignmentSteps } from '@/data/consignmentSteps';
import { ConsignmentProcessTrack } from '@/components/customer/ConsignmentProcessTrack';

export function LandingProcess() {
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (!('IntersectionObserver' in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.2 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} className={`
      landing-process grid grid-cols-[minmax(210px,.7fr)_minmax(0,2fr)] items-center
      gap-[clamp(2rem,4vw,4rem)] border-t border-border/60 py-16 max-[850px]:grid-cols-1
      max-[850px]:gap-8 max-[600px]:py-12 landing-container mx-auto
      w-[min(calc(100%_-_5rem),1320px)] max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)]
    `} id="ky-gui" aria-labelledby="landing-process-title">
      <div className="landing-process__intro">
        <span className="landing-eyebrow inline-flex items-center gap-2 text-xs font-semibold text-brand-highlight [&>span]:h-0.5 [&>span]:w-6 [&>span]:bg-brand-pink">Quy trình ký gửi</span>
        <h2 id="landing-process-title">Ký gửi gọn gàng.<br />Bắt đầu thật dễ.</h2>
      </div>
      <ConsignmentProcessTrack steps={consignmentSteps} active={visible} />
    </section>
  );
}
