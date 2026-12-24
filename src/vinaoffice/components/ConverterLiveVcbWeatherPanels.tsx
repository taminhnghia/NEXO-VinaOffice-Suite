import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Coins,
  Copy,
  Download,
  Droplets,
  Gauge,
  Globe,
  Loader2,
  LocateFixed,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
  Sunrise,
  Sunset,
  Wind,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { downloadBlob } from '../utils/officeIO';

interface LivePanelProps {
  lang: AppLanguage;
  onStatus: (msg: string) => void;
}

/* ============================================================================
 * 1. REALTIME VIETCOMBANK (VCB) CURRENCY CONVERTER & RATE BOARD
 * ========================================================================== */

interface VcbRateRow {
  code: string;
  name: string;
  buy: number | null;
  transfer: number | null;
  sell: number | null;
}

interface VcbApiResponse {
  ok: boolean;
  source: string;
  sourceType: 'vcb_official' | 'market_fallback';
  updatedAt: string;
  fetchedAtIso: string;
  rates: VcbRateRow[];
  error?: string;
}

const CURRENCY_VI_NAMES: Record<string, string> = {
  VND: 'Đồng Việt Nam',
  USD: 'Đô la Mỹ',
  EUR: 'Euro (Châu Âu)',
  GBP: 'Bảng Anh',
  JPY: 'Yên Nhật',
  KRW: 'Won Hàn Quốc',
  CNY: 'Nhân dân tệ TQ',
  SGD: 'Đô la Singapore',
  AUD: 'Đô la Úc',
  CAD: 'Đô la Canada',
  CHF: 'Franc Thụy Sĩ',
  THB: 'Baht Thái Lan',
  HKD: 'Đô la Hồng Kông',
  MYR: 'Ringgit Malaysia',
  TWD: 'Đô la Đài Loan',
  RUB: 'Rúp Nga',
  INR: 'Rupee Ấn Độ',
  SEK: 'Krona Thụy Điển',
  NOK: 'Krone Na Uy',
  DKK: 'Krone Đan Mạch',
  KWD: 'Dinar Kuwait',
  SAR: 'Riyal Ả Rập Xê Út',
};

function readVndWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return '';
  const rounded = Math.round(num);
  if (rounded === 0) return 'Không đồng';
  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];
  const readTriple = (n: number, full: boolean) => {
    const tr = Math.floor(n / 100);
    const ch = Math.floor((n % 100) / 10);
    const dv = n % 10;
    let res = '';
    if (tr > 0 || full) res += `${digits[tr]} trăm `;
    if (ch > 1) {
      res += `${digits[ch]} mươi `;
      if (dv === 1) res += 'mốt';
      else if (dv === 5) res += 'lăm';
      else if (dv > 0) res += digits[dv];
    } else if (ch === 1) {
      res += 'mười ';
      if (dv === 5) res += 'lăm';
      else if (dv > 0) res += digits[dv];
    } else if (dv > 0) {
      if (tr > 0 || full) res += 'lẻ ';
      res += digits[dv];
    }
    return res.trim();
  };
  let n = rounded;
  const parts: string[] = [];
  let idx = 0;
  while (n > 0 && idx < units.length) {
    const triple = n % 1000;
    if (triple > 0) {
      parts.unshift(`${readTriple(triple, n >= 1000)} ${units[idx]}`.trim());
    }
    n = Math.floor(n / 1000);
    idx++;
  }
  const sentence = `${parts.join(' ').replace(/\s+/g, ' ').trim()} đồng`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

const fmtVnd = (n: number | null) =>
  n === null ? '—' : n.toLocaleString('vi-VN', { minimumFractionDigits: n < 100 ? 2 : 0, maximumFractionDigits: 2 });

export const VcbCurrencyConverterPanel: React.FC<LivePanelProps> = ({ lang, onStatus }) => {
  const isVi = lang === 'vi';
  const [rates, setRates] = useState<VcbRateRow[]>([]);
  const [meta, setMeta] = useState<{ source: string; sourceType: string; updatedAt: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [amount, setAmount] = useState('1000');
  const [fromCode, setFromCode] = useState('USD');
  const [toCode, setToCode] = useState('VND');
  const [rateType, setRateType] = useState<'sell' | 'transfer' | 'buy'>('sell');
  const [search, setSearch] = useState('');

  const loadRates = useCallback(
    async (force = false) => {
      setLoading(true);
      setError('');
      try {
        let data: VcbApiResponse | null = null;
        try {
          const res = await memberAuthFetch(`/api/vn/vcb-rates${force ? '?refresh=1' : ''}`);
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('application/json')) {
            const parsed = (await res.json()) as VcbApiResponse;
            if (parsed?.ok && Array.isArray(parsed.rates) && parsed.rates.length > 0) {
              data = parsed;
            }
          }
        } catch {
          // fallback below
        }
        if (!data) {
          const fxRes = await fetch('https://open.er-api.com/v6/latest/USD');
          if (fxRes.ok) {
            const fxJson = (await fxRes.json()) as { rates?: Record<string, number>; time_last_update_utc?: string };
            const vndPerUsd = fxJson.rates?.VND || 25450;
            const codes = ['USD', 'EUR', 'JPY', 'GBP', 'AUD', 'SGD', 'CNY', 'KRW', 'THB', 'CAD', 'CHF', 'HKD', 'TWD'];
            const built: VcbRateRow[] = [];
            for (const code of codes) {
              const perUsd = code === 'USD' ? 1 : fxJson.rates?.[code];
              if (!perUsd) continue;
              const mid = vndPerUsd / perUsd;
              built.push({
                code,
                name: CURRENCY_VI_NAMES[code] || code,
                buy: Number((mid * 0.992).toFixed(2)),
                transfer: Number((mid * 0.995).toFixed(2)),
                sell: Number((mid * 1.008).toFixed(2)),
              });
            }
            data = {
              ok: true,
              source: 'Tỷ giá Thị trường Quốc tế (Dự phòng VCB)',
              sourceType: 'market_fallback',
              updatedAt: new Date().toLocaleString('vi-VN'),
              fetchedAtIso: new Date().toISOString(),
              rates: built,
            };
          }
        }
        if (!data) {
          throw new Error('Không thể tải tỷ giá Vietcombank.');
        }
        setRates(data.rates || []);
        setMeta({
          source: data.source,
          sourceType: data.sourceType,
          updatedAt: data.updatedAt,
        });
        if (force) {
          onStatus(isVi ? 'Đã cập nhật tỷ giá Vietcombank mới nhất!' : 'Updated latest Vietcombank exchange rates!');
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Lỗi tải tỷ giá VCB.');
      } finally {
        setLoading(false);
      }
    },
    [isVi, onStatus]
  );

  useEffect(() => {
    void loadRates(false);
  }, [loadRates]);

  const currencyOptions = useMemo(() => {
    const vndRow: VcbRateRow = { code: 'VND', name: 'VIETNAM DONG', buy: 1, transfer: 1, sell: 1 };
    return [vndRow, ...rates];
  }, [rates]);

  const getRateToVnd = useCallback(
    (code: string, mode: 'sell' | 'transfer' | 'buy'): number | null => {
      if (code === 'VND') return 1;
      const row = rates.find((r) => r.code === code);
      if (!row) return null;
      return row[mode] ?? row.transfer ?? row.sell ?? row.buy;
    },
    [rates]
  );

  const conversion = useMemo(() => {
    const val = Number(String(amount).replace(/,/g, '')) || 0;
    const fromRate = getRateToVnd(fromCode, rateType);
    const toRate = getRateToVnd(toCode, rateType);
    if (!fromRate || !toRate) return null;
    const result = (val * fromRate) / toRate;
    const unitRate = fromRate / toRate;
    return { val, result, unitRate };
  }, [amount, fromCode, toCode, rateType, getRateToVnd]);

  const filteredRates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rates;
    return rates.filter((r) => {
      const viName = (CURRENCY_VI_NAMES[r.code] || '').toLowerCase();
      return r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || viName.includes(q);
    });
  }, [rates, search]);

  const handleExportCsv = () => {
    if (rates.length === 0) return;
    const header = 'Ma_Ngoai_Te,Ten_Ngoai_Te,Mua_Tien_Mat_VND,Mua_Chuyen_Khoan_VND,Ban_Ra_VND,Cap_Nhat';
    const rows = rates.map(
      (r) =>
        `${r.code},"${CURRENCY_VI_NAMES[r.code] || r.name}",${r.buy ?? ''},${r.transfer ?? ''},${r.sell ?? ''},"${meta?.updatedAt || ''}"`
    );
    const csv = '\uFEFF' + [header, ...rows].join('\n');
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'Ty_Gia_Vietcombank_Realtime.csv');
    onStatus(isVi ? 'Đã xuất bảng tỷ giá VCB sang tệp .CSV!' : 'Exported VCB exchange rates to CSV!');
  };

  const quickPresets = fromCode === 'VND' ? [1000000, 5000000, 10000000, 50000000] : [100, 500, 1000, 5000];

  return (
    <div className="space-y-3 sm:space-y-5">
      {/* Top Converter Section */}
      <div className="p-3 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3 pb-2 sm:pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5 sm:gap-2">
              <Coins className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">{isVi ? 'Quy đổi Tiền tệ VCB Realtime' : 'Vietcombank Realtime Currency Converter'}</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {meta
                ? `${meta.source} · Cập nhật: ${meta.updatedAt}`
                : isVi
                ? 'Đang kết nối bảng tỷ giá niêm yết trực tiếp từ Vietcombank...'
                : 'Connecting to live Vietcombank exchange rate feed...'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadRates(true)}
              disabled={loading}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isVi ? 'Làm mới VCB' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={rates.length === 0}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất CSV' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadRates(true)}
              className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold shrink-0"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Rate Mode Segmented Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'sell', label: isVi ? 'Tỷ giá Bán ra' : 'Sell Rate' },
                { id: 'transfer', label: isVi ? 'Mua Chuyển khoản' : 'Transfer Buy' },
                { id: 'buy', label: isVi ? 'Mua Tiền mặt' : 'Cash Buy' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRateType(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  rateType === opt.id
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-slate-500">{isVi ? 'Mức nhanh:' : 'Quick:'}</span>
            {quickPresets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300"
              >
                {preset.toLocaleString('vi-VN')}
              </button>
            ))}
          </div>
        </div>

        {/* Main Input / Swap / Output Row */}
        <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-end">
          <div className="lg:col-span-4 space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Số tiền cần đổi' : 'Amount'}
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <select
                value={fromCode}
                onChange={(e) => setFromCode(e.target.value)}
                className="w-32 px-2.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white shrink-0"
              >
                {currencyOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {CURRENCY_VI_NAMES[c.code] || c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-1 flex justify-center pb-1">
            <button
              type="button"
              onClick={() => {
                setFromCode(toCode);
                setToCode(fromCode);
              }}
              title={isVi ? 'Đảo chiều quy đổi' : 'Swap currencies'}
              className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-center text-emerald-600 transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-4 space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Kết quả quy đổi' : 'Converted Result'}
            </label>
            <div className="flex gap-2">
              <div className="flex-1 px-3 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 text-base font-extrabold font-mono tabular-nums text-emerald-800 dark:text-emerald-300 truncate">
                {loading && !conversion
                  ? '...'
                  : conversion
                  ? conversion.result.toLocaleString('vi-VN', {
                      minimumFractionDigits: toCode === 'VND' ? 0 : 2,
                      maximumFractionDigits: toCode === 'VND' ? 0 : 4,
                    })
                  : '—'}
              </div>
              <select
                value={toCode}
                onChange={(e) => setToCode(e.target.value)}
                className="w-32 px-2.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white shrink-0"
              >
                {currencyOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {CURRENCY_VI_NAMES[c.code] || c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              disabled={!conversion}
              onClick={() => {
                if (!conversion) return;
                const formatted = `${conversion.val.toLocaleString('vi-VN')} ${fromCode} = ${conversion.result.toLocaleString('vi-VN', {
                  maximumFractionDigits: toCode === 'VND' ? 0 : 4,
                })} ${toCode} (VCB ${meta?.updatedAt || ''})`;
                navigator.clipboard.writeText(formatted);
                onStatus(isVi ? 'Đã sao chép kết quả quy đổi tiền tệ!' : 'Copied currency conversion!');
              }}
              className="w-full py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{isVi ? 'Sao chép' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Unit Rate & Vietnamese Words Readout */}
        {conversion && (
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="font-mono tabular-nums">
              1 {fromCode} ={' '}
              <span className="font-bold text-slate-900 dark:text-white">
                {conversion.unitRate.toLocaleString('vi-VN', { maximumFractionDigits: toCode === 'VND' ? 2 : 6 })} {toCode}
              </span>
            </div>
            {toCode === 'VND' && conversion.result > 0 && (
              <div className="italic text-emerald-700 dark:text-emerald-400">
                Bằng chữ: {readVndWords(conversion.result)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live VCB Full Rate Board Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? `Bảng Tỷ giá Ngoại tệ Vietcombank (${rates.length} đồng tiền)` : `Vietcombank Exchange Rate Table (${rates.length})`}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isVi ? 'Bấm vào bất kỳ dòng ngoại tệ nào để chọn quy đổi nhanh sang VND.' : 'Click any currency row to convert quickly to VND.'}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isVi ? 'Tìm mã (USD, JPY, EUR...)' : 'Search code or name...'}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Mã NT</th>
                <th className="text-left px-4 py-2.5 font-semibold">Tên ngoại tệ</th>
                <th className="text-right px-4 py-2.5 font-semibold">Mua tiền mặt (₫)</th>
                <th className="text-right px-4 py-2.5 font-semibold">Mua chuyển khoản (₫)</th>
                <th className="text-right px-4 py-2.5 font-semibold">Bán ra (₫)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading && rates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                    Đang tải tỷ giá trực tuyến từ Vietcombank...
                  </td>
                </tr>
              ) : filteredRates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    Không tìm thấy ngoại tệ phù hợp với "{search}".
                  </td>
                </tr>
              ) : (
                filteredRates.map((r) => {
                  const isActive = r.code === fromCode || r.code === toCode;
                  return (
                    <tr
                      key={r.code}
                      onClick={() => {
                        setFromCode(r.code);
                        setToCode('VND');
                        onStatus(`Đã chọn quy đổi ${r.code} → VND theo tỷ giá VCB`);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-bold font-mono text-slate-900 dark:text-white">{r.code}</td>
                      <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                        <span className="font-medium">{CURRENCY_VI_NAMES[r.code] || r.name}</span>
                        <span className="text-[11px] text-slate-400 ml-1.5 hidden sm:inline">· {r.name}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtVnd(r.buy)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmtVnd(r.transfer)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(r.sell)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. LIVE WEATHER (7-DAY FORECAST) & WORLD CLOCK / MEETING TIME PLANNER
 * ========================================================================== */

interface WorldCity {
  id: string;
  name: string;
  country: string;
  timezone: string;
  lat: number;
  lon: number;
}

const PRESET_WORLD_CITIES: WorldCity[] = [
  { id: 'hanoi', name: 'Hà Nội', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 21.0285, lon: 105.8542 },
  { id: 'hcm', name: 'TP. Hồ Chí Minh', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 10.8231, lon: 106.6297 },
  { id: 'danang', name: 'Đà Nẵng', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 16.0544, lon: 108.2022 },
  { id: 'haiphong', name: 'Hải Phòng', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 20.8449, lon: 106.6881 },
  { id: 'cantho', name: 'Cần Thơ', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 10.0452, lon: 105.7469 },
  { id: 'nhatrang', name: 'Nha Trang', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 12.2388, lon: 109.1967 },
  { id: 'dalat', name: 'Đà Lạt', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 11.9404, lon: 108.4583 },
  { id: 'hue', name: 'Huế', country: 'Việt Nam', timezone: 'Asia/Ho_Chi_Minh', lat: 16.4637, lon: 107.5909 },
  { id: 'tokyo', name: 'Tokyo', country: 'Nhật Bản', timezone: 'Asia/Tokyo', lat: 35.6762, lon: 139.6503 },
  { id: 'seoul', name: 'Seoul', country: 'Hàn Quốc', timezone: 'Asia/Seoul', lat: 37.5665, lon: 126.978 },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', timezone: 'Asia/Singapore', lat: 1.3521, lon: 103.8198 },
  { id: 'bangkok', name: 'Bangkok', country: 'Thái Lan', timezone: 'Asia/Bangkok', lat: 13.7563, lon: 100.5018 },
  { id: 'shanghai', name: 'Thượng Hải', country: 'Trung Quốc', timezone: 'Asia/Shanghai', lat: 31.2304, lon: 121.4737 },
  { id: 'sydney', name: 'Sydney', country: 'Úc', timezone: 'Australia/Sydney', lat: -33.8688, lon: 151.2093 },
  { id: 'dubai', name: 'Dubai', country: 'UAE', timezone: 'Asia/Dubai', lat: 25.2048, lon: 55.2708 },
  { id: 'london', name: 'London', country: 'Anh', timezone: 'Europe/London', lat: 51.5072, lon: -0.1276 },
  { id: 'paris', name: 'Paris', country: 'Pháp', timezone: 'Europe/Paris', lat: 48.8566, lon: 2.3522 },
  { id: 'frankfurt', name: 'Frankfurt', country: 'Đức', timezone: 'Europe/Berlin', lat: 50.1109, lon: 8.6821 },
  { id: 'newyork', name: 'New York', country: 'Hoa Kỳ', timezone: 'America/New_York', lat: 40.7128, lon: -74.006 },
  { id: 'sanfrancisco', name: 'San Francisco', country: 'Hoa Kỳ', timezone: 'America/Los_Angeles', lat: 37.7749, lon: -122.4194 },
  { id: 'toronto', name: 'Toronto', country: 'Canada', timezone: 'America/Toronto', lat: 43.6532, lon: -79.3832 },
];

const DEFAULT_CLOCK_IDS = ['hanoi', 'tokyo', 'seoul', 'singapore', 'london', 'paris', 'newyork', 'sydney'];
const CLOCK_STORAGE_KEY = 'vinaoffice_world_clock_cities_v1';

function describeWmoCode(code: number, isVi: boolean): { label: string; kind: 'sun' | 'partly' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm' } {
  if (code === 0) return { label: isVi ? 'Trời quang đãng' : 'Clear sky', kind: 'sun' };
  if (code === 1 || code === 2) return { label: isVi ? 'Ít mây, nắng nhẹ' : 'Partly cloudy', kind: 'partly' };
  if (code === 3) return { label: isVi ? 'Nhiều mây' : 'Overcast', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: isVi ? 'Có sương mù' : 'Foggy', kind: 'fog' };
  if (code >= 51 && code <= 57) return { label: isVi ? 'Mưa phùn nhẹ' : 'Drizzle', kind: 'drizzle' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: isVi ? 'Có mưa rào' : 'Rain showers', kind: 'rain' };
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return { label: isVi ? 'Có tuyết rơi' : 'Snow', kind: 'snow' };
  if (code >= 95) return { label: isVi ? 'Mưa dông, sấm sét' : 'Thunderstorm', kind: 'storm' };
  return { label: isVi ? 'Có mây' : 'Cloudy', kind: 'cloud' };
}

const WeatherIcon: React.FC<{ code: number; isDay?: boolean; className?: string }> = ({ code, isDay = true, className = 'w-5 h-5' }) => {
  const { kind } = describeWmoCode(code, true);
  if (kind === 'sun') return isDay ? <Sun className={`${className} text-amber-500`} /> : <Moon className={`${className} text-indigo-400`} />;
  if (kind === 'partly') return <CloudSun className={`${className} text-amber-500`} />;
  if (kind === 'fog') return <CloudFog className={`${className} text-slate-400`} />;
  if (kind === 'drizzle') return <CloudDrizzle className={`${className} text-sky-500`} />;
  if (kind === 'rain') return <CloudRain className={`${className} text-blue-600`} />;
  if (kind === 'snow') return <CloudSnow className={`${className} text-cyan-400`} />;
  if (kind === 'storm') return <CloudLightning className={`${className} text-violet-600`} />;
  return <Cloud className={`${className} text-slate-500`} />;
};

function getTimeInZone(date: Date, timeZone: string) {
  const timeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const dateFmt = new Intl.DateTimeFormat('vi-VN', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });
  const hourParts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    hour12: false,
  }).formatToParts(date);
  const hourNum = Number(hourParts.find((p) => p.type === 'hour')?.value || 0) % 24;

  // Compute offset difference vs Asia/Ho_Chi_Minh (UTC+7)
  const tzOffsetMin = (tz: string) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
    return Math.round((asUtc - date.getTime()) / 60000);
  };

  const diffHours = Math.round(((tzOffsetMin(timeZone) - tzOffsetMin('Asia/Ho_Chi_Minh')) / 60) * 2) / 2;
  const utcHours = Math.round((tzOffsetMin(timeZone) / 60) * 2) / 2;

  return {
    timeStr: timeFmt.format(date),
    dateStr: dateFmt.format(date),
    hourNum,
    isDaytime: hourNum >= 6 && hourNum < 18,
    isBusinessHours: hourNum >= 8 && hourNum < 18,
    diffHours,
    utcLabel: `UTC${utcHours >= 0 ? `+${utcHours}` : utcHours}`,
  };
}

interface WeatherApiData {
  timezone?: string;
  current?: {
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    precipitation: number;
    weather_code: number;
    wind_speed_10m: number;
    surface_pressure: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    uv_index_max: number[];
    sunrise: string[];
    sunset: string[];
  };
}

export const WeatherAndWorldClockPanel: React.FC<LivePanelProps> = ({ lang, onStatus }) => {
  const isVi = lang === 'vi';

  // --- World Clock State ---
  const [now, setNow] = useState(() => new Date());
  const [plannerMode, setPlannerMode] = useState(false);
  const [vnPlannerMinutes, setVnPlannerMinutes] = useState(9 * 60); // Default 09:00 VN time
  const [pinnedClockIds, setPinnedClockIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(CLOCK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_CLOCK_IDS;
  });
  const [addClockId, setAddClockId] = useState('');

  // --- Weather State ---
  const [selectedCity, setSelectedCity] = useState<WorldCity>(PRESET_WORLD_CITIES[0]); // Hà Nội
  const [weather, setWeather] = useState<WeatherApiData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [geoResults, setGeoResults] = useState<
    { id: string; name: string; region: string; lat: number; lon: number; timezone: string }[]
  >([]);
  const [searchingGeo, setSearchingGeo] = useState(false);

  // Live 1-second tick
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CLOCK_STORAGE_KEY, JSON.stringify(pinnedClockIds));
    } catch {
      // ignore
    }
  }, [pinnedClockIds]);

  const effectiveReferenceDate = useMemo(() => {
    if (!plannerMode) return now;
    // Construct today's date at vnPlannerMinutes in UTC+7
    const utcMidnightToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0);
    const vnOffsetMs = 7 * 60 * 60 * 1000;
    return new Date(utcMidnightToday - vnOffsetMs + vnPlannerMinutes * 60 * 1000);
  }, [now, plannerMode, vnPlannerMinutes]);

  const loadWeather = useCallback(async (city: WorldCity) => {
    setWeatherLoading(true);
    setWeatherError('');
    try {
      let weatherData: WeatherApiData | null = null;
      try {
        const res = await memberAuthFetch(`/api/utils/weather?lat=${city.lat}&lon=${city.lon}`);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const json = (await res.json()) as { ok: boolean; data?: WeatherApiData };
          if (json?.ok && json.data) weatherData = json.data;
        }
      } catch {
        // fallback direct Open-Meteo CORS
      }
      if (!weatherData) {
        const directUrl =
          `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
          '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure' +
          '&hourly=temperature_2m,weather_code,precipitation_probability' +
          '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max' +
          '&timezone=auto&forecast_days=7';
        const dRes = await fetch(directUrl);
        if (dRes.ok) {
          weatherData = (await dRes.json()) as WeatherApiData;
        }
      }
      if (!weatherData) {
        throw new Error('Không thể tải dữ liệu thời tiết.');
      }
      setWeather(weatherData);
    } catch (e) {
      setWeatherError(e instanceof Error ? e.message : 'Lỗi tải thời tiết.');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather(selectedCity);
  }, [selectedCity, loadWeather]);

  const handleSearchCity = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = cityQuery.trim();
    if (q.length < 2) return;
    setSearchingGeo(true);
    try {
      let found: { id: string; name: string; region: string; lat: number; lon: number; timezone: string }[] = [];
      let okLocal = false;
      try {
        const res = await memberAuthFetch(`/api/utils/geocode?q=${encodeURIComponent(q)}`);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const json = (await res.json()) as {
            ok: boolean;
            results?: { id: string; name: string; region: string; lat: number; lon: number; timezone: string }[];
          };
          found = json.results || [];
          okLocal = true;
        }
      } catch {
        // fallback below
      }
      if (!okLocal) {
        const dRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=vi&format=json`
        );
        if (dRes.ok) {
          const dJson = (await dRes.json()) as {
            results?: Array<{ id?: number; name?: string; admin1?: string; country?: string; latitude: number; longitude: number; timezone?: string }>;
          };
          found = (dJson.results || []).map((item, idx) => ({
            id: String(item.id || `${item.latitude}_${item.longitude}_${idx}`),
            name: item.name || q,
            region: [item.admin1, item.country].filter(Boolean).join(', '),
            lat: item.latitude,
            lon: item.longitude,
            timezone: item.timezone || 'Asia/Ho_Chi_Minh',
          }));
        }
      }
      setGeoResults(found);
      if (found.length === 0) {
        onStatus(isVi ? `Không tìm thấy thành phố "${q}".` : `No city found for "${q}".`);
      }
    } catch {
      onStatus(isVi ? 'Lỗi tìm kiếm địa điểm.' : 'City search failed.');
    } finally {
      setSearchingGeo(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      onStatus(isVi ? 'Trình duyệt không hỗ trợ định vị GPS.' : 'Geolocation not supported.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSelectedCity({
          id: 'gps_current',
          name: isVi ? 'Vị trí hiện tại của bạn' : 'Your Location',
          country: `${pos.coords.latitude.toFixed(2)}°N, ${pos.coords.longitude.toFixed(2)}°E`,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        onStatus(isVi ? 'Đã cập nhật thời tiết theo vị trí GPS hiện tại!' : 'Updated weather to your GPS location!');
      },
      () => {
        onStatus(isVi ? 'Chưa được cấp quyền vị trí — hãy chọn thành phố bên dưới.' : 'Location permission denied.');
      },
      { timeout: 6000 }
    );
  };

  const pinnedCities = useMemo(
    () => pinnedClockIds.map((id) => PRESET_WORLD_CITIES.find((c) => c.id === id)).filter(Boolean) as WorldCity[],
    [pinnedClockIds]
  );

  const availableToAdd = useMemo(
    () => PRESET_WORLD_CITIES.filter((c) => !pinnedClockIds.includes(c.id)),
    [pinnedClockIds]
  );

  // Extract next 12 hourly points starting from current local hour
  const next12Hours = useMemo(() => {
    if (!weather?.hourly?.time?.length) return [];
    const nowIsoPrefix = new Date().toISOString().slice(0, 13);
    let startIdx = weather.hourly.time.findIndex((t) => t.slice(0, 13) >= nowIsoPrefix);
    if (startIdx < 0) startIdx = 0;
    return weather.hourly.time.slice(startIdx, startIdx + 12).map((t, idx) => ({
      hourLabel: t.slice(11, 16),
      temp: weather.hourly!.temperature_2m[startIdx + idx],
      rainProb: weather.hourly!.precipitation_probability[startIdx + idx],
      code: weather.hourly!.weather_code[startIdx + idx],
    }));
  }, [weather]);

  const vnPlannerHourStr = `${String(Math.floor(vnPlannerMinutes / 60)).padStart(2, '0')}:${String(
    vnPlannerMinutes % 60
  ).padStart(2, '0')}`;

  return (
    <div className="space-y-3 sm:space-y-6">
      {/* SECTION 1: LIVE WORLD CLOCK & INTERNATIONAL MEETING PLANNER */}
      <div className="p-3 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-3 pb-2 sm:pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5 sm:gap-2">
              <Globe className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="truncate">{isVi ? 'Đồng hồ Thế giới & Quy đổi Giờ họp' : 'Live World Clock & Meeting Planner'}</span>
            </h2>
            <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isVi
                ? 'Theo dõi chính xác giờ từng múi giờ, nhận diện giờ hành chính đối tác và chọn khung giờ họp xuyên biên giới.'
                : 'Track live global timezones, business hours, and plan cross-border meetings effortlessly.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="inline-flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setPlannerMode(false)}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap ${
                  !plannerMode
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isVi ? 'Giờ hiện tại' : 'Live Now'}
              </button>
              <button
                type="button"
                onClick={() => setPlannerMode(true)}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap ${
                  plannerMode
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isVi ? 'Quy đổi Giờ họp' : 'Meeting Planner'}
              </button>
            </div>

            {availableToAdd.length > 0 && (
              <div className="flex items-center gap-1 sm:gap-1.5 flex-1 sm:flex-none min-w-0">
                <select
                  value={addClockId}
                  onChange={(e) => setAddClockId(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] sm:text-xs"
                >
                  <option value="">{isVi ? '+ Thêm thành phố...' : '+ Add city...'}</option>
                  {availableToAdd.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.country})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!addClockId}
                  onClick={() => {
                    if (!addClockId) return;
                    setPinnedClockIds((prev) => [...prev, addClockId]);
                    setAddClockId('');
                  }}
                  className="p-1 sm:p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white shrink-0"
                  title="Thêm múi giờ"
                >
                  <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Interactive Meeting Planner Slider */}
        {plannerMode && (
          <div className="p-2.5 sm:p-3.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <Clock className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Giờ Việt Nam (UTC+7): <span className="font-mono text-blue-700 dark:text-blue-300 text-sm">{vnPlannerHourStr}</span>
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={23 * 60 + 30}
              step={30}
              value={vnPlannerMinutes}
              onChange={(e) => setVnPlannerMinutes(Number(e.target.value))}
              className="flex-1 accent-blue-600"
            />
            <span className="text-[11px] text-slate-500 shrink-0">Kéo thanh để xem giờ tương ứng tại các nước</span>
          </div>
        )}

        {/* World Clocks Grid — 2 Columns on Mobile so 4+ Cities Fit Inside 1 Screen */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {pinnedCities.map((city) => {
            const info = getTimeInZone(effectiveReferenceDate, city.timezone);
            const diffText =
              info.diffHours === 0
                ? 'Cùng giờ VN'
                : info.diffHours > 0
                ? `+${info.diffHours}g so với VN`
                : `${info.diffHours}g so với VN`;
            return (
              <div
                key={city.id}
                onClick={() => setSelectedCity(city)}
                className={`group p-2.5 sm:p-3.5 rounded-xl border transition-colors cursor-pointer min-w-0 ${
                  selectedCity.id === city.id
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/25'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="text-[11.5px] sm:text-xs font-bold text-slate-900 dark:text-white truncate">{city.name}</div>
                    <div className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                      {city.country} · {info.utcLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {info.isDaytime ? (
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-indigo-400" />
                    )}
                    {pinnedCities.length > 2 && city.id !== 'hanoi' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedClockIds((prev) => prev.filter((x) => x !== city.id));
                        }}
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-500 transition-opacity"
                        title="Xóa khỏi bảng"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-1.5 sm:mt-2.5 text-lg sm:text-2xl font-extrabold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white">
                  {plannerMode ? info.timeStr.slice(0, 5) : info.timeStr}
                </div>

                <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-1 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">{info.dateStr}</span>
                  <span className={`shrink-0 ${info.isBusinessHours ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-400'}`}>
                    {info.isBusinessHours ? 'Hành chính' : 'Ngoài giờ'}
                  </span>
                </div>
                <div className="mt-0.5 text-[9.5px] sm:text-[10px] text-slate-400 truncate">{diffText}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: REALTIME WEATHER & 7-DAY FORECAST */}
      <div className="p-3 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 sm:space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-3 pb-2 sm:pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CloudSun className="w-4 h-4 text-sky-600" />
              <span>{isVi ? 'Thời tiết Trực tuyến & Dự báo 7 ngày' : 'Live Weather & 7-Day Forecast'}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isVi
                ? 'Chọn nhanh tỉnh thành Việt Nam, thành phố quốc tế, tìm địa điểm bất kỳ hoặc dùng vị trí GPS của bạn.'
                : 'Pick any Vietnam/global city, search worldwide, or use your current GPS coordinates.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleSearchCity} className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder={isVi ? 'Tìm thành phố (VD: Vinh, Sapa, Tokyo...)' : 'Search any city...'}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 w-56"
                />
              </div>
              <button
                type="submit"
                disabled={searchingGeo}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold whitespace-nowrap"
              >
                {searchingGeo ? '...' : isVi ? 'Tìm' : 'Search'}
              </button>
            </form>
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5 text-sky-600" />
              <span>{isVi ? 'Vị trí GPS' : 'Use GPS'}</span>
            </button>
          </div>
        </div>

        {/* Search Results Dropdown */}
        {geoResults.length > 0 && (
          <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
            <span className="text-[11px] text-slate-500 self-center px-1.5">Kết quả tìm kiếm:</span>
            {geoResults.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedCity({
                    id: g.id,
                    name: g.name,
                    country: g.region,
                    timezone: g.timezone,
                    lat: g.lat,
                    lon: g.lon,
                  });
                  setGeoResults([]);
                  setCityQuery('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-500 text-xs font-medium"
              >
                <MapPin className="w-3 h-3 text-sky-600" />
                <span>{g.name}</span>
                {g.region && <span className="text-[11px] text-slate-400">({g.region})</span>}
              </button>
            ))}
          </div>
        )}

        {/* Quick Vietnam & Global City Buttons */}
        <div className="flex flex-wrap gap-1.5">
          {PRESET_WORLD_CITIES.slice(0, 12).map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => setSelectedCity(city)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCity.id === city.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {city.name}
            </button>
          ))}
        </div>

        {weatherError && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {weatherError}
          </div>
        )}

        {weatherLoading && !weather ? (
          <div className="py-10 text-center text-xs text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-sky-600" />
            Đang cập nhật dữ liệu khí tượng tại {selectedCity.name}...
          </div>
        ) : weather?.current ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Current Conditions + Next 12 Hours */}
            <div className="lg:col-span-7 space-y-4">
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-sky-600" />
                    <span className="font-semibold text-slate-900 dark:text-white">{selectedCity.name}</span>
                    <span>·</span>
                    <span>{selectedCity.country}</span>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <WeatherIcon code={weather.current.weather_code} isDay={weather.current.is_day === 1} className="w-11 h-11" />
                    <div>
                      <div className="text-4xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                        {Math.round(weather.current.temperature_2m)}°C
                      </div>
                      <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {describeWmoCode(weather.current.weather_code, isVi).label} · Cảm giác như{' '}
                        <span className="font-mono tabular-nums font-semibold">
                          {Math.round(weather.current.apparent_temperature)}°C
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-sky-500 shrink-0" />
                    <div>
                      <div className="text-[11px] text-slate-500">Độ ẩm</div>
                      <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {weather.current.relative_humidity_2m}%
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Wind className="w-4 h-4 text-teal-500 shrink-0" />
                    <div>
                      <div className="text-[11px] text-slate-500">Tốc độ gió</div>
                      <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {Math.round(weather.current.wind_speed_10m)} km/h
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div>
                      <div className="text-[11px] text-slate-500">Áp suất</div>
                      <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {Math.round(weather.current.surface_pressure)} hPa
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                    <div>
                      <div className="text-[11px] text-slate-500">Chỉ số UV max</div>
                      <div className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {weather.daily?.uv_index_max?.[0]?.toFixed(1) ?? '—'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sunrise / Sunset bar */}
              {weather.daily?.sunrise?.[0] && weather.daily?.sunset?.[0] && (
                <div className="flex items-center justify-between px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Sunrise className="w-4 h-4 text-amber-500" />
                    Bình minh: <strong className="font-mono tabular-nums">{weather.daily.sunrise[0].slice(11, 16)}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Sunset className="w-4 h-4 text-orange-500" />
                    Hoàng hôn: <strong className="font-mono tabular-nums">{weather.daily.sunset[0].slice(11, 16)}</strong>
                  </span>
                </div>
              )}

              {/* Hourly Forecast (Next 12 Hours) */}
              {next12Hours.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Dự báo 12 giờ tới</div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {next12Hours.map((h) => (
                      <div
                        key={h.hourLabel}
                        className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 text-center space-y-1"
                      >
                        <div className="text-[11px] font-mono text-slate-500">{h.hourLabel}</div>
                        <div className="flex justify-center">
                          <WeatherIcon code={h.code} className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          {Math.round(h.temp)}°
                        </div>
                        <div className="text-[10px] font-mono text-sky-600 dark:text-sky-400">
                          {h.rainProb ?? 0}% mưa
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: 7-Day Forecast Table */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-white">
                Dự báo 7 ngày tới · {selectedCity.name}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(weather.daily?.time || []).map((dayStr, idx) => {
                  const dObj = new Date(`${dayStr}T12:00:00`);
                  const dayLabel =
                    idx === 0
                      ? 'Hôm nay'
                      : new Intl.DateTimeFormat('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }).format(dObj);
                  const minT = Math.round(weather.daily!.temperature_2m_min[idx]);
                  const maxT = Math.round(weather.daily!.temperature_2m_max[idx]);
                  const rain = weather.daily!.precipitation_probability_max[idx] ?? 0;
                  const code = weather.daily!.weather_code[idx];
                  return (
                    <div key={dayStr} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="w-24 font-semibold text-slate-800 dark:text-slate-200 shrink-0">{dayLabel}</div>
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <WeatherIcon code={code} className="w-4 h-4 shrink-0" />
                        <span className="text-[11px] text-slate-500 truncate">{describeWmoCode(code, isVi).label}</span>
                      </div>
                      <div className="w-12 text-right font-mono tabular-nums text-[11px] text-sky-600 dark:text-sky-400 shrink-0">
                        {rain}%
                      </div>
                      <div className="w-20 text-right font-mono tabular-nums shrink-0">
                        <span className="text-slate-400">{minT}°</span>
                        <span className="mx-1 text-slate-300">/</span>
                        <span className="font-bold text-slate-900 dark:text-white">{maxT}°</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
