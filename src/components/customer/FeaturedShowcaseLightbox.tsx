/* Lucian UX/UI Prompt #061 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#061 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Shirt } from 'lucide-react';
import { formatVndPrice, type PublicProduct } from '@/api/products';
import './FeaturedShowcaseLightbox.css';

export interface FeaturedShowcaseLightboxProps {
  products: PublicProduct[];
  onSelectProduct: (product: PublicProduct) => void;
}

interface RectBox {
  l: number;
  t: number;
  w: number;
  h: number;
}

export function FeaturedShowcaseLightbox({
  products,
  onSelectProduct,
}: FeaturedShowcaseLightboxProps) {
  const withCover = products.filter((p) => Boolean(p.coverImageUrl));
  const items = (withCover.length > 0 ? withCover : products).slice(0, 3);

  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const xBtnRef = useRef<HTMLButtonElement>(null);
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Imperative gesture / zoom state matching #061 physics
  const zoomRef = useRef(1);
  const txRef = useRef(0);
  const tyRef = useRef(0);
  const isOpenRef = useRef(false);
  const curRef = useRef(0);
  const pointerStateRef = useRef<{
    sx: number;
    sy: number;
    ox: number;
    oy: number;
    mode: '' | 'wait' | 'pan' | 'down' | 'side';
  }>({ sx: 0, sy: 0, ox: 0, oy: 0, mode: '' });

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setZoom = useCallback((nz: number, ox = 0, oy = 0) => {
    const view = viewRef.current;
    const img = imgRef.current;
    if (!view || !img) return;
    const W = view.clientWidth;
    const H = view.clientHeight;
    const prevZ = zoomRef.current;
    if (nz > 1) {
      txRef.current = Math.min(0, Math.max(W - W * nz, ox - ((ox - txRef.current) * nz) / prevZ));
      tyRef.current = Math.min(0, Math.max(H - H * nz, oy - ((oy - tyRef.current) * nz) / prevZ));
    } else {
      txRef.current = 0;
      tyRef.current = 0;
    }
    zoomRef.current = nz;
    img.style.transform = `translate(${txRef.current}px, ${tyRef.current}px) scale(${nz})`;
    setIsZoomed(nz > 1);
  }, []);

  const rectOf = useCallback((i: number): RectBox | null => {
    const grid = gridRef.current;
    const th = thumbRefs.current[i];
    if (!grid || !th) return null;
    return {
      l: grid.offsetLeft + th.offsetLeft,
      t: grid.offsetTop + th.offsetTop,
      w: th.offsetWidth,
      h: th.offsetHeight,
    };
  }, []);

  const morph = useCallback((from: RectBox | null, to: RectBox | null, done: () => void) => {
    const root = rootRef.current;
    const view = viewRef.current;
    if (!root || !view || prefersReducedMotion() || typeof view.animate !== 'function') {
      done();
      return;
    }
    const full: RectBox = { l: 0, t: 0, w: root.clientWidth, h: root.clientHeight };
    const a = from || full;
    const b = to || full;
    const anim = view.animate(
      [
        {
          left: `${a.l}px`,
          top: `${a.t}px`,
          width: `${a.w}px`,
          height: `${a.h}px`,
          borderRadius: from ? '18px' : '30px',
        },
        {
          left: `${b.l}px`,
          top: `${b.t}px`,
          width: `${b.w}px`,
          height: `${b.h}px`,
          borderRadius: to ? '18px' : '30px',
        },
      ],
      { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
    anim.onfinish = () => done();
  }, []);

  const openViewer = useCallback(
    (i: number) => {
      if (isOpenRef.current || !items[i]) return;
      isOpenRef.current = true;
      curRef.current = i;
      setViewerIndex(i);
      setActiveIndex(i);
      setIsOpen(true);
      setIsReady(false);
      setZoom(1);

      requestAnimationFrame(() => {
        morph(rectOf(i), null, () => {
          setIsReady(true);
          xBtnRef.current?.focus({ preventScroll: true });
        });
      });
    },
    [items, morph, rectOf, setZoom]
  );

  const closeViewer = useCallback(() => {
    if (!isOpenRef.current) return;
    const i = curRef.current;
    const root = rootRef.current;
    const view = viewRef.current;
    const scrim = scrimRef.current;

    setIsReady(false);
    setIsZoomed(false);
    setZoom(1);
    if (view) view.style.transform = '';
    if (root) root.style.removeProperty('--so');
    if (scrim) scrim.style.opacity = '0';

    morph(null, rectOf(i), () => {
      isOpenRef.current = false;
      setIsOpen(false);
      if (scrim) scrim.style.opacity = '';
      thumbRefs.current[i]?.focus({ preventScroll: true });
    });
  }, [morph, rectOf, setZoom]);

  const goViewer = useCallback(
    (d: number) => {
      if (!isOpenRef.current || items.length === 0) return;
      const n = (curRef.current + d + items.length) % items.length;
      curRef.current = n;
      setViewerIndex(n);
      setActiveIndex(n);
      setZoom(1);

      const img = imgRef.current;
      if (img && !prefersReducedMotion() && typeof img.animate === 'function') {
        img.animate(
          [
            { transform: `translateX(${d * 40}px)`, opacity: 0.2 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }
        );
      }
    },
    [items.length, setZoom]
  );

  // Wheel listener (non-passive so preventDefault works when zooming)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const handleWheel = (e: WheelEvent) => {
      if (!isOpenRef.current) return;
      e.preventDefault();
      const r = view.getBoundingClientRect();
      const k = view.clientWidth / r.width;
      imgRef.current?.classList.add('now');
      const nextZoom = Math.max(1, Math.min(3, zoomRef.current * (e.deltaY < 0 ? 1.12 : 0.89)));
      setZoom(nextZoom, (e.clientX - r.left) * k, (e.clientY - r.top) * k);
    };
    view.addEventListener('wheel', handleWheel, { passive: false });
    return () => view.removeEventListener('wheel', handleWheel);
  }, [setZoom]);

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const view = viewRef.current;
    if (!view) return;
    const r = view.getBoundingClientRect();
    const k = view.clientWidth / r.width;
    imgRef.current?.classList.remove('now');
    setZoom(zoomRef.current > 1 ? 1 : 2, (e.clientX - r.left) * k, (e.clientY - r.top) * k);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button') || !isOpenRef.current) return;
    const view = viewRef.current;
    if (!view) return;
    pointerStateRef.current = {
      sx: e.clientX,
      sy: e.clientY,
      ox: txRef.current,
      oy: tyRef.current,
      mode: 'wait',
    };
    view.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ps = pointerStateRef.current;
    if (!ps.mode) return;
    const view = viewRef.current;
    const img = imgRef.current;
    const root = rootRef.current;
    if (!view || !img || !root) return;

    const r = view.getBoundingClientRect();
    const k = view.clientWidth / r.width;
    const dx = (e.clientX - ps.sx) * k;
    const dy = (e.clientY - ps.sy) * k;

    if (ps.mode === 'wait' && Math.hypot(dx, dy) > 6) {
      ps.mode = zoomRef.current > 1 ? 'pan' : Math.abs(dy) > Math.abs(dx) ? 'down' : 'side';
    }

    if (ps.mode === 'pan') {
      img.classList.add('now');
      const W = view.clientWidth;
      const H = view.clientHeight;
      txRef.current = Math.min(0, Math.max(W - W * zoomRef.current, ps.ox + dx));
      tyRef.current = Math.min(0, Math.max(H - H * zoomRef.current, ps.oy + dy));
      img.style.transform = `translate(${txRef.current}px, ${tyRef.current}px) scale(${zoomRef.current})`;
    } else if (ps.mode === 'down') {
      const d = Math.max(0, dy);
      view.style.transform = `translateY(${d}px) scale(${1 - d / 1600})`;
      root.style.setProperty('--so', Math.max(0.2, 1 - d / 300).toFixed(2));
    } else if (ps.mode === 'side') {
      img.classList.add('now');
      img.style.transform = `translateX(${dx * 0.5}px)`;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ps = pointerStateRef.current;
    if (!ps.mode) return;
    const view = viewRef.current;
    const img = imgRef.current;
    const root = rootRef.current;
    if (!view || !img || !root) return;

    const r = view.getBoundingClientRect();
    const k = view.clientWidth / r.width;
    const dx = (e.clientX - ps.sx) * k;
    const dy = (e.clientY - ps.sy) * k;
    const m = ps.mode;
    ps.mode = '';
    img.classList.remove('now');

    if (m === 'down') {
      if (dy > 110) {
        closeViewer();
        return;
      }
      view.style.transition = 'transform .4s cubic-bezier(.34,1.4,.64,1)';
      view.style.transform = '';
      root.style.removeProperty('--so');
      window.setTimeout(() => {
        if (viewRef.current) viewRef.current.style.transition = '';
      }, 420);
    } else if (m === 'side') {
      img.style.transform = '';
      if (Math.abs(dx) > 70) {
        goViewer(dx < 0 ? 1 : -1);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isOpenRef.current) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeViewer();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goViewer(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goViewer(-1);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      xBtnRef.current?.focus();
    }
  };

  if (items.length === 0) return null;

  const activeProduct = items[activeIndex] ?? items[0];
  const viewerProduct = items[viewerIndex] ?? items[0];

  const renderProductVisual = (product: PublicProduct, className: string) => {
    const showFallback = !product.coverImageUrl || brokenImages[product.id];
    return (
      <div className={className}>
        {!showFallback ? (
          <img
            src={product.coverImageUrl!}
            alt={product.name}
            loading="lazy"
            decoding="async"
            onError={() => setBrokenImages((prev) => ({ ...prev, [product.id]: true }))}
          />
        ) : (
          <div className="u061-fallback" aria-label={`${product.name} chưa có ảnh bìa`}>
            <Shirt size={24} strokeWidth={1.5} aria-hidden="true" />
            <span>{product.name}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="u061-wrap">
      <div className="u061-frame">
        <div className="u061-split">
          <div
            ref={rootRef}
            className={`u061${isOpen ? ' is-open' : ''}${isReady ? ' is-ready' : ''}${isZoomed ? ' is-zoom' : ''}`}
            onKeyDown={handleKeyDown}
          >
            <div className="u061-head">
              <b>Bộ sưu tập mới</b>
            </div>

            <div ref={gridRef} className="u061-grid">
              {items.map((product, i) => (
                <button
                  key={product.id}
                  ref={(el) => {
                    thumbRefs.current[i] = el;
                  }}
                  type="button"
                  className={`u061-th${isOpen && viewerIndex === i ? ' away' : ''}${activeIndex === i ? ' is-selected' : ''}`}
                  aria-label={`Phóng to ảnh ${product.name}`}
                  onClick={() => openViewer(i)}
                  onMouseEnter={() => setActiveIndex(i)}
                  onFocus={() => setActiveIndex(i)}
                >
                  {renderProductVisual(product, 'u061-media')}
                </button>
              ))}
            </div>

            <div
              ref={scrimRef}
              className="u061-scrim"
              aria-hidden="true"
              onClick={closeViewer}
            />

            <div
              ref={viewRef}
              className="u061-view"
              role="dialog"
              aria-modal="true"
              aria-label="Trình xem ảnh sản phẩm"
              aria-hidden={!isOpen}
              onDoubleClick={handleDoubleClick}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <div ref={imgRef} className="u061-img">
                {renderProductVisual(viewerProduct, 'u061-img-inner')}
              </div>

              <div className="u061-ui">
                <span className="u061-zoom">2× zoom</span>
                <button
                  ref={xBtnRef}
                  className="u061-x"
                  type="button"
                  aria-label="Đóng trình xem ảnh"
                  onClick={closeViewer}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
                <div className="u061-cap" aria-live="polite">
                  <span>
                    <small>
                      {viewerProduct.brand?.name
                        ? `${viewerProduct.brand.name} · ${formatVndPrice(viewerProduct.listedPrice)}`
                        : formatVndPrice(viewerProduct.listedPrice)}
                    </small>
                    <b>{viewerProduct.name}</b>
                  </span>
                  <em>
                    {viewerIndex + 1} / {items.length}
                  </em>
                </div>
              </div>
            </div>
          </div>

          <div className="u061-details">
            <div>
              <span className="u061-detail-eyebrow">
                {activeProduct.category?.name || 'Sản phẩm nổi bật'}
                {activeProduct.brand?.name ? ` · ${activeProduct.brand.name}` : ''}
              </span>

              <h3 className="u061-detail-title">{activeProduct.name}</h3>

              <div className="u061-detail-meta">
                <span className="u061-pill">Size {activeProduct.size}</span>
                <span className="u061-pill">Tình trạng {activeProduct.conditionPercentage}%</span>
                <span className="u061-pill u061-pill--status">Đang bán</span>
              </div>

              <p className="u061-detail-desc">
                {activeProduct.description ||
                  'Thiết kế secondhand tuyển chọn kỹ lưỡng, sẵn sàng đồng hành cùng phong cách hằng ngày của bạn.'}
              </p>

              <div className="u061-detail-price-row">
                <strong className="u061-detail-price">
                  {formatVndPrice(activeProduct.listedPrice)}
                </strong>
                <button
                  type="button"
                  className="u061-detail-cta"
                  onClick={() => onSelectProduct(activeProduct)}
                >
                  Xem chi tiết <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div>
              <div className="u061-list-label">Chọn nhanh sản phẩm</div>
              <div className="u061-list" role="list">
                {items.map((product, i) => (
                  <button
                    key={product.id}
                    type="button"
                    className={`u061-list-item${activeIndex === i ? ' is-active' : ''}`}
                    onClick={() => setActiveIndex(i)}
                  >
                    <span className="u061-list-name">{product.name}</span>
                    <span className="u061-list-price">
                      {formatVndPrice(product.listedPrice)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
