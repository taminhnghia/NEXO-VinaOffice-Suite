import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  CloudSun,
  Code2,
  Coins,
  Copy,
  Crop,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  KeyRound,
  LayoutGrid,
  Link2,
  Pause,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Ruler,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import mammoth from 'mammoth';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import type { AppLanguage, ExcelPayload } from '../types';
import { downloadBlob } from '../utils/officeIO';
import {
  BatchImageConverterPanel,
  DataEncodeDevLabPanel,
  SecurityDiffUtilitiesPanel,
  UniversalQrStudioPanel,
  VnFinanceHrCalcPanel,
  ZipArchiveStudioPanel,
} from './ConverterExtraToolsPanels';
import {
  VcbCurrencyConverterPanel,
  WeatherAndWorldClockPanel,
} from './ConverterLiveVcbWeatherPanels';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export type ConverterHubTab =
  | 'doc_data'
  | 'pdf_image'
  | 'img_batch'
  | 'qr_studio'
  | 'dev_encode'
  | 'vn_finance'
  | 'zip_studio'
  | 'security_diff'
  | 'gpa'
  | 'text_lab'
  | 'units'
  | 'pomodoro'
  | 'vcb_fx'
  | 'weather_clock';

interface AdvancedConverterHubViewProps {
  lang: AppLanguage;
  initialTab?: ConverterHubTab;
  onCreateExcelFromGpa?: (title: string, payload: ExcelPayload) => void;
  onClose?: () => void;
  onShareLink?: (tabId: ConverterHubTab) => void;
}

type HubTab = ConverterHubTab;

interface GpaCourse {
  id: string;
  name: string;
  credits: number;
  score10: number;
}

interface DeadlineTask {
  id: string;
  title: string;
  dueDate: string;
  done: boolean;
}

const DEADLINE_KEY = 'vinaoffice_student_deadlines_v1';

function score10To4(s: number): { gpa4: number; letter: string } {
  if (s >= 8.5) return { gpa4: 4.0, letter: 'A' };
  if (s >= 8.0) return { gpa4: 3.5, letter: 'B+' };
  if (s >= 7.0) return { gpa4: 3.0, letter: 'B' };
  if (s >= 6.5) return { gpa4: 2.5, letter: 'C+' };
  if (s >= 5.5) return { gpa4: 2.0, letter: 'C' };
  if (s >= 5.0) return { gpa4: 1.5, letter: 'D+' };
  if (s >= 4.0) return { gpa4: 1.0, letter: 'D' };
  return { gpa4: 0.0, letter: 'F' };
}

function classifyGpa4(gpa: number): string {
  if (gpa >= 3.6) return 'Xuất sắc';
  if (gpa >= 3.2) return 'Giỏi';
  if (gpa >= 2.5) return 'Khá';
  if (gpa >= 2.0) return 'Trung bình';
  return 'Cần cải thiện';
}

function numberToVietnameseWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return 'Số không hợp lệ';
  if (num === 0) return 'Không đồng';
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
  let n = Math.floor(num);
  const parts: string[] = [];
  let idx = 0;
  while (n > 0) {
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

function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export const AdvancedConverterHubView: React.FC<AdvancedConverterHubViewProps> = ({
  lang,
  initialTab,
  onCreateExcelFromGpa,
  onClose,
  onShareLink,
}) => {
  const [tab, setTab] = useState<HubTab>(initialTab || 'vcb_fx');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  // 1. Document & Data Converter State
  const [docInputText, setDocInputText] = useState(
    '# Báo cáo thực tập tốt nghiệp\n\n## 1. Mục tiêu\nNghiên cứu quy trình chuyển đổi số trong doanh nghiệp vừa và nhỏ.\n\n## 2. Kết quả\n- Tiết kiệm 40% thời gian tổng hợp số liệu\n- Chuẩn hóa 100% biểu mẫu văn phòng'
  );
  const [docOutputText, setDocOutputText] = useState('');
  const [dataOutputText, setDataOutputText] = useState('');
  const [sqlTableName, setSqlTableName] = useState('sinh_vien');

  // 2. PDF & Image Studio State
  const [selectedImages, setSelectedImages] = useState<{ name: string; dataUrl: string }[]>([]);
  const [pdfTextOut, setPdfTextOut] = useState('');
  const [pdfPageThumbs, setPdfPageThumbs] = useState<{ page: number; dataUrl: string }[]>([]);
  const [busyPdf, setBusyPdf] = useState(false);
  const [photoSrc, setPhotoSrc] = useState('');
  const [photoRatio, setPhotoRatio] = useState<'3x4' | '4x6' | 'square'>('3x4');
  const [photoQuality, setPhotoQuality] = useState(85);
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 3. GPA Calculator State
  const [courses, setCourses] = useState<GpaCourse[]>([
    { id: 'c1', name: 'Kinh tế vi mô', credits: 3, score10: 8.6 },
    { id: 'c2', name: 'Tin học văn phòng nâng cao', credits: 3, score10: 9.2 },
    { id: 'c3', name: 'Tiếng Anh chuyên ngành', credits: 4, score10: 7.8 },
    { id: 'c4', name: 'Pháp luật đại cương', credits: 2, score10: 8.2 },
  ]);
  const [targetGpa4, setTargetGpa4] = useState('3.6');
  const [remainingCredits, setRemainingCredits] = useState('30');

  // 4. Text Lab State
  const [textLabInput, setTextLabInput] = useState(
    'Chào mừng bạn đến với VinaOffice AI.\nChào mừng bạn đến với VinaOffice AI.\n\nĐây là công cụ xử lý văn bản ngoại tuyến dành cho sinh viên và khối văn phòng.'
  );
  const [moneyInput, setMoneyInput] = useState('15450000');

  const [mobileTabsExpanded, setMobileTabsExpanded] = useState(false);

  // 5. Unit Converter State
  const [unitCat, setUnitCat] = useState<'print' | 'vn_land' | 'data' | 'temp'>('print');
  const [unitVal, setUnitVal] = useState('21');
  const [unitFrom, setUnitFrom] = useState('cm');

  // 6. Pomodoro & Deadlines State
  const [pomoMode, setPomoMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [deadlines, setDeadlines] = useState<DeadlineTask[]>(() => {
    try {
      const raw = localStorage.getItem(DEADLINE_KEY);
      return raw
        ? (JSON.parse(raw) as DeadlineTask[])
        : [
            { id: 'd1', title: 'Nộp bài tiểu luận môn Kinh tế học', dueDate: '2026-12-18', done: false },
            { id: 'd2', title: 'Hoàn thiện slide thuyết trình nhóm', dueDate: '2026-12-22', done: false },
          ];
    } catch {
      return [];
    }
  });
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDate, setNewTaskDate] = useState('2026-12-25');

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg((cur) => (cur === msg ? '' : cur)), 3200);
  };

  useEffect(() => {
    try {
      localStorage.setItem(DEADLINE_KEY, JSON.stringify(deadlines));
    } catch {
      // ignore
    }
  }, [deadlines]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Render ID photo crop preview when photoSrc / ratio changes
  useEffect(() => {
    if (!photoSrc || !photoCanvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      const canvas = photoCanvasRef.current;
      if (!canvas) return;
      const targetW = photoRatio === '3x4' ? 354 : photoRatio === '4x6' ? 472 : 500;
      const targetH = photoRatio === '3x4' ? 472 : photoRatio === '4x6' ? 709 : 500;
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      const scale = Math.max(targetW / img.width, targetH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);
    };
    img.src = photoSrc;
  }, [photoSrc, photoRatio]);

  // --- Handlers: 1. Document & Data Converters ---
  const handleDocxUpload = async (file: File, targetFormat: 'html' | 'md' | 'txt') => {
    try {
      const buf = await file.arrayBuffer();
      const res = await mammoth.convertToHtml({ arrayBuffer: buf });
      if (targetFormat === 'html') {
        setDocOutputText(res.value);
      } else if (targetFormat === 'md') {
        const md = res.value
          .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n\n')
          .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n\n')
          .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n\n')
          .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
          .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
          .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
          .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
          .replace(/<[^>]+>/g, '');
        setDocOutputText(md.trim());
      } else {
        setDocOutputText(res.value.replace(/<[^>]+>/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
      }
      flash(`Đã chuyển "${file.name}" sang ${targetFormat.toUpperCase()} thành công!`);
    } catch {
      flash('Không thể đọc tệp .docx này.');
    }
  };

  const handleMarkdownToDocx = async () => {
    const lines = docInputText.split(/\r?\n/);
    const children: Paragraph[] = lines.map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('### ')) {
        return new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(trimmed.slice(4))] });
      }
      if (trimmed.startsWith('## ')) {
        return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(trimmed.slice(3))] });
      }
      if (trimmed.startsWith('# ')) {
        return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(trimmed.slice(2))] });
      }
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return new Paragraph({ bullet: { level: 0 }, children: [new TextRun(trimmed.slice(2))] });
      }
      return new Paragraph({ children: [new TextRun(line)] });
    });
    const doc = new Document({ sections: [{ children }] });
    const blob = await Packer.toBlob(doc);
    downloadBlob(blob, 'VinaOffice_Converted.docx');
    flash('Đã xuất Markdown sang tệp Word (.docx) chuẩn!');
  };

  const handleSpreadsheetConvert = async (file: File, target: 'json' | 'md' | 'sql') => {
    try {
      const buf = await file.arrayBuffer();
      const wb = await XLSX.readAsync(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
      if (rows.length === 0) {
        setDataOutputText('// File không có dữ liệu bảng.');
        return;
      }
      const cols = Object.keys(rows[0]);
      if (target === 'json') {
        setDataOutputText(JSON.stringify(rows, null, 2));
      } else if (target === 'md') {
        const header = `| ${cols.join(' | ')} |`;
        const sep = `| ${cols.map(() => '---').join(' | ')} |`;
        const body = rows.map((r) => `| ${cols.map((c) => String(r[c] ?? '').replace(/\|/g, '/')).join(' | ')} |`);
        setDataOutputText([header, sep, ...body].join('\n'));
      } else {
        const safeTbl = sqlTableName.replace(/[^a-zA-Z0-9_]/g, '_') || 'du_lieu';
        const stmts = rows.map((r) => {
          const vals = cols.map((c) => {
            const v = r[c];
            if (typeof v === 'number') return String(v);
            return `'${String(v ?? '').replace(/'/g, "''")}'`;
          });
          return `INSERT INTO ${safeTbl} (${cols.join(', ')}) VALUES (${vals.join(', ')});`;
        });
        setDataOutputText(stmts.join('\n'));
      }
      flash(`Đã chuyển "${file.name}" (${rows.length} dòng) sang ${target.toUpperCase()}!`);
    } catch {
      flash('Lỗi đọc tệp Excel/CSV.');
    }
  };

  const handleJsonToXlsxDownload = () => {
    try {
      const parsed = JSON.parse(dataOutputText);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const ws = XLSX.utils.json_to_sheet(arr);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data');
      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      downloadBlob(
        new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        'VinaOffice_Converted.xlsx'
      );
      flash('Đã tải xuống tệp Excel (.xlsx) từ JSON!');
    } catch {
      flash('Nội dung ô kết quả chưa phải JSON hợp lệ để xuất .xlsx.');
    }
  };

  // --- Handlers: 2. PDF & Image Studio ---
  const handleAddImagesForPdf = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setSelectedImages((prev) => [...prev, { name: f.name, dataUrl: reader.result as string }]);
        }
      };
      reader.readAsDataURL(f);
    });
  };

  const handleMergeImagesToPdf = async () => {
    if (selectedImages.length === 0) return;
    setBusyPdf(true);
    try {
      const pdfDoc = await PDFDocument.create();
      for (const item of selectedImages) {
        const res = await fetch(item.dataUrl);
        const bytes = await res.arrayBuffer();
        const isPng = item.dataUrl.startsWith('data:image/png');
        const img = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
        const page = pdfDoc.addPage([595.28, 841.89]); // Standard A4 pt
        const margin = 24;
        const maxW = 595.28 - margin * 2;
        const maxH = 841.89 - margin * 2;
        const scale = Math.min(maxW / img.width, maxH / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        page.drawImage(img, { x: (595.28 - w) / 2, y: (841.89 - h) / 2, width: w, height: h });
      }
      const pdfBytes = await pdfDoc.save();
      downloadBlob(new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }), 'VinaOffice_Images_A4.pdf');
      flash(`Đã gộp ${selectedImages.length} ảnh thành 1 file PDF chuẩn A4!`);
    } catch {
      flash('Không thể gộp ảnh (ưu tiên định dạng JPG/PNG chuẩn).');
    } finally {
      setBusyPdf(false);
    }
  };

  const handleExtractPdfToImagesAndText = async (file: File) => {
    setBusyPdf(true);
    setPdfPageThumbs([]);
    setPdfTextOut('');
    try {
      const buf = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
      const thumbs: { page: number; dataUrl: string }[] = [];
      const texts: string[] = [];
      const maxPages = Math.min(pdf.numPages, 12);
      for (let p = 1; p <= maxPages; p++) {
        const page = await pdf.getPage(p);
        const textContent = await page.getTextContent();
        const lineText = textContent.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ')
          .trim();
        texts.push(`--- Trang ${p} ---\n${lineText}`);
        const viewport = page.getViewport({ scale: 1.3 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          thumbs.push({ page: p, dataUrl: canvas.toDataURL('image/png') });
        }
      }
      setPdfPageThumbs(thumbs);
      setPdfTextOut(texts.join('\n\n'));
      flash(`Đã trích xuất ${maxPages}/${pdf.numPages} trang PDF thành ảnh PNG & văn bản!`);
    } catch {
      flash('Không thể đọc tệp PDF này.');
    } finally {
      setBusyPdf(false);
    }
  };

  // --- Computations: 3. GPA ---
  const gpaStats = useMemo(() => {
    let totalCred = 0;
    let sum10 = 0;
    let sum4 = 0;
    courses.forEach((c) => {
      const cr = Math.max(0, Number(c.credits) || 0);
      const s10 = Math.max(0, Math.min(10, Number(c.score10) || 0));
      totalCred += cr;
      sum10 += s10 * cr;
      sum4 += score10To4(s10).gpa4 * cr;
    });
    const avg10 = totalCred > 0 ? sum10 / totalCred : 0;
    const avg4 = totalCred > 0 ? sum4 / totalCred : 0;
    const remCr = Math.max(1, Number(remainingCredits) || 1);
    const goal = Math.max(0, Math.min(4, Number(targetGpa4) || 3.2));
    const neededAvg4 = (goal * (totalCred + remCr) - sum4) / remCr;
    return { totalCred, avg10, avg4, neededAvg4 };
  }, [courses, remainingCredits, targetGpa4]);

  const handleExportGpaToExcelWorkspace = () => {
    if (!onCreateExcelFromGpa) return;
    const cells: Record<string, string> = {
      A1: 'Tên môn học',
      B1: 'Số tín chỉ',
      C1: 'Điểm hệ 10',
      D1: 'Điểm hệ 4',
      E1: 'Điểm chữ',
      F1: 'Tích số (TC x Hệ 4)',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {
      A1: { bold: true, bg: '#1e3a8a', color: '#ffffff' },
      B1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'center' },
      C1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'right' },
      D1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'right' },
      E1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'center' },
      F1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'right' },
    };
    courses.forEach((c, i) => {
      const r = i + 2;
      const conv = score10To4(c.score10);
      cells[`A${r}`] = c.name;
      cells[`B${r}`] = String(c.credits);
      cells[`C${r}`] = String(c.score10);
      cells[`D${r}`] = String(conv.gpa4);
      cells[`E${r}`] = conv.letter;
      cells[`F${r}`] = `=B${r}*D${r}`;
      styles[`B${r}`] = { align: 'center' };
      styles[`C${r}`] = { align: 'right' };
      styles[`D${r}`] = { align: 'right', bold: true };
      styles[`E${r}`] = { align: 'center', bold: true, color: conv.gpa4 >= 3.5 ? '#059669' : '#1d4ed8' };
      styles[`F${r}`] = { align: 'right' };
    });
    const lastR = courses.length + 2;
    cells[`A${lastR}`] = 'TỔNG KẾT GPA TÍCH LŨY';
    cells[`B${lastR}`] = `=SUM(B2:B${lastR - 1})`;
    cells[`C${lastR}`] = `=AVERAGE(C2:C${lastR - 1})`;
    cells[`D${lastR}`] = `=F${lastR}/B${lastR}`;
    cells[`E${lastR}`] = classifyGpa4(gpaStats.avg4);
    cells[`F${lastR}`] = `=SUM(F2:F${lastR - 1})`;
    ['A', 'B', 'C', 'D', 'E', 'F'].forEach((col) => {
      styles[`${col}${lastR}`] = { bold: true, bg: '#ecfdf5', align: col === 'A' ? 'left' : 'right' };
    });

    const payload: ExcelPayload = {
      activeSheetId: 'sheet_gpa',
      sheets: [
        {
          id: 'sheet_gpa',
          name: 'Bảng điểm GPA',
          cells,
          styles,
          colWidths: { A: 220, B: 95, C: 100, D: 100, E: 95, F: 140 },
        },
      ],
      chartConfig: {
        type: 'bar',
        labelCol: 'A',
        valueCol: 'C',
        startRow: 2,
        endRow: Math.max(2, courses.length + 1),
        title: 'Biểu đồ Điểm các môn học (Hệ 10)',
      },
    };
    onCreateExcelFromGpa(`Bảng điểm GPA Đại học (${gpaStats.avg4.toFixed(2)}/4.0)`, payload);
  };

  // --- Computations: 4. Text Lab ---
  const textStats = useMemo(() => {
    const clean = textLabInput.trim();
    const words = clean ? clean.split(/\s+/).length : 0;
    const chars = textLabInput.length;
    const lines = textLabInput ? textLabInput.split(/\r?\n/).length : 0;
    const speakMins = Math.max(1, Math.ceil(words / 130));
    return { words, chars, lines, speakMins };
  }, [textLabInput]);

  // --- Computations: 5. Unit Converter ---
  const unitResults = useMemo(() => {
    const v = Number(unitVal) || 0;
    if (unitCat === 'print') {
      const cmMap: Record<string, number> = { cm: 1, mm: 0.1, inch: 2.54, pt: 2.54 / 72, px: 2.54 / 96 };
      const inCm = v * (cmMap[unitFrom] || 1);
      return [
        { label: 'Centimet (cm)', val: inCm.toFixed(3) },
        { label: 'Milimet (mm)', val: (inCm * 10).toFixed(2) },
        { label: 'Inch (in)', val: (inCm / 2.54).toFixed(3) },
        { label: 'Point in ấn (pt)', val: ((inCm / 2.54) * 72).toFixed(1) },
        { label: 'Pixel 96 DPI (px)', val: Math.round((inCm / 2.54) * 96).toString() },
      ];
    }
    if (unitCat === 'vn_land') {
      const m2Map: Record<string, number> = {
        m2: 1,
        sao_bac: 360,
        sao_trung: 500,
        cong_nam: 1000,
        mau_bac: 3600,
        ha: 10000,
      };
      const m2 = v * (m2Map[unitFrom] || 1);
      return [
        { label: 'Mét vuông (m²)', val: m2.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) },
        { label: 'Sào Bắc Bộ (360 m²)', val: (m2 / 360).toFixed(3) },
        { label: 'Sào Trung Bộ (500 m²)', val: (m2 / 500).toFixed(3) },
        { label: 'Công Nam Bộ (1.000 m²)', val: (m2 / 1000).toFixed(3) },
        { label: 'Mẫu Bắc Bộ (3.600 m²)', val: (m2 / 3600).toFixed(3) },
        { label: 'Hecta (ha · 10.000 m²)', val: (m2 / 10000).toFixed(4) },
      ];
    }
    if (unitCat === 'data') {
      const bMap: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
      const bytes = v * (bMap[unitFrom] || 1);
      return [
        { label: 'Byte (B)', val: Math.round(bytes).toLocaleString('vi-VN') },
        { label: 'Kilobyte (KB)', val: (bytes / 1024).toFixed(2) },
        { label: 'Megabyte (MB)', val: (bytes / 1024 ** 2).toFixed(4) },
        { label: 'Gigabyte (GB)', val: (bytes / 1024 ** 3).toFixed(5) },
        { label: 'Terabyte (TB)', val: (bytes / 1024 ** 4).toFixed(6) },
      ];
    }
    const c = unitFrom === 'F' ? ((v - 32) * 5) / 9 : unitFrom === 'K' ? v - 273.15 : v;
    return [
      { label: 'Độ C (°C)', val: c.toFixed(2) },
      { label: 'Độ F (°F)', val: ((c * 9) / 5 + 32).toFixed(2) },
      { label: 'Độ K (Kelvin)', val: (c + 273.15).toFixed(2) },
    ];
  }, [unitCat, unitVal, unitFrom]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-6 py-2.5 sm:py-6 space-y-2.5 sm:space-y-5">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <h1 className="text-sm sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-1.5 sm:gap-2 min-w-0">
            <ArrowLeftRight className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 shrink-0" />
            <span className="sm:hidden truncate">
              {lang === 'vi' ? 'Chuyển đổi & Tiện ích (14)' : 'Converters & Tools (14)'}
            </span>
            <span className="hidden sm:inline">
              {lang === 'vi'
                ? 'Trung tâm Chuyển đổi Nâng cao & Tiện ích Sinh viên · Văn phòng'
                : 'Advanced Converters & Student / Office Utility Hub'}
            </span>
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'vi'
              ? 'Chạy trực tiếp trên trình duyệt — 100% không cần API Key, không tải dữ liệu nhạy cảm lên máy chủ ngoài.'
              : 'Runs 100% locally in your browser — zero API key required, private & instant.'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {statusMsg && (
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
          {onShareLink && (
            <button
              type="button"
              onClick={() => onShareLink(tab)}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              title="Sao chép link công cụ đang mở"
            >
              <Link2 className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">{lang === 'vi' ? 'Chia sẻ công cụ' : 'Share Tool'}</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-[11px] sm:text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
            >
              <X className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Đóng' : 'Close'}</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="sm:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{statusMsg}</span>
        </div>
      )}

      {/* Category Switcher (14 Browser-Native Converters — Single-Row Swipeable on Mobile, Full Grid on Desktop) */}
      <div className="relative flex items-start gap-1 p-1 md:p-1.5 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div
          className={`flex-1 min-w-0 ${
            mobileTabsExpanded
              ? 'grid grid-cols-2 sm:grid-cols-3 md:flex md:flex-wrap gap-1 md:gap-1.5'
              : 'flex flex-nowrap md:flex-wrap overflow-x-auto no-scrollbar gap-1 md:gap-1.5'
          }`}
        >
          {(
            [
              { id: 'vcb_fx', icon: Coins, label: 'Đổi tiền VCB Realtime', shortLabel: 'Đổi tiền VCB' },
              { id: 'weather_clock', icon: CloudSun, label: 'Thời tiết & Giờ Thế giới', shortLabel: 'Giờ & Thời tiết' },
              { id: 'doc_data', icon: FileCode2, label: 'Tài liệu & Dữ liệu', shortLabel: 'Tài liệu' },
              { id: 'pdf_image', icon: ImageIcon, label: 'PDF & Ảnh thẻ 3×4', shortLabel: 'PDF & Ảnh thẻ' },
              { id: 'img_batch', icon: Crop, label: 'Nén & Đổi ảnh Hàng loạt', shortLabel: 'Nén ảnh' },
              { id: 'qr_studio', icon: QrCode, label: 'Tạo QR & VietQR', shortLabel: 'QR & VietQR' },
              { id: 'dev_encode', icon: Code2, label: 'JSON · YAML · Base64 · SHA', shortLabel: 'JSON · Base64' },
              { id: 'vn_finance', icon: Calculator, label: 'Lương Gross⇄Net & Vay', shortLabel: 'Lương & Vay' },
              { id: 'zip_studio', icon: Archive, label: 'Nén & Giải nén .ZIP', shortLabel: 'Nén .ZIP' },
              { id: 'security_diff', icon: KeyRound, label: 'Mật khẩu · Lọc SĐT · Diff', shortLabel: 'Mật khẩu · Diff' },
              { id: 'gpa', icon: GraduationCap, label: 'Tính GPA (4.0 & 10)', shortLabel: 'Tính GPA' },
              { id: 'text_lab', icon: Sparkles, label: 'Text Lab & Đọc số tiền', shortLabel: 'Text Lab' },
              { id: 'units', icon: Ruler, label: 'Đổi Đơn vị (In ấn & Đất VN)', shortLabel: 'Đổi Đơn vị' },
              { id: 'pomodoro', icon: Clock, label: 'Pomodoro & Deadline', shortLabel: 'Pomodoro' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMobileTabsExpanded(false);
              }}
              className={`flex items-center gap-1 md:gap-1.5 px-2 md:px-2.5 py-1.5 rounded-lg text-[11px] md:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <item.icon className="w-3.5 h-3.5 shrink-0" />
              <span className="md:hidden truncate">{item.shortLabel}</span>
              <span className="hidden md:inline">{item.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setMobileTabsExpanded((prev) => !prev)}
          className={`md:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold shrink-0 border transition-colors ${
            mobileTabsExpanded
              ? 'bg-blue-600 border-blue-600 text-white'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }`}
          title={mobileTabsExpanded ? 'Thu gọn 1 hàng' : 'Xem tất cả 14 công cụ'}
          aria-expanded={mobileTabsExpanded}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>14</span>
        </button>
      </div>

      {/* TAB 1: Document & Data Converters */}
      {tab === 'doc_data' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* DOCX <-> Markdown / HTML / TXT */}
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Chuyển đổi Word (.docx) ⇄ Markdown / HTML / TXT</span>
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(['md', 'html', 'txt'] as const).map((fmt) => (
                <label
                  key={fmt}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  <span>DOCX → {fmt.toUpperCase()}</span>
                  <input
                    type="file"
                    accept=".docx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleDocxUpload(f, fmt);
                      e.target.value = '';
                    }}
                  />
                </label>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-500">Soạn Markdown → Xuất thẳng .docx</label>
                <button
                  type="button"
                  onClick={handleMarkdownToDocx}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                >
                  <Download className="w-3 h-3" />
                  <span>Xuất Markdown → .docx</span>
                </button>
              </div>
              <textarea
                rows={5}
                value={docInputText}
                onChange={(e) => setDocInputText(e.target.value)}
                className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            {docOutputText && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-600">Kết quả chuyển đổi</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(docOutputText);
                      flash('Đã sao chép kết quả!');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px]"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <textarea
                  rows={5}
                  readOnly
                  value={docOutputText}
                  className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            )}
          </div>

          {/* XLSX / CSV <-> JSON / Markdown Table / SQL INSERT */}
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Chuyển đổi Excel / CSV ⇄ JSON / Markdown / SQL INSERT</span>
            </h2>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Tên bảng SQL:</span>
              <input
                value={sqlTableName}
                onChange={(e) => setSqlTableName(e.target.value)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs w-40"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(['json', 'md', 'sql'] as const).map((target) => (
                <label
                  key={target}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>XLSX/CSV → {target.toUpperCase()}</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSpreadsheetConvert(f, target);
                      e.target.value = '';
                    }}
                  />
                </label>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500">Kết quả / Dán JSON để xuất .xlsx</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleJsonToXlsxDownload}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                  >
                    <Download className="w-3 h-3" /> JSON → .xlsx
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(dataOutputText);
                      flash('Đã sao chép dữ liệu!');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[11px]"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
              </div>
              <textarea
                rows={10}
                value={dataOutputText}
                onChange={(e) => setDataOutputText(e.target.value)}
                placeholder='[{"HoTen":"Nguyễn Văn A","Lop":"CNTT-K18","Diem":8.8}]'
                className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PDF & Image Studio */}
      {tab === 'pdf_image' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Images -> 1 PDF A4 */}
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-rose-600" />
              <span>Gộp nhiều Ảnh → 1 PDF chuẩn A4</span>
            </h2>
            <p className="text-xs text-slate-500">Chụp bài tập, CMND/CCCD, hóa đơn rồi gộp thành 1 tệp PDF gọn đẹp.</p>
            <label className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 text-xs font-semibold cursor-pointer">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>Chọn nhiều ảnh (JPG/PNG)</span>
              <input
                type="file"
                accept="image/png,image/jpeg"
                multiple
                className="hidden"
                onChange={(e) => handleAddImagesForPdf(e.target.files)}
              />
            </label>
            {selectedImages.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {selectedImages.map((img, i) => (
                  <div key={`${img.name}_${i}`} className="flex items-center justify-between text-xs px-2 py-1 rounded bg-slate-50 dark:bg-slate-800">
                    <span className="truncate flex-1">{i + 1}. {img.name}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="text-red-500 ml-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              disabled={selectedImages.length === 0 || busyPdf}
              onClick={handleMergeImagesToPdf}
              className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-semibold"
            >
              {busyPdf ? 'Đang tạo PDF...' : `Xuất PDF (${selectedImages.length} ảnh)`}
            </button>
          </div>

          {/* PDF -> PNG & Text */}
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-600" />
              <span>PDF → Ảnh PNG & Trích Văn bản</span>
            </h2>
            <p className="text-xs text-slate-500">Tách từng trang PDF thành ảnh chất lượng cao hoặc copy toàn bộ chữ.</p>
            <label className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 text-xs font-semibold cursor-pointer">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>Chọn tệp PDF</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleExtractPdfToImagesAndText(f);
                  e.target.value = '';
                }}
              />
            </label>
            {pdfPageThumbs.length > 0 && (
              <div className="grid grid-cols-3 gap-2 max-h-36 overflow-y-auto">
                {pdfPageThumbs.map((t) => (
                  <a
                    key={t.page}
                    href={t.dataUrl}
                    download={`page_${t.page}.png`}
                    className="group relative border rounded overflow-hidden"
                    title={`Tải Trang ${t.page} (.png)`}
                  >
                    <img src={t.dataUrl} alt={`Page ${t.page}`} className="w-full h-20 object-cover" />
                    <span className="absolute bottom-0 inset-x-0 bg-slate-900/75 text-white text-[10px] text-center py-0.5">
                      Trang {t.page} ⬇
                    </span>
                  </a>
                ))}
              </div>
            )}
            {pdfTextOut && (
              <textarea
                rows={4}
                readOnly
                value={pdfTextOut}
                className="w-full p-2 text-[11px] font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            )}
          </div>

          {/* ID Photo Cropper & Compressor */}
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Crop className="w-4 h-4 text-emerald-600" />
              <span>Cắt Ảnh thẻ 3×4 / 4×6 & Nén ảnh</span>
            </h2>
            <div className="flex items-center gap-1.5">
              {(['3x4', '4x6', 'square'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setPhotoRatio(r)}
                  className={`flex-1 py-1.5 rounded-md text-xs font-semibold border ${
                    photoRatio === r
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {r === '3x4' ? '3×4 cm' : r === '4x6' ? '4×6 cm' : '1:1 CV'}
                </button>
              ))}
            </div>
            <label className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
              <Upload className="w-4 h-4 text-emerald-600" />
              <span>Chọn ảnh chân dung</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const rd = new FileReader();
                  rd.onload = () => typeof rd.result === 'string' && setPhotoSrc(rd.result);
                  rd.readAsDataURL(f);
                }}
              />
            </label>
            {photoSrc && (
              <div className="space-y-2">
                <canvas ref={photoCanvasRef} className="mx-auto max-h-44 rounded border border-slate-200 shadow-xs" />
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Chất lượng nén JPEG: {photoQuality}%</span>
                  <input
                    type="range"
                    min={40}
                    max={98}
                    value={photoQuality}
                    onChange={(e) => setPhotoQuality(Number(e.target.value))}
                    className="w-28"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const canvas = photoCanvasRef.current;
                    if (!canvas) return;
                    canvas.toBlob(
                      (blob) => {
                        if (blob) downloadBlob(blob, `Anh_The_${photoRatio}.jpg`);
                      },
                      'image/jpeg',
                      photoQuality / 100
                    );
                  }}
                  className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Tải Ảnh thẻ {photoRatio} (.jpg)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: University GPA Calculator */}
      {tab === 'gpa' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Bảng điểm học phần (Thang 10 ⇄ Thang 4.0)</h2>
              <button
                type="button"
                onClick={() =>
                  setCourses((prev) => [
                    ...prev,
                    { id: `c_${Date.now()}`, name: `Môn học ${prev.length + 1}`, credits: 3, score10: 8.0 },
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm môn
              </button>
            </div>
            <div className="space-y-2">
              {courses.map((c) => {
                const conv = score10To4(c.score10);
                return (
                  <div key={c.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      value={c.name}
                      onChange={(e) =>
                        setCourses((prev) => prev.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))
                      }
                      className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={c.credits}
                      onChange={(e) =>
                        setCourses((prev) =>
                          prev.map((x) => (x.id === c.id ? { ...x, credits: Number(e.target.value) || 0 } : x))
                        )
                      }
                      className="col-span-2 px-2 py-1.5 text-xs text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      title="Số tín chỉ"
                    />
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={10}
                      value={c.score10}
                      onChange={(e) =>
                        setCourses((prev) =>
                          prev.map((x) => (x.id === c.id ? { ...x, score10: Number(e.target.value) || 0 } : x))
                        )
                      }
                      className="col-span-2 px-2 py-1.5 text-xs text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      title="Điểm hệ 10"
                    />
                    <div className="col-span-2 text-center text-xs font-bold text-blue-600 dark:text-blue-400">
                      {conv.gpa4.toFixed(1)} ({conv.letter})
                    </div>
                    <button
                      type="button"
                      onClick={() => setCourses((prev) => prev.filter((x) => x.id !== c.id))}
                      className="col-span-1 text-slate-400 hover:text-red-600 flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-600" />
              <span>Kết quả & Dự báo Học lực</span>
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40">
                <div className="text-[11px] text-slate-500">GPA Hệ 4.0</div>
                <div className="text-2xl font-extrabold text-blue-700 dark:text-blue-300 tabular-nums">
                  {gpaStats.avg4.toFixed(2)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40">
                <div className="text-[11px] text-slate-500">TB Hệ 10</div>
                <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {gpaStats.avg10.toFixed(2)}
                </div>
              </div>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <div>
                Tổng tín chỉ tích lũy: <strong>{gpaStats.totalCred} TC</strong>
              </div>
              <div>
                Xếp loại hiện tại: <strong className="text-emerald-600">{classifyGpa4(gpaStats.avg4)}</strong>
              </div>
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold">Dự báo để đạt mục tiêu tốt nghiệp</div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-500">
                  Mục tiêu GPA 4.0
                  <input
                    value={targetGpa4}
                    onChange={(e) => setTargetGpa4(e.target.value)}
                    className="mt-1 w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <label className="text-[11px] text-slate-500">
                  TC còn lại
                  <input
                    value={remainingCredits}
                    onChange={(e) => setRemainingCredits(e.target.value)}
                    className="mt-1 w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs">
                Cần đạt trung bình{' '}
                <strong className={gpaStats.neededAvg4 > 4 ? 'text-red-600' : 'text-blue-600'}>
                  {gpaStats.neededAvg4 > 4 ? '> 4.0 (Rất khó)' : Math.max(0, gpaStats.neededAvg4).toFixed(2)} / 4.0
                </strong>{' '}
                cho {remainingCredits} tín chỉ còn lại.
              </div>
            </div>
            {onCreateExcelFromGpa && (
              <button
                type="button"
                onClick={handleExportGpaToExcelWorkspace}
                className="w-full py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Tạo bảng Excel GPA ngay trong Workspace</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Text Lab & Number to VN Currency Words */}
      {tab === 'text_lab' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Xử lý Văn bản Thông minh</h2>
              <div className="text-xs text-slate-500 tabular-nums">
                {textStats.words} từ · {textStats.chars} ký tự · {textStats.lines} dòng · Thuyết trình ~{textStats.speakMins} phút
              </div>
            </div>
            <textarea
              rows={8}
              value={textLabInput}
              onChange={(e) => setTextLabInput(e.target.value)}
              className="w-full p-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'VIẾT HOA', fn: () => setTextLabInput((s) => s.toUpperCase()) },
                { label: 'viết thường', fn: () => setTextLabInput((s) => s.toLowerCase()) },
                {
                  label: 'Viết Hoa Đầu Từ',
                  fn: () => setTextLabInput((s) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())),
                },
                {
                  label: 'Xóa dòng trống',
                  fn: () => setTextLabInput((s) => s.split(/\r?\n/).filter((l) => l.trim()).join('\n')),
                },
                {
                  label: 'Xóa dòng trùng',
                  fn: () => setTextLabInput((s) => Array.from(new Set(s.split(/\r?\n/))).join('\n')),
                },
                {
                  label: 'Sắp xếp A→Z',
                  fn: () =>
                    setTextLabInput((s) =>
                      s
                        .split(/\r?\n/)
                        .sort((a, b) => a.localeCompare(b, 'vi'))
                        .join('\n')
                    ),
                },
                {
                  label: 'Đánh số 1, 2, 3',
                  fn: () =>
                    setTextLabInput((s) =>
                      s
                        .split(/\r?\n/)
                        .map((l, i) => `${i + 1}. ${l.replace(/^\d+\.\s*/, '')}`)
                        .join('\n')
                    ),
                },
                { label: 'Bỏ dấu Tiếng Việt', fn: () => setTextLabInput((s) => removeVietnameseTones(s)) },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.fn}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-slate-800 text-xs font-medium"
                >
                  {btn.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(textLabInput);
                  flash('Đã sao chép văn bản!');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold ml-auto"
              >
                Copy kết quả
              </button>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-bold">Đọc Số tiền Thành Chữ (Hợp đồng / Hóa đơn)</h2>
            <input
              type="number"
              value={moneyInput}
              onChange={(e) => setMoneyInput(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 text-xs font-medium text-blue-900 dark:text-blue-200 leading-relaxed">
              {numberToVietnameseWords(Number(moneyInput) || 0)}
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(numberToVietnameseWords(Number(moneyInput) || 0));
                flash('Đã sao chép số tiền bằng chữ!');
              }}
              className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
            >
              Sao chép chuỗi chữ
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: Multi-Unit Converter */}
      {tab === 'units' && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'print', label: 'In ấn (cm / mm / inch / pt / px)', def: 'cm' },
                { id: 'vn_land', label: 'Đất đai VN (m² / sào / công / mẫu / ha)', def: 'm2' },
                { id: 'data', label: 'Dữ liệu số (B / KB / MB / GB / TB)', def: 'MB' },
                { id: 'temp', label: 'Nhiệt độ (°C / °F / K)', def: 'C' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setUnitCat(c.id);
                  setUnitFrom(c.def);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  unitCat === c.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="number"
              value={unitVal}
              onChange={(e) => setUnitVal(e.target.value)}
              className="w-40 px-3 py-2 text-sm font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <select
              value={unitFrom}
              onChange={(e) => setUnitFrom(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {unitCat === 'print' && (
                <>
                  <option value="cm">Centimet (cm)</option>
                  <option value="mm">Milimet (mm)</option>
                  <option value="inch">Inch (in)</option>
                  <option value="pt">Point (pt)</option>
                  <option value="px">Pixel (px)</option>
                </>
              )}
              {unitCat === 'vn_land' && (
                <>
                  <option value="m2">Mét vuông (m²)</option>
                  <option value="sao_bac">Sào Bắc Bộ (360 m²)</option>
                  <option value="sao_trung">Sào Trung Bộ (500 m²)</option>
                  <option value="cong_nam">Công Nam Bộ (1.000 m²)</option>
                  <option value="mau_bac">Mẫu Bắc Bộ (3.600 m²)</option>
                  <option value="ha">Hecta (ha)</option>
                </>
              )}
              {unitCat === 'data' && (
                <>
                  <option value="B">Byte (B)</option>
                  <option value="KB">KB</option>
                  <option value="MB">MB</option>
                  <option value="GB">GB</option>
                  <option value="TB">TB</option>
                </>
              )}
              {unitCat === 'temp' && (
                <>
                  <option value="C">Độ C (°C)</option>
                  <option value="F">Độ F (°F)</option>
                  <option value="K">Kelvin (K)</option>
                </>
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {unitResults.map((r) => (
              <div key={r.label} className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] text-slate-500">{r.label}</div>
                <div className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5">{r.val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: Pomodoro & Student Deadlines */}
      {tab === 'pomodoro' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <h2 className="text-sm font-bold">Đồng hồ Tập trung Học tập · Làm việc (Pomodoro)</h2>
            <div className="flex justify-center gap-2">
              {(
                [
                  { id: 'focus', label: 'Tập trung 25p', secs: 25 * 60 },
                  { id: 'short', label: 'Nghỉ ngắn 5p', secs: 5 * 60 },
                  { id: 'long', label: 'Nghỉ dài 15p', secs: 15 * 60 },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPomoMode(m.id);
                    setSecondsLeft(m.secs);
                    setRunning(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    pomoMode === m.id ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="text-5xl font-extrabold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums py-2">
              {mins}:{secs}
            </div>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? 'Tạm dừng' : 'Bắt đầu'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(pomoMode === 'focus' ? 25 * 60 : pomoMode === 'short' ? 5 * 60 : 15 * 60);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
              </button>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-bold">Danh sách Deadline bài tập & công việc</h2>
            <div className="flex gap-2">
              <input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="VD: Nộp báo cáo thực tập..."
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                type="date"
                value={newTaskDate}
                onChange={(e) => setNewTaskDate(e.target.value)}
                className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newTaskTitle.trim()) return;
                  setDeadlines((prev) => [
                    { id: `dl_${Date.now()}`, title: newTaskTitle.trim(), dueDate: newTaskDate, done: false },
                    ...prev,
                  ]);
                  setNewTaskTitle('');
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
              >
                Thêm
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {deadlines.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"
                >
                  <label className="flex items-center gap-2 flex-1 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={d.done}
                      onChange={() =>
                        setDeadlines((prev) => prev.map((x) => (x.id === d.id ? { ...x, done: !x.done } : x)))
                      }
                      className="accent-emerald-600"
                    />
                    <span className={`text-xs truncate ${d.done ? 'line-through text-slate-400' : 'font-medium'}`}>
                      {d.title}
                    </span>
                  </label>
                  <span className="text-[11px] text-slate-500 font-mono shrink-0">{d.dueDate}</span>
                  <button
                    type="button"
                    onClick={() => setDeadlines((prev) => prev.filter((x) => x.id !== d.id))}
                    className="text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'vcb_fx' && <VcbCurrencyConverterPanel lang={lang} onStatus={flash} />}
      {tab === 'weather_clock' && <WeatherAndWorldClockPanel lang={lang} onStatus={flash} />}
      {tab === 'img_batch' && <BatchImageConverterPanel lang={lang} onStatus={setStatusMsg} />}
      {tab === 'qr_studio' && <UniversalQrStudioPanel lang={lang} onStatus={setStatusMsg} />}
      {tab === 'dev_encode' && <DataEncodeDevLabPanel lang={lang} onStatus={setStatusMsg} />}
      {tab === 'vn_finance' && <VnFinanceHrCalcPanel lang={lang} onStatus={setStatusMsg} />}
      {tab === 'zip_studio' && <ZipArchiveStudioPanel lang={lang} onStatus={setStatusMsg} />}
      {tab === 'security_diff' && <SecurityDiffUtilitiesPanel lang={lang} onStatus={setStatusMsg} />}
    </div>
  );
};
