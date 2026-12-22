import { useEffect, useRef } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import {
  RUNWAY_ASSET_BASE,
  RUNWAY_ITEMS_BY_ID,
  RUNWAY_LOOKS,
} from '@/data/runwayCatalog';
import {
  initRunwayBag,
  registerRunwayElement,
} from '@/components/customer/runwayElement';
import '@/components/customer/runway.css';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'runway-section': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        id?: string;
        'data-feel'?: string;
        'data-blur'?: string;
        'data-mblur'?: string;
        'data-style'?: string;
        'data-mstyle'?: string;
        'data-fit'?: string;
        'data-height-mode'?: string;
        'data-height-vh'?: string;
        'data-mheight-mode'?: string;
        'data-mheight-vh'?: string;
        'data-reflect'?: string;
        'data-autoplay'?: string;
        'data-speed'?: string;
        'data-after-add'?: string;
        'data-bundle-code'?: string;
        'data-msg-choose'?: string;
        'data-msg-error'?: string;
        'data-msg-soldout'?: string;
      };
    }
  }
}

const SECTION_ID = 'template--28035983671601__the_runway_wdM8BG';

const SECTION_STYLE = {
  '--rw-c-stage': '#f9f7f8',
  '--rw-c-panel': '#f9f7f8',
  '--rw-c-text': 'var(--color-ink)',
  '--rw-c-muted': 'var(--color-muted)',
  '--rw-c-accent': 'var(--color-brand-highlight)',
  '--rw-c-on-accent': 'var(--color-surface-default)',
  '--rw-c-line': 'var(--color-border)',
  '--rw-card': 'var(--color-surface-subtle)',
  '--rw-hf': 'var(--font-heading--family, inherit)',
  '--rw-hw': '400',
  '--rw-h-d': '46px',
  '--rw-h-m': '24px',
  '--rw-sub-d': '12px',
  '--rw-sub-m': '12px',
  '--rw-eyebrow-d': '11px',
  '--rw-eyebrow-m': '10px',
  '--rw-label-d': '10px',
  '--rw-label-m': '9px',
  '--rw-chip-d': '17px',
  '--rw-chip-m': '18px',
  '--rw-ph-d': '18px',
  '--rw-ph-m': '16px',
  '--rw-pt-size-d': '13px',
  '--rw-pt-size-m': '12px',
  '--rw-price-d': '12px',
  '--rw-price-m': '12px',
  '--rw-opt-d': '11px',
  '--rw-opt-m': '11px',
  '--rw-total-d': '16px',
  '--rw-total-m': '16px',
  '--rw-thumb-d': '92px',
  '--rw-thumb-m': '62px',
  '--rw-tag-top': '18px',
  '--rw-tag-left': '0px',
  '--rw-thumb-radius': '0px',
  '--rw-morph': '900ms',
  '--rw-bar-r': '20px',
  '--rw-panel-w': '380px',
  '--rw-panel-pad-d': '32px',
  '--rw-radius': '0px',
  '--rw-max': 'none',
  '--rw-speed': '5s',
  '--rw-ax': '40%',
  '--rw-btn-radius': '0px',
  '--rw-pill-radius': '30px',
  '--rw-add-radius': '20px',
} as React.CSSProperties;

export function HomePage() {
  const initializedRef = useRef(false);

  useEffect(() => {
    registerRunwayElement();
    const cleanupBag = initRunwayBag();

    const prevTitle = document.title;
    const prevLang = document.documentElement.lang;
    document.title = 'OCS - Old Clothes Store | Thử phong cách Runway';
    document.documentElement.lang = 'vi';

    const metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    metaDesc.content =
      'Six looks, styled head to toe. Explore the runway, isolate a look, and tap a pin to see the piece.';
    document.head.appendChild(metaDesc);

    const preload = document.createElement('link');
    preload.rel = 'preload';
    preload.as = 'image';
    preload.href = `${RUNWAY_ASSET_BASE}/model-1-640.webp`;
    preload.setAttribute('fetchpriority', 'high');
    document.head.appendChild(preload);

    initializedRef.current = true;

    return () => {
      cleanupBag();
      document.title = prevTitle;
      document.documentElement.lang = prevLang;
      metaDesc.remove();
      preload.remove();
    };
  }, []);

  return (
    <>
      <Navbar />
      <div className="runway-page">
        <main>
          <runway-section
            id={`Runway-${SECTION_ID}`}
            className="rw rw--add-icon rw--popup rw--list has-dividers has-border"
            style={SECTION_STYLE}
            data-feel="balanced"
            data-blur="true"
            data-mblur="true"
            data-style="ring"
            data-mstyle="classic"
            data-fit="true"
            data-height-mode="original"
            data-height-vh="100"
            data-mheight-mode="custom"
            data-mheight-vh="109"
            data-reflect="false"
            data-autoplay="true"
            data-speed="5000"
            data-after-add="stay"
            data-bundle-code=""
            data-msg-choose="Pick a size for: [items]"
            data-msg-error="Couldn’t add to bag. Please try again."
            data-msg-soldout="Sold out"
          >
            <div className="rw__sticky">
              <div className="rw__grid">
                <div className="rw__left">
                  <div className="rw__head">
                    <div className="rw__intro">
                      <h2 className="rw__title">Try the Look.</h2>
                      <p className="rw__sub">
                        Six looks, styled head to toe. Tap a pin to see the piece.
                      </p>
                    </div>
                    <span
                      className="rw__sr"
                      aria-live="polite"
                      aria-atomic="true"
                      data-rw-live=""
                    />
                  </div>

                  <div
                    className="rw__stage"
                    data-rw-stage=""
                    tabIndex={0}
                    role="region"
                    aria-roledescription="carousel"
                    aria-label="Try the Look. — use arrow keys or swipe to change look"
                  >
                    <div className="rw__actors" data-rw-actors="">
                      {RUNWAY_LOOKS.map((look) => (
                        <div
                          key={look.key}
                          className="rw__model"
                          data-rw-model=""
                          data-index={look.index}
                          aria-hidden="true"
                        >
                          <span className="rw__shadow" />
                          <div
                            className="rw__figure"
                            style={{ '--rw-ar': '0.5625' } as React.CSSProperties}
                          >
                            <div className="rw__art">
                              <img
                                src={look.image640}
                                srcSet={`${look.image640} 640w, ${look.image1080} 1080w`}
                                sizes="(min-width: 1800px) 540px, (min-width: 750px) 420px, 320px"
                                loading="eager"
                                decoding="async"
                                width={1100}
                                height={1956}
                                draggable={false}
                                data-model-image=""
                                alt={look.name}
                              />
                              <button
                                type="button"
                                className="rw__hit"
                                data-rw-go={look.index}
                                aria-label={`Look ${look.index + 1}: ${look.name}`}
                                tabIndex={-1}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rw__heroes" data-rw-heroes="">
                      {RUNWAY_LOOKS.map((look) => (
                        <div
                          key={look.key}
                          className={`rw__hero${look.index === 0 ? ' is-on' : ''}`}
                          data-rw-hero=""
                          data-index={look.index}
                          data-name={look.name}
                          data-label={`Look ${look.index + 1}: ${look.name}`}
                          data-probe={look.image640}
                          aria-hidden={look.index === 0 ? 'false' : 'true'}
                        >
                          <div className="rw__morph">
                            <span className="rw__shadow" />
                            <div
                              className="rw__figure"
                              style={{ '--rw-ar': '0.5625' } as React.CSSProperties}
                            >
                              <div className="rw__art">
                                <img
                                  src={look.image640}
                                  srcSet={`${look.image640} 640w, ${look.image1080} 1080w`}
                                  sizes="(min-width: 1800px) 540px, (min-width: 750px) 420px, 320px"
                                  loading="eager"
                                  decoding="async"
                                  width={1100}
                                  height={1956}
                                  draggable={false}
                                  data-model-image=""
                                  alt={look.name}
                                />
                                <button
                                  type="button"
                                  className="rw__zoom"
                                  data-rw-zoom=""
                                  aria-label={`View look: ${look.name}`}
                                  tabIndex={look.index === 0 ? 0 : -1}
                                />
                                <div className="rw__pins">
                                  {look.pins.map((pin) => {
                                    const product = RUNWAY_ITEMS_BY_ID[pin.productId];
                                    return (
                                      <button
                                        key={pin.n}
                                        type="button"
                                        className="rw__pin"
                                        data-rw-pin={pin.n}
                                        data-tip={product.name}
                                        style={
                                          {
                                            left: `${pin.left}%`,
                                            top: `${pin.top}%`,
                                            '--pi': pin.n,
                                          } as React.CSSProperties
                                        }
                                        aria-label={`${pin.n}: ${product.name}`}
                                        tabIndex={-1}
                                      >
                                        <span className="rw__pin-dot">{pin.n}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <span className="rw__sweep" />

                    <span className="rw__cursor" data-rw-cursor="">
                      <span className="rw__cursor-in">
                        <span className="rw__cursor-label rw__cursor-drag">Drag</span>
                        <span className="rw__cursor-label rw__cursor-view">View</span>
                      </span>
                    </span>

                    <span className="rw__walk">
                      <span className="rw__walk-line" />
                    </span>
                  </div>

                  <div className="rw__controls">
                    <button
                      type="button"
                      className="rw__icon"
                      data-rw-prev=""
                      aria-label="Previous look"
                    >
                      <svg
                        width={26}
                        height={14}
                        viewBox="0 0 26 14"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M25 7H1M7 1L1 7l6 6" />
                      </svg>
                    </button>

                    <div className="rw__ticks">
                      {RUNWAY_LOOKS.map((look) => (
                        <button
                          key={look.key}
                          type="button"
                          className="rw__tick"
                          data-rw-tick={look.index}
                          aria-current={look.index === 0 ? 'true' : 'false'}
                          aria-label={`Look ${look.index + 1}: ${look.name}`}
                        >
                          <span className="rw__tick-bar" />
                          <span className="rw__tick-label">
                            {String(look.index + 1).padStart(2, '0')}
                            <span className="rw__tick-name">
                              {'\u00A0\u00A0'}
                              {look.name}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="rw__icon rw__auto"
                      data-rw-auto=""
                      aria-pressed="false"
                      aria-label="Autoplay"
                    >
                      <svg
                        className="rw__play"
                        width={14}
                        height={14}
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M7 4.5v15l12.5-7.5z" />
                      </svg>
                      <svg
                        className="rw__pause"
                        width={14}
                        height={14}
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      className="rw__icon"
                      data-rw-next=""
                      aria-label="Next look"
                    >
                      <svg
                        width={26}
                        height={14}
                        viewBox="0 0 26 14"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M1 7h24M19 1l6 6-6 6" />
                      </svg>
                    </button>
                  </div>

                  <div
                    className="rw__lb"
                    data-rw-lb=""
                    data-word="Look"
                    role="region"
                    aria-label="View look"
                    aria-hidden="true"
                  >
                    <div className="rw__lb-stage" data-rw-lb-stage="" />
                    <div className="rw__lb-top">
                      <p className="rw__lb-cap">
                        <span className="rw__lb-kicker" data-rw-lb-kicker="" />
                        <span className="rw__lb-name" data-rw-lb-name="" />
                      </p>
                      <button
                        type="button"
                        className="rw__lb-close"
                        data-rw-zoom-close=""
                        aria-label="Close"
                      >
                        <svg
                          width={16}
                          height={16}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        >
                          <path d="M5 5l14 14M19 5L5 19" />
                        </svg>
                      </button>
                    </div>
                    <p className="rw__lb-hint">Tap a dot to shop the piece</p>
                  </div>
                </div>

                <div className="rw__panel has-rule">
                  <div className="rw__panel-inner">
                    <div className="rw__panel-head">
                      <h3 className="rw__panel-title">In this look</h3>
                      <span className="rw__label" data-rw-pieces="">
                        3 pieces
                      </span>
                    </div>

                    {RUNWAY_LOOKS.map((look) => (
                      <div
                        key={look.key}
                        className={`rw__look-panel${look.index === 0 ? ' is-in' : ''}`}
                        data-rw-panel={look.index}
                        hidden={look.index !== 0}
                      >
                        <div className="rw__mhead">
                          <span className="rw__mhead-title">{look.name}</span>
                          <span className="rw__label">3 pieces</span>
                        </div>

                        <ul className="rw__items" role="list">
                          {look.products.map((productId, pIdx) => {
                            const item = RUNWAY_ITEMS_BY_ID[productId];
                            const n = pIdx + 1;
                            const hasTag = look.tagOnIndex === pIdx && look.tagText;

                            return (
                              <li
                                key={`${look.key}-${productId}-${n}`}
                                className="rw__item"
                                data-rw-card={n}
                                style={{ '--i': n } as React.CSSProperties}
                                data-title={item.name}
                              >
                                {hasTag && (
                                  <span className="rw__tag">
                                    <span className="rw__tag-text">{look.tagText}</span>
                                  </span>
                                )}

                                <a
                                  className="rw__media"
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={item.name}
                                >
                                  <img
                                    src={item.image}
                                    width={item.thumbWidth}
                                    height={item.thumbHeight}
                                    loading="lazy"
                                    decoding="async"
                                    alt={item.name}
                                  />
                                  <span className="rw__num">{n}</span>
                                </a>
                              </li>
                            );
                          })}
                        </ul>

                        <template
                          data-rw-pieces-text=""
                          dangerouslySetInnerHTML={{ __html: '3 pieces' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </runway-section>
        </main>

        <dialog id="bag-dialog">
          <div className="bag-heading">
            <h2>Your styling bag</h2>
            <button type="button" id="close-bag" aria-label="Close styling bag">
              ×
            </button>
          </div>
          <p className="bag-note">
            A local outfit shortlist. No payment or order is collected here. Open a piece on
            the original demo to continue.
          </p>
          <div id="bag-items" />
          <p id="bag-total" />
          <button type="button" id="export-bag">
            Download outfit shortlist
          </button>
        </dialog>

        <div id="bag-status" role="status" aria-live="polite" />
      </div>
    </>
  );
}
