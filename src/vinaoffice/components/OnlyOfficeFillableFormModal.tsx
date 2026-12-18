import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  Lock,
  Plus,
  QrCode,
  ShieldAlert,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';

export type FillableFieldType =
  | 'text'
  | 'date'
  | 'number_vnd'
  | 'mst'
  | 'cccd'
  | 'phone'
  | 'dropdown'
  | 'checkbox';

export interface FillableFieldDef {
  id: string;
  key: string;
  label: string;
  type: FillableFieldType;
  required?: boolean;
  options?: string[];
  defaultValue?: string;
}

interface FormTemplatePreset {
  id: string;
  nameVi: string;
  nameEn: string;
  headerHtml: string;
  bodyTemplate: string;
  fields: FillableFieldDef[];
}

const FORM_PRESETS: FormTemplatePreset[] = [
  {
    id: 'tam_ung_nd30',
    nameVi: 'Giấy Đề nghị Tạm ứng (Khóa khung NĐ 30)',
    nameEn: 'Advance Payment Request (Locked Decree 30)',
    headerHtml: `<table style="width:100%;border-collapse:collapse;margin-bottom:12px;"><tr><td style="width:45%;text-align:center;border:none;"><strong>{{TEN_CONG_TY}}</strong><br/>Phòng {{PHONG_BAN}}</td><td style="width:55%;text-align:center;border:none;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><u>Độc lập - Tự do - Hạnh phúc</u></td></tr></table><h2 style="text-align:center;">GIẤY ĐỀ NGHỊ TẠM ỨNG</h2>`,
    bodyTemplate: `<p><strong>Kính gửi:</strong> Ban Giám đốc &amp; Phòng Kế toán Tài chính</p>
<p>Tôi tên là: <strong>{{HO_TEN}}</strong> · Số CCCD: <strong>{{SO_CCCD}}</strong> · SĐT: <strong>{{SO_DIEN_THOAI}}</strong></p>
<p>Bộ phận công tác: <strong>{{PHONG_BAN}}</strong> · Loại chi phí: <strong>{{LOAI_CHI}}</strong></p>
<p>Đề nghị tạm ứng số tiền: <strong>{{SO_TIEN_VND}} VNĐ</strong> <em>(Bằng chữ: {{SO_TIEN_CHU}})</em></p>
<p>Lý do tạm ứng: {{LY_DO}}</p>
<p>Thời hạn cam kết hoàn ứng: <strong>{{HAN_HOAN_UNG}}</strong> · Cam kết đầy đủ hóa đơn VAT: <strong>{{CAM_KET_VAT}}</strong></p>`,
    fields: [
      { id: 'f1', key: 'TEN_CONG_TY', label: 'Tên đơn vị / Công ty', type: 'text', required: true, defaultValue: 'CÔNG TY TNHH VINAOFFICE VIỆT NAM' },
      { id: 'f2', key: 'HO_TEN', label: 'Họ và tên người đề nghị', type: 'text', required: true, defaultValue: 'Nguyễn Minh Anh' },
      { id: 'f3', key: 'SO_CCCD', label: 'Số CCCD (12 số)', type: 'cccd', required: true, defaultValue: '079092004512' },
      { id: 'f4', key: 'SO_DIEN_THOAI', label: 'Số điện thoại VN', type: 'phone', required: true, defaultValue: '0912345678' },
      { id: 'f5', key: 'PHONG_BAN', label: 'Phòng ban', type: 'dropdown', options: ['Kinh doanh', 'Kế toán - Tài chính', 'Hành chính Nhân sự', 'Kỹ thuật - Dự án', 'Marketing'], defaultValue: 'Kinh doanh' },
      { id: 'f6', key: 'LOAI_CHI', label: 'Hạng mục chi phí', type: 'dropdown', options: ['Công tác phí', 'Mua sắm thiết bị', 'Tiếp khách / Sự kiện', 'Thanh toán nhà cung cấp'], defaultValue: 'Công tác phí' },
      { id: 'f7', key: 'SO_TIEN_VND', label: 'Số tiền tạm ứng (VNĐ)', type: 'number_vnd', required: true, defaultValue: '15000000' },
      { id: 'f8', key: 'LY_DO', label: 'Lý do chi tiết', type: 'text', required: true, defaultValue: 'Chi phí công tác triển khai dự án tại Đà Nẵng từ 15/12 đến 18/12' },
      { id: 'f9', key: 'HAN_HOAN_UNG', label: 'Hạn hoàn ứng', type: 'date', required: true, defaultValue: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) },
      { id: 'f10', key: 'CAM_KET_VAT', label: 'Có hóa đơn GTGT hợp lệ', type: 'checkbox', defaultValue: 'Có' },
    ],
  },
  {
    id: 'hop_dong_dich_vu',
    nameVi: 'Hợp đồng Dịch vụ B2B (Khóa điều khoản + Kiểm MST)',
    nameEn: 'B2B Service Contract (Locked Clauses + Tax ID Check)',
    headerHtml: `<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><u>Độc lập - Tự do - Hạnh phúc</u></p><h2 style="text-align:center;">HỢP ĐỒNG CUNG CẤP DỊCH VỤ</h2><p style="text-align:center;">Số: <strong>{{SO_HD}}</strong></p>`,
    bodyTemplate: `<p><strong>BÊN SỬ DỤNG DỊCH VỤ (BÊN A):</strong> {{TEN_BEN_A}}</p>
<p>Mã số thuế: <strong>{{MST_BEN_A}}</strong> · Người đại diện: <strong>{{DAI_DIEN_A}}</strong> · Điện thoại: <strong>{{SDT_A}}</strong></p>
<p><strong>Điều 1. Nội dung dịch vụ:</strong> Bên B cung cấp gói dịch vụ <strong>{{GOI_DICH_VU}}</strong> theo đúng phạm vi đã thống nhất.</p>
<p><strong>Điều 2. Giá trị hợp đồng:</strong> Tổng giá trị thanh toán là <strong>{{GIA_TRI_VND}} VNĐ</strong> <em>(Bằng chữ: {{SO_TIEN_CHU}})</em>.</p>
<p><strong>Điều 3. Hiệu lực:</strong> Hợp đồng có hiệu lực kể từ ngày <strong>{{NGAY_KY}}</strong>.</p>`,
    fields: [
      { id: 'c1', key: 'SO_HD', label: 'Số hợp đồng', type: 'text', required: true, defaultValue: '2026/12/HĐDV-VO' },
      { id: 'c2', key: 'TEN_BEN_A', label: 'Tên doanh nghiệp Bên A', type: 'text', required: true, defaultValue: 'CÔNG TY CỔ PHẦN CÔNG NGHỆ SAO VIỆT' },
      { id: 'c3', key: 'MST_BEN_A', label: 'Mã số thuế Bên A (10 hoặc 13 số)', type: 'mst', required: true, defaultValue: '0314567890' },
      { id: 'c4', key: 'DAI_DIEN_A', label: 'Người đại diện pháp luật', type: 'text', required: true, defaultValue: 'Ông Trần Quốc Bảo - Giám đốc' },
      { id: 'c5', key: 'SDT_A', label: 'SĐT liên hệ', type: 'phone', required: true, defaultValue: '0987654321' },
      { id: 'c6', key: 'GOI_DICH_VU', label: 'Gói dịch vụ', type: 'dropdown', options: ['Triển khai Chuyển đổi số', 'Tư vấn Pháp lý Doanh nghiệp', 'Bảo trì Hạ tầng Cloud', 'Đào tạo AI Văn phòng'], defaultValue: 'Triển khai Chuyển đổi số' },
      { id: 'c7', key: 'GIA_TRI_VND', label: 'Giá trị hợp đồng (VNĐ)', type: 'number_vnd', required: true, defaultValue: '85000000' },
      { id: 'c8', key: 'NGAY_KY', label: 'Ngày ký kết', type: 'date', required: true, defaultValue: new Date().toISOString().slice(0, 10) },
    ],
  },
];

const DIGITS_VI = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
function readTripleVi(num: number): string {
  const tr = Math.floor(num / 100);
  const ch = Math.floor((num % 100) / 10);
  const dv = num % 10;
  let res = '';
  if (tr > 0) {
    res += `${DIGITS_VI[tr]} trăm`;
    if (ch === 0 && dv > 0) res += ' linh';
  }
  if (ch > 1) {
    res += ` ${DIGITS_VI[ch]} mươi`;
    if (dv === 1) res += ' mốt';
    else if (dv === 5) res += ' lăm';
    else if (dv > 0) res += ` ${DIGITS_VI[dv]}`;
  } else if (ch === 1) {
    res += ' mười';
    if (dv === 5) res += ' lăm';
    else if (dv > 0) res += ` ${DIGITS_VI[dv]}`;
  } else if (dv > 0) {
    res += ` ${DIGITS_VI[dv]}`;
  }
  return res.trim();
}

function vndToWordsVi(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Không đồng';
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];
  let n = Math.floor(amount);
  const parts: string[] = [];
  let u = 0;
  while (n > 0 && u < units.length) {
    const chunk = n % 1000;
    if (chunk > 0) {
      parts.unshift(`${readTripleVi(chunk)} ${units[u]}`.trim());
    }
    n = Math.floor(n / 1000);
    u += 1;
  }
  const s = `${parts.join(' ').trim()} đồng chẵn`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function validateField(field: FillableFieldDef, raw: string): string | null {
  const val = raw.trim();
  if (field.required && !val) return 'Bắt buộc điền';
  if (!val) return null;
  if (field.type === 'mst') {
    if (!/^\d{10}(-\d{3})?$/.test(val) && !/^\d{13}$/.test(val)) {
      return 'MST phải gồm 10 số hoặc 10-3 số (13 số)';
    }
  }
  if (field.type === 'cccd') {
    if (!/^\d{12}$/.test(val)) return 'Số CCCD gắn chip phải đúng 12 chữ số';
  }
  if (field.type === 'phone') {
    if (!/^(0|\+84)[35789]\d{8}$/.test(val.replace(/[\s.-]/g, ''))) {
      return 'SĐT Việt Nam chưa đúng định dạng (10 số)';
    }
  }
  if (field.type === 'number_vnd') {
    const num = Number(val.replace(/[^\d]/g, ''));
    if (!Number.isFinite(num) || num <= 0) return 'Nhập số tiền dương hợp lệ';
  }
  return null;
}

export const OnlyOfficeFillableFormModal: React.FC<{
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onClose: () => void;
}> = ({ lang, onCreateWordDoc, onClose }) => {
  const isVi = lang === 'vi';
  const [presetId, setPresetId] = useState(FORM_PRESETS[0].id);
  const preset = FORM_PRESETS.find((p) => p.id === presetId) || FORM_PRESETS[0];
  const [mode, setMode] = useState<'fill' | 'builder'>('fill');
  const [fields, setFields] = useState<FillableFieldDef[]>(preset.fields);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(preset.fields.map((f) => [f.key, f.defaultValue || '']))
  );
  const [includeVietQr, setIncludeVietQr] = useState(true);
  const [bankBin, setBankBin] = useState('VCB');
  const [bankAcc, setBankAcc] = useState('0071001234567');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<FillableFieldType>('text');

  const handleSelectPreset = (nextId: string) => {
    const found = FORM_PRESETS.find((p) => p.id === nextId);
    if (!found) return;
    setPresetId(nextId);
    setFields(found.fields);
    setValues(Object.fromEntries(found.fields.map((f) => [f.key, f.defaultValue || ''])));
  };

  const errorsMap = useMemo(() => {
    const map: Record<string, string> = {};
    fields.forEach((f) => {
      const err = validateField(f, values[f.key] || '');
      if (err) map[f.key] = err;
    });
    return map;
  }, [fields, values]);

  const errorCount = Object.keys(errorsMap).length;

  const amountNum = useMemo(() => {
    const vndField = fields.find((f) => f.type === 'number_vnd');
    if (!vndField) return 0;
    return Number((values[vndField.key] || '').replace(/[^\d]/g, '')) || 0;
  }, [fields, values]);

  const renderedHtml = useMemo(() => {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let html = `${preset.headerHtml}${preset.bodyTemplate}`;
    const extraCustomRows: string[] = [];

    fields.forEach((f) => {
      const raw = values[f.key] || '';
      const formatted =
        f.type === 'number_vnd' && raw
          ? Number(raw.replace(/[^\d]/g, '') || 0).toLocaleString('vi-VN')
          : raw;
      const token = `{{${f.key}}}`;
      if (html.includes(token)) {
        html = html.split(token).join(esc(formatted || '....................'));
      } else {
        extraCustomRows.push(`<p><strong>${esc(f.label)}:</strong> ${esc(formatted || '....................')}</p>`);
      }
    });

    html = html.split('{{SO_TIEN_CHU}}').join(esc(vndToWordsVi(amountNum)));
    if (extraCustomRows.length > 0) {
      html += `<hr style="margin:12px 0;border-color:#e2e8f0;"/>${extraCustomRows.join('')}`;
    }

    if (includeVietQr && amountNum > 0 && bankAcc.trim()) {
      const qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankBin)}-${encodeURIComponent(bankAcc.trim())}-compact2.png?amount=${amountNum}&addInfo=${encodeURIComponent(preset.nameVi.slice(0, 32))}`;
      html += `<div style="margin-top:16px;padding:12px;border:1px solid #cbd5e1;border-radius:10px;display:flex;align-items:center;gap:14px;">
        <img src="${qrUrl}" alt="VietQR" style="width:110px;height:110px;object-fit:contain;" />
        <div style="font-size:13px;">
          <strong>Mã VietQR Thanh toán tự động</strong><br/>
          Ngân hàng: ${esc(bankBin)} · STK: <strong>${esc(bankAcc)}</strong><br/>
          Số tiền: <strong>${amountNum.toLocaleString('vi-VN')} VNĐ</strong>
        </div>
      </div>`;
    }

    html += `<table style="width:100%;margin-top:24px;border-collapse:collapse;"><tr><td style="text-align:center;border:none;width:50%;"><strong>NGƯỜI LẬP BIỂU</strong><br/><em>(Ký, ghi rõ họ tên)</em></td><td style="text-align:center;border:none;width:50%;"><strong>PHÊ DUYỆT</strong><br/><em>(Ký, đóng dấu)</em></td></tr></table>`;
    return html;
  }, [preset, fields, values, amountNum, includeVietQr, bankBin, bankAcc]);

  const handleAddCustomField = () => {
    const label = newFieldLabel.trim();
    if (!label) return;
    const key = label
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .toUpperCase()
      .slice(0, 22) || `FIELD_${Date.now()}`;
    const def: FillableFieldDef = {
      id: `cf_${Date.now()}`,
      key,
      label,
      type: newFieldType,
      required: false,
      options: newFieldType === 'dropdown' ? ['Lựa chọn 1', 'Lựa chọn 2'] : undefined,
      defaultValue: newFieldType === 'checkbox' ? 'Có' : '',
    };
    setFields((prev) => [...prev, def]);
    setValues((prev) => ({ ...prev, [key]: def.defaultValue || '' }));
    setNewFieldLabel('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-6xl h-[89vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi
                  ? 'Biểu mẫu Khóa khung Điền liệu (.oform + Chuẩn NĐ 30)'
                  : 'Locked Fillable Forms Studio (.oform)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isVi
                  ? 'Khóa cứng thể thức & câu chữ pháp lý — chỉ điền các trường đã kiểm tra MST, CCCD, SĐT, đọc tiền & VietQR'
                  : 'Lock document layout & clauses — validate Tax ID, Citizen ID, Phone, Amount-to-Words & VietQR'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setMode('fill')}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  mode === 'fill' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {isVi ? 'Chế độ Điền khóa khung' : 'Strict Fill Mode'}
              </button>
              <button
                type="button"
                onClick={() => setMode('builder')}
                className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1 ${
                  mode === 'builder' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sliders className="w-3 h-3" />
                <span>{isVi ? 'Thiết kế trường' : 'Fields Builder'}</span>
              </button>
            </div>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Left Panel: Fillable Controls or Field Builder */}
          <div className="w-full lg:w-[44%] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-4 space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isVi ? 'Chọn mẫu Khóa khung chuẩn' : 'Select Locked Form Template'}
              </label>
              <select
                value={presetId}
                onChange={(e) => handleSelectPreset(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
              >
                {FORM_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isVi ? p.nameVi : p.nameEn}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'builder' && (
              <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 space-y-2">
                <div className="font-bold text-blue-800 dark:text-blue-300">
                  {isVi ? 'Thêm trường điền dữ liệu mới' : 'Add Custom Fillable Field'}
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                    placeholder={isVi ? 'VD: Số tài khoản nhận tiền...' : 'Field label...'}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <select
                    value={newFieldType}
                    onChange={(e) => setNewFieldType(e.target.value as FillableFieldType)}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="text">Văn bản</option>
                    <option value="date">Ngày tháng</option>
                    <option value="number_vnd">Số tiền VNĐ</option>
                    <option value="mst">Mã số thuế</option>
                    <option value="cccd">CCCD 12 số</option>
                    <option value="phone">SĐT VN</option>
                    <option value="checkbox">Checkbox</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddCustomField}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {fields.map((f) => {
                const err = errorsMap[f.key];
                return (
                  <div key={f.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-semibold text-slate-700 dark:text-slate-200">
                        {f.label} {f.required && <span className="text-rose-500">*</span>}
                      </label>
                      <div className="flex items-center gap-1.5">
                        {err ? (
                          <span className="text-[10.5px] text-rose-600 font-semibold flex items-center gap-0.5">
                            <ShieldAlert className="w-3 h-3" />
                            {err}
                          </span>
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                        {mode === 'builder' && (
                          <button
                            type="button"
                            onClick={() => setFields((prev) => prev.filter((x) => x.id !== f.id))}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {f.type === 'dropdown' ? (
                      <select
                        value={values[f.key] || ''}
                        onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        {(f.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : f.type === 'checkbox' ? (
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={(values[f.key] || '') === 'Có'}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [f.key]: e.target.checked ? 'Có' : 'Không' }))
                          }
                          className="accent-blue-600"
                        />
                        <span className="text-slate-600 dark:text-slate-300">{values[f.key] === 'Có' ? 'Đã xác nhận (Có)' : 'Không'}</span>
                      </label>
                    ) : (
                      <input
                        type={f.type === 'date' ? 'date' : 'text'}
                        value={values[f.key] || ''}
                        onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        className={`w-full px-2.5 py-1.5 rounded-lg border bg-white dark:bg-slate-950 font-mono ${
                          err ? 'border-rose-400' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* VietQR Auto Toggle */}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
              <label className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeVietQr}
                  onChange={(e) => setIncludeVietQr(e.target.checked)}
                  className="accent-blue-600"
                />
                <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isVi ? 'Tự gắn mã VietQR theo số tiền đã điền' : 'Attach live VietQR for entered amount'}</span>
              </label>
              {includeVietQr && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={bankBin}
                    onChange={(e) => setBankBin(e.target.value.toUpperCase())}
                    placeholder="VCB / MB / TCB"
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <input
                    value={bankAcc}
                    onChange={(e) => setBankAcc(e.target.value)}
                    placeholder="Số tài khoản"
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Live Locked-Layout Document Preview */}
          <div className="flex-1 flex flex-col bg-slate-100/80 dark:bg-slate-950 overflow-hidden">
            <div className="px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-2">
                <span className={errorCount > 0 ? 'text-rose-600 font-semibold' : 'text-emerald-600 font-semibold'}>
                  {errorCount > 0
                    ? isVi
                      ? `Còn ${errorCount} trường chưa hợp lệ`
                      : `${errorCount} invalid fields`
                    : isVi
                    ? 'Tất cả trường hợp lệ 100% chuẩn NĐ 30'
                    : 'All fields validated'}
                </span>
              </div>
              <button
                type="button"
                disabled={errorCount > 0}
                onClick={() => {
                  onCreateWordDoc(
                    `${preset.nameVi.split('(')[0].trim()} - ${values[fields[1]?.key] || 'Mới'}`,
                    {
                      html: renderedHtml,
                      fontFamily: 'Times New Roman',
                      pageSize: 'A4',
                      margins: 'vn_official',
                      orientation: 'portrait',
                      lineSpacing: 1.5,
                      showPageNumbers: true,
                      zoom: 100,
                    },
                    'Biểu mẫu Khóa khung'
                  );
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-45"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất sang VinaDoc chuẩn in' : 'Export to VinaDoc'}</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 flex justify-center">
              <div
                className="w-full max-w-[740px] bg-white text-slate-900 rounded-lg border border-slate-200 shadow-sm p-8 prose prose-sm max-w-none"
                style={{ fontFamily: '"Times New Roman", serif', lineHeight: 1.55 }}
                dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(renderedHtml) }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
