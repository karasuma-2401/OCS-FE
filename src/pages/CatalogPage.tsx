import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { CatalogProductCard } from '@/components/customer/CatalogProductCard';
import { CtaCard425 } from '@/components/customer/CtaCard425';
import { ProductDetailModal } from '@/components/customer/ProductDetailModal';
import { Button, Combobox, EmptyState, ErrorState, SearchAutocomplete, SkeletonLoading, type SearchSuggestion } from '@/components/shared';
import { useAutoSearch } from '@/hooks/useAutoSearch';
import {
  CATEGORY_NAMES,
  CATEGORY_SEED_MAP,
  getCategoryNameById,
  getPublicProducts,
  type PagedResponse,
  type ProductSortOption,
  type PublicProduct,
} from '@/api/products';

const CATALOG_PAGE_SIZE = 10;

const SIZE_OPTIONS = [
  { value: '', label: 'Tất cả size' },
  { value: 'S', label: 'Size S' },
  { value: 'M', label: 'Size M' },
  { value: 'L', label: 'Size L' },
  { value: 'XL', label: 'Size XL' },
  { value: '29', label: 'Size 29' },
  { value: '30', label: 'Size 30' },
  { value: '31', label: 'Size 31' },
  { value: '32', label: 'Size 32' },
  { value: 'FreeSize', label: 'FreeSize' },
];

const CONDITION_OPTIONS = [
  { value: '', label: 'Tất cả tình trạng' },
  { value: '95', label: 'Như mới (95%+)' },
  { value: '90', label: 'Rất tốt (90%+)' },
  { value: '80', label: 'Tốt (80%+)' },
];

const PRICE_OPTIONS = [
  { value: '', label: 'Tất cả mức giá' },
  { value: 'under-200', label: 'Dưới 200.000 đ' },
  { value: '200-500', label: '200.000 đ – 500.000 đ' },
  { value: 'over-500', label: 'Từ 500.000 đ' },
];

const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'priceAsc', label: 'Giá: thấp đến cao' },
  { value: 'priceDesc', label: 'Giá: cao đến thấp' },
];

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Parse parameters from URL
  const urlPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const urlQ = searchParams.get('q') || '';
  const rawCategoryParam = searchParams.get('category') || '';
  const urlSize = searchParams.get('size') || '';
  const urlCondition = searchParams.get('condition') || '';
  const urlPrice = searchParams.get('price') || '';
  const rawSortParam = searchParams.get('sort') || '';
  const selectedProductId = searchParams.get('product');

  // Normalize sort from legacy/URL values
  const urlSort: ProductSortOption =
    rawSortParam === 'price-asc' || rawSortParam === 'priceAsc'
      ? 'priceAsc'
      : rawSortParam === 'price-desc' || rawSortParam === 'priceDesc'
      ? 'priceDesc'
      : 'newest';

  // Resolve Category name and ID safely with fallback
  const resolvedCategory = useMemo(() => {
    if (!rawCategoryParam || rawCategoryParam === 'Tất cả') {
      return { name: 'Tất cả', id: undefined };
    }
    // Check if rawCategoryParam is a known name
    if (rawCategoryParam in CATEGORY_SEED_MAP) {
      return { name: rawCategoryParam, id: CATEGORY_SEED_MAP[rawCategoryParam] };
    }
    // Check if rawCategoryParam is a known GUID
    const nameByGuid = getCategoryNameById(rawCategoryParam);
    if (nameByGuid !== 'Tất cả') {
      return { name: nameByGuid, id: rawCategoryParam };
    }
    // Fallback: unknown category name or GUID falls back to "Tất cả"
    return { name: 'Tất cả', id: undefined };
  }, [rawCategoryParam]);

  // Local search input for debouncing
  const [searchInput, setSearchInput] = useState(urlQ);
  const catalogTopRef = useRef<HTMLDivElement>(null);

  // Sync search input if URL changes externally
  useEffect(() => {
    setSearchInput(current => current.trim() === urlQ ? current : urlQ);
  }, [urlQ]);

  useAutoSearch(searchInput, urlQ, query => updateUrlParams({ q: query || undefined, page: 1 }));

  // Catalog data state
  const [data, setData] = useState<PagedResponse<PublicProduct>>({
    items: [],
    page: 1,
    pageSize: CATALOG_PAGE_SIZE,
    totalCount: 0,
    totalPages: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadCounter, setReloadCounter] = useState(0);

  // Fetch Catalog items
  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    // Compute min/max price from filter
    let minPrice: number | undefined;
    let maxPrice: number | undefined;
    if (urlPrice === 'under-200') {
      maxPrice = 200000;
    } else if (urlPrice === '200-500') {
      minPrice = 200000;
      maxPrice = 500000;
    } else if (urlPrice === 'over-500' || urlPrice === 'over-200') {
      minPrice = urlPrice === 'over-500' ? 500000 : 200000;
    }

    const minCondition = urlCondition ? parseInt(urlCondition, 10) : undefined;

    getPublicProducts(
      {
        page: urlPage,
        pageSize: CATALOG_PAGE_SIZE,
        q: urlQ || undefined,
        categoryId: resolvedCategory.id,
        size: urlSize || undefined,
        minPrice,
        maxPrice,
        minCondition,
        sort: urlSort,
      },
      controller.signal
    )
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err?.response?.status === 400) {
          setError('Tham số lọc không hợp lệ. Vui lòng thử xóa bộ lọc.');
        } else {
          setError('Không thể tải danh sách sản phẩm. Vui lòng kiểm tra kết nối.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [urlPage, urlQ, resolvedCategory.id, urlSize, urlCondition, urlPrice, urlSort, reloadCounter]);

  // Helper to update URL search parameters
  function updateUrlParams(updates: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined || value === '' || (key === 'page' && value === 1)) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    setSearchParams(next, { replace: true });
  }

  function handleCategoryChange(categoryName: string) {
    updateUrlParams({
      category: categoryName === 'Tất cả' ? undefined : categoryName,
      page: 1,
    });
  }

  function handleSizeChange(newSize: string) {
    updateUrlParams({ size: newSize || undefined, page: 1 });
  }

  function handleConditionChange(newCondition: string) {
    updateUrlParams({ condition: newCondition || undefined, page: 1 });
  }

  function handlePriceChange(newPrice: string) {
    updateUrlParams({ price: newPrice || undefined, page: 1 });
  }

  function handleSortChange(newSort: string) {
    updateUrlParams({ sort: newSort === 'newest' ? undefined : newSort, page: 1 });
  }

  function handlePageChange(newPage: number) {
    updateUrlParams({ page: newPage });
    catalogTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetFilters() {
    setSearchInput('');
    const next = new URLSearchParams();
    if (selectedProductId) {
      next.set('product', selectedProductId);
    }
    setSearchParams(next, { replace: true });
  }

  function closeDetails() {
    const next = new URLSearchParams(searchParams);
    next.delete('product');
    setSearchParams(next, { replace: true });
  }

  function handleSelectProduct(product: PublicProduct) {
    const next = new URLSearchParams(searchParams);
    next.set('product', product.id);
    setSearchParams(next, { replace: true });
  }

  const hasFilters = Boolean(urlQ || resolvedCategory.name !== 'Tất cả' || urlSize || urlCondition || urlPrice || urlSort !== 'newest');

  const searchSuggestions = useMemo<SearchSuggestion[]>(() => {
    const seen = new Set<string>();
    const list: SearchSuggestion[] = [];

    for (const product of data.items) {
      const key = product.name.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: `prod-${product.id}`,
        label: product.name,
        meta: product.brand?.name || product.category?.name || 'Sản phẩm',
        kind: 'product',
      });
    }

    for (const cat of CATEGORY_NAMES) {
      if (cat === 'Tất cả') continue;
      const key = cat.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: `cat-${cat}`,
        label: cat,
        meta: 'Danh mục sản phẩm',
        kind: 'category',
      });
    }

    return list;
  }, [data.items]);

  return (
    <div className={`
      customer-page pt-8 pb-20 max-[600px]:pt-6 max-[600px]:pb-12 [&_h1]:mt-5 [&_h1]:mb-4
      [&_h1]:text-[clamp(2.8rem,5vw,5rem)] [&_h1]:leading-[1.05] [&_h1]:font-extrabold [&_h1]:tracking-[-.065em]
      [&_h1]:text-brand-ink-deep [&_h1_span]:text-brand-highlight landing-container mx-auto
      w-[min(calc(100%_-_5rem),1320px)] max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)]
    `}>
      <section className="catalog-section pt-2 pb-[4.5rem]" aria-labelledby="catalog-title" ref={catalogTopRef}>
        <div className="customer-section-heading mb-6 flex items-end justify-between gap-4 max-[600px]:flex-col max-[600px]:items-start">
          <div>
            <span className="landing-eyebrow inline-flex items-center gap-2 text-xs font-semibold text-brand-highlight [&>span]:h-0.5 [&>span]:w-6 [&>span]:bg-brand-pink">Tuyển chọn OCS</span>
            <h2 id="catalog-title" className="mt-2 text-2xl font-semibold tracking-tight text-brand-ink sm:text-[1.75rem]">Một chút cảm hứng cho bạn.</h2>
            <p className="mt-1.5 text-sm text-text-muted">Chọn một danh mục hoặc tìm kiếm món đồ yêu thích.</p>
          </div>
        </div>

        <div className="catalog-categories mt-6 mb-5 flex flex-wrap gap-2 max-[600px]:flex-nowrap max-[600px]:overflow-x-auto max-[600px]:pb-1" role="group" aria-label="Danh mục sản phẩm">
          {CATEGORY_NAMES.map((item) => {
            const isActive = resolvedCategory.name === item;
            return (
              <button
                type="button"
                key={item}
                aria-pressed={isActive}
                className={`catalog-category min-h-9 cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold transition-colors duration-150 max-[600px]:shrink-0 ${
                  isActive
                    ? 'border-brand-ink bg-brand-ink text-white is-active'
                    : 'border-border bg-paper text-text-secondary hover:border-brand-pink hover:text-brand-highlight'
                }`}
                onClick={() => handleCategoryChange(item)}
              >
                {item}
              </button>
            );
          })}
        </div>

        <div className="catalog-toolbar flex items-stretch gap-3 rounded-card border border-border/70 bg-paper p-3 max-[1100px]:flex-col">
          <SearchAutocomplete
            className="min-w-0 flex-1"
            value={searchInput}
            onChange={setSearchInput}
            suggestions={searchSuggestions}
            placeholder="Tìm kiếm theo tên sản phẩm"
            ariaLabel="Tìm kiếm sản phẩm"
            emptyText="Không có gợi ý phù hợp"
            onSelect={(item) => {
              if (item.kind === 'category') {
                handleCategoryChange(item.label);
                setSearchInput('');
                updateUrlParams({ q: undefined, category: item.label, page: 1 });
              }
            }}
          />
          <div className="catalog-selects grid shrink-0 grid-cols-[150px_165px_190px_170px] gap-2 max-[1100px]:grid-cols-4 max-[600px]:grid-cols-2">
            <Combobox
              className="catalog-combobox w-full min-w-0 [&_button]:gap-1 [&_button]:px-2.5 [&_button]:text-[13px]"
              ariaLabel="Size"
              value={urlSize}
              onChange={handleSizeChange}
              options={SIZE_OPTIONS}
            />
            <Combobox
              className="catalog-combobox w-full min-w-0 [&_button]:gap-1 [&_button]:px-2.5 [&_button]:text-[13px]"
              ariaLabel="Tình trạng"
              value={urlCondition}
              onChange={handleConditionChange}
              options={CONDITION_OPTIONS}
            />
            <Combobox
              className="catalog-combobox w-full min-w-0 [&_button]:gap-1 [&_button]:px-2.5 [&_button]:text-[13px]"
              ariaLabel="Khoảng giá"
              value={urlPrice}
              onChange={handlePriceChange}
              options={PRICE_OPTIONS}
            />
            <Combobox
              className="catalog-combobox w-full min-w-0 [&_button]:gap-1 [&_button]:px-2.5 [&_button]:text-[13px]"
              ariaLabel="Sắp xếp sản phẩm"
              value={urlSort}
              onChange={handleSortChange}
              options={SORT_OPTIONS}
            />
          </div>
        </div>

        <div className="catalog-results flex min-h-14 items-center justify-between gap-4 text-xs text-text-muted [&_button]:inline-flex [&_button]:cursor-pointer [&_button]:items-center [&_button]:gap-1.5 [&_button]:font-semibold [&_button]:text-brand-highlight">
          <p aria-live="polite">
            {isLoading ? 'Đang tải sản phẩm...' : `${data.totalCount} sản phẩm`}
          </p>
          {hasFilters && (
            <button type="button" onClick={resetFilters}>
              <X size={14} strokeWidth={1.5} aria-hidden="true" /> Xóa bộ lọc
            </button>
          )}
        </div>

        {isLoading ? (
          <SkeletonLoading variant="products" count={CATALOG_PAGE_SIZE} label="Đang tải danh sách sản phẩm..." />
        ) : error ? (
          <ErrorState
            className="my-4"
            title="Đã có lỗi xảy ra"
            description={error}
            onRetry={() => setReloadCounter((c) => c + 1)}
          />
        ) : data.items.length > 0 ? (
          <>
            <div className="catalog-grid grid grid-cols-5 gap-4 max-[1100px]:grid-cols-3 max-[850px]:grid-cols-2 max-[600px]:gap-3">
              {data.items.map((product) => (
                <CatalogProductCard
                  key={product.id}
                  product={product}
                  onSelect={handleSelectProduct}
                />
              ))}
            </div>

            {/* Thanh phân trang Server-side */}
            {data.totalPages > 1 && (
              <nav className="catalog-pagination mt-10 flex items-center justify-center gap-3 py-4" aria-label="Phân trang sản phẩm">
                <button
                  type="button"
                  className="catalog-pagination__button inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-border bg-paper px-4 py-2 text-sm font-semibold text-brand-ink transition-colors duration-150 enabled:hover:border-brand-pink enabled:hover:bg-brand-pink-surface enabled:hover:text-brand-highlight disabled:cursor-not-allowed disabled:opacity-45"
                  disabled={data.page <= 1}
                  onClick={() => handlePageChange(data.page - 1)}
                  aria-label="Chuyển đến trang trước"
                >
                  <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Trước
                </button>

                <span className="catalog-pagination__info px-2 text-sm font-medium tabular-nums text-text-muted" aria-current="page">
                  Trang {data.page} / {data.totalPages}
                </span>

                <button
                  type="button"
                  className="catalog-pagination__button inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-border bg-paper px-4 py-2 text-sm font-semibold text-brand-ink transition-colors duration-150 enabled:hover:border-brand-pink enabled:hover:bg-brand-pink-surface enabled:hover:text-brand-highlight disabled:cursor-not-allowed disabled:opacity-45"
                  disabled={data.page >= data.totalPages}
                  onClick={() => handlePageChange(data.page + 1)}
                  aria-label="Chuyển đến trang tiếp theo"
                >
                  Sau <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </nav>
            )}
          </>
        ) : (
          <EmptyState
            icon={<Search size={24} strokeWidth={1.5} aria-hidden="true" />}
            title="Chưa tìm thấy món đồ phù hợp"
            description="Thử từ khóa hoặc bộ lọc khác nhé."
            action={hasFilters ? <Button variant="outline" size="sm" onClick={resetFilters}>Xóa bộ lọc</Button> : undefined}
          />
        )}
      </section>

      <CtaCard425
        title="Đồ đẹp cần một hành trình mới?"
        ctaLabel="Tìm hiểu ngay"
        ctaTo="/consign"
      />

      {/* Modal chi tiết sản phẩm kết nối API Public Detail */}
      <ProductDetailModal
        productId={selectedProductId}
        onClose={closeDetails}
      />
    </div>
  );
}
