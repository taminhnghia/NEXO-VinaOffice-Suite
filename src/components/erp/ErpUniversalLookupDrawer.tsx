import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Search,
  X,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';
import {
  exportErpSearchHitsCsv,
  formatErpMoneyShort,
  searchErpUniversal,
  type ErpSearchDomain,
  type ErpUniversalSearchHit,
} from '../../utils/erpSearchEngine';
import { openEmployeeProfileModal } from '../../utils/erpEmployeeOrgChart';

interface ErpUniversalLookupDrawerProps {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
  state: ErpSuiteState | null;
  onOpenDetail: (target: ErpDetailTarget) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
}

const DOMAIN_TABS: Array<{ id: ErpSearchDomain; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'orders', label: 'Bán & Mua' },
  { id: 'inventory', label: 'Sản phẩm & Kho' },
  { id: 'finance', label: 'Tài chính & Nợ' },
  { id: 'hr', label: 'Nhân sự' },
  { id: 'governance', label: 'Duyệt & Ký số' },
  { id: 'ops', label: 'SX & Tài liệu' },
];

const QUICK_PRESETS: Array<{ label: string; domain: ErpSearchDomain; query: string }> = [
  { label: 'Đơn bán SO', domain: 'orders', query: '' },
  { label: 'Sản phẩm & Kho', domain: 'inventory', query: '' },
  { label: 'Thu chi & Công nợ', domain: 'finance', query: '' },
  { label: 'Hồ sơ Nhân sự', domain: 'hr', query: '' },
  { label: 'Chờ phê duyệt', domain: 'governance', query: '' },
];

export const ErpUniversalLookupDrawer: React.FC<ErpUniversalLookupDrawerProps> = ({
  open,
  onClose,
  initialQuery = '',
  state,
  onOpenDetail,
  onNavigateModule,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [domain, setDomain] = useState<ErpSearchDomain>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setDomain('all');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const allMatches = useMemo(
    () => searchErpUniversal(state, query, { domain: 'all', limit: 250 }),
    [state, query]
  );

  const domainCounts = useMemo(() => {
    const counts: Record<ErpSearchDomain, number> = {
      all: allMatches.length,
      orders: 0,
      inventory: 0,
      finance: 0,
      hr: 0,
      governance: 0,
      ops: 0,
    };
    for (const h of allMatches) {
      counts[h.domain] += 1;
    }
    return counts;
  }, [allMatches]);

  const visibleHits = useMemo(() => {
    if (domain === 'all') return allMatches.slice(0, 120);
    return allMatches.filter((h) => h.domain === domain).slice(0, 120);
  }, [allMatches, domain]);

  const handleOpenHit = (hit: ErpUniversalSearchHit) => {
    if (hit.employeeCode) {
      openEmployeeProfileModal({ employeeCode: hit.employeeCode });
      onClose();
      return;
    }
    if (hit.detail) {
      onOpenDetail(hit.detail);
      onClose();
      return;
    }
    onNavigateModule(hit.moduleId);
    onClose();
  };

  const handleCopyCode = (e: React.MouseEvent, hit: ErpUniversalSearchHit) => {
    e.stopPropagation();
    if (!hit.code) return;
    navigator.clipboard?.writeText(hit.code).catch(() => {});
    setCopiedKey(hit.key);
    window.setTimeout(() => setCopiedKey((cur) => (cur === hit.key ? null : cur)), 1500);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tra cứu toàn hệ thống ERP"
        className="flex h-full w-full max-w-3xl flex-col bg-white border-l border-slate-200 shadow-2xl dark:bg-slate-900 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Tra cứu & Truy xuất Toàn hệ thống ERP
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              Hỗ trợ tìm tiếng Việt không dấu theo mã chứng từ, SKU, khách hàng, NCC, nhân sự & số tiền
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={visibleHits.length === 0}
              onClick={() => exportErpSearchHitsCsv(visibleHits, query || domain)}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng tra cứu"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search Input + Quick Presets */}
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3 space-y-2.5 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập mã SO-, PO-, PD-, SKU, tên khách hàng, nhân viên (gõ không dấu đều được)..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Domain Segmented Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {DOMAIN_TABS.map((tab) => {
              const active = domain === tab.id;
              const count = domainCounts[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDomain(tab.id)}
                  className={`inline-flex h-7.5 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white font-semibold dark:bg-indigo-600 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'opacity-85' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* High-Density Tabular Result List */}
        <div className="flex-1 overflow-y-auto">
          {visibleHits.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-4">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {query
                  ? `Không tìm thấy dữ liệu khớp "${query}"`
                  : 'Chưa có chứng từ hoặc bản ghi nào trong nhóm này'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Thử bỏ dấu tiếng Việt, tìm theo mã chứng từ ngắn (SO, PO, PT, PC, SKU) hoặc chọn nhanh một nhóm dữ liệu bên dưới.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setQuery(preset.query);
                      setDomain(preset.domain);
                    }}
                    className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleHits.map((hit) => {
                const moneyText = formatErpMoneyShort(hit.amountVnd);
                return (
                  <div
                    key={hit.key}
                    onClick={() => handleOpenHit(hit)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenHit(hit);
                      }
                    }}
                    className="group flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400 tabular-nums">
                          {hit.code}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          {hit.typeLabel}
                        </span>
                        {hit.dateLabel && (
                          <>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                              ·
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {hit.dateLabel}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {hit.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {hit.subtitle}
                        {hit.statusLabel ? ` · ${hit.statusLabel}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {moneyText && (
                        <div className="text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {moneyText}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleCopyCode(e, hit)}
                        title="Sao chép mã"
                        aria-label={`Sao chép mã ${hit.code}`}
                        className="flex h-7.5 w-7.5 items-center justify-center rounded-md border border-transparent text-slate-400 hover:border-slate-200 hover:bg-white hover:text-slate-700 dark:hover:border-slate-700 dark:hover:bg-slate-900 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {copiedKey === hit.key ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 shrink-0" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Summary */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <span className="tabular-nums">
            Hiển thị <strong className="text-slate-800 dark:text-slate-200">{visibleHits.length}</strong> /{' '}
            {domainCounts[domain]} bản ghi
          </span>
          <span>Phím tắt: Alt+L mở nhanh · Esc đóng</span>
        </div>
      </div>
    </div>
  );
};
