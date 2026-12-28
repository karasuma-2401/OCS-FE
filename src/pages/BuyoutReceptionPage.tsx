import { useState } from 'react';
import { useNavigate, useSearchParams, Navigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { BuyoutReception } from '@/components/shop/buyout/BuyoutReception';
import { ContractPageLayout } from '@/components/shop/ContractPageLayout';
import { ReceptionSwitchLink } from '@/components/shop/reception/ReceptionSwitchLink';
import { useAuth } from '@/context/AuthContext';
import { receptionOrigin } from '@/utils/receptionOrigin';

export function BuyoutReceptionPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const { hasPermission, hasRole } = useAuth();
  const canBuyout = hasPermission('products.read') && hasPermission('products.create');
  const canConsign = hasRole('Admin') || (hasPermission('appointments.staff.reception') && hasPermission('customers.read'));
  const { backTo, backLabel, query } = receptionOrigin(params);
  if (!canBuyout) return <Navigate to="/unauthorized" replace />;
  return <ContractPageLayout title="Phiếu tiếp nhận mua đứt" description="Kiểm tra món hàng và đề xuất giá mua bằng vốn cửa hàng." icon={<ShoppingBag size={22} />} activeItem="buyout" backTo={backTo} backLabel={backLabel}>
    <BuyoutReception canInspect={hasPermission('appointments.staff.reception')} onBusyChange={setBusy}
      switchAction={canConsign && <ReceptionSwitchLink label="Chuyển sang ký gửi" disabled={busy} onClick={() => navigate(`/shop/reception/new?direct=1${query}`)} />} />
  </ContractPageLayout>;
}
