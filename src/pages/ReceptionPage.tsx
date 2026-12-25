import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { appointmentApi } from '@/api/appointmentApi';
import { ContractPageLayout } from '@/components/shop/ContractPageLayout';
import { Badge, SkeletonLoading } from '@/components/shared';
import { ConsignmentReceptionModal } from '@/components/shop/reception';
import { ReceptionSwitchLink } from '@/components/shop/reception/ReceptionSwitchLink';
import { useAuth } from '@/context/AuthContext';
import type { Appointment } from '@/types';
import { receptionOrigin } from '@/utils/receptionOrigin';

export function ReceptionPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const appointmentId = params.get('appointmentId');
  const direct = params.get('direct') === '1';
  const legacyBuyout = direct && !appointmentId && params.get('type') === 'buyout';
  const { hasPermission, hasRole } = useAuth();
  const canConsign = hasRole('Admin') || (hasPermission('appointments.staff.reception') && hasPermission('customers.read') && (!appointmentId || hasPermission('appointments.staff.read')));
  const canBuyout = hasPermission('products.read') && hasPermission('products.create');
  const { from, backTo, backLabel, query } = receptionOrigin(params);
  const buyoutPath = `/shop/reception/buyout/new?direct=1${query}`;
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(Boolean(appointmentId));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!appointmentId) { setAppointment(null); setLoading(false); setError(''); return; }
    if (!canConsign) return;
    let active = true;
    setLoading(true);
    setError('');
    setAppointment(null);
    appointmentApi.getById(appointmentId).then(value => { if (active) setAppointment(value); }).catch(() => { if (active) setError('Không thể tải lịch hẹn. Vui lòng quay lại và thử lại.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [appointmentId, canConsign]);
  if (legacyBuyout) return <Navigate to={buyoutPath} replace />;
  if (!canConsign) return <Navigate to="/unauthorized" replace />;
  return <ContractPageLayout title="Phiếu tiếp nhận ký gửi" description="Hồ sơ tiếp nhận hàng ký gửi và thỏa thuận tỷ lệ hoa hồng trực tiếp tại quầy." headerTitleSuffix={(!appointmentId || appointment) && <Badge variant="info">{appointment?.trackingNumber ? `#${appointment.trackingNumber}` : 'Tiếp nhận trực tiếp'}</Badge>} activeItem="consignment" backTo={backTo} backLabel={backLabel}>
    {loading ? <SkeletonLoading variant="page" label="Đang tải lịch hẹn tiếp nhận..." /> : error || (!appointment && !direct) ? <p role="alert">{error || 'Vui lòng chọn lịch hẹn hoặc tiếp nhận khách trực tiếp.'}</p> : <ConsignmentReceptionModal embedded open initialAppointment={appointment} switchAction={canBuyout && <ReceptionSwitchLink label="Chuyển sang mua đứt" disabled={busy} onClick={() => navigate(buyoutPath)} />} onBusyChange={setBusy} onClose={() => navigate(backTo)} onSuccess={() => navigate(from === 'contracts' ? backTo : '/shop/consignment')} />}
  </ContractPageLayout>;
}
