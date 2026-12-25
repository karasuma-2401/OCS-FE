import { useState } from 'react';
import { inventoryApi, type InventoryLocation } from '@/api/inventory';
import { Combobox, type ComboboxProps } from '@/components/shared';
import { useAuth } from '@/context/AuthContext';
import { dispatchGlobalToast } from '@/context/ToastContext';
import { UNASSIGNED_LOCATION_VALUE } from './inventoryHelpers';
import { InventoryLocationDrawer } from './InventoryLocationDrawer';

/** Chọn vị trí kho; vị trí chưa có được chuyển sang popup Sơ đồ kệ & Vị trí kho để thêm. */
export function LocationCombobox({ locations, emptyLabel, onCreated, ...props }: Omit<ComboboxProps, 'options' | 'onCreate' | 'createLabel' | 'searchable'> & {
  locations: readonly { id: string; code?: string; name: string }[];
  /** Nhãn cho lựa chọn không xếp vị trí; bỏ trống nếu bắt buộc chọn. */
  emptyLabel?: string;
  /** Thêm vị trí chưa có trong danh sách của biểu mẫu và chọn luôn. */
  onCreated?: (location: InventoryLocation) => void;
}) {
  const canCreate = useAuth().hasPermission('products.locations.manage') && Boolean(onCreated);
  const [newCode, setNewCode] = useState<string | null>(null);
  // Danh sách của biểu mẫu có thể thiếu mã và số món, nên popup tải lại đầy đủ.
  const [shelves, setShelves] = useState<InventoryLocation[] | null>(null);
  const known = shelves ?? locations.map(place => ({ code: '', ...place }));

  function openDrawer(code: string) {
    setNewCode(code);
    inventoryApi.locations().then(setShelves).catch(() => setShelves(null));
  }

  return <>
    <Combobox {...props} searchable createLabel="vị trí kho" createOnEmpty
      noMatchText="Không có vị trí này. Cần quyền Quản lý vị trí kho để thêm mới."
      options={[...(emptyLabel ? [{ value: '', label: emptyLabel }] : []),
        ...locations.map(place => ({ value: place.id, label: place.code ? `${place.code} — ${place.name}` : place.name }))]}
      onCreate={canCreate ? openDrawer : undefined} />
    {newCode !== null && <InventoryLocationDrawer open newCode={newCode} canManageLocations locations={known}
      selectedLocationId={props.value || UNASSIGNED_LOCATION_VALUE} hideUnassigned={!emptyLabel}
      onClose={() => setNewCode(null)}
      onSelectLocation={id => {
        const added = !locations.some(place => place.id === id) && known.find(place => place.id === id);
        if (added) onCreated?.(added);
        else props.onChange(id === UNASSIGNED_LOCATION_VALUE ? '' : id);
      }}
      onLocationCreated={location => {
        onCreated?.(location);
        setNewCode(null);
        dispatchGlobalToast({ variant: 'success', message: `Đã thêm vị trí ${location.code} — ${location.name}.` });
      }} />}
  </>;
}
