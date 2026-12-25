import type { ReactNode } from 'react';

export interface ShopBackgroundProps {
  children: ReactNode;
  className?: string;
}

/**
 * Background theo Figma:
 * Hồng pastel -> Tím lavender -> Xanh baby
 * hiệu ứng loang mềm thay vì linear gradient phẳng
 */
export function ShopBackground({
  children,
  className = '',
}: ShopBackgroundProps) {
  return (
    <div className={`min-h-screen bg-shop-pastel transition-colors ${className}`}>
      {children}
    </div>
  );
}

export default ShopBackground;