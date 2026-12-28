import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { FeaturedShowcaseLightbox } from '@/components/customer/FeaturedShowcaseLightbox';
import { CtaCard425 } from '@/components/customer/CtaCard425';
import { ProductDetailModal } from '@/components/customer/ProductDetailModal';
import { LandingProcess } from '@/components/customer/LandingProcess';
import { LandingDiscoverCards } from '@/components/customer/LandingDiscoverCards';
import { SkeletonLoading } from '@/components/shared';
import { getPublicProducts, type PublicProduct } from '@/api/products';
import fashionHero from '@/assets/images/fashion-campaign.jpg';

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedProductId = searchParams.get('product');

  const [featuredProducts, setFeaturedProducts] = useState<PublicProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function handleSelectProduct(product: PublicProduct) {
    const next = new URLSearchParams(searchParams);
    next.set('product', product.id);
    setSearchParams(next, { replace: true });
  }

  function handleCloseDetail() {
    const next = new URLSearchParams(searchParams);
    next.delete('product');
    setSearchParams(next, { replace: true });
  }

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    getPublicProducts({ page: 1, pageSize: 12, sort: 'newest' }, controller.signal)
      .then((res) => {
        // Chỉ ưu tiên hiển thị tối đa 3 sản phẩm có ảnh bìa đầy đủ trên trang chủ
        const withCover = res.items.filter((p) => Boolean(p.coverImageUrl));
        const selected = withCover.length > 0 ? withCover.slice(0, 3) : res.items.slice(0, 3);
        setFeaturedProducts(selected);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError('Không thể tải danh sách sản phẩm nổi bật.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <div className={`
      landing bg-surface-dashboard/50 font-sans text-text-primary [&_a]:no-underline [&_a:focus-visible]:outline-2
      [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-[#bd6b8a]
      [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-4
      [&_button:focus-visible]:outline-[#bd6b8a] [&_h2]:mt-3 [&_h2]:text-[clamp(1.7rem,2.8vw,2.55rem)]
      [&_h2]:leading-[1.16] [&_h2]:font-bold [&_h2]:tracking-[-.045em] motion-reduce:[&_*]:!duration-[0.01ms]
    `}>
      <Navbar />

      <main>
        <section className={`
          landing-hero grid min-h-[570px] grid-cols-[.82fr_1fr] items-stretch gap-[5%] pt-[30px]
          max-[850px]:min-h-0 max-[850px]:grid-cols-2 max-[850px]:gap-6 max-[600px]:flex max-[600px]:flex-col
          max-[600px]:pt-0 [&_h1]:mt-[1.7rem] [&_h1]:mb-[1.2rem] [&_h1]:text-[clamp(3.4rem,6.1vw,6.5rem)]
          [&_h1]:leading-[.98] [&_h1]:font-extrabold [&_h1]:tracking-[-.07em]
          max-[600px]:[&_h1]:text-[clamp(3.4rem,14vw,5rem)] [&_h1_span]:text-[#df9db5] landing-container mx-auto
          w-[min(calc(100%_-_5rem),1320px)] max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)]
        `}>
          <div className={`
            landing-hero__copy flex flex-col items-start justify-center py-16 pl-[5%] max-[850px]:pl-0
            max-[600px]:pt-[3.75rem] max-[600px]:pb-4
          `}>
            <span className="landing-eyebrow inline-flex items-center gap-2 text-[.65rem] font-bold tracking-[.13em] text-[#7A465B] [&>span]:h-0.5 [&>span]:w-6 [&>span]:bg-[#dfa0b5]"><span /> SECONDHAND, FIRST CHOICE</span>
            <h1>Đồ đẹp.<br />Chuyện mới<span>.</span></h1>
            <div className="landing-hero__actions mt-8 flex flex-wrap items-center gap-[1.6rem]">
              <Link to="/catalog" className={`
                landing-button inline-flex min-h-12 items-center justify-center gap-4 rounded-[7px] bg-button-pastel px-5
                py-[.8rem] text-[.8rem] font-bold text-[#332832] transition-[background,transform] duration-200
                hover:-translate-y-px hover:bg-button-pastel-hover
              `}>Khám phá sản phẩm <ArrowRight size={17} aria-hidden="true" /></Link>
              <Link to="/consign" className="landing-text-link inline-flex items-center gap-2 text-[.8rem] font-bold text-[#39333c] hover:text-[#ae6580]">Tìm hiểu ký gửi <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          </div>
          <div className={`
            landing-hero__visual relative min-h-[520px] overflow-hidden rounded-[125px_10px_10px_10px] bg-[#ead4d6]
            max-[850px]:min-h-[440px] max-[850px]:rounded-[80px_8px_8px_8px] max-[600px]:min-h-[380px]
            [&_img]:absolute [&_img]:inset-0 [&_img]:size-full [&_img]:object-cover [&_img]:object-top
          `}>
            <img src={fashionHero} alt="Thời trang thường ngày trong tông màu nhẹ nhàng" />
          </div>
        </section>

        <section className="landing-discover bg-[#FAF8F7] py-[90px] max-[600px]:py-16" id="kham-pha">
          <div className="landing-container mx-auto w-[min(calc(100%_-_5rem),1320px)] max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)]">
            <div className="landing-section-heading mb-9 flex items-end justify-between gap-6 max-[600px]:flex-col max-[600px]:items-start">
              <div>
                <span className="inline-block text-[.68rem] font-bold uppercase tracking-[.16em] text-[#6D4C53]">
                  EXPLORE OCS
                </span>
                <h2 className="mt-2 font-serif text-[clamp(1.85rem,3.2vw,2.6rem)] font-bold leading-[1.15] tracking-[-0.02em] text-[#0F172A]">
                  Mặc đẹp theo cách riêng.
                </h2>
              </div>
              <Link
                className="inline-flex items-center gap-2 rounded-full border border-[#0F172A]/15 bg-white/60 px-5 py-2.5 text-[.8rem] font-semibold text-[#0F172A] backdrop-blur-sm transition-all duration-200 hover:border-[#6D4C53]/40 hover:bg-white hover:text-[#6D4C53]"
                to="/catalog"
              >
                Xem danh mục <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>

            <LandingDiscoverCards />
          </div>
        </section>

        <section className={`
          landing-featured pb-20 [&_.landing-section-heading]:mb-[.7rem] [&_.landing-section-heading_p]:mt-[.7rem]
          [&_.landing-section-heading_p]:text-[.8rem] [&_.landing-section-heading_p]:leading-[1.6]
          [&_.landing-section-heading_p]:text-[#5E545B] landing-container mx-auto w-[min(calc(100%_-_5rem),1320px)]
          max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)]
        `} aria-labelledby="landing-featured-title">
          <div className="landing-section-heading mb-7 flex items-end justify-between gap-6 max-[600px]:flex-col max-[600px]:items-start">
            <div><span className="landing-eyebrow inline-flex items-center gap-2 text-[.65rem] font-bold tracking-[.13em] text-[#7A465B] [&>span]:h-0.5 [&>span]:w-6 [&>span]:bg-[#dfa0b5]">THE OCS EDIT</span><h2 id="landing-featured-title">Một chút cảm hứng cho bạn.</h2><p>Những món đồ nhỏ, thêm nhiều cách thể hiện chính mình.</p></div>
            <Link
              className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-4 rounded-[7px] bg-button-pastel px-5 py-[.8rem] text-[13px] font-semibold text-brand-ink transition-[background-color,transform] duration-150 hover:bg-button-pastel-hover active:scale-[0.98]"
              to="/catalog"
            >
              Xem tất cả <ArrowRight size={16} className="transition-transform duration-[450ms] ease-[cubic-bezier(.3,1.8,.5,1)] group-hover:translate-x-[3px]" aria-hidden="true" />
            </Link>
          </div>
          {isLoading ? (
            <SkeletonLoading variant="products" label="Đang tải sản phẩm nổi bật..." />
          ) : error ? (
            <div className={`
              catalog-error-state my-6 rounded-xl border border-[#f5d0d8] bg-[#fff8f9] px-6 py-12 text-center
              text-[#8e536a] [&_h3]:my-2 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#7a2e46] [&_p]:mb-4
              [&_p]:text-[.82rem] [&_p]:text-[#6a575f] [&_button]:cursor-pointer [&_button]:rounded-md
              [&_button]:border-0 [&_button]:bg-[#8e536a] [&_button]:px-[1.2rem] [&_button]:py-2
              [&_button]:text-[.8rem] [&_button]:font-semibold [&_button]:text-white [&_button:hover]:bg-[#733c51]
            `}>
              <p>{error}</p>
              <Link to="/catalog" className={`
                landing-button inline-flex min-h-12 items-center justify-center gap-4 rounded-[7px] bg-button-pastel px-5
                py-[.8rem] text-[.8rem] font-bold text-[#332832] transition-[background,transform] duration-200
                hover:-translate-y-px hover:bg-button-pastel-hover
              `}>Khám phá danh mục</Link>
            </div>
          ) : (
            <FeaturedShowcaseLightbox
              products={featuredProducts}
              onSelectProduct={handleSelectProduct}
            />
          )}
        </section>

        <LandingProcess />

        <div className="mx-auto w-[min(calc(100%_-_5rem),1320px)] pb-16 max-[850px]:w-[min(calc(100%_-_2.5rem),1320px)]">
          <CtaCard425
            title="Một lựa chọn nhỏ. Thêm nhiều điều thú vị."
            description="Khám phá thời trang secondhand cùng OCS."
            ctaLabel="Khám phá ngay"
            ctaTo="/catalog"
          />
        </div>
      </main>
      <Footer />

      <ProductDetailModal
        productId={selectedProductId}
        onClose={handleCloseDetail}
      />
    </div>
  );
}
