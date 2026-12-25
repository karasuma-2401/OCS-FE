import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import type { Buyout } from '@/api/buyouts';
import { Button } from '@/components/shared';
import { BuyoutCreateForm } from './BuyoutCreateForm';

export function BuyoutReception({ canInspect, onBusyChange, switchAction }: {
  canInspect: boolean; onBusyChange: (busy: boolean) => void; switchAction?: ReactNode;
}) {
  const navigate = useNavigate();
  const [created, setCreated] = useState<Buyout | null>(null);
  const [formKey, setFormKey] = useState(0);
  return <div className="min-w-0">
    <div className="space-y-6">
      {created ? <section role="status" className="space-y-5 rounded-xl border border-state-success-border bg-state-success-soft p-5">
        <div className="flex items-start gap-3"><CheckCircle2 className="shrink-0 text-state-success-strong" size={24} /><div><h3 className="font-bold text-ink">Đã gửi phiếu {created.buyoutNumber}</h3><p className="mt-1 text-sm text-muted">{created.status === 'Approved' && created.isAutoApproved ? 'Phiếu đã được hệ thống tự duyệt và đang chờ ghi nhận chi tiền.' : created.status === 'Approved' ? 'Phiếu đã được duyệt và đang chờ ghi nhận chi tiền.' : 'Phiếu đang chờ quản lý duyệt.'} Nhân viên ghi nhận khoản tiền đã chi tại trang Thu mua đứt sau khi được duyệt.</p></div></div>
        <dl className="grid gap-4 text-sm sm:grid-cols-3"><div><dt className="text-muted">Khách hàng</dt><dd className="mt-1 font-semibold">{created.customerName}</dd></div><div><dt className="text-muted">Sản phẩm</dt><dd className="mt-1 font-semibold">{created.inspection.name}</dd></div><div><dt className="text-muted">Giá mua đề nghị</dt><dd className="mt-1 font-bold text-brand-highlight">{created.purchasePrice.toLocaleString('vi-VN')} ₫</dd></div></dl>
        <div className="flex flex-wrap gap-3"><Button onClick={() => navigate(`/shop/buyouts?view=history&buyoutId=${encodeURIComponent(created.id)}`)} endIcon={<ArrowRight size={16} />}>Xem phiếu vừa lập</Button><Button variant="outline" onClick={() => { setCreated(null); setFormKey(key => key + 1); }}>Tiếp nhận món tiếp theo</Button></div>
      </section> : <BuyoutCreateForm key={formKey} initialInspection={canInspect} canInspect={canInspect} onBusyChange={onBusyChange} onCreated={setCreated} switchAction={switchAction} />}
    </div>
  </div>;
}
