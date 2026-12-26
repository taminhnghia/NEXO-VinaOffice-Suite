import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, Check, Link2, Lock } from 'lucide-react';
import type { Lead, Order, ProductItem, TaskReminder } from '../types';
import type { V2SubModule } from './moduleRegistry';

export interface V2RecordBannerProps {
  mod: V2SubModule;
  recordId: string;
  leads: Lead[];
  orders: Order[];
  products: ProductItem[];
  tasks: TaskReminder[];
  isManager: boolean;
  onClearRecord: () => void;
}

/**
 * Resolves and renders a real authorized record deep-link strip (/v2/:category/:module/:recordId) (MEGA 1290).
 * Shows honest "not found" or "unauthorized" states instead of faking missing data.
 */
export const V2RecordBanner: React.FC<V2RecordBannerProps> = ({
  mod,
  recordId,
  leads,
  orders,
  products,
  tasks,
  isManager,
  onClearRecord,
}) => {
  const [copied, setCopied] = useState(false);

  const resolved = useMemo(() => {
    const cleanId = recordId.trim();
    const lower = cleanId.toLowerCase();

    if (mod.id === 'leads_crm' || mod.target.legacyTab === 'leads') {
      const lead = leads.find((l) => l.id === cleanId || (l.phone && l.phone.toLowerCase() === lower));
      if (!lead) return { status: 'missing' as const, kindLabel: 'khách hàng' };
      return {
        status: 'found' as const,
        kindLabel: 'Khách hàng',
        title: lead.fullName || lead.id,
        meta: [
          lead.phone || 'Chưa có SĐT',
          lead.outreachStatus || 'Mới',
          lead.estimatedValue ? `${Number(lead.estimatedValue).toLocaleString('vi-VN')} đ` : null,
        ]
          .filter(Boolean)
          .join(' · '),
      };
    }

    if (mod.id === 'orders_cod' || mod.target.legacyTab === 'orders') {
      const order = orders.find(
        (o) => o.id === cleanId || (o.orderCode && o.orderCode.toLowerCase() === lower)
      );
      if (!order) return { status: 'missing' as const, kindLabel: 'đơn hàng' };
      return {
        status: 'found' as const,
        kindLabel: 'Đơn hàng',
        title: order.orderCode || order.id,
        meta: [
          order.customerName || 'Khách lẻ',
          order.orderStatus || 'Đang xử lý',
          `${Number(order.amount || 0).toLocaleString('vi-VN')} đ`,
        ]
          .filter(Boolean)
          .join(' · '),
      };
    }

    if (mod.id === 'inventory_catalog' || mod.target.legacyTab === 'inventory') {
      const product = products.find(
        (p) => p.id === cleanId || (p.sku && p.sku.toLowerCase() === lower)
      );
      if (!product) return { status: 'missing' as const, kindLabel: 'sản phẩm' };
      const priceInfo = isManager
        ? `${Number(product.salePrice || 0).toLocaleString('vi-VN')} đ`
        : 'Ẩn giá quản trị';
      return {
        status: 'found' as const,
        kindLabel: 'Sản phẩm',
        title: `${product.sku ? `${product.sku} — ` : ''}${product.name}`,
        meta: `Tồn kho: ${Number(product.stock || 0).toLocaleString('vi-VN')} ${product.unit || 'sp'} · ${priceInfo}`,
      };
    }

    if (mod.id === 'tasks_calendar' || mod.target.legacyTab === 'tasks') {
      const task = tasks.find((t) => t.id === cleanId);
      if (!task) return { status: 'missing' as const, kindLabel: 'công việc' };
      return {
        status: 'found' as const,
        kindLabel: 'Công việc',
        title: task.title,
        meta: [
          task.completed ? 'Đã hoàn thành' : 'Đang mở',
          task.priority || 'Trung bình',
          task.dueAt ? new Date(task.dueAt).toLocaleDateString('vi-VN') : 'Chưa đặt hạn',
        ].join(' · '),
      };
    }

    if (mod.requiredPermission === 'manager' && !isManager) {
      return { status: 'forbidden' as const, kindLabel: 'hồ sơ' };
    }

    return {
      status: 'contextual' as const,
      kindLabel: 'Tham chiếu',
      title: cleanId,
      meta: `Đang mở liên kết trực tiếp trong ${mod.labelVi}.`,
    };
  }, [mod, recordId, leads, orders, products, tasks, isManager]);

  const handleCopy = () => {
    try {
      void navigator.clipboard?.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  if (resolved.status === 'forbidden') {
    return (
      <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Bạn không đủ quyền xem hồ sơ này ({recordId}).</span>
        </div>
        <button
          type="button"
          onClick={onClearRecord}
          className="inline-flex items-center gap-1 font-medium text-[#0829BE] dark:text-blue-300 hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Quay lại danh sách
        </button>
      </div>
    );
  }

  if (resolved.status === 'missing') {
    return (
      <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            Không tìm thấy {resolved.kindLabel} với mã <strong className="font-semibold">{recordId}</strong> trong phạm vi tài khoản hiện tại.
          </span>
        </div>
        <button
          type="button"
          onClick={onClearRecord}
          className="inline-flex items-center gap-1 font-medium text-[#0829BE] dark:text-blue-300 hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Mở danh sách đầy đủ
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#0829BE]/20 bg-blue-50/50 dark:bg-blue-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-[#0829BE] dark:text-blue-300">
            {resolved.kindLabel}
          </span>
          <span className="text-slate-300">·</span>
          <span className="font-semibold text-[#0F172A] dark:text-white truncate">{resolved.title}</span>
        </div>
        <div className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums truncate mt-0.5">
          {resolved.meta}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-[#00CC83]" /> : <Link2 className="w-3 h-3" />}
          <span>{copied ? 'Đã chép' : 'Chép liên kết'}</span>
        </button>
        <button
          type="button"
          onClick={onClearRecord}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0829BE] dark:text-blue-300 hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Danh sách</span>
        </button>
      </div>
    </div>
  );
};
