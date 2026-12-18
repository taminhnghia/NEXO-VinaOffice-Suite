import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Download,
  Eraser,
  FileArchive,
  Image as ImageIcon,
  Loader2,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';

interface VinaOfficePhotoLabModalProps {
  lang: AppLanguage;
  onClose: () => void;
}

type LabTab = 'cutout' | 'deskew' | 'compress';

interface BatchImageItem {
  id: string;
  name: string;
  originalSize: number;
  originalUrl: string;
  compressedBlob?: Blob;
  compressedSize?: number;
  width?: number;
  height?: number;
}

function formatKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const VinaOfficePhotoLabModal: React.FC<VinaOfficePhotoLabModalProps> = ({ lang, onClose }) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<LabTab>('cutout');

  // Shared single-image editor state (cutout & deskew)
  const [srcImage, setSrcImage] = useState<HTMLImageElement | null>(null);
  const [srcFileName, setSrcFileName] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Cutout controls
  const [threshold, setThreshold] = useState<number>(225);
  const [feather, setFeather] = useState<number>(18);
  const [inkBoost, setInkBoost] = useState<boolean>(true);

  // Deskew & enhance controls
  const [angleDeg, setAngleDeg] = useState<number>(0);
  const [contrast, setContrast] = useState<number>(125);
  const [brightness, setBrightness] = useState<number>(106);
  const [scanBwMode, setScanBwMode] = useState<boolean>(false);

  // Batch compress state
  const [batchItems, setBatchItems] = useState<BatchImageItem[]>([]);
  const [maxWidth, setMaxWidth] = useState<number>(1600);
  const [quality, setQuality] = useState<number>(0.78);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const handleLoadSingleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setSrcImage(img);
      setSrcFileName(file.name.replace(/\.[^.]+$/, ''));
      setStatusMsg('');
    };
    img.src = url;
  };

  // Generate sample signature/stamp demo if user wants 1-click test
  const handleLoadDemoSignature = () => {
    const off = document.createElement('canvas');
    off.width = 560;
    off.height = 240;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, off.width, off.height);
    // Paper texture tint
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(60, 155);
    ctx.bezierCurveTo(100, 45, 165, 195, 225, 90);
    ctx.bezierCurveTo(265, 35, 305, 175, 380, 110);
    ctx.bezierCurveTo(420, 80, 465, 130, 505, 118);
    ctx.stroke();
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillStyle = '#0f172a';
    ctx.fillText('Nguyễn Minh Quân', 175, 205);

    const img = new Image();
    img.onload = () => {
      setSrcImage(img);
      setSrcFileName('chu_ky_mau');
      setStatusMsg(isVi ? 'Đã tạo ảnh chữ ký mẫu để thử tách nền trong suốt.' : 'Loaded demo signature.');
    };
    img.src = off.toDataURL('image/png');
  };

  // Render canvas when image or params change
  useEffect(() => {
    if (!srcImage || !canvasRef.current || activeTab === 'compress') return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(srcImage.width, srcImage.height));
    const w = Math.max(1, Math.round(srcImage.width * scale));
    const h = Math.max(1, Math.round(srcImage.height * scale));
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    if (activeTab === 'cutout') {
      ctx.drawImage(srcImage, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const low = Math.max(0, threshold - feather);

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC - minC;

        // Only treat near-neutral bright pixels as paper background (preserves red seals & blue ink!)
        if (lum >= threshold && sat < 42) {
          data[i + 3] = 0;
        } else if (lum > low && sat < 42) {
          const ratio = (threshold - lum) / Math.max(1, threshold - low);
          data[i + 3] = Math.round(data[i + 3] * Math.max(0, Math.min(1, ratio)));
        } else if (inkBoost) {
          data[i] = Math.max(0, Math.min(255, Math.round((r - 128) * 1.18 + 118)));
          data[i + 1] = Math.max(0, Math.min(255, Math.round((g - 128) * 1.18 + 118)));
          data[i + 2] = Math.max(0, Math.min(255, Math.round((b - 128) * 1.18 + 118)));
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } else if (activeTab === 'deskew') {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      ctx.rotate((angleDeg * Math.PI) / 180);
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)${scanBwMode ? ' grayscale(100%)' : ''}`;
      ctx.drawImage(srcImage, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }, [srcImage, activeTab, threshold, feather, inkBoost, angleDeg, contrast, brightness, scanBwMode]);

  const handleDownloadCanvas = (mime: 'image/png' | 'image/jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ext = mime === 'image/png' ? 'png' : 'jpg';
    const url = canvas.toDataURL(mime, 0.92);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${srcFileName || 'vinaoffice_image'}_${activeTab}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStatusMsg(isVi ? `Đã tải ảnh ${ext.toUpperCase()} xuống máy.` : `Downloaded ${ext.toUpperCase()}.`);
  };

  // Batch compression
  const handleAddBatchFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const mapped: BatchImageItem[] = files.map((f, idx) => ({
      id: `img_${Date.now()}_${idx}`,
      name: f.name,
      originalSize: f.size,
      originalUrl: URL.createObjectURL(f),
    }));
    setBatchItems((prev) => [...prev, ...mapped]);
    setStatusMsg('');
  };

  const compressOne = (item: BatchImageItem): Promise<BatchImageItem> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve(item);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        c.toBlob(
          (blob) => {
            resolve({
              ...item,
              width: w,
              height: h,
              compressedBlob: blob || undefined,
              compressedSize: blob?.size,
            });
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => resolve(item);
      img.src = item.originalUrl;
    });

  const handleRunBatchCompress = async () => {
    if (batchItems.length === 0) return;
    setIsCompressing(true);
    try {
      const results: BatchImageItem[] = [];
      for (const item of batchItems) {
        results.push(await compressOne(item));
      }
      setBatchItems(results);
      const totalOrig = results.reduce((s, r) => s + r.originalSize, 0);
      const totalComp = results.reduce((s, r) => s + (r.compressedSize || r.originalSize), 0);
      const savedPct = totalOrig > 0 ? Math.max(0, Math.round(((totalOrig - totalComp) / totalOrig) * 100)) : 0;
      setStatusMsg(
        isVi
          ? `Đã nén xong ${results.length} ảnh — tiết kiệm ${savedPct}% dung lượng (${formatKb(totalOrig)} → ${formatKb(totalComp)}).`
          : `Compressed ${results.length} images — saved ${savedPct}%.`
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleDownloadBatchZip = async () => {
    const ready = batchItems.filter((i) => i.compressedBlob);
    if (ready.length === 0) return;
    const zip = new JSZip();
    ready.forEach((item, idx) => {
      const baseName = item.name.replace(/\.[^.]+$/, '');
      zip.file(`${String(idx + 1).padStart(2, '0')}_${baseName}_compressed.jpg`, item.compressedBlob!);
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VinaPhotoLab_${ready.length}_AnhNen.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Xưởng Ảnh Văn phòng 0đ' : 'Zero-Cost Office Photo Lab'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Xử lý 100% cục bộ trên trình duyệt · Không tải ảnh lên máy chủ · Bảo mật tuyệt đối'
                  : '100% client-side HTML5 Canvas · Private & zero-cost'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isVi ? 'Đóng' : 'Close'}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={() => setActiveTab('cutout')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'cutout'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            {isVi ? 'Tách nền Chữ ký / Con dấu' : 'Signature / Seal Cutout'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('deskew')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'deskew'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            {isVi ? 'Căn thẳng & Tăng nét Ảnh chụp' : 'Deskew & Scan Enhance'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('compress')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'compress'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {isVi ? 'Nén Ảnh Hàng loạt → ZIP' : 'Batch Compress → ZIP'}
          </button>
        </div>

        {/* Body */}
        {activeTab !== 'compress' ? (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            {/* Controls */}
            <div className="lg:col-span-4 border-r border-slate-200 dark:border-slate-800 p-4 overflow-y-auto space-y-4">
              <div className="flex flex-wrap gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {isVi ? 'Chọn ảnh từ máy' : 'Upload Image'}
                  <input type="file" accept="image/*" onChange={handleLoadSingleImage} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={handleLoadDemoSignature}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {isVi ? 'Thử mẫu' : 'Demo'}
                </button>
              </div>

              {activeTab === 'cutout' ? (
                <div className="space-y-3.5">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {isVi ? 'Ngưỡng tách nền trắng' : 'White Threshold'}
                      </span>
                      <span className="font-mono text-slate-500">{threshold}</span>
                    </div>
                    <input
                      type="range"
                      min={140}
                      max={250}
                      value={threshold}
                      onChange={(e) => setThreshold(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {isVi ? 'Độ mịn viền nét mực' : 'Edge Feather'}
                      </span>
                      <span className="font-mono text-slate-500">{feather}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      value={feather}
                      onChange={(e) => setFeather(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inkBoost}
                      onChange={(e) => setInkBoost(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    {isVi ? 'Tăng đậm nét chữ ký / con dấu đỏ' : 'Enhance ink & red seal clarity'}
                  </label>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {isVi
                      ? 'Mẹo: Ảnh chụp chữ ký bằng bút bi xanh/đen hoặc con dấu đỏ trên giấy trắng sẽ được giữ nguyên màu nét và xuất PNG trong suốt sẵn sàng chèn vào VinaDoc / VinaPDF.'
                      : 'Tip: Keeps colored ink & red stamps crisp while making white paper transparent.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {isVi ? 'Xoay căn thẳng góc nghiêng' : 'Deskew Angle'}
                      </span>
                      <span className="font-mono text-slate-500">{angleDeg.toFixed(1)}°</span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={15}
                      step={0.5}
                      value={angleDeg}
                      onChange={(e) => setAngleDeg(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {isVi ? 'Độ tương phản chữ' : 'Contrast'}
                      </span>
                      <span className="font-mono text-slate-500">{contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={200}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {isVi ? 'Độ sáng trang giấy' : 'Brightness'}
                      </span>
                      <span className="font-mono text-slate-500">{brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={150}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scanBwMode}
                      onChange={(e) => setScanBwMode(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    {isVi ? 'Chế độ Scan Đen trắng sắc nét' : 'Crisp B&W Scan Mode'}
                  </label>
                </div>
              )}
            </div>

            {/* Canvas Preview */}
            <div
              className="lg:col-span-8 flex items-center justify-center p-6 overflow-auto"
              style={{
                backgroundImage:
                  activeTab === 'cutout'
                    ? 'repeating-conic-gradient(#e2e8f0 0% 25%, #f8fafc 0% 50%)'
                    : undefined,
                backgroundSize: activeTab === 'cutout' ? '18px 18px' : undefined,
              }}
            >
              {srcImage ? (
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[60vh] object-contain rounded-lg shadow border border-slate-300/60"
                />
              ) : (
                <div className="text-center space-y-2 max-w-sm">
                  <ImageIcon className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {isVi
                      ? 'Chọn ảnh chữ ký, con dấu hoặc ảnh chụp hóa đơn/hợp đồng để xử lý tức thì'
                      : 'Upload a signature, seal, or document photo to process locally'}
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Batch Compress Tab */
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {isVi ? 'Thêm nhiều ảnh (JPG/PNG/WebP)' : 'Add Multiple Images'}
                  <input type="file" accept="image/*" multiple onChange={handleAddBatchFiles} className="hidden" />
                </label>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">{isVi ? 'Chiều ngang tối đa:' : 'Max width:'}</span>
                  <select
                    value={maxWidth}
                    onChange={(e) => setMaxWidth(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                  >
                    <option value={1024}>1024 px (Gửi VinaChat/Email)</option>
                    <option value={1600}>1600 px (Chuẩn tài liệu)</option>
                    <option value={2048}>2048 px (In ấn rõ nét)</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    {isVi ? `Chất lượng: ${Math.round(quality * 100)}%` : `Quality: ${Math.round(quality * 100)}%`}
                  </span>
                  <input
                    type="range"
                    min={0.45}
                    max={0.95}
                    step={0.05}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="w-24"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={batchItems.length === 0 || isCompressing}
                onClick={handleRunBatchCompress}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40"
              >
                {isCompressing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
                {isVi ? `Nén ${batchItems.length} ảnh` : `Compress ${batchItems.length}`}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {batchItems.length === 0 ? (
                <div className="py-16 text-center text-sm text-slate-500">
                  {isVi
                    ? 'Chưa có ảnh nào trong hàng đợi nén. Bấm "Thêm nhiều ảnh" để bắt đầu.'
                    : 'No images queued. Click Add Multiple Images to begin.'}
                </div>
              ) : (
                batchItems.map((item) => {
                  const pct =
                    item.compressedSize && item.originalSize > 0
                      ? Math.max(0, Math.round(((item.originalSize - item.compressedSize) / item.originalSize) * 100))
                      : null;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.originalUrl}
                          alt={item.name}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{item.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatKb(item.originalSize)}
                            {item.compressedSize !== undefined && (
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                {' '}
                                → {formatKb(item.compressedSize)} (-{pct}%)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBatchItems((prev) => prev.filter((x) => x.id !== item.id))}
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{statusMsg}</div>
          <div className="flex items-center gap-2">
            {activeTab !== 'compress' ? (
              <>
                {activeTab === 'deskew' && (
                  <button
                    type="button"
                    disabled={!srcImage}
                    onClick={() => handleDownloadCanvas('image/jpeg')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {isVi ? 'Tải JPEG' : 'Download JPEG'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={!srcImage}
                  onClick={() => handleDownloadCanvas('image/png')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  {activeTab === 'cutout'
                    ? isVi
                      ? 'Tải PNG Trong suốt'
                      : 'Download Transparent PNG'
                    : isVi
                    ? 'Tải PNG Sắc nét'
                    : 'Download Crisp PNG'}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!batchItems.some((i) => i.compressedBlob)}
                onClick={handleDownloadBatchZip}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm disabled:opacity-40"
              >
                <FileArchive className="w-3.5 h-3.5" />
                {isVi ? 'Tải trọn bộ ZIP ảnh đã nén' : 'Download Compressed ZIP'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
