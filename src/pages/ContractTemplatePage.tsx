import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, FileCog, Plus, RefreshCw } from 'lucide-react';
import { AlertBanner, Badge, Button, Card, DataTableCard, ErrorState, ListCountSkeleton, Modal, SkeletonLoading, Table, type TableColumn } from '@/components/shared';
import { ContractPageLayout } from '@/components/shop/ContractPageLayout';
import { ContractTemplateEditor, LEAVE_WITHOUT_ASKING } from '@/components/shop/contract-template/ContractTemplateEditor';
import { actionColors } from '@/components/shop/CatalogManagement';
import { applyContractTemplate, deleteContractTemplate, getStandardTemplate, listContractTemplates, type ContractTemplate } from '@/api/contracts';
import { contractLoadError } from '@/api/contractErrors';
import { parseProblemDetails } from '@/api/auth';
import { useToast } from '@/context/ToastContext';

const NEW = 'moi';
const errorText = (error: unknown) => {
  const problem = parseProblemDetails(error);
  return problem.detail || problem.title || 'Không thể thực hiện. Vui lòng thử lại.';
};
const updatedAt = (value: string | null) => value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Chưa lưu lần nào';

export function ContractTemplatePage() {
  const toast = useToast();
  // ?mau=<mã> mở mẫu để sửa; ?mau=moi tạo mẫu mới, thêm &tu=<mã> để nhân bản.
  const [params, setParams] = useSearchParams();
  const [templates, setTemplates] = useState<ContractTemplate[] | null>(null);
  const [standard, setStandard] = useState<ContractTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [editorKey, setEditorKey] = useState(0);
  // Mẫu vừa lưu lần đầu đổi địa chỉ nhưng vẫn dùng tiếp trang soạn đang mở.
  const [savedFrom, setSavedFrom] = useState<{ id: string; view: string } | null>(null);
  const [confirming, setConfirming] = useState<{ action: 'apply' | 'delete'; template: ContractTemplate } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all([listContractTemplates(), getStandardTemplate()])
      .then(([list, base]) => { if (active) { setTemplates(list); setStandard(base); setEditorKey(key => key + 1); } })
      .catch(error => { if (active) setLoadError(contractLoadError('mẫu hợp đồng', error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  const selected = params.get('mau');
  const isNew = selected === NEW;
  const view = savedFrom && savedFrom.id === selected ? savedFrom.view : `${selected}:${params.get('tu') ?? ''}`;
  const open = (id: number | typeof NEW, from?: number) => setParams(from === undefined ? { mau: String(id) } : { mau: String(id), tu: String(from) });
  // Còn thay đổi chưa lưu thì trang soạn tự hỏi trước khi rời.
  const backToList = () => setParams({});
  const editing = !templates || !selected ? null
    : !isNew ? templates.find(item => String(item.id) === selected) ?? null
    : copyOf(templates.find(item => String(item.id) === params.get('tu')), standard);

  const confirm = (action: 'apply' | 'delete', template: ContractTemplate) => { setActionError(''); setConfirming({ action, template }); };
  const run = async () => {
    if (!confirming) return;
    const { action, template } = confirming;
    setBusy(true);
    setActionError('');
    try {
      if (action === 'apply') {
        await applyContractTemplate(template);
        setTemplates(list => list?.map(item => ({ ...item, isActive: item.id === template.id })) ?? list);
        toast.success(`Hợp đồng mới sẽ dùng mẫu "${template.name}".`);
      } else {
        await deleteContractTemplate(template.id);
        setTemplates(list => list?.filter(item => item.id !== template.id) ?? list);
        setParams({}, { state: LEAVE_WITHOUT_ASKING });
        toast.success(`Đã xóa mẫu "${template.name}".`);
      }
      setConfirming(null);
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: TableColumn<ContractTemplate>[] = [
    { key: 'name', header: 'Tên mẫu', headerClassName: 'text-left', cellClassName: 'break-words', render: item => <>
      <strong className="text-sm text-brand-ink">{item.name}</strong>
      <p className="text-xs text-muted">{item.title}</p>
    </> },
    { key: 'updatedAt', header: 'Cập nhật', headerClassName: 'text-left xl:w-[16%]', render: item => updatedAt(item.updatedAt) },
    { key: 'status', header: 'Trạng thái', headerClassName: 'text-left xl:w-[13%]', render: item => <Badge variant={item.isActive ? 'success' : 'neutral'}>{item.isActive ? 'Đang áp dụng' : 'Chưa áp dụng'}</Badge> },
    { key: 'action', header: 'Thao tác', headerClassName: 'text-left xl:w-[12%]', render: item => <Button size="sm" variant="outline" className={actionColors.edit} aria-label={`Sửa ${item.name}`} onClick={() => open(item.id)}>Sửa</Button> },
  ];

  return <ContractPageLayout title="Quản lý mẫu hợp đồng" description="Hợp đồng mới dùng mẫu đang áp dụng; hợp đồng đã ký không đổi."
    icon={<FileCog size={22} aria-hidden="true" />} backTo={selected ? undefined : '/shop/contracts'} backLabel="Quản lý hợp đồng"
    headerActions={selected
      ? <Button variant="outline" onClick={backToList} startIcon={<ArrowLeft size={16} aria-hidden="true" />}>Danh sách mẫu</Button>
      : <Button disabled={!standard} onClick={() => open(NEW)} startIcon={<Plus size={16} aria-hidden="true" />}>Tạo mẫu mới</Button>}>
    {selected && loading && !templates ? <Card className="!bg-white"><SkeletonLoading variant="detail" label="Đang tải mẫu hợp đồng…" /></Card>
      : editing ? <ContractTemplateEditor key={`${editorKey}:${view}`} source={editing} isNew={isNew} isActive={!isNew && editing.isActive}
        onApply={template => confirm('apply', template)} onDelete={template => confirm('delete', template)} onDuplicate={template => open(NEW, template.id)} onReload={() => setRefresh(count => count + 1)}
        onSaved={(saved, leaving) => {
          setTemplates(list => list?.some(item => item.id === saved.id) ? list.map(item => item.id === saved.id ? saved : item) : [...(list ?? []).filter(item => item.id !== 0), saved]);
          if (leaving || String(saved.id) === selected) return;
          setSavedFrom({ id: String(saved.id), view });
          setParams({ mau: String(saved.id) }, { replace: true, state: LEAVE_WITHOUT_ASKING });
        }} />
      : <DataTableCard className="min-w-0 !bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-5 sm:px-6">
          <div>
            <h2 className="text-base font-bold text-brand-ink">Danh sách mẫu</h2>
            {templates ? <p className="mt-0.5 text-xs text-muted">{templates.length.toLocaleString('vi-VN')} mẫu</p> : loading && <ListCountSkeleton />}
          </div>
          <Button variant="outline" size="sm" disabled={loading} onClick={() => setRefresh(count => count + 1)}
            startIcon={<RefreshCw size={14} aria-hidden="true" className={loading ? 'animate-spin motion-reduce:animate-none' : ''} />}>Làm mới</Button>
        </div>
        {selected && templates && <div className="px-4 pt-4 sm:px-6"><AlertBanner variant="warning" description="Không tìm thấy mẫu cần mở. Mẫu có thể đã bị xóa." onClose={backToList} /></div>}
        {loadError ? <ErrorState className="!rounded-none !border-0 !bg-white" title="Không thể tải mẫu hợp đồng" description={loadError} onRetry={() => setRefresh(count => count + 1)} />
          : !templates ? <div className="p-4 sm:p-6"><SkeletonLoading variant="table" columns={columns.length} count={3} label="Đang tải danh sách mẫu…" /></div>
          : <Table className="!rounded-t-none !border-0 !bg-white [&_td:first-child]:sm:!pl-6 [&_th:first-child]:sm:!pl-6 xl:[&_table]:!min-w-0 xl:[&_table]:table-fixed" columns={columns} data={byActive(templates)} rowKey="id" onRowDoubleClick={item => open(item.id)} emptyTitle="Chưa có mẫu hợp đồng" emptyMessage="Bấm Tạo mẫu mới để bắt đầu." />}
      </DataTableCard>}

    {confirming && <Modal open title={confirming.action === 'apply' ? 'Áp dụng mẫu này?' : 'Xóa mẫu này?'} onClose={() => setConfirming(null)} disabled={busy} error={actionError || undefined} className="max-w-lg"
      footer={<><Button variant="outline" disabled={busy} onClick={() => setConfirming(null)}>Quay lại</Button>
        <Button variant={confirming.action === 'apply' ? 'primary' : 'danger'} loading={busy} onClick={() => void run()}>{confirming.action === 'apply' ? 'Áp dụng' : 'Xóa mẫu'}</Button></>}>
      <p className="text-sm text-ink">{confirming.action === 'apply'
        ? <>Hợp đồng tạo từ lúc này sẽ dùng mẫu <strong>{confirming.template.name}</strong>. Hợp đồng đã tạo không thay đổi.</>
        : <>Mẫu <strong>{confirming.template.name}</strong> sẽ bị xóa và không khôi phục được. Hợp đồng đã tạo từ mẫu này không thay đổi.</>}</p>
    </Modal>}
  </ContractPageLayout>;
}

/** Mẫu đang áp dụng lên đầu, các mẫu còn lại giữ thứ tự cũ. */
const byActive = (templates: ContractTemplate[]) => [...templates].sort((a, b) => Number(b.isActive) - Number(a.isActive));

/** Nội dung khởi đầu của mẫu mới: bản sao của một mẫu, hoặc mẫu chuẩn. */
function copyOf(source: ContractTemplate | undefined, standard: ContractTemplate | null): ContractTemplate | null {
  if (source) return { ...source, id: 0, isActive: false, updatedAt: null, name: `${source.name.slice(0, 90)} (bản sao)` };
  return standard && { ...standard, id: 0, isActive: false, updatedAt: null, name: '' };
}
