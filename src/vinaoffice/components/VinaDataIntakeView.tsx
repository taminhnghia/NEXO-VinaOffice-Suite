import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Receipt,
  ScanLine,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, WordPayload } from '../types';
import { loadCompanyProfile } from '../utils/automationEngine';
import {
  deleteDataIntakeRecordCloud,
  subscribeDataIntakeRecords,
  upsertDataIntakeRecordCloud,
} from '../services/officeStore';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface InvoiceLedgerRow {
  id: string;
  invoiceNo: string;
  date: string;
  vendorName: string;
  taxId: string;
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  note: string;
}

interface MeetingActionItem {
  id: string;
  task: string;
  owner: string;
  deadline: string;
  priority: 'Cao' | 'Trung bình' | 'Thấp';
}

interface VinaDataIntakeViewProps {
  lang: AppLanguage;
  currentUserId?: string;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}

async function pdfFirstPageToJpegDataUrl(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 1.5 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas.toDataURL('image/jpeg', 0.88);
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

function parseNumericClean(raw: string): number {
  const cleaned = String(raw || '').replace(/[^0-9.\-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isNaN(n) ? 0 : n;
}

export const VinaDataIntakeView: React.FC<VinaDataIntakeViewProps> = ({
  lang,
  currentUserId,
  onCreateExcelDoc,
  onCreateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const company = useMemo(() => loadCompanyProfile(), []);
  const [activeTab, setActiveTab] = useState<'invoice' | 'meeting' | 'form'>('invoice');
  const [toastMsg, setToastMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [formTitle, setFormTitle] = useState(isVi ? 'Phiếu Thu thập Thông tin Khách hàng / Đăng ký' : 'Customer Intake & Registration Form');
  const [formEntries, setFormEntries] = useState<Array<{ id: string; fullName: string; email: string; phone: string; department: string; note: string; submittedAt: string }>>([]);
  const [fName, setFName] = useState('');
  const [fEmail, setFEmail] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fDept, setFDept] = useState('');
  const [fNote, setFNote] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    setErrorMsg('');
    setTimeout(() => setToastMsg(''), 3600);
  };

  // ==================== TAB 1: INVOICE / RECEIPT OCR LEDGER ====================
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [invoices, setInvoices] = useState<InvoiceLedgerRow[]>([
    {
      id: 'inv_1',
      invoiceNo: 'HD-0001842',
      date: '10/12/2026',
      vendorName: 'Công ty TNHH Thiết bị Văn phòng Minh Phát',
      taxId: '0314829105',
      subtotal: 18500000,
      vatRate: 8,
      vatAmount: 1480000,
      totalAmount: 19980000,
      note: 'Vật tư & thiết bị phòng họp',
    },
    {
      id: 'inv_2',
      invoiceNo: 'HD-0002917',
      date: '11/12/2026',
      vendorName: 'Công ty CP Hạ tầng Cloud Việt Nam',
      taxId: '0108924511',
      subtotal: 12000000,
      vatRate: 10,
      vatAmount: 1200000,
      totalAmount: 13200000,
      note: 'Thuê máy chủ sao lưu Quý 4',
    },
  ]);

  useEffect(() => {
    if (!currentUserId) return;
    const unsub = subscribeDataIntakeRecords(currentUserId, (records) => {
      if (records.length === 0) return;
      const cloudInvoices: InvoiceLedgerRow[] = [];
      for (const r of records) {
        if (r.kind !== 'invoice') continue;
        try {
          const parsed = JSON.parse(r.payloadJson) as InvoiceLedgerRow;
          if (parsed?.id) cloudInvoices.push(parsed);
        } catch {
          // ignore
        }
      }
      if (cloudInvoices.length > 0) setInvoices(cloudInvoices);
    });
    return () => unsub();
  }, [currentUserId]);

  const syncInvoiceCloud = (row: InvoiceLedgerRow) => {
    if (!currentUserId) return;
    void upsertDataIntakeRecordCloud(currentUserId, {
      id: row.id,
      kind: 'invoice',
      title: `${row.invoiceNo} - ${row.vendorName}`.slice(0, 180),
      payloadJson: JSON.stringify(row),
    }).catch(() => {});
  };

  const duplicateNos = useMemo(() => {
    const counts: Record<string, number> = {};
    invoices.forEach((r) => {
      const k = r.invoiceNo.trim().toUpperCase();
      if (k) counts[k] = (counts[k] || 0) + 1;
    });
    return new Set(Object.entries(counts).filter(([, c]) => c > 1).map(([k]) => k));
  }, [invoices]);

  const totals = useMemo(() => {
    return invoices.reduce(
      (acc, r) => ({
        sub: acc.sub + r.subtotal,
        vat: acc.vat + r.vatAmount,
        total: acc.total + r.totalAmount,
      }),
      { sub: 0, vat: 0, total: 0 }
    );
  }, [invoices]);

  const fmtVnd = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(n);

  const handleScanFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setOcrBusy(true);
    setErrorMsg('');
    const extracted: InvoiceLedgerRow[] = [];

    try {
      for (const file of Array.from(files)) {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const dataUrl = isPdf ? await pdfFirstPageToJpegDataUrl(file) : await fileToDataUrl(file);
        const mimeType = isPdf ? 'image/jpeg' : file.type || 'image/jpeg';

        const resp = await memberAuthFetch('/api/ai/excel-ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType,
            language: lang,
            hint: 'Trích xuất đúng các cột: Số hóa đơn, Ngày lập, Đơn vị bán, Mã số thuế, Tiền hàng trước thuế, Thuế GTGT, Tổng tiền thanh toán, Ghi chú.',
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || 'Quét hóa đơn thất bại.');
        }

        const rows: string[][] = Array.isArray(data?.rows) ? data.rows : [];
        const dataRows = rows.slice(1).filter((r) => Array.isArray(r) && r.some((c) => String(c || '').trim()));
        if (dataRows.length > 0) {
          // Collapse extracted line items or capture invoice summary row cleanly
          let subtotal = 0;
          let vatAmount = 0;
          let totalAmount = 0;
          let invoiceNo = file.name.replace(/\.[^.]+$/, '').slice(0, 18);
          let date = new Date().toLocaleDateString('vi-VN');
          let vendorName = data.sheetTitle || file.name;
          let taxId = '';

          dataRows.forEach((r) => {
            const joined = r.join(' ');
            if (/tổng|total/i.test(joined)) return;
            const nums = r.map(parseNumericClean).filter((n) => n > 0);
            if (r.length >= 6 && parseNumericClean(r[4]) > 0) {
              invoiceNo = r[0] || invoiceNo;
              date = r[1] || date;
              vendorName = r[2] || vendorName;
              taxId = (r[3] || '').replace(/[^0-9\-]/g, '');
              subtotal += parseNumericClean(r[4]);
              vatAmount += parseNumericClean(r[5]);
              totalAmount += parseNumericClean(r[6]) || parseNumericClean(r[4]) + parseNumericClean(r[5]);
            } else if (nums.length > 0) {
              subtotal += nums[nums.length - 1];
            }
          });

          if (totalAmount === 0) {
            vatAmount = Math.round(subtotal * 0.08);
            totalAmount = subtotal + vatAmount;
          }
          const vatRate = subtotal > 0 ? Math.round((vatAmount / subtotal) * 100) : 8;
          extracted.push({
            id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            invoiceNo,
            date,
            vendorName,
            taxId: taxId || '0310000000',
            subtotal,
            vatRate,
            vatAmount,
            totalAmount,
            note: data.summary ? String(data.summary).slice(0, 80) : `Quét từ ${file.name}`,
          });
        }
      }

      if (extracted.length > 0) {
        setInvoices((prev) => [...extracted, ...prev]);
        extracted.forEach((row) => syncInvoiceCloud(row));
        notify(
          isVi
            ? `Đã bóc tách tự động ${extracted.length} chứng từ/hóa đơn vào bảng kê!`
            : `Extracted ${extracted.length} invoices into ledger!`
        );
      } else {
        setErrorMsg(
          isVi
            ? 'Không trích xuất được dòng số liệu từ tệp. Hãy thử ảnh rõ nét hơn hoặc thêm dòng trực tiếp.'
            : 'No tabular rows extracted. Try a sharper image.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi quét OCR chứng từ.');
    } finally {
      setOcrBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportInvoicesToSheet = () => {
    const cells: Record<string, string> = {
      A1: 'Số hóa đơn',
      B1: 'Ngày lập',
      C1: 'Đơn vị bán hàng',
      D1: 'Mã số thuế',
      E1: 'Tiền hàng (VNĐ)',
      F1: 'Thuế suất (%)',
      G1: 'Tiền thuế GTGT',
      H1: 'Tổng thanh toán',
      I1: 'Ghi chú',
    };
    invoices.forEach((inv, idx) => {
      const r = idx + 2;
      cells[`A${r}`] = inv.invoiceNo;
      cells[`B${r}`] = inv.date;
      cells[`C${r}`] = inv.vendorName;
      cells[`D${r}`] = inv.taxId;
      cells[`E${r}`] = String(inv.subtotal);
      cells[`F${r}`] = String(inv.vatRate);
      cells[`G${r}`] = `=ROUND(E${r}*F${r}/100,0)`;
      cells[`H${r}`] = `=E${r}+G${r}`;
      cells[`I${r}`] = inv.note;
    });
    const lastRow = invoices.length + 1;
    const sumRow = lastRow + 1;
    cells[`A${sumRow}`] = 'TỔNG CỘNG';
    cells[`E${sumRow}`] = `=SUM(E2:E${lastRow})`;
    cells[`G${sumRow}`] = `=SUM(G2:G${lastRow})`;
    cells[`H${sumRow}`] = `=SUM(H2:H${lastRow})`;

    const payload: ExcelPayload = {
      activeSheetId: 'sh_vat_ledger',
      sheets: [
        {
          id: 'sh_vat_ledger',
          name: 'Bảng kê Hóa đơn VAT',
          cells,
          styles: {},
        },
      ],
      chartConfig: {
        type: 'bar',
        labelCol: 'C',
        valueCol: 'H',
        startRow: 2,
        endRow: lastRow,
        title: 'Chi phí theo Nhà cung cấp (VNĐ)',
      },
    };
    onCreateExcelDoc(
      `Bảng kê Hóa đơn VAT (${new Date().toLocaleDateString('vi-VN')})`,
      payload,
      'VinaData · Kế toán'
    );
    notify(isVi ? 'Đã xuất bảng kê kèm công thức =SUM() sang VinaSheet!' : 'Exported invoice ledger to VinaSheet!');
  };

  // ==================== TAB 2: SMART MEETING MINUTES + VOICE ====================
  const [meetingTitle, setMeetingTitle] = useState(
    isVi ? 'Cuộc họp Giao ban Kế hoạch Kinh doanh & Triển khai Q2' : 'Weekly Executive Alignment & Q2 Rollout Meeting'
  );
  const [meetingChair, setMeetingChair] = useState(company.representative || 'Nguyễn Minh Tuấn');
  const [meetingParticipants, setMeetingParticipants] = useState(
    'Ban Giám đốc, Phòng Kinh doanh, Phòng Kế toán, Phòng Kỹ thuật'
  );
  const [rawNotes, setRawNotes] = useState(
    isVi
      ? '- Thống nhất tăng mục tiêu doanh số quý này thêm 18% thông qua kênh B2B.\n- Phòng Kế toán hoàn tất đối soát hóa đơn đầu vào trước ngày 20/12.\n- Phòng Kỹ thuật bàn giao cổng VinaFlow phê duyệt cho toàn công ty trước thứ Sáu.\n- Phòng Kinh doanh gửi bộ hồ sơ năng lực mới cho 15 khách hàng trọng điểm.'
      : '- Align on +18% B2B quarterly revenue target.\n- Finance team to complete VAT invoice reconciliation by Dec 20.\n- Engineering to roll out approval workflows company-wide by Friday.'
  );
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  const [actionItems, setActionItems] = useState<MeetingActionItem[]>([
    { id: 'act_1', task: 'Hoàn tất đối soát hóa đơn VAT đầu vào', owner: 'Phòng Kế toán', deadline: '20/12/2026', priority: 'Cao' },
    { id: 'act_2', task: 'Bàn giao quy trình trình ký VinaFlow toàn công ty', owner: 'Phòng Kỹ thuật', deadline: '18/12/2026', priority: 'Cao' },
    { id: 'act_3', task: 'Gửi hồ sơ năng lực mới cho 15 khách hàng B2B', owner: 'Phòng Kinh doanh', deadline: '22/12/2026', priority: 'Trung bình' },
  ]);

  const toggleVoiceDictation = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg(
        isVi
          ? 'Trình duyệt hiện tại chưa hỗ trợ nhập giọng nói trực tiếp. Bạn có thể gõ hoặc dán ghi chú cuộc họp vào khung bên dưới.'
          : 'Browser speech recognition is unavailable.'
      );
      return;
    }
    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = isVi ? 'vi-VN' : 'en-US';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += `${event.results[i][0].transcript.trim()}\n`;
        }
      }
      if (transcript.trim()) {
        setRawNotes((prev) => `${prev ? `${prev}\n` : ''}- ${transcript.trim()}`);
      }
    };
    rec.onerror = () => setIsRecording(false);
    rec.onend = () => setIsRecording(false);
    recognitionRef.current = rec;
    rec.start();
    setIsRecording(true);
  };

  const handleExtractActionsFromNotes = () => {
    const lines = rawNotes
      .split(/\n+/)
      .map((l) => l.replace(/^[\-\*\•\d\.\)\s]+/, '').trim())
      .filter((l) => l.length > 8);
    if (lines.length === 0) return;

    const extracted: MeetingActionItem[] = lines.map((line, i) => {
      const ownerMatch = line.match(/(Phòng\s+[^,.;:]+|Ban\s+[^,.;:]+|Anh\s+\S+\s+\S+|Chị\s+\S+\s+\S+|Team\s+\S+)/i);
      const dateMatch = line.match(/(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|thứ\s+[A-Za-zÀ-ỹ0-9]+)/i);
      return {
        id: `act_${Date.now()}_${i}`,
        task: line,
        owner: ownerMatch ? ownerMatch[1].trim() : isVi ? 'Bộ phận phụ trách' : 'Assigned Owner',
        deadline: dateMatch ? dateMatch[1].trim() : new Date(Date.now() + (i + 3) * 86_400_000).toLocaleDateString('vi-VN'),
        priority: /gấp|khẩn|trước|hoàn tất|bàn giao/i.test(line) ? 'Cao' : 'Trung bình',
      };
    });
    setActionItems(extracted);
    notify(isVi ? `Đã tách tự động ${extracted.length} đầu việc giao nhiệm vụ!` : `Extracted ${extracted.length} action items!`);
  };

  const handleGenerateMeetingMinutesDoc = () => {
    const now = new Date();
    const dateStr = `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
    const noteLinesHtml = rawNotes
      .split(/\n+/)
      .map((l) => l.replace(/^[\-\*\•\s]+/, '').trim())
      .filter(Boolean)
      .map((l) => `<li>${l}</li>`)
      .join('');
    const actionRowsHtml = actionItems
      .map(
        (a, idx) => `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #cbd5e1;padding:7px;">${a.task}</td>
        <td style="border:1px solid #cbd5e1;padding:7px;font-weight:600;">${a.owner}</td>
        <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">${a.deadline}</td>
        <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;font-weight:700;color:${a.priority === 'Cao' ? '#dc2626' : '#1d4ed8'};">${a.priority}</td>
      </tr>`
      )
      .join('');

    const html = `
      <table style="width:100%;border:none;border-collapse:collapse;margin-bottom:14px;">
        <tr>
          <td style="width:44%;border:none;text-align:center;vertical-align:top;">
            <div style="font-weight:700;font-size:11pt;text-transform:uppercase;">${company.companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE'}</div>
            <div style="font-size:10.5pt;margin-top:4px;">Số: ${now.getFullYear()}/BBH-${String(now.getMonth() + 1).padStart(2, '0')}</div>
          </td>
          <td style="width:56%;border:none;text-align:center;vertical-align:top;">
            <div style="font-weight:700;font-size:11pt;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
            <div style="font-weight:700;font-size:11pt;text-decoration:underline;margin-top:2px;">Độc lập - Tự do - Hạnh phúc</div>
            <div style="font-style:italic;font-size:10.5pt;margin-top:6px;">${company.city || 'TP. Hồ Chí Minh'}, ${dateStr}</div>
          </td>
        </tr>
      </table>
      <h1 style="text-align:center;font-size:15pt;font-weight:700;margin:14px 0 4px 0;">BIÊN BẢN CUỘC HỌP</h1>
      <p style="text-align:center;font-weight:700;font-size:12pt;margin:0 0 14px 0;">V/v: ${meetingTitle}</p>
      <p><strong>1. Thời gian &amp; Thành phần tham dự:</strong></p>
      <ul>
        <li><strong>Chủ trì cuộc họp:</strong> ${meetingChair}</li>
        <li><strong>Thành phần tham dự:</strong> ${meetingParticipants}</li>
      </ul>
      <p><strong>2. Nội dung thảo luận &amp; Kết luận chính:</strong></p>
      <ul>${noteLinesHtml}</ul>
      <p><strong>3. Bảng Phân công Nhiệm vụ (Action Items):</strong></p>
      <table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin:10px 0 18px 0;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1;padding:7px;width:44px;">STT</th>
            <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Nội dung công việc</th>
            <th style="border:1px solid #cbd5e1;padding:7px;text-align:left;">Đơn vị / Phụ trách</th>
            <th style="border:1px solid #cbd5e1;padding:7px;width:100px;">Hạn chót</th>
            <th style="border:1px solid #cbd5e1;padding:7px;width:90px;">Ưu tiên</th>
          </tr>
        </thead>
        <tbody>${actionRowsHtml}</tbody>
      </table>
      <table style="width:100%;border:none;border-collapse:collapse;margin-top:24px;">
        <tr>
          <td style="width:50%;border:none;text-align:center;vertical-align:top;">
            <strong>THƯ KÝ CUỘC HỌP</strong><br/><span style="font-style:italic;font-size:10pt;">(Ký và ghi rõ họ tên)</span>
            <div style="height:64px;"></div>
          </td>
          <td style="width:50%;border:none;text-align:center;vertical-align:top;">
            <strong>CHỦ TRÌ CUỘC HỌP</strong><br/><span style="font-style:italic;font-size:10pt;">(Ký và ghi rõ họ tên)</span>
            <div style="height:64px;"></div>
            <strong>${meetingChair}</strong>
          </td>
        </tr>
      </table>
    `;

    const payload: WordPayload = {
      html,
      pageSize: 'A4',
      orientation: 'portrait',
      margins: 'vn_official',
      fontFamily: 'Times New Roman',
      lineSpacing: 1.35,
      headerText: '',
      footerText: `${company.companyName || 'VinaOffice'} · Biên bản họp chuẩn NĐ 30/2020`,
      showPageNumbers: true,
      pageNumberPosition: 'footer_right',
      pageNumberFormat: 'page_of_total',
      pageNumberStartAt: 1,
      differentFirstPage: false,
      viewMode: 'print',
      zoom: 100,
    };
    onCreateWordDoc(`Biên bản họp — ${meetingTitle}`, payload, 'VinaData · Biên bản');
    notify(isVi ? 'Đã tạo Biên bản họp chuẩn Nghị định 30 trong VinaDoc!' : 'Created Decree 30 meeting minutes in VinaDoc!');
  };

  const handleExportActionItemsToSheet = () => {
    const cells: Record<string, string> = {
      A1: 'STT',
      B1: 'Nhiệm vụ giao việc',
      C1: 'Người / Bộ phận phụ trách',
      D1: 'Hạn hoàn thành',
      E1: 'Ưu tiên',
      F1: 'Trạng thái',
    };
    actionItems.forEach((a, i) => {
      const r = i + 2;
      cells[`A${r}`] = String(i + 1);
      cells[`B${r}`] = a.task;
      cells[`C${r}`] = a.owner;
      cells[`D${r}`] = a.deadline;
      cells[`E${r}`] = a.priority;
      cells[`F${r}`] = 'Đang thực hiện';
    });
    onCreateExcelDoc(
      `Bảng Giao việc — ${meetingTitle.slice(0, 32)}`,
      {
        activeSheetId: 'sh_meeting_tasks',
        sheets: [{ id: 'sh_meeting_tasks', name: 'Action Items', cells, styles: {} }],
      },
      'VinaData · Giao việc'
    );
    notify(isVi ? 'Đã xuất bảng theo dõi giao việc sang VinaSheet!' : 'Exported action tracker to VinaSheet!');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            VinaData · {isVi ? 'Nhập liệu Chứng từ Tự động & Trợ lý Biên bản Họp' : 'Smart Invoice OCR & Meeting Minutes'}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            {isVi ? 'Quét Hóa đơn VAT sang VinaSheet & Tạo Biên bản Họp NĐ 30' : 'Invoice OCR to VinaSheet & Smart Meeting Minutes'}
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('invoice')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'invoice'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {isVi ? 'Quét Hóa đơn → VinaSheet' : 'Invoice OCR → Sheet'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('meeting')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'meeting'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {isVi ? 'Biên bản Họp & Giao việc' : 'Smart Meeting Minutes'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('form')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'form'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {isVi ? `Biểu mẫu Thu thập (${formEntries.length})` : `Intake Forms (${formEntries.length})`}
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="px-4 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-medium text-rose-800 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {activeTab === 'invoice' ? (
        <div className="space-y-4">
          {/* Upload Dropzone & Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ScanLine className="w-4 h-4 text-blue-600" />
                  <span>{isVi ? 'Tải lên ảnh chụp hoặc PDF Hóa đơn VAT / Biên lai' : 'Upload VAT Invoice Images or PDFs'}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isVi
                    ? 'Tự động bóc tách Số HĐ, Ngày, MST, Đơn vị bán, Tiền hàng & Thuế GTGT — phát hiện trùng hóa đơn tức thì.'
                    : 'Auto-extracts invoice number, tax ID, vendor, subtotal, and VAT with duplicate detection.'}
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                multiple
                className="hidden"
                onChange={(e) => handleScanFiles(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={ocrBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {ocrBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{ocrBusy ? (isVi ? 'Đang bóc tách...' : 'Scanning...') : isVi ? 'Chọn ảnh / PDF quét' : 'Scan Invoices'}</span>
              </button>
            </div>

            <div className="lg:col-span-5 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <div className="text-[11px] text-slate-500">{isVi ? 'Tiền hàng' : 'Subtotal'}</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{fmtVnd(totals.sub)} đ</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">{isVi ? 'Thuế GTGT' : 'VAT'}</div>
                  <div className="text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">{fmtVnd(totals.vat)} đ</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">{isVi ? 'Tổng thanh toán' : 'Grand Total'}</div>
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">{fmtVnd(totals.total)} đ</div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    setInvoices((prev) => [
                      ...prev,
                      {
                        id: `inv_${Date.now()}`,
                        invoiceNo: `HD-000${prev.length + 1}`,
                        date: new Date().toLocaleDateString('vi-VN'),
                        vendorName: 'Nhà cung cấp mới',
                        taxId: '0310000000',
                        subtotal: 5000000,
                        vatRate: 8,
                        vatAmount: 400000,
                        totalAmount: 5400000,
                        note: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Thêm dòng tay' : 'Add Row'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportInvoicesToSheet}
                  disabled={invoices.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Xuất sang VinaSheet (=SUM)' : 'Export to VinaSheet'}</span>
                </button>
              </div>
            </div>
          </div>

          {duplicateNos.size > 0 && (
            <div className="px-4 py-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isVi
                  ? `Cảnh báo trùng số hóa đơn: ${Array.from(duplicateNos).join(', ')}. Vui lòng kiểm tra trước khi hạch toán!`
                  : `Duplicate invoice numbers detected: ${Array.from(duplicateNos).join(', ')}`}
              </span>
            </div>
          )}

          {/* Editable Invoice Ledger Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 text-left font-semibold">{isVi ? 'Số HĐ' : 'Invoice #'}</th>
                  <th className="py-2.5 px-3 text-left font-semibold">{isVi ? 'Ngày' : 'Date'}</th>
                  <th className="py-2.5 px-3 text-left font-semibold">{isVi ? 'Đơn vị bán' : 'Vendor'}</th>
                  <th className="py-2.5 px-3 text-left font-semibold">MST</th>
                  <th className="py-2.5 px-3 text-right font-semibold">{isVi ? 'Tiền hàng' : 'Subtotal'}</th>
                  <th className="py-2.5 px-3 text-right font-semibold">VAT %</th>
                  <th className="py-2.5 px-3 text-right font-semibold">{isVi ? 'Tổng cộng' : 'Total'}</th>
                  <th className="py-2.5 px-2 w-9" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoices.map((inv) => {
                  const isDup = duplicateNos.has(inv.invoiceNo.trim().toUpperCase());
                  return (
                    <tr key={inv.id} className={isDup ? 'bg-amber-50/70 dark:bg-amber-950/20' : ''}>
                      <td className="py-2 px-3">
                        <input
                          value={inv.invoiceNo}
                          onChange={(e) =>
                            setInvoices((prev) => prev.map((x) => (x.id === inv.id ? { ...x, invoiceNo: e.target.value } : x)))
                          }
                          className="w-28 px-1.5 py-1 rounded border border-transparent hover:border-slate-200 focus:border-blue-500 bg-transparent font-mono text-slate-900 dark:text-white"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          value={inv.date}
                          onChange={(e) =>
                            setInvoices((prev) => prev.map((x) => (x.id === inv.id ? { ...x, date: e.target.value } : x)))
                          }
                          className="w-24 px-1.5 py-1 rounded border border-transparent hover:border-slate-200 focus:border-blue-500 bg-transparent tabular-nums text-slate-700 dark:text-slate-300"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          value={inv.vendorName}
                          onChange={(e) =>
                            setInvoices((prev) => prev.map((x) => (x.id === inv.id ? { ...x, vendorName: e.target.value } : x)))
                          }
                          className="w-full min-w-[180px] px-1.5 py-1 rounded border border-transparent hover:border-slate-200 focus:border-blue-500 bg-transparent font-medium text-slate-900 dark:text-white"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          value={inv.taxId}
                          onChange={(e) =>
                            setInvoices((prev) => prev.map((x) => (x.id === inv.id ? { ...x, taxId: e.target.value } : x)))
                          }
                          className="w-28 px-1.5 py-1 rounded border border-transparent hover:border-slate-200 focus:border-blue-500 bg-transparent font-mono text-slate-700 dark:text-slate-300"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          value={inv.subtotal}
                          onChange={(e) => {
                            const sub = Number(e.target.value) || 0;
                            const vat = Math.round((sub * inv.vatRate) / 100);
                            setInvoices((prev) =>
                              prev.map((x) =>
                                x.id === inv.id ? { ...x, subtotal: sub, vatAmount: vat, totalAmount: sub + vat } : x
                              )
                            );
                          }}
                          className="w-28 text-right px-1.5 py-1 rounded border border-transparent hover:border-slate-200 focus:border-blue-500 bg-transparent font-mono tabular-nums text-slate-900 dark:text-white"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <select
                          value={inv.vatRate}
                          onChange={(e) => {
                            const rate = Number(e.target.value);
                            const vat = Math.round((inv.subtotal * rate) / 100);
                            setInvoices((prev) =>
                              prev.map((x) =>
                                x.id === inv.id ? { ...x, vatRate: rate, vatAmount: vat, totalAmount: inv.subtotal + vat } : x
                              )
                            );
                          }}
                          className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums"
                        >
                          <option value={0}>0%</option>
                          <option value={5}>5%</option>
                          <option value={8}>8%</option>
                          <option value={10}>10%</option>
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {fmtVnd(inv.totalAmount)} đ
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setInvoices((prev) => prev.filter((x) => x.id !== inv.id));
                            if (currentUserId) void deleteDataIntakeRecordCloud(inv.id).catch(() => {});
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Tab 2: Smart Meeting Minutes & Action Tracker */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-blue-600" />
                <span>{isVi ? 'Thông tin & Ghi chú Cuộc họp' : 'Meeting Notes & Voice Dictation'}</span>
              </div>
              <button
                type="button"
                onClick={toggleVoiceDictation}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  isRecording
                    ? 'bg-rose-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {isRecording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{isRecording ? (isVi ? 'Dừng ghi âm' : 'Stop') : isVi ? 'Đọc giọng nói' : 'Dictate'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Tiêu đề cuộc họp' : 'Meeting Title'}
                </label>
                <input
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {isVi ? 'Chủ trì cuộc họp' : 'Chair'}
                  </label>
                  <input
                    value={meetingChair}
                    onChange={(e) => setMeetingChair(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {isVi ? 'Thành phần tham dự' : 'Attendees'}
                  </label>
                  <input
                    value={meetingParticipants}
                    onChange={(e) => setMeetingParticipants(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Ghi chú nhanh nội dung & kết luận (mỗi dòng 1 ý)' : 'Raw Meeting Notes (one point per line)'}
                </label>
                <textarea
                  rows={7}
                  value={rawNotes}
                  onChange={(e) => setRawNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white leading-relaxed"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleExtractActionsFromNotes}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isVi ? 'Tách bảng Giao việc tự động' : 'Auto-Extract Action Items'}</span>
              </button>
              <button
                type="button"
                onClick={handleGenerateMeetingMinutesDoc}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất Biên bản NĐ 30 (VinaDoc)' : 'Create Minutes in VinaDoc'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3.5 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-600" />
                <span>{isVi ? `Bảng Giao việc sau cuộc họp (${actionItems.length})` : `Action Items (${actionItems.length})`}</span>
              </div>
              <button
                type="button"
                onClick={handleExportActionItemsToSheet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất sang VinaSheet' : 'Export to Sheet'}</span>
              </button>
            </div>

            <div className="space-y-2 flex-1 overflow-y-auto max-h-[340px]">
              {actionItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 space-y-2"
                >
                  <div className="flex items-start gap-2">
                    <input
                      value={item.task}
                      onChange={(e) =>
                        setActionItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, task: e.target.value } : x)))
                      }
                      className="flex-1 text-xs font-semibold bg-transparent text-slate-900 dark:text-white focus:outline-none border-b border-transparent focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setActionItems((prev) => prev.filter((x) => x.id !== item.id))}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      value={item.owner}
                      onChange={(e) =>
                        setActionItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, owner: e.target.value } : x)))
                      }
                      placeholder={isVi ? 'Phụ trách' : 'Owner'}
                      className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                    />
                    <input
                      value={item.deadline}
                      onChange={(e) =>
                        setActionItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, deadline: e.target.value } : x)))
                      }
                      placeholder={isVi ? 'Hạn chót' : 'Deadline'}
                      className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                    />
                    <select
                      value={item.priority}
                      onChange={(e) =>
                        setActionItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, priority: e.target.value as MeetingActionItem['priority'] } : x
                          )
                        )
                      }
                      className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                    >
                      <option value="Cao">Ưu tiên Cao</option>
                      <option value="Trung bình">Trung bình</option>
                      <option value="Thấp">Thấp</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setActionItems((prev) => [
                  ...prev,
                  {
                    id: `act_${Date.now()}`,
                    task: isVi ? 'Đầu việc mới cần triển khai' : 'New action item',
                    owner: isVi ? 'Nhân sự phụ trách' : 'Assignee',
                    deadline: new Date(Date.now() + 5 * 86_400_000).toLocaleDateString('vi-VN'),
                    priority: 'Trung bình',
                  },
                ])
              }
              className="w-full py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600"
            >
              + {isVi ? 'Thêm đầu việc mới' : 'Add Action Item'}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'form' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-teal-600" />
                <span>{isVi ? 'Biểu mẫu Nhập liệu Trực tuyến' : 'Live Intake Form'}</span>
              </div>
            </div>
            <input
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
            <div className="space-y-2.5 pt-1">
              <input
                type="text"
                placeholder={isVi ? 'Họ và tên *' : 'Full name *'}
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  placeholder="Email"
                  value={fEmail}
                  onChange={(e) => setFEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <input
                  type="tel"
                  placeholder={isVi ? 'Số điện thoại' : 'Phone'}
                  value={fPhone}
                  onChange={(e) => setFPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <input
                type="text"
                placeholder={isVi ? 'Đơn vị / Phòng ban' : 'Company / Department'}
                value={fDept}
                onChange={(e) => setFDept(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <textarea
                rows={2}
                placeholder={isVi ? 'Nội dung yêu cầu / Ghi chú...' : 'Notes / Request details...'}
                value={fNote}
                onChange={(e) => setFNote(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={() => {
                  if (!fName.trim()) {
                    setErrorMsg(isVi ? 'Vui lòng nhập Họ và tên.' : 'Please enter full name.');
                    return;
                  }
                  const entry = {
                    id: `frm_${Date.now()}`,
                    fullName: fName.trim(),
                    email: fEmail.trim(),
                    phone: fPhone.trim(),
                    department: fDept.trim(),
                    note: fNote.trim(),
                    submittedAt: new Date().toLocaleString('vi-VN'),
                  };
                  setFormEntries((prev) => [entry, ...prev]);
                  setFName('');
                  setFEmail('');
                  setFPhone('');
                  setFDept('');
                  setFNote('');
                  notify(isVi ? 'Đã ghi nhận phản hồi mới vào danh sách!' : 'Response recorded!');
                }}
                className="w-full py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVi ? 'Gửi phản hồi vào bảng tổng hợp' : 'Submit Response'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? `Phản hồi đã thu thập (${formEntries.length})` : `Collected Responses (${formEntries.length})`}
              </div>
              <button
                type="button"
                disabled={formEntries.length === 0}
                onClick={() => {
                  const cells: Record<string, string> = {
                    A1: 'STT',
                    B1: 'Họ và tên',
                    C1: 'Email',
                    D1: 'Số điện thoại',
                    E1: 'Đơn vị / Phòng ban',
                    F1: 'Ghi chú',
                    G1: 'Thời gian gửi',
                  };
                  const styles: Record<string, { bold?: boolean; bg?: string }> = {};
                  ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1'].forEach((k) => {
                    styles[k] = { bold: true, bg: '#e2e8f0' };
                  });
                  formEntries.forEach((row, idx) => {
                    const r = idx + 2;
                    cells[`A${r}`] = String(idx + 1);
                    cells[`B${r}`] = row.fullName;
                    cells[`C${r}`] = row.email;
                    cells[`D${r}`] = row.phone;
                    cells[`E${r}`] = row.department;
                    cells[`F${r}`] = row.note;
                    cells[`G${r}`] = row.submittedAt;
                  });
                  onCreateExcelDoc(
                    formTitle || 'Tổng hợp Biểu mẫu VinaData',
                    {
                      activeSheetId: 'sh_form_1',
                      sheets: [{ id: 'sh_form_1', name: 'Phản hồi', cells, styles }],
                    },
                    'VinaData'
                  );
                  notify(isVi ? 'Đã đẩy toàn bộ phản hồi sang bảng tính VinaSheet!' : 'Exported responses to VinaSheet!');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất sang VinaSheet' : 'Export to VinaSheet'}</span>
              </button>
            </div>
            {formEntries.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                {isVi ? 'Điền thông tin ở khung bên trái để thu thập và xuất sang VinaSheet 1 chạm.' : 'Submit an entry on the left to start collecting.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800 text-left text-[11px] text-slate-500">
                      <th className="p-2">{isVi ? 'Họ tên' : 'Name'}</th>
                      <th className="p-2">Email / SĐT</th>
                      <th className="p-2">{isVi ? 'Đơn vị' : 'Dept'}</th>
                      <th className="p-2">{isVi ? 'Ghi chú' : 'Note'}</th>
                      <th className="p-2 w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {formEntries.map((row) => (
                      <tr key={row.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="p-2 font-semibold text-slate-900 dark:text-white">{row.fullName}</td>
                        <td className="p-2 text-slate-600 dark:text-slate-300">
                          <div>{row.email || '—'}</div>
                          <div className="text-[10.5px] text-slate-400">{row.phone}</div>
                        </td>
                        <td className="p-2 text-slate-600 dark:text-slate-300">{row.department || '—'}</td>
                        <td className="p-2 text-slate-500">{row.note || '—'}</td>
                        <td className="p-2">
                          <button
                            type="button"
                            onClick={() => setFormEntries((prev) => prev.filter((x) => x.id !== row.id))}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
