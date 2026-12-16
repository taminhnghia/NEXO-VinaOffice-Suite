import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  BellRing,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Mail,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';
import { loadCompanyProfile } from '../utils/automationEngine';

/* ============================================================================
 * FEATURE 1: VINAFORM & THU THẬP DỮ LIỆU QUA QR (HỖ TRỢ NGOẠI TUYẾN)
 * ========================================================================== */

interface FormFieldDef {
  id: string;
  label: string;
  type: 'text' | 'number' | 'phone' | 'email' | 'date' | 'select';
  required: boolean;
  options?: string[];
}

interface FormSubmissionRow {
  id: string;
  submittedAt: number;
  offlineQueued: boolean;
  values: Record<string, string>;
}

interface VinaFormConfig {
  id: string;
  title: string;
  subtitle: string;
  docTemplateKind: 'contract' | 'handover' | 'registration';
  fields: FormFieldDef[];
  submissions: FormSubmissionRow[];
}

const VINAFORM_STORAGE_KEY = 'vinaoffice_vinaform_qr_v1';

const DEFAULT_FORMS: VinaFormConfig[] = [
  {
    id: 'form_contract_intake',
    title: 'Thu thập thông tin Khách hàng ký Hợp đồng',
    subtitle: 'Quét QR tại quầy hoặc gửi Zalo — dữ liệu tự đổ vào VinaSheet và sinh Hợp đồng VinaDoc.',
    docTemplateKind: 'contract',
    fields: [
      { id: 'f_name', label: 'Họ và tên / Tên doanh nghiệp', type: 'text', required: true },
      { id: 'f_id', label: 'Số CCCD / Mã số thuế', type: 'text', required: true },
      { id: 'f_phone', label: 'Số điện thoại', type: 'phone', required: true },
      { id: 'f_email', label: 'Email nhận hồ sơ', type: 'email', required: false },
      { id: 'f_pkg', label: 'Gói dịch vụ / Hạng mục', type: 'select', required: true, options: ['VinaOffice Pro Cá nhân', 'VinaOffice Doanh nghiệp', 'Tư vấn Triển khai Riêng'] },
      { id: 'f_value', label: 'Giá trị dự kiến (VNĐ)', type: 'number', required: true },
    ],
    submissions: [
      {
        id: 'sub_1',
        submittedAt: Date.now() - 3600_000 * 4,
        offlineQueued: false,
        values: {
          f_name: 'Công ty TNHH Thương mại An Thịnh',
          f_id: '0316928410',
          f_phone: '0908 412 889',
          f_email: 'ketoan@anthinh.vn',
          f_pkg: 'VinaOffice Doanh nghiệp',
          f_value: '24000000',
        },
      },
      {
        id: 'sub_2',
        submittedAt: Date.now() - 3600_000 * 1.5,
        offlineQueued: false,
        values: {
          f_name: 'Nguyễn Hoàng Nam',
          f_id: '079092004821',
          f_phone: '0913 775 204',
          f_email: 'nam.nguyen@viettech.vn',
          f_pkg: 'VinaOffice Pro Cá nhân',
          f_value: '1800000',
        },
      },
    ],
  },
  {
    id: 'form_asset_inventory',
    title: 'Kiểm kê Tài sản & Thiết bị Hiện trường',
    subtitle: 'Hoạt động ngay cả khi mất mạng ở kho/xưởng, tự đồng bộ bảng kiểm kê về VinaSheet.',
    docTemplateKind: 'handover',
    fields: [
      { id: 'a_code', label: 'Mã tài sản', type: 'text', required: true },
      { id: 'a_name', label: 'Tên thiết bị / Vật tư', type: 'text', required: true },
      { id: 'a_dept', label: 'Phòng ban quản lý', type: 'select', required: true, options: ['Hành chính', 'Kinh doanh', 'Kỹ thuật', 'Kho vận'] },
      { id: 'a_qty', label: 'Số lượng thực kiểm', type: 'number', required: true },
      { id: 'a_cond', label: 'Tình trạng', type: 'select', required: true, options: ['Tốt', 'Cần bảo trì', 'Hư hỏng'] },
    ],
    submissions: [
      {
        id: 'sub_a1',
        submittedAt: Date.now() - 7200_000,
        offlineQueued: false,
        values: {
          a_code: 'TS-2026-019',
          a_name: 'Máy chiếu Hội thảo 4K',
          a_dept: 'Hành chính',
          a_qty: '2',
          a_cond: 'Tốt',
        },
      },
    ],
  },
];

function colIndexToLetter(idx: number): string {
  let n = idx;
  let res = '';
  while (n >= 0) {
    res = String.fromCharCode((n % 26) + 65) + res;
    n = Math.floor(n / 26) - 1;
  }
  return res;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface VinaFormQrPanelProps {
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}

export const VinaFormQrPanel: React.FC<VinaFormQrPanelProps> = ({
  lang,
  onCreateExcelDoc,
  onCreateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const company = useMemo(() => loadCompanyProfile(), []);
  const [forms, setForms] = useState<VinaFormConfig[]>(() => {
    try {
      const raw = localStorage.getItem(VINAFORM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_FORMS;
  });

  const [activeFormId, setActiveFormId] = useState<string>(forms[0]?.id || DEFAULT_FORMS[0].id);
  const activeForm = useMemo(
    () => forms.find((f) => f.id === activeFormId) || forms[0],
    [forms, activeFormId]
  );

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [offlineCaptureMode, setOfflineCaptureMode] = useState(false);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<FormFieldDef['type']>('text');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(VINAFORM_STORAGE_KEY, JSON.stringify(forms));
    } catch {
      // ignore quota
    }
  }, [forms]);

  const formShareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.vinaoffice.asia';
    return `${origin}/?view=app&vinaform=${encodeURIComponent(activeForm.id)}`;
  }, [activeForm.id]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(formShareUrl, {
      width: 200,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [formShareUrl]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleAddField = () => {
    const label = newFieldLabel.trim();
    if (!label) return;
    const nextField: FormFieldDef = {
      id: `f_${Date.now().toString(36)}`,
      label,
      type: newFieldType,
      required: false,
      options: newFieldType === 'select' ? ['Lựa chọn 1', 'Lựa chọn 2', 'Lựa chọn 3'] : undefined,
    };
    setForms((prev) =>
      prev.map((f) => (f.id === activeForm.id ? { ...f, fields: [...f.fields, nextField] } : f))
    );
    setNewFieldLabel('');
    showToast(isVi ? `Đã thêm trường "${label}" vào biểu mẫu.` : `Added field "${label}".`);
  };

  const handleRemoveField = (fieldId: string) => {
    setForms((prev) =>
      prev.map((f) =>
        f.id === activeForm.id ? { ...f, fields: f.fields.filter((x) => x.id !== fieldId) } : f
      )
    );
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = activeForm.fields.find((f) => f.required && !(draftValues[f.id] || '').trim());
    if (missing) {
      showToast(
        isVi ? `Vui lòng nhập trường bắt buộc: ${missing.label}` : `Required field: ${missing.label}`
      );
      return;
    }
    const newRow: FormSubmissionRow = {
      id: `sub_${Date.now().toString(36)}`,
      submittedAt: Date.now(),
      offlineQueued: offlineCaptureMode,
      values: { ...draftValues },
    };
    setForms((prev) =>
      prev.map((f) =>
        f.id === activeForm.id ? { ...f, submissions: [newRow, ...f.submissions] } : f
      )
    );
    setDraftValues({});
    showToast(
      offlineCaptureMode
        ? isVi
          ? 'Đã lưu vào hàng đợi ngoại tuyến (tự đồng bộ khi có mạng).'
          : 'Saved to offline queue.'
        : isVi
        ? 'Đã ghi nhận bản ghi mới vào biểu mẫu.'
        : 'Response recorded.'
    );
  };

  const handleSyncOfflineQueue = () => {
    const queuedCount = activeForm.submissions.filter((s) => s.offlineQueued).length;
    if (queuedCount === 0) {
      showToast(isVi ? 'Tất cả bản ghi đã đồng bộ xong.' : 'All entries are already synced.');
      return;
    }
    setForms((prev) =>
      prev.map((f) =>
        f.id === activeForm.id
          ? { ...f, submissions: f.submissions.map((s) => ({ ...s, offlineQueued: false })) }
          : f
      )
    );
    showToast(
      isVi
        ? `Đã đồng bộ thành công ${queuedCount} bản ghi từ hàng đợi ngoại tuyến.`
        : `Synced ${queuedCount} offline entries.`
    );
  };

  const handleExportToVinaSheet = () => {
    const cells: Record<string, string> = {};
    const styles: ExcelPayload['sheets'][0]['styles'] = {};

    cells['A1'] = activeForm.title.toUpperCase();
    styles['A1'] = { bold: true, fontSize: 13, color: '#064e3b' };

    const headers = ['STT', 'Thời gian gửi', ...activeForm.fields.map((f) => f.label)];
    headers.forEach((h, idx) => {
      const ref = `${colIndexToLetter(idx)}3`;
      cells[ref] = h;
      styles[ref] = { bold: true, bg: '#ecfdf5', color: '#065f46', border: 'all', align: 'center' };
    });

    activeForm.submissions.forEach((sub, rIdx) => {
      const rowNum = 4 + rIdx;
      cells[`A${rowNum}`] = String(rIdx + 1);
      styles[`A${rowNum}`] = { align: 'center', border: 'all' };
      cells[`B${rowNum}`] = new Date(sub.submittedAt).toLocaleString('vi-VN');
      styles[`B${rowNum}`] = { border: 'all' };
      activeForm.fields.forEach((f, fIdx) => {
        const ref = `${colIndexToLetter(fIdx + 2)}${rowNum}`;
        cells[ref] = sub.values[f.id] || '';
        styles[ref] = {
          border: 'all',
          format: f.type === 'number' ? 'number' : 'general',
          align: f.type === 'number' ? 'right' : 'left',
        };
      });
    });

    const totalRow = 4 + activeForm.submissions.length;
    cells[`A${totalRow}`] = 'TỔNG CỘNG';
    styles[`A${totalRow}`] = { bold: true, bg: '#f8fafc', border: 'all' };
    cells[`B${totalRow}`] = `${activeForm.submissions.length} bản ghi`;
    styles[`B${totalRow}`] = { bold: true, bg: '#f8fafc', border: 'all' };

    activeForm.fields.forEach((f, fIdx) => {
      if (f.type === 'number' && activeForm.submissions.length > 0) {
        const col = colIndexToLetter(fIdx + 2);
        const ref = `${col}${totalRow}`;
        cells[ref] = `=SUM(${col}4:${col}${totalRow - 1})`;
        styles[ref] = { bold: true, bg: '#f8fafc', border: 'all', format: 'number', align: 'right' };
      }
    });

    const payload: ExcelPayload = {
      activeSheetId: 'sheet_vinaform',
      sheets: [
        {
          id: 'sheet_vinaform',
          name: 'Dữ liệu VinaForm',
          cells,
          styles,
          colWidths: { A: 60, B: 160 },
          freezeRow1: false,
          freezeRows: 3,
        },
      ],
    };

    onCreateExcelDoc(
      `VinaForm · ${activeForm.title}`,
      payload,
      'VinaForm & QR'
    );
    showToast(isVi ? 'Đã đổ toàn bộ dữ liệu sang bảng tính VinaSheet!' : 'Exported responses to VinaSheet!');
  };

  const handleGenerateWordBatch = () => {
    const rowsHtml = activeForm.submissions
      .map((sub, idx) => {
        const detailsList = activeForm.fields
          .map(
            (f) =>
              `<tr><td style="border:1px solid #cbd5e1;padding:6px 10px;font-weight:600;width:38%;background:#f8fafc;">${escapeHtml(
                f.label
              )}</td><td style="border:1px solid #cbd5e1;padding:6px 10px;">${escapeHtml(
                sub.values[f.id] || '—'
              )}</td></tr>`
          )
          .join('');
        return `
          <section style="margin-bottom:24px;${idx > 0 ? 'page-break-before:always;' : ''}">
            <p style="text-align:center;font-weight:700;font-size:13pt;margin:0;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
            <p style="text-align:center;font-weight:600;font-size:12pt;margin:2px 0 14px;">Độc lập - Tự do - Hạnh phúc</p>
            <h2 style="text-align:center;font-size:15pt;color:#064e3b;margin:0 0 6px;">${
              activeForm.docTemplateKind === 'contract'
                ? 'HỢP ĐỒNG CUNG CẤP DỊCH VỤ / BẢN XÁC NHẬN'
                : 'BIÊN BẢN GHI NHẬN HIỆN TRƯỜNG'
            } — HỒ SƠ #${idx + 1}</h2>
            <p style="text-align:center;font-size:11pt;color:#475569;margin:0 0 16px;">Đơn vị tiếp nhận: ${escapeHtml(
              company.companyName || 'Công ty TNHH VinaOffice Việt Nam'
            )} · Thời gian thu thập: ${new Date(sub.submittedAt).toLocaleString('vi-VN')}</p>
            <table style="width:100%;border-collapse:collapse;font-size:12pt;margin-bottom:18px;">
              <tbody>${detailsList}</tbody>
            </table>
            <table style="width:100%;border-collapse:collapse;margin-top:28px;text-align:center;font-size:12pt;">
              <tr>
                <td style="width:50%;font-weight:700;">ĐẠI DIỆN KHÁCH HÀNG / BÊN GIAO<br/><span style="font-weight:400;font-style:italic;font-size:10.5pt;">(Ký, ghi rõ họ tên)</span></td>
                <td style="width:50%;font-weight:700;">ĐẠI DIỆN ĐƠN VỊ TIẾP NHẬN<br/><span style="font-weight:400;font-style:italic;font-size:10.5pt;">(Ký, đóng dấu xác nhận)</span></td>
              </tr>
            </table>
          </section>`;
      })
      .join('');

    const payload: WordPayload = {
      html: rowsHtml || '<p>Chưa có bản ghi nào để trộn tài liệu.</p>',
      fontFamily: 'Times New Roman',
      pageSize: 'A4',
      orientation: 'portrait',
      margins: 'vn_official',
      lineSpacing: 1.35,
      zoom: 100,
      showPageNumbers: true,
      pageNumberPosition: 'footer_right',
    };

    onCreateWordDoc(
      `Hồ sơ tự sinh · ${activeForm.title} (${activeForm.submissions.length} bản)`,
      payload,
      'VinaForm & QR'
    );
    showToast(
      isVi
        ? `Đã sinh hàng loạt ${activeForm.submissions.length} bộ hồ sơ sang VinaDoc!`
        : `Generated ${activeForm.submissions.length} VinaDoc records!`
    );
  };

  const offlinePendingCount = activeForm.submissions.filter((s) => s.offlineQueued).length;

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'VinaForm & Thu thập Dữ liệu QR (Hỗ trợ Ngoại tuyến)' : 'VinaForm & Offline QR Intake'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Tạo biểu mẫu QR trong 10 giây, nhận dữ liệu ngay cả khi mất mạng, tự đổ về VinaSheet và sinh hợp đồng VinaDoc hàng loạt.'
              : 'Build QR forms, capture field entries offline, and send straight to VinaSheet or batch VinaDoc contracts.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportToVinaSheet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{isVi ? 'Đổ về VinaSheet' : 'Export to VinaSheet'}</span>
          </button>
          <button
            type="button"
            onClick={handleGenerateWordBatch}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>{isVi ? 'Sinh hồ sơ VinaDoc hàng loạt' : 'Batch Generate VinaDoc'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Template Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {forms.map((form) => (
          <button
            key={form.id}
            type="button"
            onClick={() => {
              setActiveFormId(form.id);
              setDraftValues({});
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              form.id === activeForm.id
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
            }`}
          >
            {form.title} ({form.submissions.length})
          </button>
        ))}
      </div>

      {/* Main 12-Col Grid: Form Builder + QR Preview & Live Fill */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Form Structure & Field Editor */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Cấu trúc trường dữ liệu' : 'Form Fields'}
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {activeForm.fields.length} {isVi ? 'trường' : 'fields'}
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeForm.fields.map((field) => (
                <div key={field.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {field.label} {field.required ? '*' : ''}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {field.type} {field.options ? `· ${field.options.join(' / ')}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveField(field.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    title={isVi ? 'Xóa trường' : 'Remove field'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder={isVi ? 'Tên trường mới (VD: Địa chỉ giao hàng)...' : 'New field label...'}
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
              <select
                value={newFieldType}
                onChange={(e) => setNewFieldType(e.target.value as FormFieldDef['type'])}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="text">Văn bản</option>
                <option value="number">Số liệu</option>
                <option value="phone">Điện thoại</option>
                <option value="email">Email</option>
                <option value="date">Ngày tháng</option>
                <option value="select">Danh sách chọn</option>
              </select>
              <button
                type="button"
                onClick={handleAddField}
                className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVi ? 'Thêm' : 'Add'}</span>
              </button>
            </div>
          </div>

          {/* QR Code & Offline Mode Panel */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-32 h-32 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2 flex items-center justify-center shrink-0">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="VinaForm QR Code" className="w-full h-full object-contain" />
              ) : (
                <QrCode className="w-12 h-12 text-slate-400" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2.5 text-center sm:text-left">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? 'Mã QR thu thập hiện trường' : 'Field Intake QR Code'}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {isVi
                  ? 'In mã QR dán tại quầy, kho hàng hoặc gửi nhóm chat. Dữ liệu nhập xong tự đồng bộ.'
                  : 'Print or share this QR code to collect structured field records.'}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(formShareUrl);
                    showToast(isVi ? 'Đã sao chép liên kết biểu mẫu.' : 'Form link copied.');
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Sao chép link' : 'Copy link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOfflineCaptureMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                    offlineCaptureMode
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>{offlineCaptureMode ? 'Đang bật Ngoại tuyến' : 'Chế độ Ngoại tuyến'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Form Fill + Live Submissions Table */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleSubmitEntry}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{isVi ? 'Nhập liệu trực tiếp / Xem trước biểu mẫu' : 'Live Form Entry'}</span>
              </h3>
              {offlinePendingCount > 0 && (
                <button
                  type="button"
                  onClick={handleSyncOfflineQueue}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 text-[11px] font-semibold"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Đồng bộ {offlinePendingCount} mục ngoại tuyến</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeForm.fields.map((f) => (
                <div key={f.id} className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    {f.label} {f.required ? <span className="text-rose-500">*</span> : null}
                  </label>
                  {f.type === 'select' && f.options ? (
                    <select
                      value={draftValues[f.id] || ''}
                      onChange={(e) => setDraftValues((prev) => ({ ...prev, [f.id]: e.target.value }))}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="">{isVi ? '-- Chọn --' : '-- Select --'}</option>
                      {f.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : 'text'}
                      value={draftValues[f.id] || ''}
                      onChange={(e) => setDraftValues((prev) => ({ ...prev, [f.id]: e.target.value }))}
                      className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isVi ? 'Gửi dữ liệu vào kho' : 'Submit Record'}</span>
              </button>
            </div>
          </form>

          {/* Submissions Data Grid */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? 'Bản ghi đã thu thập' : 'Collected Responses'} ({activeForm.submissions.length})
              </span>
              <span className="text-[11px] text-slate-500">
                {isVi ? 'Sẵn sàng đổ VinaSheet / VinaDoc' : 'Ready for Sheet & Doc export'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">#</th>
                    {activeForm.fields.slice(0, 4).map((f) => (
                      <th key={f.id} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                        {f.label}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeForm.submissions.map((sub, idx) => (
                    <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 tabular-nums text-slate-500">{idx + 1}</td>
                      {activeForm.fields.slice(0, 4).map((f) => (
                        <td key={f.id} className="py-2.5 px-3 text-slate-800 dark:text-slate-200 max-w-[180px] truncate">
                          {sub.values[f.id] || '—'}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 whitespace-nowrap text-[11px] font-medium">
                        {sub.offlineQueued ? (
                          <span className="text-amber-700 dark:text-amber-400">Chờ đồng bộ mạng</span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400">Đã đồng bộ</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * FEATURE 2: KÝ SỐ HÀNG LOẠT & NHẮC KÝ TỰ ĐỘNG
 * ========================================================================== */

interface BulkSignRecipient {
  id: string;
  fullName: string;
  email: string;
  roleTitle: string;
  status: 'pending' | 'viewed' | 'signed' | 'overdue';
  signedAt?: number;
  sha256Seal?: string;
  remindersSent: number;
  lastRemindedAt?: number;
}

interface BulkSignCampaign {
  id: string;
  title: string;
  docTitle: string;
  deadline: string;
  reminderSchedule: 'daily_9am' | 'before_24h' | 'before_48h';
  autoRemindEnabled: boolean;
  recipients: BulkSignRecipient[];
}

const BULK_SIGN_STORAGE_KEY = 'vinaoffice_bulksign_campaigns_v1';

async function sha256Short(text: string): Promise<string> {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 24)
      .toUpperCase();
  } catch {
    return `VN${Date.now().toString(16).toUpperCase()}`;
  }
}

const INITIAL_CAMPAIGNS: BulkSignCampaign[] = [
  {
    id: 'camp_nda_2026',
    title: 'Đợt ký Thỏa thuận Bảo mật (NDA) Q4/2026',
    docTitle: 'Thỏa thuận Bảo mật Thông tin Doanh nghiệp (Chuẩn NĐ 30)',
    deadline: '2026-12-20',
    reminderSchedule: 'daily_9am',
    autoRemindEnabled: true,
    recipients: [
      {
        id: 'r_1',
        fullName: 'Trần Minh Khôi',
        email: 'khoi.tran@company.vn',
        roleTitle: 'Trưởng phòng Kinh doanh',
        status: 'signed',
        signedAt: Date.now() - 86400_000,
        sha256Seal: 'A8F29C14E7B031D59A42C81E',
        remindersSent: 1,
      },
      {
        id: 'r_2',
        fullName: 'Lê Ngọc Phương Anh',
        email: 'anh.le@company.vn',
        roleTitle: 'Kế toán trưởng',
        status: 'viewed',
        remindersSent: 1,
        lastRemindedAt: Date.now() - 14400_000,
      },
      {
        id: 'r_3',
        fullName: 'Phạm Quốc Bảo',
        email: 'bao.pham@partner.vn',
        roleTitle: 'Giám đốc Đối tác Cung ứng',
        status: 'pending',
        remindersSent: 0,
      },
      {
        id: 'r_4',
        fullName: 'Võ Thị Thanh Hương',
        email: 'huong.vo@company.vn',
        roleTitle: 'Chuyên viên Nhân sự',
        status: 'overdue',
        remindersSent: 2,
        lastRemindedAt: Date.now() - 43200_000,
      },
    ],
  },
];

export interface VinaBulkSignPanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}

export const VinaBulkSignPanel: React.FC<VinaBulkSignPanelProps> = ({
  lang,
  allDocs,
  onCreateExcelDoc,
  onCreateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const [campaigns, setCampaigns] = useState<BulkSignCampaign[]>(() => {
    try {
      const raw = localStorage.getItem(BULK_SIGN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_CAMPAIGNS;
  });

  const [activeId, setActiveId] = useState<string>(campaigns[0]?.id || INITIAL_CAMPAIGNS[0].id);
  const campaign = useMemo(
    () => campaigns.find((c) => c.id === activeId) || campaigns[0],
    [campaigns, activeId]
  );

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BulkSignRecipient['status']>('all');
  const [toast, setToast] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(BULK_SIGN_STORAGE_KEY, JSON.stringify(campaigns));
    } catch {
      // ignore
    }
  }, [campaigns]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);

  const signedCount = campaign.recipients.filter((r) => r.status === 'signed').length;
  const totalCount = campaign.recipients.length;
  const progressPct = totalCount > 0 ? Math.round((signedCount / totalCount) * 100) : 0;

  const filteredRecipients = useMemo(
    () =>
      statusFilter === 'all'
        ? campaign.recipients
        : campaign.recipients.filter((r) => r.status === statusFilter),
    [campaign.recipients, statusFilter]
  );

  const handleAddRecipient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;
    const item: BulkSignRecipient = {
      id: `rec_${Date.now().toString(36)}`,
      fullName: newName.trim(),
      email: newEmail.trim(),
      roleTitle: newRole.trim() || (isVi ? 'Người nhận ký' : 'Signer'),
      status: 'pending',
      remindersSent: 0,
    };
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaign.id ? { ...c, recipients: [...c.recipients, item] } : c))
    );
    setNewName('');
    setNewEmail('');
    setNewRole('');
    notify(isVi ? `Đã thêm ${item.fullName} vào đợt ký hàng loạt.` : `Added ${item.fullName}.`);
  };

  const handleSignRecipient = async (recipientId: string) => {
    const rec = campaign.recipients.find((r) => r.id === recipientId);
    if (!rec) return;
    const seal = await sha256Short(`${campaign.id}|${rec.email}|${Date.now()}`);
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === campaign.id
          ? {
              ...c,
              recipients: c.recipients.map((r) =>
                r.id === recipientId
                  ? { ...r, status: 'signed', signedAt: Date.now(), sha256Seal: seal }
                  : r
              ),
            }
          : c
      )
    );
    notify(
      isVi
        ? `Đã xác thực chữ ký số SHA-256 (${seal.slice(0, 10)}…) cho ${rec.fullName}.`
        : `Signed with SHA-256 seal for ${rec.fullName}.`
    );
  };

  const handleRemindAllPending = () => {
    const pendingList = campaign.recipients.filter((r) => r.status !== 'signed');
    if (pendingList.length === 0) {
      notify(isVi ? '100% người nhận đã hoàn tất ký số!' : 'All recipients have signed!');
      return;
    }
    const now = Date.now();
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === campaign.id
          ? {
              ...c,
              recipients: c.recipients.map((r) =>
                r.status !== 'signed'
                  ? { ...r, remindersSent: r.remindersSent + 1, lastRemindedAt: now }
                  : r
              ),
            }
          : c
      )
    );
    const reminderCopy = `Kính gửi Anh/Chị,\nVinaOffice kính nhắc hoàn tất ký số tài liệu "${campaign.docTitle}" trước hạn ${campaign.deadline}.`;
    navigator.clipboard?.writeText(reminderCopy).catch(() => {});
    notify(
      isVi
        ? `Đã ghi nhận gửi nhắc ký tự động tới ${pendingList.length} người chưa ký (đã sao chép mẫu thông báo).`
        : `Logged reminders for ${pendingList.length} pending signers.`
    );
  };

  const handleExportTrackingSheet = () => {
    const cells: Record<string, string> = {
      A1: `SỔ THEO DÕI KÝ SỐ HÀNG LOẠT: ${campaign.title}`,
      A3: 'STT',
      B3: 'Họ và tên',
      C3: 'Email',
      D3: 'Chức danh',
      E3: 'Trạng thái',
      F3: 'Mã niêm phong SHA-256',
      G3: 'Số lần nhắc ký',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {
      A1: { bold: true, fontSize: 13, color: '#064e3b' },
    };
    ['A3', 'B3', 'C3', 'D3', 'E3', 'F3', 'G3'].forEach((ref) => {
      styles[ref] = { bold: true, bg: '#ecfdf5', color: '#065f46', border: 'all' };
    });

    campaign.recipients.forEach((r, idx) => {
      const row = 4 + idx;
      cells[`A${row}`] = String(idx + 1);
      cells[`B${row}`] = r.fullName;
      cells[`C${row}`] = r.email;
      cells[`D${row}`] = r.roleTitle;
      cells[`E${row}`] =
        r.status === 'signed'
          ? 'Đã ký số'
          : r.status === 'overdue'
          ? 'Quá hạn'
          : r.status === 'viewed'
          ? 'Đã xem'
          : 'Chờ ký';
      cells[`F${row}`] = r.sha256Seal || 'Chưa ký';
      cells[`G${row}`] = String(r.remindersSent);
      ['A', 'B', 'C', 'D', 'E', 'F', 'G'].forEach((col) => {
        styles[`${col}${row}`] = { border: 'all' };
      });
    });

    onCreateExcelDoc(
      `Theo dõi Ký số · ${campaign.title}`,
      {
        activeSheetId: 'sheet_sign_log',
        sheets: [{ id: 'sheet_sign_log', name: 'Nhật ký Ký số', cells, styles, freezeRows: 3 }],
      },
      'Ký số hàng loạt'
    );
    notify(isVi ? 'Đã xuất Sổ theo dõi ký số sang VinaSheet!' : 'Exported signing ledger to VinaSheet!');
  };

  const handleExportCertificateDoc = () => {
    const rowsHtml = campaign.recipients
      .map(
        (r, i) =>
          `<tr>
            <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${i + 1}</td>
            <td style="border:1px solid #cbd5e1;padding:6px;font-weight:600;">${escapeHtml(r.fullName)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(r.roleTitle)}</td>
            <td style="border:1px solid #cbd5e1;padding:6px;">${r.status === 'signed' ? 'Đã ký số hợp lệ' : 'Chờ hoàn tất'}</td>
            <td style="border:1px solid #cbd5e1;padding:6px;font-family:monospace;font-size:10pt;">${escapeHtml(r.sha256Seal || '—')}</td>
          </tr>`
      )
      .join('');

    onCreateWordDoc(
      `Biên bản Niêm phong Ký số · ${campaign.title}`,
      {
        html: `
          <h2 style="text-align:center;color:#064e3b;">CHỨNG THỰC ĐỢT KÝ SỐ HÀNG LOẠT</h2>
          <p style="text-align:center;color:#475569;">Tài liệu gốc: <strong>${escapeHtml(campaign.docTitle)}</strong> · Tiến độ: <strong>${signedCount}/${totalCount} (${progressPct}%)</strong></p>
          <table style="width:100%;border-collapse:collapse;font-size:11.5pt;margin-top:16px;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="border:1px solid #cbd5e1;padding:6px;">STT</th>
                <th style="border:1px solid #cbd5e1;padding:6px;">Người ký</th>
                <th style="border:1px solid #cbd5e1;padding:6px;">Chức danh</th>
                <th style="border:1px solid #cbd5e1;padding:6px;">Trạng thái</th>
                <th style="border:1px solid #cbd5e1;padding:6px;">Mã SHA-256</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>`,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'vn_official',
        zoom: 100,
      },
      'Ký số hàng loạt'
    );
    notify(isVi ? 'Đã tạo Biên bản Chứng thực Ký số trong VinaDoc!' : 'Created signing certificate in VinaDoc!');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Ký số Hàng loạt & Nhắc ký Tự động' : 'Bulk e-Sign & Automated Reminders'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Phát hành một mẫu hợp đồng/phụ lục cho hàng trăm người nhận ký riêng từng bản, bám sát tiến độ và tự nhắc lịch.'
              : 'Send one template to dozens of signers individually with SHA-256 seals and scheduled reminders.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRemindAllPending}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <BellRing className="w-4 h-4" />
            <span>{isVi ? 'Nhắc ký người chưa ký' : 'Remind Pending'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportTrackingSheet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>{isVi ? 'Xuất Sổ VinaSheet' : 'Export Ledger'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCertificateDoc}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isVi ? 'Xuất Chứng thư VinaDoc' : 'Certificate Doc'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Summary Metrics + Auto Reminder Schedule */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="text-xs text-slate-500 font-medium">{isVi ? 'Tiến độ hoàn tất ký số' : 'Signing Completion'}</div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {signedCount}/{totalCount}
            </span>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{progressPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-700 dark:bg-emerald-500 transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="text-xs text-slate-500 font-medium">{isVi ? 'Tài liệu áp dụng' : 'Source Document'}</div>
          <select
            value={campaign.docTitle}
            onChange={(e) =>
              setCampaigns((prev) =>
                prev.map((c) => (c.id === campaign.id ? { ...c, docTitle: e.target.value } : c))
              )
            }
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white"
          >
            <option value={campaign.docTitle}>{campaign.docTitle}</option>
            {wordDocs.map((d) => (
              <option key={d.id} value={d.title}>
                {d.title}
              </option>
            ))}
          </select>
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Hạn chót: {campaign.deadline}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">{isVi ? 'Lịch nhắc ký tự động' : 'Auto-Reminder Schedule'}</span>
            <button
              type="button"
              onClick={() =>
                setCampaigns((prev) =>
                  prev.map((c) =>
                    c.id === campaign.id ? { ...c, autoRemindEnabled: !c.autoRemindEnabled } : c
                  )
                )
              }
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                campaign.autoRemindEnabled
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              {campaign.autoRemindEnabled ? 'Đang bật' : 'Tắt'}
            </button>
          </div>
          <select
            value={campaign.reminderSchedule}
            onChange={(e) =>
              setCampaigns((prev) =>
                prev.map((c) =>
                  c.id === campaign.id
                    ? { ...c, reminderSchedule: e.target.value as BulkSignCampaign['reminderSchedule'] }
                    : c
                )
              )
            }
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          >
            <option value="daily_9am">Tự nhắc lúc 09:00 mỗi sáng</option>
            <option value="before_24h">Nhắc trước hạn 24 giờ</option>
            <option value="before_48h">Nhắc trước hạn 48 giờ</option>
          </select>
        </div>
      </div>

      {/* Add Recipient Bar */}
      <form
        onSubmit={handleAddRecipient}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={isVi ? 'Họ và tên người ký...' : 'Signer full name...'}
          className="sm:col-span-4 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
        />
        <input
          type="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder={isVi ? 'Email nhận liên kết ký...' : 'Signer email...'}
          className="sm:col-span-3 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
        />
        <input
          type="text"
          value={newRole}
          onChange={(e) => setNewRole(e.target.value)}
          placeholder={isVi ? 'Chức danh / Bộ phận...' : 'Role / Department...'}
          className="sm:col-span-3 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
        />
        <button
          type="submit"
          className="sm:col-span-2 h-9 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{isVi ? 'Thêm người' : 'Add Signer'}</span>
        </button>
      </form>

      {/* Filter & Recipients Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <Users className="w-4 h-4 text-emerald-700" />
            <span>{isVi ? 'Danh sách người nhận ký' : 'Recipients'}</span>
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'pending', label: 'Chờ ký' },
                { id: 'signed', label: 'Đã ký' },
                { id: 'overdue', label: 'Quá hạn' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-4 font-semibold">Người nhận</th>
                <th className="py-2.5 px-3 font-semibold">Chức danh</th>
                <th className="py-2.5 px-3 font-semibold">Trạng thái</th>
                <th className="py-2.5 px-3 font-semibold">Niêm phong SHA-256</th>
                <th className="py-2.5 px-4 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecipients.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 dark:text-white">{r.fullName}</div>
                    <div className="text-[11px] text-slate-500">{r.email}</div>
                  </td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{r.roleTitle}</td>
                  <td className="py-3 px-3 whitespace-nowrap text-[11px] font-semibold">
                    {r.status === 'signed' ? (
                      <span className="text-emerald-700 dark:text-emerald-400">Đã ký số</span>
                    ) : r.status === 'overdue' ? (
                      <span className="text-rose-600 dark:text-rose-400">Quá hạn ({r.remindersSent} lần nhắc)</span>
                    ) : r.status === 'viewed' ? (
                      <span className="text-blue-600 dark:text-blue-400">Đã xem tài liệu</span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400">Chờ ký</span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                    {r.sha256Seal ? r.sha256Seal.slice(0, 14) + '…' : '—'}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {r.status !== 'signed' ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleSignRecipient(r.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold"
                        >
                          <FileSignature className="w-3.5 h-3.5" />
                          <span>Ký xác thực</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCampaigns((prev) =>
                              prev.map((c) =>
                                c.id === campaign.id
                                  ? {
                                      ...c,
                                      recipients: c.recipients.map((x) =>
                                        x.id === r.id
                                          ? { ...x, remindersSent: x.remindersSent + 1, lastRemindedAt: Date.now() }
                                          : x
                                      ),
                                    }
                                  : c
                              )
                            );
                            notify(`Đã gửi nhắc ký tới ${r.fullName} (${r.email}).`);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Nhắc</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {r.signedAt ? new Date(r.signedAt).toLocaleDateString('vi-VN') : 'Hoàn tất'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
