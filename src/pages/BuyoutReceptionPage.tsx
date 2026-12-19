import { useState } from 'react';
import { Badge, Button } from '@/components/shared';
import { useNavigate, useSearchParams, Navigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { BuyoutReception } from '@/components/shop/buyout/BuyoutReception';
import { ContractPageLayout } from '@/components/shop/ContractPageLayout';
import { useAuth } from '@/context/AuthContext';

export function BuyoutReceptionPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const { hasPermission, hasRole } = useAuth();
  const canBuyout = hasPermission('products.read') && hasPermission('products.create');
  const canConsign = hasRole('Admin') || (hasPermission('appointments.staff.reception') && hasPermission('customers.read'));
  const fromBuyouts = params.get('from') === 'buyouts';
  if (!canBuyout) return <Navigate to="/unauthorized" replace />;
  return <ContractPageLayout title="Phiếu tiếp nhận mua đứt" description="Kiểm tra món hàng và đề xuất giá mua bằng vốn cửa hàng." icon={<ShoppingBag size={22} />} headerTitleSuffix={<Badge variant="info">Tiếp nhận trực tiếp</Badge>} headerActions={canConsign && <Button variant="outline" disabled={busy} onClick={() => navigate(`/shop/reception/new?direct=1${fromBuyouts ? '&from=buyouts' : ''}`)}>Tiếp nhận ký gửi</Button>} activeItem="buyout" backTo={fromBuyouts ? '/shop/buyouts' : '/shop/consignment'} backLabel={fromBuyouts ? 'Thu mua đứt' : 'Lịch hẹn và tiếp nhận'}>
    <BuyoutReception canInspect={hasPermission('appointments.staff.reception')} onBusyChange={setBusy} />
  </ContractPageLayout>;
}
