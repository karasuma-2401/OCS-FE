import { getContractDetail } from '@/api/contracts';
import { Button, ErrorState, Modal, SkeletonLoading } from '@/components/shared';
import { Printer } from 'lucide-react';
import { UnifiedContractSheet } from '../UnifiedContractSheet';
import { printContractSheet } from '../printContractSheet';
import { useLinkedRecord } from './useLinkedRecord';

export function LinkedContractModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { record, error, retry } = useLinkedRecord(id, getContractDetail);
  return <Modal
    open
    title={record ? `Hợp đồng ${record.contractNumber}` : 'Chi tiết hợp đồng'}
    onClose={onClose}
    className="!max-w-5xl"
    contentClassName="!bg-white"
    footer={record && <Button
        onClick={() => void printContractSheet('contract-modal-sheet', record.contractNumber)}
        startIcon={<Printer size={16} aria-hidden="true" />}
      >
        In hợp đồng (Khổ A4)
      </Button>}
  >
    {error ? <ErrorState title="Không thể mở hợp đồng" description={error} onRetry={retry} /> : !record ? <SkeletonLoading variant="detail" label="Đang tải hợp đồng…" /> : <UnifiedContractSheet {...record} feeRate={record.earlyWithdrawalFeeRate} signatureDataUrl={record.customerSignatureDataUrl} printableId="contract-modal-sheet" />}
  </Modal>;
}
