import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Shirt } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { formatVndPrice, type PublicProduct } from '@/api/products';

export interface CatalogProductCardProps {
  product: PublicProduct;
  onSelect?: (product: PublicProduct) => void;
}

export function CatalogProductCard({ product, onSelect }: CatalogProductCardProps) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [hasImageError, setHasImageError] = useState(false);

  useEffect(() => {
    setHasImageError(false);
  }, [product.coverImageUrl]);

  const showPlaceholder = !product.coverImageUrl || hasImageError;

  // Build target URL by keeping all existing search parameters and adding/updating `product`
  const targetUrl = useMemo(() => {
    const next = new URLSearchParams(searchParams);
    next.set('product', product.id);
    return `${location.pathname}?${next.toString()}`;
  }, [location.pathname, searchParams, product.id]);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Only intercept standard left-click without modifier keys (allow middle click or Ctrl/Cmd click to open in new tab)
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      if (onSelect) {
        e.preventDefault();
        onSelect(product);
      }
    }
  };

  return (
    <article className={`
      product-card group/product min-w-0 overflow-hidden rounded-card border border-border/70 bg-paper p-2
      transition-colors duration-150 hover:border-brand-highlight/50 motion-reduce:transition-none
    `}>
      <Link
        className="product-card__link block text-inherit"
        to={targetUrl}
        onClick={handleClick}
        aria-label={`Xem chi tiết ${product.name}`}
      >
        <div className={`
          product-card__image relative aspect-[4/5] overflow-hidden rounded-control bg-surface-subtle [&_img]:block
          [&_img]:size-full [&_img]:object-cover
        `}>
          {!showPlaceholder ? (
            <img
              src={product.coverImageUrl!}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setHasImageError(true)}
            />
          ) : (
            <div className="product-card__placeholder flex size-full flex-col items-center justify-center gap-2 bg-brand-pink-surface text-xs text-text-muted" aria-label="Sản phẩm chưa có ảnh bìa">
              <Shirt size={28} strokeWidth={1.5} aria-hidden="true" />
              <span>Chưa có ảnh bìa</span>
            </div>
          )}
          <span className={`
            product-card__arrow absolute right-3 bottom-3 grid size-8 place-items-center rounded-full
            bg-paper/95 text-brand-ink transition-colors duration-150 group-hover/product:text-brand-highlight
          `} aria-hidden="true">
            <ArrowUpRight size={16} strokeWidth={1.5} />
          </span>
        </div>
        <div className={`
          product-card__details px-2 pt-3 pb-2 [&_h3]:mt-1 [&_h3]:text-sm [&_h3]:leading-snug [&_h3]:font-semibold
          [&_h3]:text-brand-ink [&_p]:mt-1 [&_p]:text-xs [&_p]:leading-normal [&_p]:text-text-muted
        `}>
          <div className="product-card__meta flex justify-between gap-2 text-xs font-medium text-text-muted">
            <span>{product.category?.name || 'Sản phẩm'}</span>
            <span>{product.brand?.name || ''}</span>
          </div>
          <h3>{product.name}</h3>
          <p>
            Size {product.size}, tình trạng {product.conditionPercentage}%
          </p>
          <div className={`
            product-card__bottom mt-4 flex items-center justify-between gap-2 max-[600px]:mt-3
            max-[600px]:flex-col max-[600px]:items-start max-[600px]:gap-1.5 [&_strong]:text-base
            [&_strong]:font-semibold [&_strong]:tabular-nums [&_strong]:text-brand-highlight
          `}>
            <strong>{formatVndPrice(product.listedPrice)}</strong>
            <span className="product-status shrink-0 rounded-full bg-state-success-soft px-2 py-1 text-xs font-medium text-state-success">Đang bán</span>
          </div>
        </div>
      </Link>
    </article>
  );
}
