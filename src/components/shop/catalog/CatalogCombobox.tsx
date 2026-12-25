import { parseProblemDetails } from '@/api/auth';
import { catalogApi, type CatalogItem, type CatalogType } from '@/api/catalogs';
import { Combobox, type ComboboxProps } from '@/components/shared';
import { useAuth } from '@/context/AuthContext';
import { dispatchGlobalToast } from '@/context/ToastContext';
import { catalogNameLimits, catalogNouns, textOptions } from './catalogHelpers';
import { addCatalogOption, useCatalogOptions } from './useCatalogOptions';

const NO_MATCH = 'Chưa có mục này. Cần quyền Quản lý danh mục để thêm mới.';

type FieldProps = Omit<ComboboxProps, 'options' | 'onCreate' | 'createLabel' | 'searchable' | 'maxLength' | 'layout'>;

/** Báo kết quả bằng toast; ném lại lỗi để ô nhập giữ chữ đang gõ. */
export async function createCatalogItem(type: CatalogType, name: string): Promise<CatalogItem> {
  try {
    const item = await catalogApi.create(type, { name });
    dispatchGlobalToast({ variant: 'success', message: `Đã thêm ${catalogNouns[type]} "${item.name}".` });
    return item;
  } catch (error) {
    const problem = parseProblemDetails(error);
    dispatchGlobalToast({ variant: 'error', message: problem.status === 403
      ? `Tài khoản không có quyền thêm ${catalogNouns[type]}.`
      : problem.title || `Không thể thêm ${catalogNouns[type]}. Vui lòng thử lại.` });
    throw error;
  }
}

/** Chọn danh mục hoặc thương hiệu theo id; gõ tên chưa có để thêm mới. */
export function CatalogCombobox({ type, items, onCreated, ...props }: FieldProps & {
  type: 'categories' | 'brands';
  items: readonly { id: string; name: string }[];
  /** Thêm mục mới vào danh sách của biểu mẫu và chọn luôn. */
  onCreated: (item: CatalogItem) => void | Promise<void>;
}) {
  const canCreate = useAuth().hasPermission('catalogs.manage');
  return <Combobox placeholder={canCreate ? 'Chọn hoặc nhập để thêm' : 'Chọn hoặc nhập để tìm'} {...props} searchable noMatchText={NO_MATCH}
    options={items.map(item => ({ value: item.id, label: item.name }))}
    createLabel={catalogNouns[type]} maxLength={catalogNameLimits[type]}
    onCreate={canCreate ? async name => onCreated(await createCatalogItem(type, name)) : undefined} />;
}

/** Chọn kích thước hoặc chất liệu; sản phẩm lưu thẳng tên nên value là chữ. */
export function CatalogTextCombobox({ type, ...props }: FieldProps & { type: 'sizes' | 'materials' }) {
  const canCreate = useAuth().hasPermission('catalogs.manage');
  const options = useCatalogOptions();
  return <Combobox placeholder={canCreate ? 'Chọn hoặc nhập để thêm' : 'Chọn hoặc nhập để tìm'} {...props} searchable noMatchText={NO_MATCH}
    helperText={props.helperText ?? (options.failed ? `Không tải được danh sách ${catalogNouns[type]}. Hãy mở lại biểu mẫu.` : undefined)}
    options={textOptions(type, options[type], props.value)} layout={type === 'sizes' ? 'grid' : 'list'}
    createLabel={catalogNouns[type]} maxLength={catalogNameLimits[type]}
    onCreate={canCreate ? async name => {
      const item = await createCatalogItem(type, name);
      addCatalogOption(type, item.name);
      props.onChange(item.name);
    } : undefined} />;
}
