import React, { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  Calculator,
  Check,
  Code2,
  Copy,
  Download,
  FileArchive,
  FileDiff,
  Globe,
  Image as ImageIcon,
  KeyRound,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { buildVietQrPayload, renderQrPngDataUrl, VN_BANKS } from '../utils/vietQrAndBarcode';
import { downloadBlob } from '../utils/officeIO';

interface ExtraToolProps {
  lang: AppLanguage;
  onStatus: (msg: string) => void;
}

/* ============================================================================
 * 1. Batch Image Converter & Compressor (PNG / JPG / WebP + Resize + Watermark + ZIP)
 * ========================================================================== */
export const BatchImageConverterPanel: React.FC<ExtraToolProps> = ({ lang, onStatus }) => {
  const isVi = lang === 'vi';
  const [files, setFiles] = useState<{ name: string; size: number; dataUrl: string }[]>([]);
  const [targetFormat, setTargetFormat] = useState<'image/webp' | 'image/jpeg' | 'image/png'>('image/webp');
  const [quality, setQuality] = useState(82);
  const [maxWidth, setMaxWidth] = useState(1920);
  const [watermarkText, setWatermarkText] = useState('');
  const [results, setResults] = useState<
    { outName: string; origSize: number; newSize: number; blob: Blob; previewUrl: string }[]
  >([]);
  const [busy, setBusy] = useState(false);

  const handleLoadImages = (list: FileList | null) => {
    if (!list) return;
    Array.from(list).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setFiles((prev) => [
          ...prev,
          { name: file.name, size: file.size, dataUrl: String(reader.result || '') },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleConvertAll = async () => {
    if (files.length === 0) return;
    setBusy(true);
    const ext = targetFormat === 'image/webp' ? 'webp' : targetFormat === 'image/jpeg' ? 'jpg' : 'png';
    const converted: { outName: string; origSize: number; newSize: number; blob: Blob; previewUrl: string }[] = [];

    for (const item of files) {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = item.dataUrl;
      });
      const scale = maxWidth > 0 && img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      if (targetFormat === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      if (watermarkText.trim()) {
        ctx.save();
        ctx.font = `700 ${Math.max(14, Math.round(w * 0.028))}px sans-serif`;
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.strokeStyle = 'rgba(15,23,42,0.55)';
        ctx.lineWidth = 3;
        ctx.textAlign = 'right';
        ctx.strokeText(watermarkText.trim(), w - 18, h - 18);
        ctx.fillText(watermarkText.trim(), w - 18, h - 18);
        ctx.restore();
      }
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), targetFormat, quality / 100)
      );
      if (!blob) continue;
      const base = item.name.replace(/\.[^.]+$/, '');
      converted.push({
        outName: `${base}.${ext}`,
        origSize: item.size,
        newSize: blob.size,
        blob,
        previewUrl: URL.createObjectURL(blob),
      });
    }

    setResults(converted);
    setBusy(false);
    onStatus(
      isVi
        ? `Đã chuyển đổi & nén ${converted.length} ảnh sang .${ext.toUpperCase()}!`
        : `Converted ${converted.length} image(s) to .${ext.toUpperCase()}!`
    );
  };

  const handleDownloadZip = async () => {
    if (results.length === 0) return;
    const zip = new JSZip();
    results.forEach((r) => zip.file(r.outName, r.blob));
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, `vinaoffice_images_${Date.now()}.zip`);
    onStatus(isVi ? 'Đã tải gói ZIP ảnh đã chuyển đổi!' : 'Downloaded converted images ZIP!');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-blue-600" />
          <span>{isVi ? 'Chuyển đổi & Nén ảnh Hàng loạt (WebP / JPG / PNG)' : 'Batch Image Converter & Compressor'}</span>
        </h2>

        <label className="block p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-400 text-center cursor-pointer bg-slate-50/60 dark:bg-slate-800/40">
          <Upload className="w-5 h-5 text-blue-600 mx-auto mb-1" />
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {isVi ? 'Chọn nhiều ảnh (PNG, JPG, WebP...)' : 'Choose multiple images'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {files.length > 0 ? `${files.length} ảnh đã nạp` : 'Xử lý trực tiếp tại máy — 0đ'}
          </div>
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => handleLoadImages(e.target.files)}
          />
        </label>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {isVi ? 'Định dạng đích' : 'Target Format'}
            </label>
            <select
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value as 'image/webp' | 'image/jpeg' | 'image/png')}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="image/webp">WebP (Siêu nhẹ cho Web)</option>
              <option value="image/jpeg">JPG (Phổ thông & in ấn)</option>
              <option value="image/png">PNG (Giữ nền trong suốt)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {isVi ? 'Chiều rộng tối đa (px)' : 'Max Width (px)'}
            </label>
            <input
              type="number"
              min={0}
              max={4096}
              value={maxWidth}
              onChange={(e) => setMaxWidth(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-400">{isVi ? 'Chất lượng nén' : 'Quality'}</span>
            <span className="font-mono tabular-nums font-bold text-blue-600">{quality}%</span>
          </div>
          <input
            type="range"
            min={30}
            max={100}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {isVi ? 'Đóng dấu Watermark bản quyền (Tùy chọn)' : 'Optional Text Watermark'}
          </label>
          <input
            value={watermarkText}
            onChange={(e) => setWatermarkText(e.target.value)}
            placeholder="VD: © VinaOffice.asia"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || files.length === 0}
            onClick={() => void handleConvertAll()}
            className="flex-1 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold"
          >
            {busy ? 'Đang xử lý...' : isVi ? `Chuyển đổi ${files.length} ảnh` : `Convert ${files.length} Images`}
          </button>
          {files.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFiles([]);
                setResults([]);
              }}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Xóa
            </button>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {isVi ? 'Kết quả nén & chuyển đổi' : 'Converted Output'}
          </h3>
          {results.length > 0 && (
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tải tất cả (.ZIP)' : 'Download All (.ZIP)'}</span>
            </button>
          )}
        </div>
        {results.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {isVi
              ? 'Nạp ảnh bên trái rồi bấm "Chuyển đổi" để xem dung lượng tiết kiệm được và tải về.'
              : 'Upload images on the left and click Convert.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {results.map((r, i) => {
              const savedPct = Math.round(((r.origSize - r.newSize) / Math.max(1, r.origSize)) * 100);
              return (
                <div key={i} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={r.previewUrl} alt={r.outName} className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{r.outName}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {(r.origSize / 1024).toFixed(1)} KB →{' '}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {(r.newSize / 1024).toFixed(1)} KB
                        </strong>{' '}
                        ({savedPct >= 0 ? `-${savedPct}%` : `+${Math.abs(savedPct)}%`})
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadBlob(r.blob, r.outName)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    Tải ảnh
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

/* ============================================================================
 * 2. Universal QR Code Studio (URL · WiFi · vCard · VietQR Bank)
 * ========================================================================== */
export const UniversalQrStudioPanel: React.FC<ExtraToolProps> = ({ lang, onStatus }) => {
  const isVi = lang === 'vi';
  const [qrMode, setQrMode] = useState<'url' | 'wifi' | 'vcard' | 'vietqr'>('vietqr');
  const [urlText, setUrlText] = useState('https://www.vinaoffice.asia/');
  const [wifiSsid, setWifiSsid] = useState('VinaOffice_5G');
  const [wifiPass, setWifiPass] = useState('vinaoffice2026');
  const [vcName, setVcName] = useState('Nguyễn Minh Nghĩa');
  const [vcPhone, setVcPhone] = useState('0988686868');
  const [vcEmail, setVcEmail] = useState('contact@vinaoffice.asia');
  const [vcCompany, setVcCompany] = useState('VinaOffice Việt Nam');
  const [bankBin, setBankBin] = useState(VN_BANKS[0].bin);
  const [bankAcc, setBankAcc] = useState('0988686868');
  const [bankAmount, setBankAmount] = useState('250000');
  const [bankMemo, setBankMemo] = useState('Thanh toan hop dong');
  const [qrImg, setQrImg] = useState('');

  const payloadString = useMemo(() => {
    if (qrMode === 'url') return urlText.trim() || 'https://www.vinaoffice.asia/';
    if (qrMode === 'wifi') return `WIFI:T:WPA;S:${wifiSsid};P:${wifiPass};;`;
    if (qrMode === 'vcard') {
      return `BEGIN:VCARD\nVERSION:3.0\nFN:${vcName}\nORG:${vcCompany}\nTEL:${vcPhone}\nEMAIL:${vcEmail}\nEND:VCARD`;
    }
    return buildVietQrPayload({
      bankBin,
      accountNo: bankAcc || '000000',
      amount: Number(bankAmount) || 0,
      description: bankMemo,
    });
  }, [qrMode, urlText, wifiSsid, wifiPass, vcName, vcPhone, vcEmail, vcCompany, bankBin, bankAcc, bankAmount, bankMemo]);

  useEffect(() => {
    let mounted = true;
    void renderQrPngDataUrl(payloadString, 320).then((data) => {
      if (mounted) setQrImg(data);
    });
    return () => {
      mounted = false;
    };
  }, [payloadString]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <QrCode className="w-4 h-4 text-emerald-600" />
          <span>{isVi ? 'Tạo Mã QR Đa Năng (VietQR · WiFi · Danh thiếp · Liên kết)' : 'Universal QR Studio'}</span>
        </h2>

        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(
            [
              { id: 'vietqr', label: 'VietQR Ngân hàng' },
              { id: 'url', label: 'Link / Văn bản' },
              { id: 'wifi', label: 'QR WiFi Văn phòng' },
              { id: 'vcard', label: 'Danh thiếp vCard' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setQrMode(m.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                qrMode === m.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {qrMode === 'vietqr' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Ngân hàng (Napas 247)</label>
              <select
                value={bankBin}
                onChange={(e) => setBankBin(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {VN_BANKS.map((b) => (
                  <option key={b.bin} value={b.bin}>
                    {b.shortName} — {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Số tài khoản</label>
              <input
                value={bankAcc}
                onChange={(e) => setBankAcc(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Số tiền (VNĐ)</label>
              <input
                type="number"
                value={bankAmount}
                onChange={(e) => setBankAmount(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Nội dung chuyển khoản</label>
              <input
                value={bankMemo}
                onChange={(e) => setBankMemo(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
        )}

        {qrMode === 'url' && (
          <textarea
            rows={4}
            value={urlText}
            onChange={(e) => setUrlText(e.target.value)}
            placeholder="Nhập đường dẫn website hoặc đoạn văn bản..."
            className="w-full p-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        )}

        {qrMode === 'wifi' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tên mạng WiFi (SSID)</label>
              <input
                value={wifiSsid}
                onChange={(e) => setWifiSsid(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Mật khẩu WiFi</label>
              <input
                value={wifiPass}
                onChange={(e) => setWifiPass(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
          </div>
        )}

        {qrMode === 'vcard' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input value={vcName} onChange={(e) => setVcName(e.target.value)} placeholder="Họ tên" className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={vcCompany} onChange={(e) => setVcCompany(e.target.value)} placeholder="Công ty / Tổ chức" className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={vcPhone} onChange={(e) => setVcPhone(e.target.value)} placeholder="Số điện thoại" className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
            <input value={vcEmail} onChange={(e) => setVcEmail(e.target.value)} placeholder="Email" className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-3">
        {qrImg && (
          <img src={qrImg} alt="Generated QR Code" className="w-56 h-56 rounded-xl bg-white p-2 border border-slate-200" />
        )}
        <div className="flex gap-2 w-full">
          <button
            type="button"
            onClick={() => {
              if (!qrImg) return;
              const a = document.createElement('a');
              a.href = qrImg;
              a.download = `vinaoffice_qr_${qrMode}.png`;
              a.click();
              onStatus(isVi ? 'Đã tải mã QR PNG độ nét cao!' : 'Downloaded QR PNG!');
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải ảnh PNG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(payloadString).catch(() => {});
              onStatus(isVi ? 'Đã sao chép chuỗi mã QR!' : 'Copied QR payload!');
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. JSON / YAML / CSV / TypeScript / Base64 / SHA-256 Developer & Data Lab
 * ========================================================================== */
export const DataEncodeDevLabPanel: React.FC<ExtraToolProps> = ({ lang, onStatus }) => {
  const isVi = lang === 'vi';
  const [rawInput, setRawInput] = useState(
    '[\n  { "ma": "SP01", "ten": "Gói VinaDrive 200GB", "gia": 19000 },\n  { "ma": "SP02", "ten": "Gói VinaOffice Pro", "gia": 49000 }\n]'
  );
  const [output, setOutput] = useState('');
  const [hashOut, setHashOut] = useState('');

  const convertJsonToYaml = () => {
    try {
      const obj = JSON.parse(rawInput);
      const toYaml = (val: unknown, indent = 0): string => {
        const pad = '  '.repeat(indent);
        if (Array.isArray(val)) {
          return val
            .map((item) =>
              typeof item === 'object' && item !== null
                ? `${pad}-\n${toYaml(item, indent + 1)}`
                : `${pad}- ${String(item)}`
            )
            .join('\n');
        }
        if (typeof val === 'object' && val !== null) {
          return Object.entries(val as Record<string, unknown>)
            .map(([k, v]) =>
              typeof v === 'object' && v !== null ? `${pad}${k}:\n${toYaml(v, indent + 1)}` : `${pad}${k}: ${String(v)}`
            )
            .join('\n');
        }
        return `${pad}${String(val)}`;
      };
      setOutput(toYaml(obj));
      onStatus('Đã chuyển JSON → YAML!');
    } catch {
      onStatus('JSON không hợp lệ — vui lòng kiểm tra cú pháp.');
    }
  };

  const convertJsonToCsv = () => {
    try {
      const parsed = JSON.parse(rawInput);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const keys = Array.from(new Set(arr.flatMap((row) => Object.keys(row || {}))));
      const lines = [
        keys.join(','),
        ...arr.map((row) =>
          keys
            .map((k) => {
              const s = String((row as Record<string, unknown>)?.[k] ?? '').replace(/"/g, '""');
              return s.includes(',') ? `"${s}"` : s;
            })
            .join(',')
        ),
      ];
      setOutput(lines.join('\n'));
      onStatus('Đã chuyển JSON → CSV!');
    } catch {
      onStatus('Cần mảng JSON để xuất CSV.');
    }
  };

  const convertJsonToTs = () => {
    try {
      const parsed = JSON.parse(rawInput);
      const sample = Array.isArray(parsed) ? parsed[0] || {} : parsed;
      const fields = Object.entries(sample as Record<string, unknown>)
        .map(([k, v]) => `  ${k}: ${Array.isArray(v) ? 'unknown[]' : typeof v};`)
        .join('\n');
      setOutput(`export interface VinaRecord {\n${fields}\n}`);
      onStatus('Đã sinh TypeScript Interface!');
    } catch {
      onStatus('JSON không hợp lệ.');
    }
  };

  const computeSha256 = async () => {
    try {
      const buf = new TextEncoder().encode(rawInput);
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setHashOut(hex);
      onStatus('Đã tính mã băm SHA-256!');
    } catch {
      onStatus('Trình duyệt không hỗ trợ WebCrypto SHA-256.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Code2 className="w-4 h-4 text-blue-600" />
          <span>{isVi ? 'Chuyển đổi JSON ⇄ YAML · CSV · TypeScript · Base64 · SHA-256' : 'JSON / YAML / CSV / Base64 / Hash Lab'}</span>
        </h2>
        <textarea
          rows={9}
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          className="w-full p-3 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        />
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={convertJsonToYaml} className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
            JSON → YAML
          </button>
          <button type="button" onClick={convertJsonToCsv} className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold">
            JSON → CSV
          </button>
          <button type="button" onClick={convertJsonToTs} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            JSON → TypeScript
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                setOutput(JSON.stringify(JSON.parse(rawInput), null, 2));
                onStatus('Đã làm đẹp JSON!');
              } catch {
                onStatus('JSON không hợp lệ.');
              }
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Format JSON
          </button>
          <button
            type="button"
            onClick={() => {
              setOutput(btoa(unescape(encodeURIComponent(rawInput))));
              onStatus('Đã mã hóa Base64!');
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Mã hóa Base64
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                setOutput(decodeURIComponent(escape(atob(rawInput.trim()))));
                onStatus('Đã giải mã Base64!');
              } catch {
                onStatus('Chuỗi Base64 không hợp lệ.');
              }
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Giải mã Base64
          </button>
          <button
            type="button"
            onClick={() => void computeSha256()}
            className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold"
          >
            Tính SHA-256
          </button>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Kết quả chuyển đổi</span>
          {output && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(output).catch(() => {});
                onStatus('Đã sao chép kết quả!');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              <Copy className="w-3 h-3" /> Sao chép
            </button>
          )}
        </div>
        <textarea
          rows={9}
          readOnly
          value={output}
          placeholder="Kết quả chuyển đổi sẽ hiển thị tại đây..."
          className="w-full p-3 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
        />
        {hashOut && (
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono break-all">
            <span className="font-bold text-slate-500 mr-1.5">SHA-256:</span>
            {hashOut}
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. Vietnam Finance & HR Calculators (Gross -> Net 2026 + Loan/Savings + Workdays)
 * ========================================================================== */
export const VnFinanceHrCalcPanel: React.FC<ExtraToolProps> = ({ lang }) => {
  const isVi = lang === 'vi';
  const [grossVnd, setGrossVnd] = useState(25_000_000);
  const [dependents, setDependents] = useState(1);

  const [loanAmount, setLoanAmount] = useState(500_000_000);
  const [annualRate, setAnnualRate] = useState(8.5);
  const [months, setMonths] = useState(60);

  const salaryCalc = useMemo(() => {
    const bhxhBase = Math.min(grossVnd, 46_800_000);
    const bhxh = Math.round(bhxhBase * 0.08);
    const bhyt = Math.round(bhxhBase * 0.015);
    const bhtn = Math.round(Math.min(grossVnd, 99_200_000) * 0.01);
    const totalIns = bhxh + bhyt + bhtn;
    const beforeTax = Math.max(0, grossVnd - totalIns);
    const deduction = 11_000_000 + dependents * 4_400_000;
    const taxable = Math.max(0, beforeTax - deduction);
    // 7-tier progressive VN PIT
    const brackets = [
      [5_000_000, 0.05],
      [5_000_000, 0.1],
      [8_000_000, 0.15],
      [14_000_000, 0.2],
      [20_000_000, 0.25],
      [28_000_000, 0.3],
      [Infinity, 0.35],
    ];
    let remain = taxable;
    let pit = 0;
    for (const [cap, rate] of brackets) {
      if (remain <= 0) break;
      const chunk = Math.min(remain, cap);
      pit += chunk * rate;
      remain -= chunk;
    }
    const net = Math.round(beforeTax - pit);
    return { bhxh, bhyt, bhtn, totalIns, taxable, pit: Math.round(pit), net };
  }, [grossVnd, dependents]);

  const loanCalc = useMemo(() => {
    const r = annualRate / 100 / 12;
    const n = Math.max(1, months);
    const monthlyPay = r === 0 ? loanAmount / n : (loanAmount * (r * Math.pow(1 + r, n))) / (Math.pow(1 + r, n) - 1);
    const totalPay = monthlyPay * n;
    const totalInterest = totalPay - loanAmount;
    return {
      monthlyPay: Math.round(monthlyPay),
      totalPay: Math.round(totalPay),
      totalInterest: Math.round(totalInterest),
    };
  }, [loanAmount, annualRate, months]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Gross -> Net */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Calculator className="w-4 h-4 text-emerald-600" />
          <span>{isVi ? 'Tính Lương Gross → Net & Thuế TNCN Việt Nam' : 'Vietnam Gross to Net Salary'}</span>
        </h2>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Lương Gross (VNĐ)</label>
            <input
              type="number"
              step={500000}
              value={grossVnd}
              onChange={(e) => setGrossVnd(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Số người phụ thuộc</label>
            <input
              type="number"
              min={0}
              max={15}
              value={dependents}
              onChange={(e) => setDependents(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
            />
          </div>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs tabular-nums">
          <div className="py-2 flex justify-between">
            <span className="text-slate-500">BHXH (8%) + BHYT (1.5%) + BHTN (1%)</span>
            <span className="font-mono font-semibold text-rose-600">-{salaryCalc.totalIns.toLocaleString('vi-VN')} ₫</span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-slate-500">Thu nhập chịu thuế TNCN</span>
            <span className="font-mono">{salaryCalc.taxable.toLocaleString('vi-VN')} ₫</span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-slate-500">Thuế TNCN phải nộp (Lũy tiến 7 bậc)</span>
            <span className="font-mono font-semibold text-amber-600">-{salaryCalc.pit.toLocaleString('vi-VN')} ₫</span>
          </div>
          <div className="pt-3 flex justify-between items-baseline">
            <span className="font-bold text-slate-900 dark:text-white">Lương thực nhận (NET)</span>
            <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 font-mono">
              {salaryCalc.net.toLocaleString('vi-VN')} ₫
            </span>
          </div>
        </div>
      </div>

      {/* Loan / Installment Calculator */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Calculator className="w-4 h-4 text-blue-600" />
          <span>{isVi ? 'Tính Trả góp Vay Ngân hàng / Mua xe / Mua nhà' : 'Loan & Installment Calculator'}</span>
        </h2>
        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Số tiền vay (VNĐ)</label>
            <input
              type="number"
              step={10_000_000}
              value={loanAmount}
              onChange={(e) => setLoanAmount(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Lãi suất (%/năm)</label>
            <input
              type="number"
              step={0.1}
              value={annualRate}
              onChange={(e) => setAnnualRate(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Kỳ hạn (tháng)</label>
            <input
              type="number"
              min={1}
              max={360}
              value={months}
              onChange={(e) => setMonths(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
            />
          </div>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs tabular-nums">
          <div className="py-2.5 flex justify-between items-baseline">
            <span className="font-bold text-slate-900 dark:text-white">Trả góp đều hàng tháng</span>
            <span className="text-lg font-extrabold text-blue-700 dark:text-blue-400 font-mono">
              {loanCalc.monthlyPay.toLocaleString('vi-VN')} ₫/tháng
            </span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-slate-500">Tổng tiền lãi phải trả</span>
            <span className="font-mono font-semibold text-amber-600">{loanCalc.totalInterest.toLocaleString('vi-VN')} ₫</span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-slate-500">Tổng gốc + lãi</span>
            <span className="font-mono font-semibold">{loanCalc.totalPay.toLocaleString('vi-VN')} ₫</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. ZIP Packer & Unpacker Studio (0đ Browser-Native)
 * ========================================================================== */
export const ZipArchiveStudioPanel: React.FC<ExtraToolProps> = ({ lang, onStatus }) => {
  const isVi = lang === 'vi';
  const [packFiles, setPackFiles] = useState<File[]>([]);
  const [zipEntries, setZipEntries] = useState<{ name: string; size: number; zipRef: JSZip.JSZipObject }[]>([]);
  const [archiveName, setArchiveName] = useState('Ho_So_VinaOffice.zip');

  const handlePackZip = async () => {
    if (packFiles.length === 0) return;
    const zip = new JSZip();
    for (const f of packFiles) {
      zip.file(f.name, f);
    }
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    downloadBlob(blob, archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`);
    onStatus(isVi ? `Đã nén ${packFiles.length} tệp thành ${archiveName}!` : `Packed ${packFiles.length} file(s)!`);
  };

  const handleInspectZip = async (file: File | undefined) => {
    if (!file) return;
    try {
      const zip = await JSZip.loadAsync(file);
      const list: { name: string; size: number; zipRef: JSZip.JSZipObject }[] = [];
      zip.forEach((relPath, entry) => {
        if (!entry.dir) {
          list.push({ name: relPath, size: 0, zipRef: entry });
        }
      });
      setZipEntries(list);
      onStatus(isVi ? `Đã mở gói ZIP gồm ${list.length} tệp.` : `Opened ZIP with ${list.length} files.`);
    } catch {
      onStatus(isVi ? 'Tệp ZIP không hợp lệ.' : 'Invalid ZIP file.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileArchive className="w-4 h-4 text-amber-600" />
          <span>{isVi ? 'Nén nhiều tệp thành gói .ZIP (0đ)' : 'Pack Multiple Files to .ZIP'}</span>
        </h2>
        <input
          value={archiveName}
          onChange={(e) => setArchiveName(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        />
        <label className="block p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center cursor-pointer bg-slate-50/50 dark:bg-slate-800/40">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Chọn nhiều tệp cần nén ({packFiles.length} tệp)
          </div>
          <input
            type="file"
            multiple
            className="hidden"
            onChange={(e) => setPackFiles((prev) => [...prev, ...Array.from(e.target.files || [])])}
          />
        </label>
        {packFiles.length > 0 && (
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {packFiles.map((f, idx) => (
              <div key={idx} className="py-1.5 flex justify-between">
                <span className="truncate">{f.name}</span>
                <span className="font-mono text-slate-400 tabular-nums shrink-0">{(f.size / 1024).toFixed(1)} KB</span>
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          disabled={packFiles.length === 0}
          onClick={() => void handlePackZip()}
          className="w-full py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold"
        >
          Nén & Tải tệp .ZIP
        </button>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Archive className="w-4 h-4 text-blue-600" />
          <span>{isVi ? 'Xem & Giải nén tệp .ZIP trực tuyến' : 'Inspect & Extract .ZIP'}</span>
        </h2>
        <label className="block p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center cursor-pointer bg-slate-50/50 dark:bg-slate-800/40">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Chọn tệp .ZIP để xem danh sách & giải nén từng tệp
          </div>
          <input
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => void handleInspectZip(e.target.files?.[0])}
          />
        </label>
        <div className="max-h-56 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 text-xs">
          {zipEntries.length === 0 ? (
            <div className="py-6 text-center text-slate-400">Chưa nạp tệp .ZIP</div>
          ) : (
            zipEntries.map((e, i) => (
              <div key={i} className="py-2 flex items-center justify-between gap-2">
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">{e.name}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await e.zipRef.async('blob');
                    downloadBlob(blob, e.name.split('/').pop() || e.name);
                  }}
                  className="px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold whitespace-nowrap"
                >
                  Giải nén
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. Security Password, Text Diff & Email/Phone Extractor + World Clock
 * ========================================================================== */
export const SecurityDiffUtilitiesPanel: React.FC<ExtraToolProps> = ({ lang, onStatus }) => {
  const isVi = lang === 'vi';
  const [pwLen, setPwLen] = useState(16);
  const [password, setPassword] = useState('');
  const [diffA, setDiffA] = useState('Điều 1: Thời hạn hợp đồng 12 tháng.\nĐiều 2: Giá trị 150.000.000 VNĐ.');
  const [diffB, setDiffB] = useState('Điều 1: Thời hạn hợp đồng 24 tháng.\nĐiều 2: Giá trị 150.000.000 VNĐ.\nĐiều 3: Bảo hành 12 tháng.');
  const [extractInput, setExtractInput] = useState(
    'Liên hệ anh Minh: minh.nguyen@vinaoffice.asia hoặc SĐT 0988 686 868, kế toán ketoan@congty.vn (0912.345.678).'
  );

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    const arr = new Uint32Array(pwLen);
    crypto.getRandomValues(arr);
    const out = Array.from(arr, (x) => chars[x % chars.length]).join('');
    setPassword(out);
    onStatus(isVi ? 'Đã tạo mật khẩu mạnh ngẫu nhiên!' : 'Generated strong password!');
  };

  useEffect(() => {
    generatePassword();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const extracted = useMemo(() => {
    const emails = Array.from(new Set(extractInput.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []));
    const phones = Array.from(
      new Set(
        (extractInput.match(/(?:\+84|0)(?:[\s.-]?\d){8,9}/g) || []).map((p) => p.replace(/[\s.-]/g, ''))
      )
    );
    return { emails, phones };
  }, [extractInput]);

  const diffRows = useMemo(() => {
    const linesA = diffA.split('\n');
    const linesB = diffB.split('\n');
    const max = Math.max(linesA.length, linesB.length);
    return Array.from({ length: max }, (_, i) => ({
      line: i + 1,
      a: linesA[i] ?? '',
      b: linesB[i] ?? '',
      changed: (linesA[i] ?? '') !== (linesB[i] ?? ''),
    }));
  }, [diffA, diffB]);

  const now = new Date();
  const clocks = [
    { city: 'Hà Nội / TP.HCM', tz: 'Asia/Ho_Chi_Minh' },
    { city: 'Tokyo / Seoul', tz: 'Asia/Tokyo' },
    { city: 'London', tz: 'Europe/London' },
    { city: 'New York', tz: 'America/New_York' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Password & World Clock */}
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-600" />
            <span>{isVi ? 'Tạo Mật khẩu Mạnh (WebCrypto) & Giờ Quốc tế' : 'Strong Password & World Clocks'}</span>
          </h2>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={password}
              className="flex-1 px-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={generatePassword}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Tạo mới"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(password).catch(() => {});
                onStatus('Đã sao chép mật khẩu!');
              }}
              className="px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
            >
              Sao chép
            </button>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Độ dài mật khẩu</span>
            <input
              type="range"
              min={8}
              max={32}
              value={pwLen}
              onChange={(e) => setPwLen(Number(e.target.value))}
              className="w-40 accent-emerald-600"
            />
            <span className="font-mono font-bold tabular-nums">{pwLen} ký tự</span>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2">
            {clocks.map((c) => (
              <div key={c.tz} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-blue-600" />
                  {c.city}
                </span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {now.toLocaleTimeString('vi-VN', { timeZone: c.tz, hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Email & VN Phone Extractor */}
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            <span>{isVi ? 'Trích xuất tự động Email & SĐT Việt Nam từ văn bản' : 'Email & Phone Extractor'}</span>
          </h2>
          <textarea
            rows={4}
            value={extractInput}
            onChange={(e) => setExtractInput(e.target.value)}
            className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-1">
              <div className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                Email ({extracted.emails.length})
              </div>
              {extracted.emails.map((em) => (
                <div key={em} className="font-mono text-[11px] text-blue-600 dark:text-blue-400 truncate">
                  {em}
                </div>
              ))}
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-1">
              <div className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                SĐT VN ({extracted.phones.length})
              </div>
              {extracted.phones.map((ph) => (
                <div key={ph} className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                  {ph}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Text Diff Compare */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileDiff className="w-4 h-4 text-indigo-600" />
          <span>{isVi ? 'So sánh đối chiếu 2 phiên bản Văn bản / Hợp đồng theo dòng' : 'Side-by-Side Text Diff'}</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            rows={4}
            value={diffA}
            onChange={(e) => setDiffA(e.target.value)}
            className="p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <textarea
            rows={4}
            value={diffB}
            onChange={(e) => setDiffB(e.target.value)}
            className="p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
          {diffRows.map((row) => (
            <div
              key={row.line}
              className={`grid grid-cols-12 border-b last:border-b-0 border-slate-200/70 dark:border-slate-800 ${
                row.changed ? 'bg-amber-50/70 dark:bg-amber-950/30' : ''
              }`}
            >
              <div className="col-span-1 px-2 py-1.5 font-mono text-slate-400 tabular-nums border-r border-slate-200/70 dark:border-slate-800">
                {row.line}
              </div>
              <div className="col-span-5 px-2.5 py-1.5 border-r border-slate-200/70 dark:border-slate-800 break-words">
                {row.a || <span className="text-slate-400 italic">(trống)</span>}
              </div>
              <div className="col-span-6 px-2.5 py-1.5 break-words flex items-center justify-between gap-2">
                <span>{row.b || <span className="text-slate-400 italic">(trống)</span>}</span>
                {row.changed ? (
                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 shrink-0">Khác</span>
                ) : (
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
