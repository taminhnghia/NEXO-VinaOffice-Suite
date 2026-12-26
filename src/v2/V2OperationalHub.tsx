import React, { useMemo, useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import type { Lead, Order, ProductItem, TaskReminder } from '../types';
import { V2DataTable, type V2DataTableColumn, type V2DataTableFilter } from './V2DataTable';
import { V2FormField, V2FormLayout, V2FormSection } from './V2FormLayout';

export type V2OperationalHubKind = 'leads' | 'orders' | 'products' | 'tasks';

export interface V2OperationalHubProps {
  kind: V2OperationalHubKind;
  leads: Lead[];
  orders: Order[];
  products: ProductItem[];
  tasks: TaskReminder[];
  isManager: boolean;
  onOpenRecord: (id: string) => void;
  onOpenFullClassicEditor: () => void;
}

/**
 * Real integrated V2 workspace adopting both V2DataTable and V2FormLayout (MEGA 1310 & 1320).
 * Operates strictly on live authorized client state without duplicating backend storage or business logic.
 */
export const V2OperationalHub: React.FC<V2OperationalHubProps> = ({
  kind,
  leads,
  orders,
  products,
  tasks,
  isManager,
  onOpenRecord,
  onOpenFullClassicEditor,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftRef, setDraftRef] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftPriority, setDraftPriority] = useState<'normal' | 'high'>('normal');
  const [formError, setFormError] = useState<string | null>(null);
  const [draftSavedHint, setDraftSavedHint] = useState<string | null>(null);

  const isDirty = Boolean(draftTitle || draftRef || draftNote);

  const resetDraft = () => {
    setDraftTitle('');
    setDraftRef('');
    setDraftNote('');
    setDraftPriority('normal');
    setFormError(null);
    setFormOpen(false);
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) {
      setFormError('Vui lòng nhập tiêu đề hoặc tên bản ghi.');
      return;
    }
    setFormError(null);
    try {
      const key = `nexo_v2_quick_drafts_${kind}`;
      const existing = JSON.parse(window.localStorage.getItem(key) || '[]') as Array<Record<string, unknown>>;
      existing.unshift({
        id: `draft_${Date.now()}`,
        title: draftTitle.trim(),
        ref: draftRef.trim(),
        note: draftNote.trim(),
        priority: draftPriority,
        savedAt: new Date().toISOString(),
      });
      window.localStorage.setItem(key, JSON.stringify(existing.slice(0, 20)));
    } catch {
      // ignore storage errors
    }
    setDraftSavedHint('Đã lưu nháp cục bộ — nhấn "Mở trình đầy đủ" để ghi sổ chính thức.');
    setDraftTitle('');
    setDraftRef('');
    setDraftNote('');
    setFormOpen(false);
  };

  const renderLeadTable = () => {
    const columns: V2DataTableColumn<Lead>[] = [
      { key: 'name', label: 'Khách hàng', accessor: (l) => l.fullName || l.id },
      { key: 'phone', label: 'Số điện thoại', accessor: (l) => l.phone || '—' },
      { key: 'segment', label: 'Phân khúc', accessor: (l) => l.segment || 'Chung' },
      { key: 'status', label: 'Trạng thái', accessor: (l) => l.outreachStatus || 'Mới' },
      {
        key: 'value',
        label: 'Giá trị dự kiến',
        align: 'right',
        accessor: (l) => Number(l.estimatedValue || 0),
        render: (l) => `${Number(l.estimatedValue || 0).toLocaleString('vi-VN')} đ`,
      },
    ];
    const filters: V2DataTableFilter<Lead>[] = [
      {
        id: 'status',
        label: 'Trạng thái',
        options: Array.from(new Set(leads.map((l) => l.outreachStatus || 'Mới'))).map((s) => ({
          value: s,
          label: s,
        })),
        predicate: (l, v) => (l.outreachStatus || 'Mới') === v,
      },
    ];
    return (
      <V2DataTable<Lead>
        tableId="v2_leads_crm"
        title="Khách hàng CRM (Chế độ bảng V2)"
        rows={leads}
        columns={columns}
        filters={filters}
        emptyTitle="Chưa có khách hàng nào"
        emptyDescription="Thêm khách hàng mới hoặc chuyển sang giao diện đầy đủ để nhập Excel."
        onRowClick={(l) => onOpenRecord(l.id)}
        exportFilename="nexo-khach-hang-crm.csv"
        primaryAction={
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087BFA] hover:bg-[#0829BE] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo nháp nhanh</span>
          </button>
        }
      />
    );
  };

  const renderOrderTable = () => {
    const columns: V2DataTableColumn<Order>[] = [
      { key: 'code', label: 'Mã đơn', accessor: (o) => o.orderCode || o.id },
      { key: 'customer', label: 'Khách hàng', accessor: (o) => o.customerName || 'Khách lẻ' },
      { key: 'status', label: 'Trạng thái đơn', accessor: (o) => o.orderStatus || 'Mới' },
      { key: 'payment', label: 'Thanh toán', accessor: (o) => o.paymentStatus || 'Chưa thu' },
      {
        key: 'amount',
        label: 'Tổng tiền',
        align: 'right',
        accessor: (o) => Number(o.amount || 0),
        render: (o) => `${Number(o.amount || 0).toLocaleString('vi-VN')} đ`,
      },
    ];
    const filters: V2DataTableFilter<Order>[] = [
      {
        id: 'orderStatus',
        label: 'Trạng thái',
        options: Array.from(new Set(orders.map((o) => o.orderStatus || 'Mới'))).map((s) => ({
          value: s,
          label: s,
        })),
        predicate: (o, v) => (o.orderStatus || 'Mới') === v,
      },
    ];
    return (
      <V2DataTable<Order>
        tableId="v2_orders_cod"
        title="Đơn hàng bán (Chế độ bảng V2)"
        rows={orders}
        columns={columns}
        filters={filters}
        emptyTitle="Chưa có đơn hàng"
        emptyDescription="Các đơn hàng thực tế sẽ hiển thị tại đây ngay khi phát sinh giao dịch."
        onRowClick={(o) => onOpenRecord(o.id)}
        exportFilename="nexo-don-hang.csv"
        primaryAction={
          <button
            type="button"
            onClick={onOpenFullClassicEditor}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087BFA] hover:bg-[#0829BE] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Mở trình tạo đơn</span>
          </button>
        }
      />
    );
  };

  const renderProductTable = () => {
    const columns: V2DataTableColumn<ProductItem>[] = [
      { key: 'sku', label: 'Mã SKU', accessor: (p) => p.sku || p.id },
      { key: 'name', label: 'Tên sản phẩm', accessor: (p) => p.name },
      { key: 'category', label: 'Nhóm hàng', accessor: (p) => p.category || 'Chung' },
      {
        key: 'stock',
        label: 'Tồn kho',
        align: 'right',
        accessor: (p) => Number(p.stock || 0),
        render: (p) => `${Number(p.stock || 0).toLocaleString('vi-VN')} ${p.unit || ''}`.trim(),
      },
      {
        key: 'salePrice',
        label: 'Giá bán',
        align: 'right',
        defaultHidden: !isManager,
        accessor: (p) => (isManager ? Number(p.salePrice || 0) : 0),
        render: (p) => (isManager ? `${Number(p.salePrice || 0).toLocaleString('vi-VN')} đ` : '—'),
      },
    ];
    const filters: V2DataTableFilter<ProductItem>[] = [
      {
        id: 'stockState',
        label: 'Tồn kho',
        options: [
          { value: 'low', label: 'Sắp hết (≤ 5)' },
          { value: 'ok', label: 'Còn hàng (> 5)' },
        ],
        predicate: (p, v) => (v === 'low' ? Number(p.stock || 0) <= 5 : Number(p.stock || 0) > 5),
      },
    ];
    return (
      <V2DataTable<ProductItem>
        tableId="v2_inventory_catalog"
        title="Danh mục sản phẩm & Tồn kho (Chế độ bảng V2)"
        rows={products}
        columns={columns}
        filters={filters}
        emptyTitle="Chưa có sản phẩm trong kho"
        emptyDescription="Tạo SKU mới hoặc nhập file Excel trong trình quản lý kho đầy đủ."
        onRowClick={(p) => onOpenRecord(p.id)}
        exportFilename="nexo-san-pham-ton-kho.csv"
      />
    );
  };

  const renderTaskTable = () => {
    const columns: V2DataTableColumn<TaskReminder>[] = [
      { key: 'title', label: 'Công việc', accessor: (t) => t.title },
      { key: 'priority', label: 'Ưu tiên', accessor: (t) => t.priority || 'Trung bình' },
      {
        key: 'status',
        label: 'Trạng thái',
        accessor: (t) => (t.completed ? 'Hoàn thành' : 'Đang mở'),
      },
      {
        key: 'dueAt',
        label: 'Hạn hoàn thành',
        accessor: (t) => (t.dueAt ? new Date(t.dueAt).toLocaleDateString('vi-VN') : 'Chưa đặt'),
      },
      { key: 'notes', label: 'Ghi chú', defaultHidden: true, accessor: (t) => t.notes || '' },
    ];
    const filters: V2DataTableFilter<TaskReminder>[] = [
      {
        id: 'done',
        label: 'Trạng thái',
        options: [
          { value: 'open', label: 'Đang mở' },
          { value: 'done', label: 'Hoàn thành' },
        ],
        predicate: (t, v) => (v === 'done' ? Boolean(t.completed) : !t.completed),
      },
    ];
    return (
      <V2DataTable<TaskReminder>
        tableId="v2_tasks_calendar"
        title="Công việc & Nhắc hạn (Chế độ bảng V2)"
        rows={tasks}
        columns={columns}
        filters={filters}
        emptyTitle="Không có công việc nào"
        emptyDescription="Tạo công việc mới để theo dõi tiến độ hằng ngày."
        onRowClick={(t) => onOpenRecord(t.id)}
        exportFilename="nexo-cong-viec.csv"
        primaryAction={
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087BFA] hover:bg-[#0829BE] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo nháp nhanh</span>
          </button>
        }
      />
    );
  };

  const formTitle = useMemo(() => {
    if (kind === 'leads') return 'Ghi nhận nháp khách hàng mới';
    if (kind === 'orders') return 'Ghi nhận nháp đơn hàng mới';
    if (kind === 'products') return 'Ghi nhận nháp sản phẩm mới';
    return 'Ghi nhận nháp công việc mới';
  }, [kind]);

  return (
    <div className="space-y-4">
      {draftSavedHint && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-300">
          <span>{draftSavedHint}</span>
          <button
            type="button"
            onClick={onOpenFullClassicEditor}
            className="font-semibold underline cursor-pointer"
          >
            Mở trình đầy đủ
          </button>
        </div>
      )}

      {formOpen && (
        <V2FormLayout
          title={formTitle}
          subtitle="Lưu nháp an toàn trên trình duyệt; không ghi trực tiếp giao dịch tài chính."
          isDirty={isDirty}
          submitLabel="Lưu nháp"
          cancelLabel="Đóng"
          onSubmit={handleSaveDraft}
          onCancel={resetDraft}
        >
          <V2FormSection title="Thông tin cơ bản">
            <V2FormField label="Tiêu đề / Tên" required error={formError || undefined}>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Nhập tên khách hàng, công việc hoặc tham chiếu..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-[#0F172A] dark:text-white"
              />
            </V2FormField>
            <V2FormField label="Mã tham chiếu / SĐT" hint="Tùy chọn để liên kết chứng từ">
              <input
                type="text"
                value={draftRef}
                onChange={(e) => setDraftRef(e.target.value)}
                placeholder="Ví dụ: KH-001 hoặc 090..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-[#0F172A] dark:text-white"
              />
            </V2FormField>
          </V2FormSection>

          <V2FormSection
            title="Thiết lập nâng cao"
            description="Mở rộng khi cần bổ sung ưu tiên và ghi chú nội bộ"
            collapsible
            defaultOpen={false}
          >
            <V2FormField label="Mức độ ưu tiên">
              <select
                value={draftPriority}
                onChange={(e) => setDraftPriority(e.target.value as 'normal' | 'high')}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="normal">Bình thường</option>
                <option value="high">Cao</option>
              </select>
            </V2FormField>
            <V2FormField label="Ghi chú nội bộ" fullWidth>
              <textarea
                rows={3}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </V2FormField>
          </V2FormSection>
        </V2FormLayout>
      )}

      {kind === 'leads' && renderLeadTable()}
      {kind === 'orders' && renderOrderTable()}
      {kind === 'products' && renderProductTable()}
      {kind === 'tasks' && renderTaskTable()}
    </div>
  );
};
