import { useRef } from 'react';
import { ArrowRight, Heart, Leaf, Package, Recycle, Shirt, Sparkles, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { consignmentSteps } from '@/data/consignmentSteps';
import { useAuth } from '@/context/AuthContext';
import { CtaCard425 } from '@/components/customer/CtaCard425';
import '@/components/customer/CtaCard425.css';

const questions = [
  { question: 'Mình cần chuẩn bị đồ như thế nào?', answer: 'Hãy chọn quần áo còn nguyên vẹn, đã giặt sạch, không rách hỏng hoặc ố màu trước khi mang đến cửa hàng.' },
  { question: 'Giá bán được xác định như thế nào?', answer: 'Bạn và cửa hàng sẽ cùng kiểm tra tình trạng món đồ và thống nhất giá bán khi tiếp nhận.' },
  { question: 'Mình có cần tài khoản để tìm hiểu trước không?', answer: 'Không cần. Bạn có thể xem hướng dẫn và khám phá sản phẩm trước khi đăng nhập.' },
  { question: 'Làm thế nào để đặt lịch ký gửi?', answer: 'Đăng ký hoặc đăng nhập bằng tài khoản khách hàng, sau đó chọn “Lịch hẹn” để đặt lịch ký gửi.' },
];

export function ConsignPage() {
  const { isAuthenticated, isChecking, hasRole, hasPermission } = useAuth();
  const canBook = isAuthenticated && hasRole('Customer') && hasPermission('appointments.create');
  const canRegister = !isChecking && !isAuthenticated;
  const heroRef = useRef<HTMLElement>(null);

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = heroRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  };

  return (
    <div className={`
      customer-page pt-8 pb-20 max-[600px]:pt-6 max-[600px]:pb-12 [&_h1]:mt-5 [&_h1]:mb-4
      [&_h1]:text-[clamp(2.8rem,5vw,5rem)] [&_h1]:leading-[1.05] [&_h1]:font-extrabold [&_h1]:tracking-[-.065em]
      [&_h1]:text-brand-ink-deep [&_h1_span]:text-brand-highlight landing-container mx-auto
      w-[min(calc(100%_-_5rem),1320px)] max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)]
    `}>
      <div className="u425">
        <header
          ref={heroRef}
          onPointerMove={handleHeroPointerMove}
          className={`
            u425-cd consign-hero relative mt-2 !grid min-h-[440px] grid-cols-[1.08fr_.92fr] !items-stretch !gap-0
            overflow-hidden !rounded-2xl border border-brand-pink-light !p-0
            !bg-gradient-to-br from-brand-surface-soft via-brand-pink-light to-brand-pink-hover-soft
            shadow-panel max-[950px]:grid-cols-1
          `}
        >
          <i className="b b1" aria-hidden="true" />
          <i className="b b2" aria-hidden="true" />
          <span className="u425-gl" aria-hidden="true" />
        {/* Subtle flowing wave ribbons */}
        <svg
          className="pointer-events-none absolute inset-0 size-full opacity-55"
          viewBox="0 0 1200 500"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M420 500 C540 310, 620 140, 860 0 L1200 0 L1200 500 Z"
            fill="url(#consign-wave-a)"
            opacity="0.35"
          />
          <path
            d="M360 470 Q720 400 1200 320"
            fill="none"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2"
          />
          <path
            d="M460 0 Q630 160 740 500"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="1.5"
          />
          <defs>
            <linearGradient id="consign-wave-a" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#F2B8CA" stopOpacity="0.4" />
            </linearGradient>
          </defs>
        </svg>

        {/* Left Copy */}
        <div className={`
          relative z-10 flex flex-col justify-center px-[clamp(2rem,4.5vw,4.25rem)] py-12
          max-[600px]:px-6 max-[600px]:py-10
          [&_h1]:!mt-4 [&_h1]:!mb-4 [&_h1]:!text-[clamp(2.4rem,4.1vw,4rem)] [&_h1]:!leading-[1.06]
          [&>p]:max-w-[420px] [&>p]:text-[.9rem] [&>p]:leading-[1.75] [&>p]:text-text-secondary
        `}>
          <h1>
            Ký gửi gọn gàng.
            <br />
            <span>Đồ đẹp tiếp tục hành trình.</span>
          </h1>
          <div className="mt-7">
            <a
              className="u425-go"
              href="#cac-buoc"
            >
              Khám phá các bước <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>

          <div className="mt-8 grid max-w-[440px] grid-cols-3 divide-x divide-brand-border-soft max-[600px]:grid-cols-1 max-[600px]:gap-3 max-[600px]:divide-x-0">
            <div className="flex items-center gap-2.5 pr-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-default/75 text-brand-highlight shadow-xs">
                <Recycle size={15} aria-hidden="true" />
              </span>
              <span className="text-[11px] leading-[1.35] font-medium text-text-secondary">
                Tái sử dụng
                <br />
                bền vững
              </span>
            </div>
            <div className="flex items-center gap-2.5 px-3 max-[600px]:px-0">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-default/75 text-brand-highlight shadow-xs">
                <Leaf size={15} aria-hidden="true" />
              </span>
              <span className="text-[11px] leading-[1.35] font-medium text-text-secondary">
                Giảm thiểu
                <br />
                lãng phí
              </span>
            </div>
            <div className="flex items-center gap-2.5 pl-3 max-[600px]:pl-0">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-default/75 text-brand-highlight shadow-xs">
                <Heart size={15} aria-hidden="true" />
              </span>
              <span className="text-[11px] leading-[1.35] font-medium text-text-secondary">
                Lan tỏa
                <br />
                giá trị
              </span>
            </div>
          </div>
        </div>

        {/* Right Visual Stage */}
        <div
          className="consign-hero__art relative flex min-h-[380px] items-center justify-center overflow-hidden px-6 pt-8 pb-0 max-[950px]:min-h-[340px] max-[600px]:min-h-[290px]"
          aria-hidden="true"
        >
          {/* Outer dashed orbital ring */}
          <div className="relative flex size-[300px] items-center justify-center rounded-full border border-dashed border-white/80 max-[600px]:size-[240px]">
            {/* Floating orbital icons */}
            <span className="absolute -top-3 left-10 grid size-11 place-items-center rounded-xl border border-white/80 bg-brand-pink-surface/90 text-brand-highlight shadow-sm">
              <Shirt size={19} strokeWidth={1.6} />
            </span>
            <span className="absolute top-14 -right-4 grid size-11 place-items-center rounded-xl border border-white/80 bg-brand-pink-surface/90 text-brand-highlight shadow-sm">
              <Tag size={18} strokeWidth={1.6} />
            </span>
            <span className="absolute right-8 bottom-6 grid size-11 place-items-center rounded-xl border border-white/80 bg-brand-pink-surface/90 text-brand-highlight shadow-sm">
              <Package size={18} strokeWidth={1.6} />
            </span>
            <Sparkles size={16} className="absolute top-4 right-8 text-brand-highlight/70" />
            <Sparkles size={14} className="absolute bottom-2 left-10 text-brand-highlight/60" />

            {/* Inner glowing circle */}
            <div className="flex size-[215px] -translate-y-4 flex-col items-center justify-center gap-3 rounded-full border border-white/90 bg-gradient-to-b from-white/70 to-brand-pink-light/55 text-center text-brand-highlight shadow-panel backdrop-blur-xs max-[600px]:size-[175px]">
              <Recycle size={44} strokeWidth={1.4} />
              <span className="text-[.66rem] leading-[1.55] font-bold tracking-[.12em]">
                MORE LIFE
                <br />
                FOR EVERY LOOK.
              </span>
            </div>
          </div>

          {/* Leaves + Pedestal + Bag & Folded Clothes SVG */}
          <svg
            className="pointer-events-none absolute bottom-0 left-1/2 w-[310px] -translate-x-1/2 max-[600px]:w-[250px]"
            viewBox="0 0 320 175"
            fill="none"
          >
            {/* Botanical leaves */}
            <path d="M56 142 C48 112, 52 80, 62 52" stroke="#8D536C" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            <path d="M58 118 C36 112, 24 98, 22 86 C36 86, 50 96, 58 118 Z" fill="#B57E94" opacity="0.75" />
            <path d="M56 96 C34 86, 26 70, 28 58 C42 62, 52 76, 56 96 Z" fill="#9E637B" opacity="0.75" />
            <path d="M58 76 C72 62, 86 56, 98 58 C92 72, 76 80, 58 76 Z" fill="#B57E94" opacity="0.7" />
            <path d="M60 56 C56 40, 60 24, 68 14 C74 28, 72 44, 60 56 Z" fill="#8D536C" opacity="0.7" />

            {/* Pedestal base */}
            <ellipse cx="168" cy="144" rx="112" ry="16" fill="#F6DDE5" />
            <path d="M56 144 L56 175 L280 175 L280 144 A112 16 0 0 1 56 144 Z" fill="url(#pedestal-grad)" />
            <ellipse cx="168" cy="144" rx="112" ry="16" fill="url(#pedestal-top)" />

            {/* Shopping bag */}
            <path d="M98 76 L154 76 L160 142 L92 142 Z" fill="url(#bag-grad)" stroke="#E2CBD3" strokeWidth="1" />
            <path d="M113 76 C113 56, 139 56, 139 76" stroke="#9E637B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path d="M118 78 C118 60, 142 60, 142 78" stroke="#B57E94" strokeWidth="2" strokeLinecap="round" fill="none" />
            {/* Tag on bag */}
            <rect x="118" y="92" width="18" height="22" rx="3" fill="#FFFDF8" stroke="#DFB8C5" strokeWidth="1" />
            <circle cx="127" cy="96" r="1.5" fill="#8D536C" />
            <path d="M127 84 L127 94" stroke="#8D536C" strokeWidth="1" />

            {/* Folded sweaters */}
            <rect x="150" y="123" width="84" height="19" rx="9" fill="#B57E94" />
            <rect x="152" y="125" width="80" height="4" rx="2" fill="#C996A9" opacity="0.55" />
            <rect x="148" y="106" width="86" height="19" rx="9" fill="#FAF1F4" stroke="#E7D4DC" strokeWidth="1" />
            <rect x="152" y="109" width="78" height="4" rx="2" fill="#FFFFFF" opacity="0.8" />

            <defs>
              <linearGradient id="pedestal-top" x1="56" y1="144" x2="280" y2="144" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FAF1F4" />
                <stop offset="100%" stopColor="#ECCFD9" />
              </linearGradient>
              <linearGradient id="pedestal-grad" x1="56" y1="144" x2="280" y2="175" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EFD6DF" />
                <stop offset="100%" stopColor="#DCB6C4" />
              </linearGradient>
              <linearGradient id="bag-grad" x1="92" y1="76" x2="160" y2="142" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFDF8" />
                <stop offset="100%" stopColor="#F2DCE3" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </header>
      </div>
      <section id="cac-buoc" className="consign-steps py-20 max-[600px]:py-14" aria-labelledby="consign-title"><div className={`
        customer-section-heading mb-[1.7rem] flex items-end justify-between gap-4 max-[600px]:flex-col
        max-[600px]:items-start [&_h2]:!mt-[.65rem] [&_h2]:!text-[clamp(1.45rem,2.3vw,2rem)]
        [&_h2]:!tracking-[-.045em] [&_h2]:text-brand-ink [&_p]:mt-[.55rem] [&_p]:text-[.8rem]
        [&_p]:text-brand-muted
      `}><div><span className="landing-eyebrow inline-flex items-center gap-2 text-[.65rem] font-bold tracking-[.13em] text-brand-highlight-hover [&>span]:h-0.5 [&>span]:w-6 [&>span]:bg-brand-pink">BẮT ĐẦU TỪ ĐÂY</span><h2 id="consign-title">Bốn bước thật đơn giản.</h2><p>Cùng xem hành trình của một món đồ tại OCS.</p></div></div><div className="consign-grid grid grid-cols-4 gap-4 max-[850px]:grid-cols-2 max-[600px]:gap-[.65rem]">{consignmentSteps.map(({ number, title, description, icon: Icon }) => <article className={`
        consign-step min-h-[210px] rounded-[10px] border border-brand-border-soft bg-surface-default p-6 max-[600px]:min-h-[190px]
        max-[600px]:p-[1.1rem] [&_h3]:text-[.9rem] [&_h3]:font-bold [&_h3]:text-brand-ink [&_p]:mt-[.6rem]
        [&_p]:text-xs [&_p]:leading-[1.7] [&_p]:text-brand-muted
      `} key={number}><div className={`
        consign-step__top mb-10 flex items-center justify-between text-brand-highlight-hover max-[600px]:mb-6 [&_span]:grid
        [&_span]:size-[34px] [&_span]:place-items-center [&_span]:rounded-full [&_span]:bg-brand-pink-light
        [&_span]:text-[.68rem] [&_span]:font-bold
      `}><span>{number}</span><Icon size={23} strokeWidth={1.5} aria-hidden="true" /></div><h3>{title}</h3><p>{description}</p></article>)}</div></section>
      <section className={`
        consign-note mb-[4.5rem] flex items-center gap-6 rounded-xl border border-brand-border-soft bg-surface-default px-10
        py-[2.2rem] max-[600px]:mb-12 max-[600px]:items-start max-[600px]:gap-4 max-[600px]:p-6
        [&_h2]:!mt-[.65rem] [&_h2]:!text-[clamp(1.45rem,2.3vw,2rem)] [&_h2]:!tracking-[-.045em]
        [&_h2]:text-brand-ink [&_p]:mt-2 [&_p]:text-[.8rem] [&_p]:leading-[1.7] [&_p]:text-brand-muted
      `}><div className="consign-note__icon grid size-[60px] shrink-0 place-items-center rounded-[15px] bg-brand-pink-light text-brand-highlight max-[600px]:size-11"><Shirt size={28} strokeWidth={1.4} aria-hidden="true" /></div><div><span className="landing-eyebrow inline-flex items-center gap-2 text-[.65rem] font-bold tracking-[.13em] text-brand-highlight-hover [&>span]:h-0.5 [&>span]:w-6 [&>span]:bg-brand-pink">CHUẨN BỊ TRƯỚC KHI KÝ GỬI</span><h2>Một chút chăm chút cho món đồ.</h2><p>Hãy chọn những món còn sạch đẹp và nguyên vẹn để sẵn sàng cho hành trình tiếp theo.</p></div></section>
      <section className={`
        consign-faq grid grid-cols-[.8fr_1.2fr] gap-[clamp(2rem,6vw,6rem)] pt-4 pb-20 max-[850px]:grid-cols-1
        max-[850px]:gap-8 max-[600px]:pb-12 [&_h2]:!mt-3 [&_h2]:!text-[clamp(1.6rem,2.6vw,2.25rem)]
        [&_h2]:!tracking-[-.045em] [&_h2]:text-brand-ink
      `} aria-labelledby="consign-faq-title">
        <div className="consign-faq__intro [&_p]:mt-[.8rem] [&_p]:text-[.8rem] [&_p]:leading-[1.7] [&_p]:text-text-secondary"><span className="landing-eyebrow inline-flex items-center gap-2 text-[.65rem] font-bold tracking-[.13em] text-brand-highlight-hover [&>span]:h-0.5 [&>span]:w-6 [&>span]:bg-brand-pink">CÙNG BẠN BẮT ĐẦU</span><h2 id="consign-faq-title">Bạn đang thắc mắc?</h2><p>Một vài điều nhỏ để hành trình ký gửi của bạn dễ dàng hơn.</p></div>
        <div className={`
          consign-faq__list border-t border-brand-border-soft [&_details]:border-b [&_details]:border-brand-border-soft
          [&_summary]:flex [&_summary]:cursor-pointer [&_summary]:list-none [&_summary]:items-center
          [&_summary]:justify-between [&_summary]:gap-4 [&_summary]:py-[1.2rem] [&_summary]:text-[.85rem]
          [&_summary]:font-bold [&_summary]:text-brand-ink [&_summary:focus-visible]:outline-2
          [&_summary:focus-visible]:outline-offset-[3px] [&_summary:focus-visible]:outline-brand-highlight
          [&_summary::-webkit-details-marker]:hidden [&_summary_span]:text-xl [&_summary_span]:font-normal
          [&_summary_span]:text-brand-highlight [&_summary_span]:transition-transform [&_summary_span]:duration-200
          motion-reduce:[&_summary_span]:transition-none [&_details[open]_summary_span]:rotate-45
          [&_details_p]:pr-8 [&_details_p]:pb-[1.2rem] [&_details_p]:text-[.78rem] [&_details_p]:leading-[1.75]
          [&_details_p]:text-text-secondary
        `}>{questions.map(({ question, answer }) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div>
      </section>
      {(canBook || canRegister) && <section className={`
        consign-booking mb-4 flex items-center justify-between gap-8 rounded-xl border border-brand-border-soft bg-surface-default
        p-12 max-[600px]:flex-col max-[600px]:items-start max-[600px]:p-8 [&_h2]:!mt-3
        [&_h2]:!text-[clamp(1.6rem,2.6vw,2.25rem)] [&_h2]:!tracking-[-.045em] [&_h2]:text-brand-ink
        [&_p]:mt-[.8rem] [&_p]:text-[.8rem] [&_p]:leading-[1.7] [&_p]:text-text-secondary [&_.landing-button]:shrink-0
      `}><div><span className="landing-eyebrow inline-flex items-center gap-2 text-[.65rem] font-bold tracking-[.13em] text-brand-highlight-hover [&>span]:h-0.5 [&>span]:w-6 [&>span]:bg-brand-pink">SẴN SÀNG BẮT ĐẦU?</span><h2>Trao món đồ thêm một hành trình.</h2><p>{canBook ? 'Chọn thời gian phù hợp để mang những món đồ bạn yêu thích đến OCS.' : 'Tạo tài khoản khách hàng để bắt đầu đặt lịch ký gửi.'}</p></div><Link to={canBook ? '/appointments' : '/register'} className={`
        landing-button inline-flex min-h-12 items-center justify-center gap-4 rounded-[7px] bg-button-pastel px-5
        py-[.8rem] text-[.8rem] font-bold text-brand-ink transition-[background,transform] duration-200
        hover:-translate-y-px hover:bg-button-pastel-hover
      `}>{canBook ? 'Đặt lịch ký gửi' : 'Đăng ký tài khoản'} <ArrowRight size={16} aria-hidden="true" /></Link></section>}
      <CtaCard425
        title="Tìm cảm hứng cho tủ đồ của bạn."
        ctaLabel="Khám phá sản phẩm"
        ctaTo="/catalog"
      />
    </div>
  );
}
