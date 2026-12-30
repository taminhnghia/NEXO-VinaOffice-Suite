import React, { useMemo, useState } from 'react';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ErpChannelPriceConfig,
  ErpPricingChannelKey,
  ErpSalesOrder,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { canRbacAction, resolveEffectiveErpRbac } from '../../utils/erpRbacContext';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpChannelPricingMarginTabProps {
  viewMode: 'channel_pricing' | 'margin_analytics';
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export function computeClientChannelPrice(
  costVnd: number,
  listPriceVnd: number,
  cfg: Pick<ErpChannelPriceConfig, 'pricingMode' | 'ratePct'>
): number {
  const cost = Math.max(0, costVnd);
  const list = Math.max(0, listPriceVnd);
  const rate = Math.max(0, Math.min(95, cfg.ratePct || 0));
  if (cfg.pricingMode === 'markup_on_cost') {
    return Math.round((cost * (1 + rate / 100)) / 500) * 500;
  }
  if (cfg.pricingMode === 'target_margin') {
    const denom = Math.max(0.05, 1 - rate / 100);
    return Math.round((cost / denom) / 500) * 500;
  }
  return Math.round((list * (1 - rate / 100)) / 500) * 500;
}

const MODE_LABELS: Record<ErpChannelPriceConfig['pricingMode'], string> = {
  markup_on_cost: 'Markup trên giá vốn (+%)',
  target_margin: 'Biên lợi nhuận mục tiêu (%)',
  discount_from_list: 'Chiết khấu từ giá niêm yết (-%)',
};

const DEFAULT_CHANNEL_LABELS: Record<string, string> = {
  distributor_gt: 'Đại lý / Kênh GT',
  supermarket_mt: 'Siêu thị / Kênh MT',
  retail_store: 'Chuỗi Cửa hàng Bán lẻ',
  fnb_b2b: 'Khách sỉ F&B / Horeca',
  ecommerce_floor: 'Sàn TMĐT (Shopee / TikTok)',
  vip_corporate: 'Khách Doanh nghiệp / VIP',
};

type ChannelDraft = {
  label: string;
  customerSegment: string;
  pricingMode: ErpChannelPriceConfig['pricingMode'];
  ratePct: number;
  minMarginFloorPct: number;
  maxDiscountPct: number;
  defaultPaymentTerms: ErpChannelPriceConfig['defaultPaymentTerms'];
  defaultWarehouseId: string;
  platformFeePct: number;
  commissionPct: number;
  description: string;
};

export const ErpChannelPricingMarginTab: React.FC<ErpChannelPricingMarginTabProps> = ({
  viewMode,
  state,
  onStateChange,
  onNavigateModule,
  onOpenDetail,
}) => {
  const configs = state.channelPriceConfigs || [];
  const warehouses = (state.warehouses || []).filter((w) => w.active !== false);
  const catalog = (state.productCatalog || []).filter((p) => p.active);
  const salesOrders = state.salesOrders || [];
  const stockLots = state.stockLots || [];

  const effectiveRbac = useMemo(() => resolveEffectiveErpRbac(state, true), [state]);
  const canCreateChannel = canRbacAction(effectiveRbac, 'channels_pricing', 'create');
  const canEditChannel = canRbacAction(effectiveRbac, 'channels_pricing', 'edit');
  const canDeleteChannel = canRbacAction(effectiveRbac, 'channels_pricing', 'delete');
  const canViewCost = effectiveRbac.canViewCostAndMargin && !state.rbacCostMasked;

  const channelLabelMap = useMemo(() => {
    const map: Record<string, string> = { ...DEFAULT_CHANNEL_LABELS };
    for (const c of configs) {
      map[c.channel] = c.label;
    }
    return map;
  }, [configs]);

  const [drafts, setDrafts] = useState<Record<string, ChannelDraft>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [marginSubView, setMarginSubView] = useState<'orders' | 'channels' | 'skus'>('orders');

  // New Channel Form State
  const [showAddChannel, setShowAddChannel] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newSegment, setNewSegment] = useState('');
  const [newPricingMode, setNewPricingMode] =
    useState<ErpChannelPriceConfig['pricingMode']>('discount_from_list');
  const [newRatePct, setNewRatePct] = useState(10);
  const [newFloorPct, setNewFloorPct] = useState(20);
  const [newMaxDiscPct, setNewMaxDiscPct] = useState(12);
  const [newTerms, setNewTerms] =
    useState<ErpChannelPriceConfig['defaultPaymentTerms']>('net_15');
  const [newWhId, setNewWhId] = useState(warehouses[0]?.id || 'wh_dc_hcm');
  const [newPlatformFeePct, setNewPlatformFeePct] = useState(0);
  const [newCommissionPct, setNewCommissionPct] = useState(2);
  const [newDesc, setNewDesc] = useState('');

  const getDraft = (cfg: ErpChannelPriceConfig): ChannelDraft =>
    drafts[cfg.id] || {
      label: cfg.label,
      customerSegment: cfg.customerSegment,
      pricingMode: cfg.pricingMode,
      ratePct: cfg.ratePct,
      minMarginFloorPct: cfg.minMarginFloorPct,
      maxDiscountPct: cfg.maxDiscountPct,
      defaultPaymentTerms: cfg.defaultPaymentTerms,
      defaultWarehouseId: cfg.defaultWarehouseId || '',
      platformFeePct: cfg.platformFeePct ?? 0,
      commissionPct: cfg.commissionPct ?? 0,
      description: cfg.description || '',
    };

  const setField = (cfg: ErpChannelPriceConfig, patch: Partial<ChannelDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [cfg.id]: { ...getDraft(cfg), ...patch },
    }));
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setBusyKey('create_channel');
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/pricing/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: newCode.trim() || undefined,
          label: newLabel.trim(),
          customerSegment: newSegment.trim() || 'Kênh bán hàng mở rộng',
          pricingMode: newPricingMode,
          ratePct: newRatePct,
          minMarginFloorPct: newFloorPct,
          maxDiscountPct: newMaxDiscPct,
          defaultPaymentTerms: newTerms,
          defaultWarehouseId: newWhId || undefined,
          platformFeePct: newPlatformFeePct,
          commissionPct: newCommissionPct,
          description: newDesc.trim() || undefined,
          active: true,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không tạo được kênh bán hàng mới.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã tạo kênh bán hàng "${newLabel.trim()}" — sẵn sàng chọn trên Đơn bán hàng (SO) và đồng bộ Bảng giá.`,
      });
      setNewLabel('');
      setNewCode('');
      setNewSegment('');
      setNewDesc('');
      setShowAddChannel(false);
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusyKey(null);
    }
  };

  const saveChannelConfig = async (cfg: ErpChannelPriceConfig) => {
    const d = getDraft(cfg);
    setBusyKey(`save_${cfg.id}`);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/pricing/channels/${cfg.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: d.label.trim() || cfg.label,
          customerSegment: d.customerSegment.trim() || cfg.customerSegment,
          pricingMode: d.pricingMode,
          ratePct: d.ratePct,
          minMarginFloorPct: d.minMarginFloorPct,
          maxDiscountPct: d.maxDiscountPct,
          defaultPaymentTerms: d.defaultPaymentTerms,
          defaultWarehouseId: d.defaultWarehouseId || undefined,
          platformFeePct: d.platformFeePct,
          commissionPct: d.commissionPct,
          description: d.description.trim() || undefined,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không lưu được cấu hình kênh bán hàng.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: `Đã cập nhật đầy đủ cấu hình cho kênh "${d.label || cfg.label}".` });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusyKey(null);
    }
  };

  const toggleChannelActive = async (cfg: ErpChannelPriceConfig) => {
    setBusyKey(`toggle_${cfg.id}`);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/pricing/channels/${cfg.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !cfg.active }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không đổi được trạng thái kênh.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: !cfg.active
          ? `Đã kích hoạt lại kênh "${cfg.label}".`
          : `Đã tạm ngưng kênh "${cfg.label}".`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusyKey(null);
    }
  };

  const deleteChannelConfig = async (cfg: ErpChannelPriceConfig) => {
    setBusyKey(`del_${cfg.id}`);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/pricing/channels/${cfg.id}`, {
        method: 'DELETE',
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        archived?: boolean;
        message?: string;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không xóa được kênh bán hàng.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({
        type: 'ok',
        text:
          data?.message ||
          (data?.archived
            ? `Kênh "${cfg.label}" đã phát sinh đơn hàng nên được chuyển sang Tạm ngưng để bảo toàn lịch sử.`
            : `Đã xóa kênh bán hàng "${cfg.label}".`),
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusyKey(null);
    }
  };

  const syncToPricelists = async (channel: ErpPricingChannelKey, label: string) => {
    setBusyKey(`sync_${channel}`);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/pricing/sync-pricelists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel }),
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        syncedCount?: number;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không đồng bộ được bảng giá.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã đồng bộ tự động ${data?.syncedCount || 0} mức giá của "${label}" sang Bảng giá Bán hàng.`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusyKey(null);
    }
  };

  // Lookup unit cost per SKU from stockLots -> productCatalog
  const unitCostBySku = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of state.productCatalog || []) {
      map.set(p.sku.toUpperCase(), p.standardCostVnd);
    }
    for (const lot of stockLots) {
      if (lot.qtyOnHand > 0 && lot.unitCostVnd > 0) {
        map.set(lot.sku.toUpperCase(), lot.unitCostVnd);
      }
    }
    return map;
  }, [state.productCatalog, stockLots]);

  // Margin analytics computed from active (non-cancelled) Sales Orders
  const marginData = useMemo(() => {
    const activeSos = salesOrders.filter((s) => s.status !== 'cancelled');
    const orderRows = activeSos.map((so) => {
      const netRev = Math.max(0, so.subtotalVnd - so.discountVnd);
      let estCogs = 0;
      for (const l of so.lines) {
        const unitCost = unitCostBySku.get(l.sku.toUpperCase()) || Math.round(l.unitPriceVnd * 0.65);
        estCogs += (l.qty + (l.bonusQty || 0)) * unitCost;
      }
      const grossProfit = netRev - estCogs;
      const grossMarginPct = netRev > 0 ? (grossProfit / netRev) * 100 : 0;
      const cfg = configs.find((c) => c.channel === so.channel);
      const floorPct = cfg?.minMarginFloorPct ?? 18;
      return {
        so,
        netRev,
        estCogs,
        grossProfit,
        grossMarginPct,
        floorPct,
        belowFloor: grossMarginPct < floorPct,
      };
    });

    const channelMap = new Map<
      string,
      { channel: ErpSalesOrder['channel']; label: string; orders: number; netRev: number; cogs: number; floorPct: number }
    >();
    const skuMap = new Map<
      string,
      { sku: string; productName: string; unit: string; qtySold: number; bonusQty: number; netRev: number; cogs: number }
    >();

    for (const r of orderRows) {
      const chCur = channelMap.get(r.so.channel) || {
        channel: r.so.channel,
        label: channelLabelMap[r.so.channel] || r.so.channel,
        orders: 0,
        netRev: 0,
        cogs: 0,
        floorPct: r.floorPct,
      };
      chCur.orders += 1;
      chCur.netRev += r.netRev;
      chCur.cogs += r.estCogs;
      channelMap.set(r.so.channel, chCur);

      for (const l of r.so.lines) {
        const k = l.sku.toUpperCase();
        const unitCost = unitCostBySku.get(k) || Math.round(l.unitPriceVnd * 0.65);
        const cur = skuMap.get(k) || {
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          qtySold: 0,
          bonusQty: 0,
          netRev: 0,
          cogs: 0,
        };
        cur.qtySold += l.qty;
        cur.bonusQty += l.bonusQty || 0;
        cur.netRev += l.lineTotalVnd;
        cur.cogs += (l.qty + (l.bonusQty || 0)) * unitCost;
        skuMap.set(k, cur);
      }
    }

    const totalNetRev = orderRows.reduce((s, r) => s + r.netRev, 0);
    const totalCogs = orderRows.reduce((s, r) => s + r.estCogs, 0);
    const totalGrossProfit = totalNetRev - totalCogs;
    const avgMarginPct = totalNetRev > 0 ? (totalGrossProfit / totalNetRev) * 100 : 0;
    const belowFloorCount = orderRows.filter((r) => r.belowFloor).length;

    return {
      orderRows,
      channelRows: Array.from(channelMap.values()),
      skuRows: Array.from(skuMap.values()).sort((a, b) => b.netRev - a.netRev),
      totalNetRev,
      totalCogs,
      totalGrossProfit,
      avgMarginPct,
      belowFloorCount,
    };
  }, [salesOrders, unitCostBySku, configs]);

  const exportMarginExcel = () => {
    const wb = XLSX.utils.book_new();
    const wsOrders = XLSX.utils.json_to_sheet(
      marginData.orderRows.map((r) => ({
        'Mã SO': r.so.code,
        'Khách hàng': r.so.customerName,
        'Kênh bán': channelLabelMap[r.so.channel] || r.so.channel,
        'Doanh thu thuần (VNĐ)': r.netRev,
        'Chiết khấu (VNĐ)': r.so.discountVnd,
        'Giá vốn ước tính (VNĐ)': r.estCogs,
        'Lợi nhuận gộp (VNĐ)': r.grossProfit,
        'Biên LN gộp (%)': Number(r.grossMarginPct.toFixed(1)),
        'Biên sàn kênh (%)': r.floorPct,
        'Đánh giá': r.belowFloor ? 'Dưới biên sàn' : 'Đạt chuẩn',
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsOrders, 'BienLoiNhuan_DonHang');
    const wsSkus = XLSX.utils.json_to_sheet(
      marginData.skuRows.map((s) => {
        const gp = s.netRev - s.cogs;
        const pct = s.netRev > 0 ? (gp / s.netRev) * 100 : 0;
        return {
          'Mã SKU': s.sku,
          'Tên sản phẩm': s.productName,
          'SL Bán': s.qtySold,
          'SL Tặng KM': s.bonusQty,
          'Doanh thu thuần (VNĐ)': s.netRev,
          'Giá vốn (VNĐ)': s.cogs,
          'Lợi nhuận gộp (VNĐ)': gp,
          'Biên LN gộp (%)': Number(pct.toFixed(1)),
        };
      })
    );
    XLSX.utils.book_append_sheet(wb, wsSkus, 'BienLoiNhuan_SKU');
    XLSX.writeFile(wb, `NEXO_BienLoiNhuan_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  if (viewMode === 'margin_analytics') {
    return (
      <div className="space-y-4">
        {/* Top KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Doanh thu thuần (Chưa VAT)</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {fmtVnd(marginData.totalNetRev)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Tổng Giá vốn (COGS + Hàng KM)</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-slate-700 dark:text-slate-300">
              {fmtVnd(marginData.totalCogs)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Lợi nhuận gộp thực tế</div>
            <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {fmtVnd(marginData.totalGrossProfit)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500 dark:text-slate-400">Biên LN gộp bình quân</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono-num text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {marginData.avgMarginPct.toFixed(1)}%
              </span>
              {marginData.belowFloorCount > 0 && (
                <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  · {marginData.belowFloorCount} đơn dưới sàn
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'orders', label: `Theo Đơn hàng (${marginData.orderRows.length})` },
                { id: 'channels', label: `Theo Kênh bán (${marginData.channelRows.length})` },
                { id: 'skus', label: `Theo Sản phẩm (${marginData.skuRows.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMarginSubView(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  marginSubView === t.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={exportMarginExcel}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất Excel Biên LN
          </button>
        </div>

        {/* Margin Tables */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {marginSubView === 'orders' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="px-3.5 py-2.5 font-medium">Mã SO & Khách hàng</th>
                  <th className="px-3 py-2.5 font-medium">Kênh bán</th>
                  <th className="px-3 py-2.5 text-right font-medium">Doanh thu thuần</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá vốn (COGS)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Lợi nhuận gộp</th>
                  <th className="px-3 py-2.5 text-right font-medium">Biên thực / Sàn</th>
                  <th className="px-3 py-2.5 text-right font-medium">Liên kết chéo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {marginData.orderRows.map((r) => (
                  <tr key={r.so.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail?.({ type: 'so', id: r.so.id })}
                        className="font-mono-num font-semibold text-sky-700 underline decoration-sky-300 hover:text-sky-900 cursor-pointer dark:text-sky-400"
                      >
                        {r.so.code}
                      </button>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{r.so.customerName}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                      {channelLabelMap[r.so.channel] || r.so.channel}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(r.netRev)}</td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-slate-600 dark:text-slate-400">
                      {fmtVnd(r.estCogs)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtVnd(r.grossProfit)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                      <span
                        className={`font-semibold ${
                          r.belowFloor
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {r.grossMarginPct.toFixed(1)}%
                      </span>
                      <span className="ml-1 text-[11px] text-slate-400">/ {r.floorPct}%</span>
                      {r.belowFloor && (
                        <div className="text-[10px] font-medium text-rose-600 dark:text-rose-400">
                          Dưới biên sàn
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[11px]">
                      <div className="inline-flex items-center gap-2">
                        {r.so.warehouseTransferCode && (
                          <button
                            type="button"
                            onClick={() => {
                              const tr = (state.warehouseTransfers || []).find(
                                (t) => t.code === r.so.warehouseTransferCode
                              );
                              if (tr) onOpenDetail?.({ type: 'transfer', id: tr.id });
                              else onNavigateModule?.('warehouse_wms');
                            }}
                            className="font-mono-num text-slate-600 underline hover:text-slate-900 cursor-pointer dark:text-slate-300"
                          >
                            {r.so.warehouseTransferCode}
                          </button>
                        )}
                        {r.so.arCode && (
                          <button
                            type="button"
                            onClick={() => onNavigateModule?.('accounting_gl')}
                            className="font-mono-num text-amber-700 underline hover:text-amber-900 cursor-pointer dark:text-amber-400"
                          >
                            {r.so.arCode}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {marginSubView === 'channels' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="px-3.5 py-2.5 font-medium">Kênh phân phối</th>
                  <th className="px-3 py-2.5 text-right font-medium">Số đơn SO</th>
                  <th className="px-3 py-2.5 text-right font-medium">Doanh thu thuần</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá vốn COGS</th>
                  <th className="px-3 py-2.5 text-right font-medium">Lợi nhuận gộp</th>
                  <th className="px-3 py-2.5 text-right font-medium">Biên thực / Sàn kênh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {marginData.channelRows.map((ch) => {
                  const gp = ch.netRev - ch.cogs;
                  const pct = ch.netRev > 0 ? (gp / ch.netRev) * 100 : 0;
                  return (
                    <tr key={ch.channel}>
                      <td className="px-3.5 py-3 font-semibold text-slate-900 dark:text-slate-100">{ch.label}</td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums">{ch.orders}</td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums">{fmtVnd(ch.netRev)}</td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums text-slate-500">
                        {fmtVnd(ch.cogs)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(gp)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums">
                        <span
                          className={`font-semibold ${
                            pct < ch.floorPct
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {pct.toFixed(1)}%
                        </span>
                        <span className="ml-1 text-[11px] text-slate-400">/ Sàn {ch.floorPct}%</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {marginSubView === 'skus' && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="px-3.5 py-2.5 font-medium">SKU & Sản phẩm</th>
                  <th className="px-3 py-2.5 text-right font-medium">SL Bán (+ KM)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Doanh thu thuần</th>
                  <th className="px-3 py-2.5 text-right font-medium">Giá vốn (gồm KM)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Lợi nhuận gộp</th>
                  <th className="px-3 py-2.5 text-right font-medium">Biên LN gộp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {marginData.skuRows.map((s) => {
                  const gp = s.netRev - s.cogs;
                  const pct = s.netRev > 0 ? (gp / s.netRev) * 100 : 0;
                  return (
                    <tr key={s.sku}>
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{s.productName}</div>
                        <div className="font-mono-num text-[11px] text-slate-500">{s.sku}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                        {s.qtySold.toLocaleString('vi-VN')}
                        {s.bonusQty > 0 ? ` (+${s.bonusQty} KM)` : ''} {s.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(s.netRev)}</td>
                      <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-slate-500">
                        {fmtVnd(s.cogs)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(gp)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums">
                        <span
                          className={
                            pct >= 25
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : pct >= 15
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {pct.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // CHANNEL PRICING & MARGIN MATRIX VIEW
  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Channel Rule Editor & Management */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Quản lý Kênh bán hàng, Kho xuất mặc định, Phí sàn & Công thức Giá
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Thêm kênh bán hàng mới (Đại lý, Siêu thị, Sàn TMĐT, Xuất khẩu, Cửa hàng...), điều chỉnh kho xuất mặc định, hoa hồng, phí sàn và đồng bộ tự động lên Bảng giá Bán hàng.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canCreateChannel && (
              <button
                type="button"
                onClick={() => setShowAddChannel((v) => !v)}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                {showAddChannel ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {showAddChannel ? 'Đóng biểu mẫu' : 'Thêm Kênh bán hàng mới'}
              </button>
            )}
            {onNavigateModule && (
              <button
                type="button"
                onClick={() => onNavigateModule('warehouse_wms')}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
              >
                Danh mục SP & Kho <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Add New Sales Channel Form */}
        {showAddChannel && (
          <form
            onSubmit={handleCreateChannel}
            className="border-b border-slate-200 bg-slate-50/80 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Tạo Kênh bán hàng mới (tự động hiển thị trên Đơn SO, Báo giá & Báo cáo Doanh số)
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Tên Kênh bán hàng *
                </label>
                <input
                  type="text"
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="VD: Kênh TikTok Shop / Xuất khẩu B2B"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Mã kênh (tùy chọn)
                </label>
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="Tự sinh nếu để trống (vd: tiktok_shop)"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Phân khúc Khách hàng
                </label>
                <input
                  type="text"
                  value={newSegment}
                  onChange={(e) => setNewSegment(e.target.value)}
                  placeholder="VD: Khách lẻ Online / NPP Miền Trung"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Kho xuất mặc định
                </label>
                <select
                  value={newWhId}
                  onChange={(e) => setNewWhId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">-- Không cố định --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} — {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Công thức tính giá
                </label>
                <select
                  value={newPricingMode}
                  onChange={(e) =>
                    setNewPricingMode(e.target.value as ErpChannelPriceConfig['pricingMode'])
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {(Object.keys(MODE_LABELS) as ErpChannelPriceConfig['pricingMode'][]).map((m) => (
                    <option key={m} value={m}>
                      {MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Tỷ lệ (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    step={0.5}
                    value={newRatePct}
                    onChange={(e) => setNewRatePct(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Biên sàn (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    step={0.5}
                    value={newFloorPct}
                    onChange={(e) => setNewFloorPct(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    CK max (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={0.5}
                    value={newMaxDiscPct}
                    onChange={(e) => setNewMaxDiscPct(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Phí sàn (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={newPlatformFeePct}
                    onChange={(e) => setNewPlatformFeePct(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Hoa hồng (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    step={0.5}
                    value={newCommissionPct}
                    onChange={(e) => setNewCommissionPct(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Hạn thanh toán mặc định
                </label>
                <select
                  value={newTerms}
                  onChange={(e) =>
                    setNewTerms(e.target.value as ErpChannelPriceConfig['defaultPaymentTerms'])
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="immediate">Thanh toán ngay</option>
                  <option value="net_7">Net 7 ngày</option>
                  <option value="net_15">Net 15 ngày</option>
                  <option value="net_30">Net 30 ngày</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Ghi chú chính sách vận hành kênh (tùy chọn)..."
                className="h-8.5 flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                disabled={busyKey === 'create_channel' || !newLabel.trim()}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Lưu & Kích hoạt Kênh mới
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3 py-2.5 font-medium min-w-[195px]">Tên Kênh / Phân khúc</th>
                <th className="px-2.5 py-2.5 font-medium min-w-[140px]">Kho xuất mặc định</th>
                <th className="px-2.5 py-2.5 font-medium">Công thức giá</th>
                <th className="px-2 py-2.5 text-right font-medium">Tỷ lệ %</th>
                <th className="px-2 py-2.5 text-right font-medium">Sàn LN %</th>
                <th className="px-2 py-2.5 text-right font-medium">CK max %</th>
                <th className="px-2 py-2.5 text-right font-medium">Phí sàn / HH %</th>
                <th className="px-2.5 py-2.5 font-medium">Hạn TT</th>
                <th className="px-3 py-2.5 text-right font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {configs.map((cfg) => {
                const d = getDraft(cfg);
                const isInactive = cfg.active === false;
                return (
                  <tr
                    key={cfg.id}
                    className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/30 ${
                      isInactive ? 'opacity-55 bg-slate-50/40 dark:bg-slate-950/40' : ''
                    }`}
                  >
                    <td className="px-3 py-2.5 space-y-1">
                      <input
                        type="text"
                        value={d.label}
                        onChange={(e) => setField(cfg, { label: e.target.value })}
                        className="h-7.5 w-full rounded border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={d.customerSegment}
                          onChange={(e) => setField(cfg, { customerSegment: e.target.value })}
                          className="h-6.5 flex-1 rounded border border-transparent bg-transparent px-1 text-[11px] text-slate-500 hover:border-slate-200 focus:border-slate-300 focus:bg-white dark:text-slate-400 dark:focus:bg-slate-950"
                        />
                        <span className="font-mono-num text-[10px] text-slate-400">
                          {cfg.channel}
                        </span>
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5">
                      <select
                        value={d.defaultWarehouseId}
                        onChange={(e) => setField(cfg, { defaultWarehouseId: e.target.value })}
                        className="h-8 w-full max-w-[155px] rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="">Tự do</option>
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.code} — {w.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2.5 py-2.5">
                      <select
                        value={d.pricingMode}
                        onChange={(e) =>
                          setField(cfg, {
                            pricingMode: e.target.value as ErpChannelPriceConfig['pricingMode'],
                          })
                        }
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        {(Object.keys(MODE_LABELS) as ErpChannelPriceConfig['pricingMode'][]).map((m) => (
                          <option key={m} value={m}>
                            {MODE_LABELS[m]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <input
                        type="number"
                        min={0}
                        max={90}
                        step={0.5}
                        value={d.ratePct}
                        onChange={(e) => setField(cfg, { ratePct: Number(e.target.value) })}
                        className="h-8 w-16 rounded-lg border border-slate-200 bg-white px-1.5 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <input
                        type="number"
                        min={0}
                        max={80}
                        step={0.5}
                        value={d.minMarginFloorPct}
                        onChange={(e) => setField(cfg, { minMarginFloorPct: Number(e.target.value) })}
                        className="h-8 w-16 rounded-lg border border-slate-200 bg-white px-1.5 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        step={0.5}
                        value={d.maxDiscountPct}
                        onChange={(e) => setField(cfg, { maxDiscountPct: Number(e.target.value) })}
                        className="h-8 w-16 rounded-lg border border-slate-200 bg-white px-1.5 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={50}
                          step={0.5}
                          value={d.platformFeePct}
                          onChange={(e) => setField(cfg, { platformFeePct: Number(e.target.value) })}
                          title="Phí sàn / nền tảng (%)"
                          className="h-8 w-13 rounded-lg border border-slate-200 bg-white px-1 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                        />
                        <span className="text-slate-400">/</span>
                        <input
                          type="number"
                          min={0}
                          max={40}
                          step={0.5}
                          value={d.commissionPct}
                          onChange={(e) => setField(cfg, { commissionPct: Number(e.target.value) })}
                          title="Hoa hồng bán hàng (%)"
                          className="h-8 w-13 rounded-lg border border-slate-200 bg-white px-1 text-right font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                        />
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5">
                      <select
                        value={d.defaultPaymentTerms}
                        onChange={(e) =>
                          setField(cfg, {
                            defaultPaymentTerms: e.target
                              .value as ErpChannelPriceConfig['defaultPaymentTerms'],
                          })
                        }
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        <option value="immediate">Ngay</option>
                        <option value="net_7">Net 7</option>
                        <option value="net_15">Net 15</option>
                        <option value="net_30">Net 30</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canEditChannel && (
                          <>
                            <button
                              type="button"
                              disabled={busyKey === `save_${cfg.id}`}
                              onClick={() => saveChannelConfig(cfg)}
                              title="Lưu điều chỉnh kênh"
                              className="inline-flex h-7.5 items-center gap-1 rounded-lg bg-slate-900 px-2 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                            >
                              <Save className="h-3 w-3" />
                              Lưu
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `sync_${cfg.channel}`}
                              onClick={() => syncToPricelists(cfg.channel, d.label || cfg.label)}
                              title="Đồng bộ sang Bảng giá Bán hàng"
                              className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <RefreshCw className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `toggle_${cfg.id}`}
                              onClick={() => toggleChannelActive(cfg)}
                              title={isInactive ? 'Kích hoạt lại kênh' : 'Tạm ngưng kênh'}
                              className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                            >
                              {isInactive ? (
                                <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                              )}
                            </button>
                          </>
                        )}
                        {canDeleteChannel && (
                          <button
                            type="button"
                            disabled={busyKey === `del_${cfg.id}`}
                            onClick={() => deleteChannelConfig(cfg)}
                            title="Xóa hoặc lưu trữ kênh bán hàng"
                            className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-slate-700 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {!canEditChannel && !canDeleteChannel && (
                          <span className="text-[11px] text-slate-400">Chỉ xem</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Pricing Matrix: Product x Active Channels */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Ma trận Giá bán & Biên lợi nhuận tức thời (Sản phẩm × Từng Kênh đang hoạt động)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tự động tính giá bán, lãi gộp (VNĐ) sau phí sàn và cảnh báo đỏ nếu biên lợi nhuận thấp hơn biên sàn đã cài đặt.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3.5 py-2.5 font-medium">Sản phẩm / Giá vốn</th>
                {configs
                  .filter((c) => c.active !== false)
                  .map((c) => {
                    const d = getDraft(c);
                    return (
                      <th key={c.id} className="px-2.5 py-2.5 text-right font-medium whitespace-nowrap">
                        <div>{(d.label || c.label).split('(')[0].trim()}</div>
                        <div className="font-mono-num text-[10px] font-normal text-slate-400">
                          Sàn {d.minMarginFloorPct}%
                          {d.platformFeePct > 0 ? ` · Phí ${d.platformFeePct}%` : ''}
                        </div>
                      </th>
                    );
                  })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {catalog.map((prod) => (
                <tr key={prod.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/25">
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{prod.name}</div>
                    <div className="font-mono-num text-[11px] text-slate-500">
                      {prod.sku} · {canViewCost ? `Vốn ${fmtVnd(prod.standardCostVnd)}` : 'Vốn •••'} · Niêm yết {fmtVnd(prod.baseListPriceVnd)}
                    </div>
                  </td>
                  {configs
                    .filter((c) => c.active !== false)
                    .map((cfg) => {
                      const d = getDraft(cfg);
                      const price = computeClientChannelPrice(prod.standardCostVnd, prod.baseListPriceVnd, d);
                      const netAfterFee = price * (1 - (d.platformFeePct || 0) / 100);
                      const gp = netAfterFee - prod.standardCostVnd;
                      const marginPct = price > 0 ? (gp / price) * 100 : 0;
                      const below = canViewCost && marginPct < d.minMarginFloorPct;
                      return (
                        <td
                          key={cfg.id}
                          className={`px-2.5 py-2.5 text-right font-mono-num tabular-nums ${
                            below ? 'bg-rose-50/60 dark:bg-rose-950/25' : ''
                          }`}
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{fmtVnd(price)}</div>
                          <div
                            className={`text-[11px] ${
                              !canViewCost
                                ? 'text-slate-400'
                                : below
                                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {canViewCost ? (
                              <>
                                {marginPct.toFixed(1)}%
                                {below && <AlertTriangle className="ml-1 inline h-3 w-3" />}
                              </>
                            ) : (
                              'Ẩn biên'
                            )}
                          </div>
                        </td>
                      );
                    })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
