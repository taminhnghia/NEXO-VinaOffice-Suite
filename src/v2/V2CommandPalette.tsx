import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Boxes,
  CalendarClock,
  Clock,
  Search,
  ShoppingBag,
  Star,
  UserPlus,
  X,
} from 'lucide-react';
import type { Lead, Order, ProductItem, TaskReminder } from '../types';
import {
  V2_CATEGORIES,
  V2_SUBMODULES,
  getCategoryById,
  isPermissionAllowed,
  type V2Category,
  type V2SubModule,
} from './moduleRegistry';
import { V2AppIcon, V2SubIcon } from './designSystem';
import { normalizeVi, type V2RecentRecord } from './workspacePreferences';

interface V2CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  leads: Lead[];
  orders: Order[];
  products: ProductItem[];
  tasks: TaskReminder[];
  isManager: boolean;
  isSuperAdmin: boolean;
  canViewReports: boolean;
  favoriteSubModules: string[];
  recentSearches: string[];
  onRememberSearch: (q: string) => void;
  onSelectCategory: (category: V2Category) => void;
  onSelectSubModule: (mod: V2SubModule) => void;
  onSelectRecord: (record: V2RecentRecord, mod: V2SubModule) => void;
}

export const V2CommandPalette: React.FC<V2CommandPaletteProps> = ({
  open,
  onClose,
  leads,
  orders,
  products,
  tasks,
  isManager,
  isSuperAdmin,
  canViewReports,
  favoriteSubModules,
  recentSearches,
  onRememberSearch,
  onSelectCategory,
  onSelectSubModule,
  onSelectRecord,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const perms = useMemo(
    () => ({ isManager, isSuperAdmin, canViewReports }),
    [isManager, isSuperAdmin, canViewReports]
  );

  const nq = useMemo(() => normalizeVi(query), [query]);

  const matchedCategories = useMemo(() => {
    const allowed = V2_CATEGORIES.filter((c) => isPermissionAllowed(c.requiredPermission, perms));
    if (!nq) return allowed.slice(0, 8);
    return allowed.filter((c) =>
      normalizeVi(`${c.labelVi} ${c.labelEn} ${c.descriptionVi} ${c.keywords.join(' ')}`).includes(nq)
    );
  }, [nq, perms]);

  const matchedModules = useMemo(() => {
    const allowed = V2_SUBMODULES.filter((m) => isPermissionAllowed(m.requiredPermission, perms));
    if (!nq) {
      const favs = allowed.filter((m) => favoriteSubModules.includes(m.id));
      return (favs.length > 0 ? favs : allowed).slice(0, 8);
    }
    return allowed
      .filter((m) =>
        normalizeVi(`${m.labelVi} ${m.labelEn} ${m.descriptionVi} ${m.keywords.join(' ')}`).includes(nq)
      )
      .slice(0, 12);
  }, [nq, perms, favoriteSubModules]);

  const matchedRecords = useMemo(() => {
    if (!nq) return { leads: [] as Lead[], orders: [] as Order[], products: [] as ProductItem[], tasks: [] as TaskReminder[] };
    return {
      leads: leads
        .filter((l) => normalizeVi(`${l.fullName} ${l.phone || ''} ${l.segment || ''}`).includes(nq))
        .slice(0, 4),
      orders: orders
        .filter((o) => normalizeVi(`${o.orderCode || o.id} ${o.customerName || ''} ${o.customerPhone || ''}`).includes(nq))
        .slice(0, 4),
      products: products
        .filter((p) => normalizeVi(`${p.name} ${p.sku || ''} ${p.category || ''}`).includes(nq))
        .slice(0, 4),
      tasks: tasks
        .filter((t) => normalizeVi(`${t.title} ${t.notes || ''}`).includes(nq))
        .slice(0, 4),
    };
  }, [nq, leads, orders, products, tasks]);

  const commitQuery = () => {
    if (query.trim().length >= 2) onRememberSearch(query.trim());
  };

  if (!open) return null;

  const hasRecords =
    matchedRecords.leads.length > 0 ||
    matchedRecords.orders.length > 0 ||
    matchedRecords.products.length > 0 ||
    matchedRecords.tasks.length > 0;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center bg-slate-950/40 pt-[8vh] px-3 sm:px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm toàn hệ thống NEXO"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl">
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm ứng dụng, tính năng, khách hàng, đơn hàng, sản phẩm, công việc..."
            className="flex-1 min-w-0 bg-transparent text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-1.5 py-0.5 cursor-pointer"
              aria-label="Xóa từ khóa"
            >
              Xóa
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Đóng tìm kiếm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[68vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {!nq && recentSearches.length > 0 && (
            <div className="p-3">
              <div className="px-2 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Tìm kiếm gần đây
              </div>
              <div className="flex flex-wrap gap-1.5 px-2">
                {recentSearches.slice(0, 6).map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedModules.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {nq ? 'Phân hệ & ứng dụng khớp' : 'Lối tắt yêu thích'}
              </div>
              {matchedModules.map((mod) => {
                const cat = getCategoryById(mod.categoryId);
                const isFav = favoriteSubModules.includes(mod.id);
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      commitQuery();
                      onSelectSubModule(mod);
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <V2SubIcon icon={mod.icon} colorHex={cat?.accentHex || '#0829BE'} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-[#0F172A] dark:text-white truncate">
                          {mod.labelVi}
                        </span>
                        {isFav && <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {cat?.labelVi} · {mod.descriptionVi}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {matchedCategories.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Nhóm ứng dụng ({matchedCategories.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {matchedCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      commitQuery();
                      onSelectCategory(cat);
                      onClose();
                    }}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <V2AppIcon icon={cat.icon} colorHex={cat.accentHex} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#0F172A] dark:text-white truncate">
                        {cat.index}. {cat.labelVi}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {cat.labelEn}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasRecords && (
            <div className="p-2 space-y-1">
              <div className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Dữ liệu nghiệp vụ thực tế
              </div>
              {matchedRecords.leads.map((lead) => {
                const mod = V2_SUBMODULES.find((m) => m.id === 'leads_crm');
                if (!mod) return null;
                return (
                  <button
                    key={`lead-${lead.id}`}
                    type="button"
                    onClick={() => {
                      commitQuery();
                      onSelectRecord(
                        {
                          id: lead.id,
                          label: lead.fullName,
                          subtitle: lead.phone || 'Khách hàng CRM',
                          kind: 'customer',
                          route: `${mod.route}/${encodeURIComponent(lead.id)}`,
                          openedAt: new Date().toISOString(),
                        },
                        mod
                      );
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-[#087BFA] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[#0F172A] dark:text-white truncate">{lead.fullName}</div>
                      <div className="text-[11px] text-slate-500 truncate">Khách hàng · {lead.phone || '—'}</div>
                    </div>
                  </button>
                );
              })}
              {matchedRecords.orders.map((order) => {
                const mod = V2_SUBMODULES.find((m) => m.id === 'orders_cod');
                if (!mod) return null;
                return (
                  <button
                    key={`ord-${order.id}`}
                    type="button"
                    onClick={() => {
                      commitQuery();
                      onSelectRecord(
                        {
                          id: order.id,
                          label: order.orderCode || order.id,
                          subtitle: order.customerName || 'Đơn hàng',
                          kind: 'order',
                          route: `${mod.route}/${encodeURIComponent(order.id)}`,
                          openedAt: new Date().toISOString(),
                        },
                        mod
                      );
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4 text-[#059669] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[#0F172A] dark:text-white truncate tabular-nums">
                        {order.orderCode || order.id} · {order.customerName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate tabular-nums">
                        Đơn hàng · {Number(order.amount || 0).toLocaleString('vi-VN')} đ
                      </div>
                    </div>
                  </button>
                );
              })}
              {matchedRecords.products.map((prod) => {
                const mod = V2_SUBMODULES.find((m) => m.id === 'inventory_catalog');
                if (!mod) return null;
                return (
                  <button
                    key={`prod-${prod.id}`}
                    type="button"
                    onClick={() => {
                      commitQuery();
                      onSelectRecord(
                        {
                          id: prod.id,
                          label: prod.name,
                          subtitle: `SKU ${prod.sku || '—'}`,
                          kind: 'product',
                          route: `${mod.route}/${encodeURIComponent(prod.id)}`,
                          openedAt: new Date().toISOString(),
                        },
                        mod
                      );
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <Boxes className="w-4 h-4 text-[#D97706] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[#0F172A] dark:text-white truncate">{prod.name}</div>
                      <div className="text-[11px] text-slate-500 truncate tabular-nums">
                        Sản phẩm · SKU {prod.sku || '—'} · Tồn {prod.stock}
                      </div>
                    </div>
                  </button>
                );
              })}
              {matchedRecords.tasks.map((tk) => {
                const mod = V2_SUBMODULES.find((m) => m.id === 'tasks_calendar');
                if (!mod) return null;
                return (
                  <button
                    key={`task-${tk.id}`}
                    type="button"
                    onClick={() => {
                      commitQuery();
                      onSelectRecord(
                        {
                          id: tk.id,
                          label: tk.title,
                          subtitle: tk.completed ? 'Hoàn tất' : 'Đang mở',
                          kind: 'task',
                          route: `${mod.route}/${encodeURIComponent(tk.id)}`,
                          openedAt: new Date().toISOString(),
                        },
                        mod
                      );
                      onClose();
                    }}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <CalendarClock className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-[#0F172A] dark:text-white truncate">{tk.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        Công việc · {tk.completed ? 'Hoàn tất' : 'Chưa xong'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {nq && matchedCategories.length === 0 && matchedModules.length === 0 && !hasRecords && (
            <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Không tìm thấy kết quả phù hợp cho “{query}”. Hãy thử từ khóa không dấu hoặc ngắn hơn.
            </div>
          )}
        </div>

        {/* Quiet Footer Hint */}
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Hỗ trợ tìm tiếng Việt có dấu và không dấu</span>
          <span>Nhấn Esc để đóng</span>
        </div>
      </div>
    </div>
  );
};
