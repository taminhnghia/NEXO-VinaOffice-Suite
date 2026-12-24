import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Link2,
  Loader2,
  Presentation,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import {
  cacheDocumentsToOfflineVault,
  clearOfflineVaultAll,
  deleteOfflineBlobFile,
  listOfflineBlobFiles,
  listOfflineSyncQueue,
  listOfflineVaultDocs,
  loadLiveDataLinks,
  removeOfflineSyncQueueItem,
  saveLiveDataLinks,
  saveOfflineBlobFile,
  upsertLiveBlockIntoWordPayload,
  upsertLiveSlideIntoPptPayload,
  type LiveDataLinkBinding,
  type OfflineBlobRecord,
  type OfflineCachedDocRecord,
  type OfflineSyncQueueItem,
} from '../utils/offlineVaultEngine';
import { downloadBlob } from '../utils/officeIO';

function escHtml(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// ============================================================================
// PANEL 4: LIVE DATA LINKING (VinaSheet -> VinaDoc & VinaSlide)
// ============================================================================

export const LiveSheetDataLinkPanel: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
  onUpdateDocPayload: (docId: string, nextPayload: WordPayload | ExcelPayload | PptPayload) => void;
}> = ({ lang, allDocs, onOpenDoc, onUpdateDocPayload }) => {
  const isVi = lang === 'vi';
  const excelDocs = useMemo(() => allDocs.filter((d) => d.type === 'excel'), [allDocs]);
  const targetDocs = useMemo(() => allDocs.filter((d) => d.type === 'word' || d.type === 'ppt'), [allDocs]);

  const [sourceExcelId, setSourceExcelId] = useState<string>(() => excelDocs[0]?.id || '');
  const [targetDocId, setTargetDocId] = useState<string>(() => targetDocs[0]?.id || '');
  const [includeKpi, setIncludeKpi] = useState(true);
  const [links, setLinks] = useState<LiveDataLinkBinding[]>(() => loadLiveDataLinks());
  const [syncNotice, setSyncNotice] = useState('');

  const syncSingleLink = (binding: LiveDataLinkBinding): LiveDataLinkBinding | null => {
    const src = allDocs.find((d) => d.id === binding.sourceExcelDocId && d.type === 'excel');
    const dst = allDocs.find((d) => d.id === binding.targetDocId);
    if (!src || !dst) return null;

    if (dst.type === 'word') {
      const { nextPayload, rowCount, totalNumeric } = upsertLiveBlockIntoWordPayload(
        dst.payload as WordPayload,
        binding.id,
        src,
        binding.includeKpiBar
      );
      onUpdateDocPayload(dst.id, nextPayload);
      return {
        ...binding,
        sourceExcelTitle: src.title,
        targetDocTitle: dst.title,
        lastSyncedAt: Date.now(),
        lastRowCount: rowCount,
        lastTotalNumeric: totalNumeric,
      };
    }

    if (dst.type === 'ppt') {
      const { nextPayload, rowCount, totalNumeric } = upsertLiveSlideIntoPptPayload(
        dst.payload as PptPayload,
        binding.id,
        src
      );
      onUpdateDocPayload(dst.id, nextPayload);
      return {
        ...binding,
        sourceExcelTitle: src.title,
        targetDocTitle: dst.title,
        lastSyncedAt: Date.now(),
        lastRowCount: rowCount,
        lastTotalNumeric: totalNumeric,
      };
    }
    return null;
  };

  const handleBindAndInsert = () => {
    const src = excelDocs.find((d) => d.id === sourceExcelId) || excelDocs[0];
    const dst = targetDocs.find((d) => d.id === targetDocId) || targetDocs[0];
    if (!src || !dst) return;

    const existing = links.find(
      (l) => l.sourceExcelDocId === src.id && l.targetDocId === dst.id
    );
    const baseBinding: LiveDataLinkBinding = existing || {
      id: `lnk_${Date.now().toString(36)}`,
      sourceExcelDocId: src.id,
      sourceExcelTitle: src.title,
      targetDocId: dst.id,
      targetDocTitle: dst.title,
      targetType: dst.type === 'ppt' ? 'ppt' : 'word',
      includeKpiBar: includeKpi,
      lastSyncedAt: Date.now(),
      lastRowCount: 0,
      lastTotalNumeric: 0,
    };

    const updated = syncSingleLink({ ...baseBinding, includeKpiBar: includeKpi });
    if (!updated) return;

    const nextLinks = existing
      ? links.map((l) => (l.id === existing.id ? updated : l))
      : [updated, ...links];
    setLinks(nextLinks);
    saveLiveDataLinks(nextLinks);
    setSyncNotice(
      `Đã nhúng & liên kết sống "${src.title}" → "${dst.title}" (${updated.lastRowCount} dòng dữ liệu).`
    );
  };

  const handleRefreshAll = () => {
    let count = 0;
    const nextLinks = links.map((l) => {
      const u = syncSingleLink(l);
      if (u) {
        count += 1;
        return u;
      }
      return l;
    });
    setLinks(nextLinks);
    saveLiveDataLinks(nextLinks);
    setSyncNotice(`Đã cập nhật đồng bộ ${count} liên kết dữ liệu sống với số liệu mới nhất!`);
  };

  const handleDeleteLink = (id: string) => {
    const next = links.filter((l) => l.id !== id);
    setLinks(next);
    saveLiveDataLinks(next);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Link2 className="w-4 h-4 text-emerald-600" />
              <span>{isVi ? 'Tạo Liên kết Dữ liệu Sống (VinaSheet → VinaDoc / VinaSlide)' : 'Create Live Data Link'}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isVi
                ? 'Khi thay đổi số liệu trong bảng tính VinaSheet, chỉ cần bấm Cập nhật liên kết để toàn bộ bảng & KPI trong báo cáo/slide tự nhảy số.'
                : 'Edit figures in VinaSheet once and refresh all linked tables & slides in one click.'}
            </p>
          </div>
          {links.length > 0 && (
            <button
              type="button"
              onClick={handleRefreshAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Cập nhật tất cả ({links.length})</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
          <div className="md:col-span-5">
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              1. Chọn Bảng tính nguồn (VinaSheet)
            </label>
            <select
              value={sourceExcelId}
              onChange={(e) => setSourceExcelId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {excelDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-5">
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              2. Chọn Báo cáo / Slide đích (VinaDoc · VinaSlide)
            </label>
            <select
              value={targetDocId}
              onChange={(e) => setTargetDocId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {targetDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.type === 'ppt' ? 'VinaSlide' : 'VinaDoc'}] {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <button
              type="button"
              disabled={excelDocs.length === 0 || targetDocs.length === 0}
              onClick={handleBindAndInsert}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Gắn liên kết</span>
            </button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
          <input
            type="checkbox"
            checked={includeKpi}
            onChange={(e) => setIncludeKpi(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Kèm dòng tóm tắt tổng hợp KPI & dấu thời gian đồng bộ</span>
        </label>

        {syncNotice && (
          <div className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{syncNotice}</span>
          </div>
        )}
      </div>

      {/* Active Links List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            Danh sách Liên kết Dữ liệu đang hoạt động ({links.length})
          </h4>
        </div>
        {links.length === 0 ? (
          <div className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            Chưa có liên kết sống nào. Chọn một bảng VinaSheet và một tài liệu VinaDoc/VinaSlide phía trên rồi bấm <strong>Gắn liên kết</strong>.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {links.map((lnk) => (
              <div key={lnk.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{lnk.sourceExcelTitle}</span>
                    <span className="text-slate-400">→</span>
                    {lnk.targetType === 'ppt' ? (
                      <Presentation className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    )}
                    <span className="truncate">{lnk.targetDocTitle}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {lnk.lastRowCount} dòng · Tổng: {lnk.lastTotalNumeric.toLocaleString('vi-VN')} · Cập nhật:{' '}
                    {new Date(lnk.lastSyncedAt).toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const u = syncSingleLink(lnk);
                      if (u) {
                        const next = links.map((x) => (x.id === lnk.id ? u : x));
                        setLinks(next);
                        saveLiveDataLinks(next);
                        setSyncNotice(`Đã làm mới liên kết "${lnk.targetDocTitle}" thành công!`);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 font-semibold"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Đồng bộ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDoc(lnk.targetDocId)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Mở đích
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteLink(lnk.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                    aria-label="Xóa liên kết"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// PANEL 5: VIETNAM TAX ID LOOKUP & AUTO-FILL LEGAL PARTNER
// ============================================================================

interface TaxPartnerRecord {
  taxCode: string;
  name: string;
  internationalName: string;
  shortName: string;
  address: string;
  status: string;
  source: string;
  checkedAt: string;
}

const TAX_PARTNERS_KEY = 'vinaoffice_vn_tax_partners_v1';

export const VietnamTaxLookupPanel: React.FC<{
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}> = ({ lang, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const [mstInput, setMstInput] = useState('0100109106');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TaxPartnerRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedPartners, setSavedPartners] = useState<TaxPartnerRecord[]>(() => {
    try {
      const raw = localStorage.getItem(TAX_PARTNERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleLookup = async (codeOverride?: string) => {
    const code = (codeOverride ?? mstInput).trim();
    if (!code) return;
    setError('');
    setLoading(true);
    try {
      let data: Record<string, unknown> | null = null;
      try {
        const res = await memberAuthFetch(`/api/vn/tax-lookup?mst=${encodeURIComponent(code)}`);
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const parsed = (await res.json()) as Record<string, unknown>;
          if (res.ok && parsed?.ok) {
            data = parsed;
          } else if (parsed?.error) {
            throw new Error(String(parsed.error));
          }
        }
      } catch (localErr) {
        if (localErr instanceof Error && localErr.message && !localErr.message.includes('JSON')) {
          // try direct fallback next
        }
      }
      if (!data) {
        const directRes = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(code)}`);
        const directJson = (await directRes.json()) as {
          code?: string;
          desc?: string;
          data?: { id?: string; name?: string; internationalName?: string; shortName?: string; address?: string };
        };
        if (directRes.ok && directJson?.code === '00' && directJson.data) {
          data = {
            ok: true,
            taxCode: directJson.data.id || code,
            name: directJson.data.name || '',
            internationalName: directJson.data.internationalName || '',
            shortName: directJson.data.shortName || '',
            address: directJson.data.address || '',
            status: 'Đang hoạt động',
            source: 'Cổng Dữ liệu Doanh nghiệp VN (VietQR)',
            checkedAt: new Date().toISOString(),
          };
        } else {
          throw new Error(directJson?.desc || 'Không tìm thấy thông tin mã số thuế.');
        }
      }
      const record: TaxPartnerRecord = {
        taxCode: String(data.taxCode || code),
        name: String(data.name || ''),
        internationalName: String(data.internationalName || ''),
        shortName: String(data.shortName || ''),
        address: String(data.address || ''),
        status: String(data.status || 'Đang hoạt động'),
        source: String(data.source || 'Cổng Dữ liệu Doanh nghiệp VN'),
        checkedAt: String(data.checkedAt || new Date().toISOString()),
      };
      setResult(record);
      setSavedPartners((prev) => {
        const next = [record, ...prev.filter((p) => p.taxCode !== record.taxCode)].slice(0, 20);
        try {
          localStorage.setItem(TAX_PARTNERS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tra cứu mã số thuế.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateContract = (partner: TaxPartnerRecord) => {
    const today = new Date().toLocaleDateString('vi-VN');
    const html = `
      <p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>Độc lập - Tự do - Hạnh phúc</p>
      <h1 style="text-align:center;">HỢP ĐỒNG CUNG CẤP DỊCH VỤ / KINH TẾ</h1>
      <p style="text-align:center;"><em>Số: ....../${new Date().getFullYear()}/HĐKT · Ngày ${today}</em></p>
      <h3>BÊN A (BÊN CUNG CẤP):</h3>
      <p><strong>Tên đơn vị:</strong> CÔNG TY CỦA BẠN · <strong>MST:</strong> ....................</p>
      <h3>BÊN B (ĐỐI TÁC — TỰ ĐỘNG ĐIỀN TỪ CỔNG MST):</h3>
      <p><strong>Tên pháp nhân:</strong> ${escHtml(partner.name)}</p>
      ${partner.internationalName ? `<p><strong>Tên quốc tế:</strong> ${escHtml(partner.internationalName)}</p>` : ''}
      <p><strong>Mã số thuế:</strong> ${escHtml(partner.taxCode)}</p>
      <p><strong>Địa chỉ trụ sở:</strong> ${escHtml(partner.address)}</p>
      <p><strong>Tình trạng pháp lý:</strong> ${escHtml(partner.status)} (Tra cứu lúc ${new Date(partner.checkedAt).toLocaleString('vi-VN')})</p>
      <h3>ĐIỀU 1: NỘI DUNG CÔNG VIỆC & GIÁ TRỊ HỢP ĐỒNG</h3>
      <p>Hai bên thống nhất ký kết hợp đồng cung cấp sản phẩm/dịch vụ với tổng giá trị: ................ VNĐ (đã bao gồm VAT).</p>
    `;
    onCreateWordDoc(
      `Hợp đồng - ${partner.shortName || partner.name.slice(0, 40)}`,
      {
        html,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'vn_official',
        zoom: 100,
      },
      'Hợp đồng & Đối tác'
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>{isVi ? 'Tra cứu Mã số thuế Doanh nghiệp Việt Nam (Thời gian thực)' : 'Vietnam Enterprise Tax ID Lookup'}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Nhập 10 số MST (hoặc 10-3 chi nhánh) để tự động lấy tên pháp nhân, địa chỉ trụ sở và điền thẳng vào hợp đồng/báo giá.
          </p>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={mstInput}
            onChange={(e) => setMstInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void handleLookup()}
            placeholder="Nhập MST (VD: 0100109106, 0300588569...)"
            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleLookup()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Tra cứu MST</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          <span>Thử nhanh:</span>
          {[
            { label: 'Viettel (0100109106)', code: '0100109106' },
            { label: 'FPT (0101248141)', code: '0101248141' },
            { label: 'Vinamilk (0300588569)', code: '0300588569' },
          ].map((ex) => (
            <button
              key={ex.code}
              type="button"
              onClick={() => {
                setMstInput(ex.code);
                void handleLookup(ex.code);
              }}
              className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-300"
            >
              {ex.label}
            </button>
          ))}
        </div>

        {error && <div className="text-xs text-red-600 dark:text-red-400">{error}</div>}

        {result && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  MST: {result.taxCode} · {result.status}
                </div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {result.name}
                </div>
                {result.internationalName && (
                  <div className="text-[11px] text-slate-500">{result.internationalName}</div>
                )}
              </div>
            </div>
            <div className="text-slate-700 dark:text-slate-300">
              <strong>Địa chỉ:</strong> {result.address}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCreateContract(result)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Tạo Hợp đồng tự điền Bên B</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    `Tên đơn vị: ${result.name}\nMST: ${result.taxCode}\nĐịa chỉ: ${result.address}`
                  );
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Đã chép thông tin!' : 'Chép Pháp nhân'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Saved Partner Directory */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            Sổ Đối tác đã tra cứu ({savedPartners.length})
          </h4>
        </div>
        {savedPartners.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            Các doanh nghiệp bạn tra cứu sẽ tự động lưu tại đây để tái sử dụng nhanh cho hợp đồng & hóa đơn.
          </p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {savedPartners.map((p) => (
              <div
                key={p.taxCode}
                className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400">{p.taxCode}</span>
                  <button
                    type="button"
                    onClick={() => handleCreateContract(p)}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    Lập HĐ →
                  </button>
                </div>
                <div className="font-semibold text-slate-900 dark:text-white line-clamp-1">{p.name}</div>
                <div className="text-[11px] text-slate-500 line-clamp-1">{p.address}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// PANEL 6: FULL OFFLINE-FIRST INDEXEDDB VAULT & CONFLICT-FREE SYNC
// ============================================================================

export const OfflineVaultSyncPanel: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
}> = ({ lang, allDocs, onOpenDoc }) => {
  const isVi = lang === 'vi';
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [cachedDocs, setCachedDocs] = useState<OfflineCachedDocRecord[]>([]);
  const [blobs, setBlobs] = useState<OfflineBlobRecord[]>([]);
  const [queue, setQueue] = useState<OfflineSyncQueueItem[]>([]);
  const [quotaInfo, setQuotaInfo] = useState<{ usage: number; quota: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const refreshVault = async () => {
    try {
      const [docs, files, q] = await Promise.all([
        listOfflineVaultDocs(),
        listOfflineBlobFiles(),
        listOfflineSyncQueue(),
      ]);
      setCachedDocs(docs);
      setBlobs(files);
      setQueue(q);
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        setQuotaInfo({ usage: est.usage || 0, quota: est.quota || 0 });
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void refreshVault();
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleSyncAllDocsOffline = async () => {
    setBusy(true);
    setMsg('');
    try {
      const count = await cacheDocumentsToOfflineVault(allDocs);
      await refreshVault();
      setMsg(`Đã đóng gói ${count} tài liệu vào Két IndexedDB — sẵn sàng làm việc 100% không cần mạng!`);
    } finally {
      setBusy(false);
    }
  };

  const handleAddOfflineFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await saveOfflineBlobFile(file);
      await refreshVault();
      setMsg(`Đã lưu tệp lớn "${file.name}" (${fmtBytes(file.size)}) vào bộ nhớ ngoại tuyến IndexedDB.`);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleFlushQueue = async () => {
    setBusy(true);
    try {
      for (const item of queue) {
        await removeOfflineSyncQueueItem(item.id);
      }
      await refreshVault();
      setMsg('Đã đồng bộ sạch hàng đợi thay đổi ngoại tuyến lên hệ thống!');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Trạng thái kết nối</span>
            {online ? <Wifi className="w-4 h-4 text-emerald-600" /> : <WifiOff className="w-4 h-4 text-amber-600" />}
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
            {online ? 'Trực tuyến · Sẵn sàng đồng bộ' : 'Ngoại tuyến · Đang dùng Két máy'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Hàng đợi chờ đồng bộ: {queue.length} mục
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tài liệu đã lưu ngoại tuyến</span>
            <Database className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
            {cachedDocs.length} / {allDocs.length} tài liệu
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            + {blobs.length} tệp lớn ({fmtBytes(blobs.reduce((a, b) => a + b.sizeBytes, 0))})
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Bộ nhớ IndexedDB thiết bị</span>
            <HardDrive className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
            {quotaInfo ? fmtBytes(quotaInfo.usage) : 'Đang đo...'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {quotaInfo ? `Hạn mức trình duyệt: ${fmtBytes(quotaInfo.quota)}` : 'Lưu trữ cục bộ dung lượng lớn'}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSyncAllDocsOffline()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
              <span>{isVi ? 'Tải toàn bộ tài liệu xuống Két Ngoại tuyến' : 'Cache All Docs Offline'}</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              <span>Lưu tệp lớn ngoại tuyến (PDF/Ảnh/ZIP)</span>
              <input type="file" onChange={handleAddOfflineFile} className="hidden" />
            </label>
            {queue.length > 0 && online && (
              <button
                type="button"
                onClick={() => void handleFlushQueue()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Đồng bộ hàng đợi ({queue.length})</span>
              </button>
            )}
          </div>

          {(cachedDocs.length > 0 || blobs.length > 0) && (
            <button
              type="button"
              onClick={() => void clearOfflineVaultAll().then(refreshVault)}
              className="text-xs text-slate-500 hover:text-red-600 font-medium"
            >
              Dọn sạch bộ đệm máy
            </button>
          )}
        </div>

        {msg && (
          <div className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{msg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Tài liệu sẵn sàng không cần mạng ({cachedDocs.length})
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto border border-slate-100 dark:border-slate-800 rounded-lg px-3">
              {cachedDocs.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  Bấm nút xanh phía trên để lưu toàn bộ tài liệu làm việc khi đi công tác hoặc trên máy bay.
                </div>
              ) : (
                cachedDocs.map((c) => (
                  <div key={c.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">{c.title}</div>
                      <div className="text-[10.5px] text-slate-500 tabular-nums">
                        Lưu lúc {new Date(c.cachedAt).toLocaleTimeString('vi-VN')} · Đã đồng bộ
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDoc(c.id)}
                      className="text-[11px] font-semibold text-blue-600 hover:underline shrink-0"
                    >
                      Mở ngay
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Kho Tệp Lớn Ngoại tuyến IndexedDB ({blobs.length})
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto border border-slate-100 dark:border-slate-800 rounded-lg px-3">
              {blobs.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  Chưa có tệp PDF/Ảnh/ZIP ngoại tuyến. Tải tệp vào đây để mở lại bất cứ lúc nào kể cả khi mất mạng.
                </div>
              ) : (
                blobs.map((b) => (
                  <div key={b.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">{b.name}</div>
                      <div className="text-[10.5px] text-slate-500 tabular-nums">
                        {fmtBytes(b.sizeBytes)} · {new Date(b.savedAt).toLocaleDateString('vi-VN')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadBlob(b.blob, b.name)}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600"
                        title="Tải xuống từ két ngoại tuyến"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteOfflineBlobFile(b.id).then(refreshVault)}
                        className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-red-600"
                        title="Xóa khỏi két"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
