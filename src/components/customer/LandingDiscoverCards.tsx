import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import discoverPinkTees from '@/assets/images/discover-pink-tees.jpg';
import discoverBeigeSweatshirt from '@/assets/images/discover-beige-sweatshirt.jpg';

interface DiscoverCardItem {
  to: string;
  badge: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  kind: 'discover' | 'consign';
}

const DISCOVER_CARDS: ReadonlyArray<DiscoverCardItem> = [
  {
    to: '/catalog',
    badge: '01 / KHÁM PHÁ',
    title: 'Tìm món đồ hợp bạn',
    description: 'Những lựa chọn cho phong cách mỗi ngày.',
    imageSrc: discoverPinkTees,
    imageAlt: 'Áo thun hồng pastel treo móc gỗ và gấp gọn',
    kind: 'discover',
  },
  {
    to: '/consign',
    badge: '02 / KÝ GỬI',
    title: 'Trao đồ thêm hành trình',
    description: 'Để những món đồ cũ tiếp tục được yêu thích.',
    imageSrc: discoverBeigeSweatshirt,
    imageAlt: 'Áo sweatshirt màu be gấp gọn kèm tag tái chế',
    kind: 'consign',
  },
];

export function LandingDiscoverCards() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {DISCOVER_CARDS.map((card) => {
        const isDiscover = card.kind === 'discover';
        const grad1Id = isDiscover ? 'silk-pink-1' : 'silk-greige-1';
        const grad2Id = isDiscover ? 'silk-pink-2' : 'silk-greige-2';

        return (
          <Link
            key={card.to}
            to={card.to}
            className={`
              group relative flex min-h-[240px] flex-col justify-between overflow-hidden rounded-[28px]
              border border-white/80 p-7 shadow-[0_12px_32px_rgba(0,0,0,0.05)]
              transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(0,0,0,0.08)]
              max-[600px]:min-h-[210px] max-[600px]:p-6
              ${
                isDiscover
                  ? 'bg-[linear-gradient(135deg,#F9E6E9_0%,#FDF2F4_50%,#F5DADF_100%)]'
                  : 'bg-[linear-gradient(135deg,#EAE7E1_0%,#F3F1ED_50%,#E4E0D8_100%)]'
              }
            `}
          >
            {/* Subtle linen/noise texture overlay on Card 2 */}
            {!isDiscover && (
              <svg
                className="pointer-events-none absolute inset-0 size-full opacity-[0.045] mix-blend-multiply"
                aria-hidden="true"
              >
                <filter id="linen-noise">
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.85"
                    numOctaves="3"
                    stitchTiles="stitch"
                  />
                </filter>
                <rect width="100%" height="100%" filter="url(#linen-noise)" />
              </svg>
            )}

            {/* Multi-layered flowing silk-wave SVG background */}
            <svg
              className="pointer-events-none absolute inset-0 size-full"
              viewBox="0 0 600 240"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={grad1Id} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop
                    offset="0%"
                    stopColor={isDiscover ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.64)'}
                  />
                  <stop
                    offset="100%"
                    stopColor={isDiscover ? 'rgba(245,218,223,0.45)' : 'rgba(228,224,216,0.45)'}
                  />
                </linearGradient>
                <linearGradient id={grad2Id} x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop
                    offset="0%"
                    stopColor={isDiscover ? 'rgba(253,242,244,0.75)' : 'rgba(243,241,237,0.75)'}
                  />
                  <stop
                    offset="100%"
                    stopColor={isDiscover ? 'rgba(249,230,233,0.35)' : 'rgba(234,231,225,0.35)'}
                  />
                </linearGradient>
              </defs>

              {/* Back silk fold */}
              <path
                d="M-30,90 C90,20 210,130 340,85 C460,42 530,10 630,45 L630,260 L-30,260 Z"
                fill={`url(#${grad1Id})`}
              />
              <path
                d="M-30,90 C90,20 210,130 340,85 C460,42 530,10 630,45"
                fill="none"
                stroke="rgba(255,255,255,0.75)"
                strokeWidth="1.4"
              />

              {/* Middle silk fold */}
              <path
                d="M-30,138 C110,78 235,175 375,122 C480,82 545,60 630,92 L630,260 L-30,260 Z"
                fill={`url(#${grad2Id})`}
              />
              <path
                d="M-30,138 C110,78 235,175 375,122 C480,82 545,60 630,92"
                fill="none"
                stroke="rgba(255,255,255,0.75)"
                strokeWidth="1.4"
              />

              {/* Front lower silk fold */}
              <path
                d="M-30,185 C135,140 265,212 415,162 C505,132 565,120 630,145 L630,260 L-30,260 Z"
                fill="rgba(255,255,255,0.34)"
              />
              <path
                d="M-30,185 C135,140 265,212 415,162 C505,132 565,120 630,145"
                fill="none"
                stroke="rgba(255,255,255,0.75)"
                strokeWidth="1.2"
              />
            </svg>

            {/* Clothing image layer (middle-right, isolated with object-contain & pointer-events-none) */}
            <div className="pointer-events-none absolute top-1/2 right-12 z-[1] flex size-[170px] -translate-y-1/2 items-center justify-center sm:right-16 sm:size-[200px]">
              {!isDiscover && (
                <svg
                  className="pointer-events-none absolute inset-0 size-full text-[#8E877E]/65 transition-transform duration-500 group-hover:rotate-12"
                  viewBox="0 0 200 200"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* 3 thin curved rotating arrows around the folded sweatshirt */}
                  <path
                    d="M42 54 A72 72 0 0 1 136 36"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M128 31 L138 36 L132 45"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  <path
                    d="M168 78 A72 72 0 0 1 136 164"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M145 164 L134 165 L138 154"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  <path
                    d="M72 167 A72 72 0 0 1 28 96"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M23 105 L28 94 L37 101"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}

              <img
                src={card.imageSrc}
                alt={card.imageAlt}
                className={`pointer-events-none relative z-[1] size-full object-contain mix-blend-multiply transition-transform duration-300 ease-out group-hover:scale-105 ${
                  isDiscover ? 'scale-105 -rotate-3' : 'scale-90'
                }`}
              />
            </div>

            {/* Top Row: Pill Badge (Left) */}
            <div className="relative z-10 flex w-full items-start justify-between gap-4">
              <span className="inline-flex items-center rounded-full bg-white/95 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#6B5B5E] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                {card.badge}
              </span>
            </div>

            {/* Bottom Row: Title & Subtitle (Left) + Circular Arrow Button (Right) */}
            <div className="relative z-10 mt-10 flex w-full items-end justify-between gap-4">
              <div className="max-w-[62%] sm:max-w-[58%]">
                <h3 className="m-0 text-[1.15rem] font-bold tracking-[-0.01em] text-[#111827] sm:text-[1.22rem]">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-[0.82rem] leading-[1.55] text-[#6B5E62]">
                  {card.description}
                </p>
              </div>

              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#111827] shadow-[0_4px_14px_rgba(0,0,0,0.07)] transition-transform duration-300 group-hover:translate-x-0.5">
                <ArrowRight size={17} strokeWidth={1.75} aria-hidden="true" />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
