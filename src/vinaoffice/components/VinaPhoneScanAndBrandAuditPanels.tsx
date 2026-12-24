import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  FileText,
  Loader2,
  Palette,
  Presentation,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import { loadCompanyProfile } from '../utils/automationEngine';

/* ============================================================================
 * FEATURE 5: QUÉT TÀI LIỆU TỨC THÌ TỪ ĐIỆN THOẠI LÊN MÁY TÍNH QUA QR
 * ========================================================================== */

type PhoneScanType = 'invoice' | 'id_card' | 'whiteboard' | 'business_card';

interface ExtractedScanResult {
  id: string;
  scannedAt: number;
  scanType: PhoneScanType;
  title: string;
  summary: string;
  fields: { label: string; value: string }[];
  fullText: string;
  previewDataUrl?: string;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fileToCompressedJpeg(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1440;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: String(reader.result || ''), mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.84), mimeType: 'image/jpeg' });
      };
      img.onerror = () => reject(new Error('Không đọc được ảnh tải lên.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Không thể mở tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

export interface VinaPhoneScanPanelProps {
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
}

export const VinaPhoneScanPanel: React.FC<VinaPhoneScanPanelProps> = ({
  lang,
  onCreateWordDoc,
  onCreateExcelDoc,
}) => {
  const isVi = lang === 'vi';
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [sessionPin, setSessionPin] = useState<string>(() =>
    String(Math.floor(100000 + Math.random() * 900000))
  );
  const [scanType, setScanType] = useState<PhoneScanType>('invoice');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');
  const [results, setResults] = useState<ExtractedScanResult[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeResult = useMemo(
    () => results.find((r) => r.id === selectedId) || results[0] || null,
    [results, selectedId]
  );

  const pairingUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.vinaoffice.asia';
    return `${origin}/?view=app&vinanext=phonescan&pin=${sessionPin}&mode=${scanType}`;
  }, [sessionPin, scanType]);

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(pairingUrl, {
      width: 210,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
    })
      .then((u) => {
        if (mounted) setQrDataUrl(u);
      })
      .catch(() => {
        if (mounted) setQrDataUrl('');
      });
    return () => {
      mounted = false;
    };
  }, [pairingUrl]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setErrorMsg('');
    setTimeout(() => setNotice(''), 3500);
  };

  const handleFileCapture = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const { dataUrl, mimeType } = await fileToCompressedJpeg(file);
      const resp = await memberAuthFetch('/api/ai/phone-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          scanType,
          lang,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(
          data.error ||
            (isVi
              ? 'Không thể bóc tách ảnh bằng AI lúc này. Kiểm tra kết nối máy chủ.'
              : 'Could not extract image fields right now.')
        );
        return;
      }

      const item: ExtractedScanResult = {
        id: `scan_${Date.now().toString(36)}`,
        scannedAt: Date.now(),
        scanType,
        title: String(data.title || file.name),
        summary: String(data.summary || ''),
        fields: Array.isArray(data.fields) ? data.fields : [],
        fullText: String(data.fullText || ''),
        previewDataUrl: dataUrl,
      };
      setResults((prev) => [item, ...prev]);
      setSelectedId(item.id);
      showToast(isVi ? 'Đã bóc tách dữ liệu từ ảnh chụp thành công!' : 'Image extracted cleanly!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi xử lý ảnh chụp.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendToVinaDoc = (res: ExtractedScanResult) => {
    const tableRows = res.fields
      .map(
        (f) =>
          `<tr><td style="border:1px solid #cbd5e1;padding:6px 10px;font-weight:600;width:36%;background:#f8fafc;">${escapeHtml(
            f.label
          )}</td><td style="border:1px solid #cbd5e1;padding:6px 10px;">${escapeHtml(f.value)}</td></tr>`
      )
      .join('');

    onCreateWordDoc(
      `Quét ĐT · ${res.title}`,
      {
        html: `
          <h2 style="color:#064e3b;margin-bottom:6px;">${escapeHtml(res.title)}</h2>
          <p style="color:#475569;font-size:11pt;">Nguồn: Quét tức thì từ Điện thoại (Mã phiên ${sessionPin}) · ${new Date(
          res.scannedAt
        ).toLocaleString('vi-VN')}</p>
          ${res.summary ? `<p><em>${escapeHtml(res.summary)}</em></p>` : ''}
          ${
            tableRows
              ? `<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:11.5pt;"><tbody>${tableRows}</tbody></table>`
              : ''
          }
          <h3>Nội dung văn bản bóc tách</h3>
          <p style="white-space:pre-line;">${escapeHtml(res.fullText || '')}</p>`,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'vn_official',
        zoom: 100,
      },
      'Quét từ Điện thoại'
    );
    showToast(isVi ? 'Đã bắn dữ liệu vừa quét sang VinaDoc!' : 'Pushed extracted data into VinaDoc!');
  };

  const handleSendToVinaSheet = (res: ExtractedScanResult) => {
    const cells: Record<string, string> = {
      A1: `DỮ LIỆU QUÉT TỪ ĐIỆN THOẠI — ${res.title.toUpperCase()}`,
      A3: 'Trường thông tin',
      B3: 'Giá trị bóc tách',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {
      A1: { bold: true, fontSize: 13, color: '#064e3b' },
      A3: { bold: true, bg: '#ecfdf5', color: '#065f46', border: 'all' },
      B3: { bold: true, bg: '#ecfdf5', color: '#065f46', border: 'all' },
    };

    res.fields.forEach((f, idx) => {
      const row = 4 + idx;
      cells[`A${row}`] = f.label;
      cells[`B${row}`] = f.value;
      styles[`A${row}`] = { bold: true, border: 'all' };
      styles[`B${row}`] = { border: 'all' };
    });

    onCreateExcelDoc(
      `Bảng dữ liệu quét · ${res.title}`,
      {
        activeSheetId: 'phone_scan_sheet',
        sheets: [
          {
            id: 'phone_scan_sheet',
            name: 'Dữ liệu Quét ĐT',
            cells,
            styles,
            colWidths: { A: 200, B: 320 },
          },
        ],
      },
      'Quét từ Điện thoại'
    );
    showToast(isVi ? 'Đã bắn bảng dữ liệu vừa quét sang VinaSheet!' : 'Pushed extracted fields into VinaSheet!');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {isVi ? 'Quét Tài liệu Tức thì từ Điện thoại lên Máy tính' : 'Mobile-to-Desktop QR Document Capture'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {isVi
            ? 'Quét mã QR bằng điện thoại để chụp hóa đơn VAT, CCCD/GPKD, danh thiếp hoặc bảng viết tay — bóc tách cấu trúc và bắn thẳng vào VinaDoc / VinaSheet.'
            : 'Scan the QR code on your phone or capture directly with camera to extract invoices, IDs, or whiteboards straight into VinaDoc & VinaSheet.'}
        </p>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Document Type Selector */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'invoice', label: isVi ? 'Hóa đơn VAT / Biên lai' : 'VAT Invoice / Receipt' },
            { id: 'id_card', label: isVi ? 'CCCD / Giấy phép KD' : 'ID Card / Business License' },
            { id: 'whiteboard', label: isVi ? 'Bảng viết tay / Ghi chú họp' : 'Whiteboard / Meeting Notes' },
            { id: 'business_card', label: isVi ? 'Danh thiếp Đối tác' : 'Business Card' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setScanType(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              scanType === t.id
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: QR Pairing + Direct Camera Capture */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col items-center text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-400">
              <Smartphone className="w-4 h-4" />
              <span>{isVi ? 'Ghép nối Camera Điện thoại qua QR' : 'Pair Phone Camera via QR'}</span>
            </div>
            <div className="w-44 h-44 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-2.5 flex items-center justify-center">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Phone Pairing QR" className="w-full h-full object-contain" />
              ) : (
                <QrCode className="w-16 h-16 text-slate-400" />
              )}
            </div>
            <div className="text-xs text-slate-500">
              Mã phiên ghép nối: <strong className="font-mono text-slate-900 dark:text-white tracking-wider">{sessionPin}</strong>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(pairingUrl);
                  showToast(isVi ? 'Đã sao chép liên kết mở camera điện thoại.' : 'Copied phone capture link.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Sao chép link</span>
              </button>
              <button
                type="button"
                onClick={() => setSessionPin(String(Math.floor(100000 + Math.random() * 900000)))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Đổi mã PIN</span>
              </button>
            </div>
          </div>

          {/* Direct Camera / File Capture Box */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              {isVi ? 'Chụp ngay bằng Camera hoặc tải ảnh tài liệu' : 'Capture Camera or Upload Photo'}
            </div>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                void handleFileCapture(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFileCapture(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => cameraInputRef.current?.click()}
                className="h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                <span>{isVi ? 'Mở Camera chụp' : 'Open Camera'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => uploadInputRef.current?.click()}
                className="h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>{isVi ? 'Tải ảnh từ máy' : 'Upload Photo'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Extracted Structured Data Preview & 1-Click Push */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between min-h-[360px]">
          {activeResult ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{activeResult.title}</h3>
                  {activeResult.summary && (
                    <p className="text-xs text-slate-500 mt-0.5">{activeResult.summary}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendToVinaDoc(activeResult)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Bắn vào VinaDoc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendToVinaSheet(activeResult)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Bắn vào VinaSheet</span>
                  </button>
                </div>
              </div>

              {activeResult.fields.length > 0 && (
                <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse text-xs">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeResult.fields.map((f, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 w-2/5">
                            {f.label}
                          </td>
                          <td className="py-2.5 px-3 text-slate-900 dark:text-white">{f.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeResult.fullText && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-500">Văn bản sạch đã bóc tách:</div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line max-h-48 overflow-y-auto leading-relaxed">
                    {activeResult.fullText}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <ScanLine className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Sẵn sàng tiếp nhận ảnh quét từ điện thoại' : 'Ready to receive scanned document'}
              </div>
              <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                {isVi
                  ? 'Chọn loại giấy tờ bên trên rồi bấm "Mở Camera chụp" hoặc tải ảnh hóa đơn/CCCD/bảng họp. AI sẽ bóc tách sạch từng trường để chèn ngay vào VinaDoc hoặc VinaSheet.'
                  : 'Select document type and capture or upload a photo to extract clean fields into VinaDoc or VinaSheet.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * FEATURE 6: KIỂM ĐỊNH NHẬN DIỆN THƯƠNG HIỆU TỰ ĐỘNG & SỬA ĐỒNG LOẠT 1 CHẠM
 * ========================================================================== */

interface BrandRuleConfig {
  companyName: string;
  approvedWordFont: string;
  primaryHex: string;
  requiredFooter: string;
  forbiddenTerm: string;
  replacementTerm: string;
}

interface BrandIssueItem {
  id: string;
  docId: string;
  docTitle: string;
  docType: 'word' | 'ppt';
  category: 'font' | 'color' | 'footer' | 'terminology';
  description: string;
  beforeText: string;
  afterText: string;
}

const BRAND_RULES_KEY = 'vinaoffice_brand_rules_v1';

export interface VinaBrandAuditPanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
  onUpdateDocPayload: (docId: string, nextPayload: WordPayload | ExcelPayload | PptPayload) => void;
}

export const VinaBrandAuditPanel: React.FC<VinaBrandAuditPanelProps> = ({
  lang,
  allDocs,
  onOpenDoc,
  onUpdateDocPayload,
}) => {
  const isVi = lang === 'vi';
  const company = useMemo(() => loadCompanyProfile(), []);

  const [rules, setRules] = useState<BrandRuleConfig>(() => {
    try {
      const raw = localStorage.getItem(BRAND_RULES_KEY);
      if (raw) return JSON.parse(raw) as BrandRuleConfig;
    } catch {
      // ignore
    }
    return {
      companyName: company.companyName || 'Công ty TNHH VinaOffice Việt Nam',
      approvedWordFont: 'Times New Roman',
      primaryHex: '#065f46',
      requiredFooter: `${company.companyName || 'VinaOffice'} · Tài liệu chính thức`,
      forbiddenTerm: 'Cty TNHH',
      replacementTerm: 'Công ty TNHH',
    };
  });

  const [toast, setToast] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(BRAND_RULES_KEY, JSON.stringify(rules));
    } catch {
      // ignore
    }
  }, [rules]);

  const auditableDocs = useMemo(
    () => allDocs.filter((d) => d.type === 'word' || d.type === 'ppt'),
    [allDocs]
  );

  const detectedIssues = useMemo<BrandIssueItem[]>(() => {
    const issues: BrandIssueItem[] = [];
    for (const doc of auditableDocs) {
      if (doc.type === 'word') {
        const wp = doc.payload as WordPayload;
        if ((wp.fontFamily || '').trim() !== rules.approvedWordFont) {
          issues.push({
            id: `${doc.id}_font`,
            docId: doc.id,
            docTitle: doc.title,
            docType: 'word',
            category: 'font',
            description: isVi ? 'Phông chữ mặc định chưa đúng quy chuẩn công ty' : 'Non-standard document font',
            beforeText: wp.fontFamily || 'Mặc định',
            afterText: rules.approvedWordFont,
          });
        }
        if ((wp.footerText || '').trim() !== rules.requiredFooter.trim()) {
          issues.push({
            id: `${doc.id}_footer`,
            docId: doc.id,
            docTitle: doc.title,
            docType: 'word',
            category: 'footer',
            description: isVi ? 'Thiếu hoặc lệch chân trang pháp lý thương hiệu' : 'Missing or mismatched footer',
            beforeText: wp.footerText || '(Trống)',
            afterText: rules.requiredFooter,
          });
        }
        if (rules.forbiddenTerm.trim() && (wp.html || '').includes(rules.forbiddenTerm.trim())) {
          issues.push({
            id: `${doc.id}_term`,
            docId: doc.id,
            docTitle: doc.title,
            docType: 'word',
            category: 'terminology',
            description: isVi ? 'Phát hiện cách viết tắt/tên cũ không chuẩn thương hiệu' : 'Deprecated brand phrasing',
            beforeText: rules.forbiddenTerm,
            afterText: rules.replacementTerm,
          });
        }
      } else if (doc.type === 'ppt') {
        const pp = doc.payload as PptPayload;
        if ((pp.master?.brandName || '').trim() !== rules.companyName.trim()) {
          issues.push({
            id: `${doc.id}_ppt_brand`,
            docId: doc.id,
            docTitle: doc.title,
            docType: 'ppt',
            category: 'terminology',
            description: isVi ? 'Slide Master chưa đồng bộ Tên thương hiệu chuẩn' : 'Slide Master brand mismatch',
            beforeText: pp.master?.brandName || '(Chưa thiết lập)',
            afterText: rules.companyName,
          });
        }
        if ((pp.master?.accentColor || '').toLowerCase() !== rules.primaryHex.toLowerCase()) {
          issues.push({
            id: `${doc.id}_ppt_color`,
            docId: doc.id,
            docTitle: doc.title,
            docType: 'ppt',
            category: 'color',
            description: isVi ? 'Màu nhấn Slide lệch mã màu thương hiệu' : 'Slide accent color mismatch',
            beforeText: pp.master?.accentColor || '(Mặc định)',
            afterText: rules.primaryHex,
          });
        }
        if ((pp.master?.footerText || '').trim() !== rules.requiredFooter.trim()) {
          issues.push({
            id: `${doc.id}_ppt_footer`,
            docId: doc.id,
            docTitle: doc.title,
            docType: 'ppt',
            category: 'footer',
            description: isVi ? 'Thiếu chân trang bản quyền trên Slide Master' : 'Missing Slide Master footer',
            beforeText: pp.master?.footerText || '(Trống)',
            afterText: rules.requiredFooter,
          });
        }
      }
    }
    return issues;
  }, [auditableDocs, rules, isVi]);

  const applyFixToDoc = (doc: OfficeDocument) => {
    if (doc.type === 'word') {
      const wp = doc.payload as WordPayload;
      let nextHtml = wp.html || '';
      if (rules.forbiddenTerm.trim()) {
        nextHtml = nextHtml.split(rules.forbiddenTerm.trim()).join(rules.replacementTerm.trim());
      }
      onUpdateDocPayload(doc.id, {
        ...wp,
        fontFamily: rules.approvedWordFont,
        footerText: rules.requiredFooter,
        html: nextHtml,
      });
    } else if (doc.type === 'ppt') {
      const pp = doc.payload as PptPayload;
      onUpdateDocPayload(doc.id, {
        ...pp,
        master: {
          ...(pp.master || {}),
          brandName: rules.companyName,
          accentColor: rules.primaryHex,
          footerText: rules.requiredFooter,
          showSlideNumbers: true,
        },
      });
    }
  };

  const handleFixAll = () => {
    const affectedDocIds = Array.from(new Set(detectedIssues.map((i) => i.docId)));
    if (affectedDocIds.length === 0) return;
    affectedDocIds.forEach((id) => {
      const doc = auditableDocs.find((d) => d.id === id);
      if (doc) applyFixToDoc(doc);
    });
    setToast(
      isVi
        ? `Đã đồng bộ chuẩn thương hiệu thành công cho ${affectedDocIds.length} tài liệu VinaDoc & VinaSlide!`
        : `Standardized brand compliance across ${affectedDocIds.length} documents!`
    );
    setTimeout(() => setToast(''), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Kiểm định Nhận diện Thương hiệu Tự động' : 'Automated Brand Compliance Auditor'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? `Đang rà soát ${auditableDocs.length} tệp VinaDoc & VinaSlide trước khi gửi khách hàng. Sửa đồng loạt phông chữ, màu nhấn, chân trang & thuật ngữ chỉ với 1 lần nhấn.`
              : `Auditing ${auditableDocs.length} VinaDoc & VinaSlide files for font, color, footer, and terminology consistency.`}
          </p>
        </div>

        <button
          type="button"
          disabled={detectedIssues.length === 0}
          onClick={handleFixAll}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-xs font-bold transition-colors whitespace-nowrap self-start"
        >
          <Wand2 className="w-4 h-4" />
          <span>
            {isVi
              ? `Sửa đồng loạt ${detectedIssues.length} lỗi thương hiệu`
              : `Auto-Fix All (${detectedIssues.length})`}
          </span>
        </button>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Brand Standard Settings */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
          <Palette className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <span>{isVi ? 'Bộ Quy chuẩn Thương hiệu Doanh nghiệp' : 'Corporate Brand Guidelines'}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tên pháp lý chuẩn</label>
            <input
              type="text"
              value={rules.companyName}
              onChange={(e) => setRules((r) => ({ ...r, companyName: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Phông chữ văn bản chuẩn</label>
            <select
              value={rules.approvedWordFont}
              onChange={(e) => setRules((r) => ({ ...r, approvedWordFont: e.target.value }))}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            >
              <option value="Times New Roman">Times New Roman (Chuẩn NĐ 30)</option>
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
              <option value="Be Vietnam Pro">Be Vietnam Pro</option>
              <option value="Arial">Arial</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Màu thương hiệu chủ đạo</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={rules.primaryHex}
                onChange={(e) => setRules((r) => ({ ...r, primaryHex: e.target.value }))}
                className="h-9 w-11 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
              />
              <input
                type="text"
                value={rules.primaryHex}
                onChange={(e) => setRules((r) => ({ ...r, primaryHex: e.target.value }))}
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Chân trang bắt buộc</label>
            <input
              type="text"
              value={rules.requiredFooter}
              onChange={(e) => setRules((r) => ({ ...r, requiredFooter: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Từ cũ / Viết tắt cần thay</label>
            <input
              type="text"
              value={rules.forbiddenTerm}
              onChange={(e) => setRules((r) => ({ ...r, forbiddenTerm: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Thay thế chuẩn bằng</label>
            <input
              type="text"
              value={rules.replacementTerm}
              onChange={(e) => setRules((r) => ({ ...r, replacementTerm: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Audit Findings */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>
              {detectedIssues.length === 0
                ? isVi
                  ? '100% tài liệu đã đạt chuẩn nhận diện thương hiệu'
                  : '100% of documents pass brand compliance'
                : isVi
                ? `Phát hiện ${detectedIssues.length} điểm lệch quy chuẩn thương hiệu`
                : `Found ${detectedIssues.length} brand compliance findings`}
            </span>
          </div>
        </div>

        {detectedIssues.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Sparkles className="w-7 h-7 text-emerald-600 mx-auto" />
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Tuyệt vời! Toàn bộ tài liệu đã đồng bộ chuẩn thương hiệu.' : 'All documents match brand guidelines.'}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {detectedIssues.map((issue) => {
              const doc = auditableDocs.find((d) => d.id === issue.docId);
              return (
                <div
                  key={issue.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {issue.docType === 'ppt' ? (
                        <Presentation className="w-4 h-4 text-orange-600 shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenDoc(issue.docId)}
                        className="text-xs font-bold text-slate-900 dark:text-white hover:underline truncate"
                      >
                        {issue.docTitle}
                      </button>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">{issue.description}</div>
                    <div className="text-[11px] text-slate-500">
                      Hiện tại: <span className="line-through text-rose-600 dark:text-rose-400">{issue.beforeText}</span>
                      {' → '}
                      Chuẩn mới: <strong className="text-emerald-700 dark:text-emerald-400">{issue.afterText}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!doc) return;
                      applyFixToDoc(doc);
                      setToast(isVi ? `Đã chuẩn hóa thương hiệu cho "${doc.title}".` : `Fixed "${doc.title}".`);
                      setTimeout(() => setToast(''), 3000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-950/70 whitespace-nowrap self-start sm:self-center"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Sửa tệp này' : 'Fix File'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
