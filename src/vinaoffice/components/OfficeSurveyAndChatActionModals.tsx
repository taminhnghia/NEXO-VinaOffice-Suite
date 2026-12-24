import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  ClipboardList,
  Copy,
  FileSpreadsheet,
  FileText,
  Loader2,
  MessageSquareText,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelPayload, WordPayload } from '../types';

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildExcelPayload(sheetName: string, rows: string[][]): ExcelPayload {
  const cells: Record<string, string> = {};
  const styles: Record<string, CellStyle> = {};
  const colLetter = (idx: number) => {
    let n = idx;
    let out = '';
    while (n >= 0) {
      out = String.fromCharCode(65 + (n % 26)) + out;
      n = Math.floor(n / 26) - 1;
    }
    return out;
  };
  rows.forEach((row, rIdx) => {
    row.forEach((val, cIdx) => {
      const ref = `${colLetter(cIdx)}${rIdx + 1}`;
      cells[ref] = val;
      styles[ref] = {
        bold: rIdx === 0,
        bg: rIdx === 0 ? '#e2e8f0' : undefined,
        align: rIdx === 0 ? 'center' : 'left',
      };
    });
  });
  return {
    activeSheetId: 'sheet_1',
    sheets: [
      {
        id: 'sheet_1',
        name: sheetName.slice(0, 28) || 'TongHop',
        colCount: Math.max(8, (rows[0]?.length || 5) + 2),
        cells,
        styles,
        colWidths: { A: 60, B: 170, C: 150, D: 180, E: 160, F: 200 },
        rowHeights: {},
        freezeRow1: true,
      },
    ],
  };
}

// ============================================================================
// 7. MINI OFFICE REGISTRATION / SURVEY FORM BUILDER -> VINASHEET (0đ)
// ============================================================================
interface MiniFormField {
  id: string;
  label: string;
  kind: 'text' | 'select' | 'date';
  options?: string[];
}

interface MiniFormSubmission {
  id: string;
  submittedAt: string;
  values: Record<string, string>;
}

interface MiniFormTemplate {
  id: string;
  title: string;
  fields: MiniFormField[];
  seedRows: Record<string, string>[];
}

const MINI_FORM_PRESETS: MiniFormTemplate[] = [
  {
    id: 'overtime',
    title: 'Đăng ký Tăng ca / Công tác Tuần',
    fields: [
      { id: 'name', label: 'Họ và tên', kind: 'text' },
      { id: 'dept', label: 'Phòng ban', kind: 'select', options: ['Kinh doanh', 'Kế toán', 'HCNS', 'Kỹ thuật / IT', 'Vận hành'] },
      { id: 'type', label: 'Hình thức', kind: 'select', options: ['Tăng ca ngày thường', 'Tăng ca cuối tuần', 'Công tác ngoài tỉnh'] },
      { id: 'date', label: 'Ngày thực hiện', kind: 'date' },
      { id: 'note', label: 'Nội dung công việc / Số giờ', kind: 'text' },
    ],
    seedRows: [
      { name: 'Nguyễn Minh Tuấn', dept: 'Kỹ thuật / IT', type: 'Tăng ca ngày thường', date: '2026-05-14', note: 'Triển khai nâng cấp hệ thống (3 giờ)' },
      { name: 'Trần Thị Mai Anh', dept: 'Kế toán', type: 'Tăng ca cuối tuần', date: '2026-05-16', note: 'Chốt bảng kê hóa đơn VAT Quý 2 (4 giờ)' },
    ],
  },
  {
    id: 'event_lunch',
    title: 'Khảo sát Sự kiện / Cơm trưa Nội bộ',
    fields: [
      { id: 'name', label: 'Họ và tên', kind: 'text' },
      { id: 'dept', label: 'Phòng ban', kind: 'select', options: ['Kinh doanh', 'Kế toán', 'HCNS', 'Kỹ thuật / IT', 'Marketing'] },
      { id: 'choice', label: 'Phương án lựa chọn', kind: 'select', options: ['Tham gia đầy đủ', 'Tham gia buổi sáng', 'Đăng ký suất ăn chay', 'Bận không tham gia'] },
      { id: 'note', label: 'Góp ý / Yêu cầu riêng', kind: 'text' },
    ],
    seedRows: [
      { name: 'Lê Hoàng Nam', dept: 'Kinh doanh', choice: 'Tham gia đầy đủ', note: 'Đăng ký đi xe chung của công ty' },
      { name: 'Phạm Thu Hà', dept: 'HCNS', choice: 'Đăng ký suất ăn chay', note: 'Không dị ứng thực phẩm' },
    ],
  },
  {
    id: 'feedback',
    title: 'Phiếu Đánh giá Dịch vụ / Đào tạo Nội bộ',
    fields: [
      { id: 'name', label: 'Người đánh giá', kind: 'text' },
      { id: 'dept', label: 'Phòng ban', kind: 'select', options: ['Kinh doanh', 'Kế toán', 'HCNS', 'Kỹ thuật / IT', 'Vận hành'] },
      { id: 'rating', label: 'Mức độ hài lòng', kind: 'select', options: ['5 - Rất hài lòng', '4 - Hài lòng', '3 - Bình thường', '2 - Cần cải thiện'] },
      { id: 'note', label: 'Đề xuất cải tiến', kind: 'text' },
    ],
    seedRows: [
      { name: 'Võ Quốc Huy', dept: 'Kỹ thuật / IT', rating: '5 - Rất hài lòng', note: 'Tài liệu hướng dẫn rõ ràng, dễ áp dụng' },
    ],
  },
];

const FORM_STORAGE_KEY = 'vinaoffice_mini_forms_submissions_v1';

export const OfficeMiniFormBuilderModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
}> = ({ lang, onClose, onCreateExcelDoc, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const [presetId, setPresetId] = useState<string>('overtime');
  const [customTitle, setCustomTitle] = useState<string>(MINI_FORM_PRESETS[0].title);
  const [fields, setFields] = useState<MiniFormField[]>(MINI_FORM_PRESETS[0].fields);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [tab, setTab] = useState<'fill' | 'results'>('fill');
  const [formInput, setFormInput] = useState<Record<string, string>>({});
  const [copiedLink, setCopiedLink] = useState(false);

  const [allSubmissions, setAllSubmissions] = useState<Record<string, MiniFormSubmission[]>>(() => {
    try {
      const raw = localStorage.getItem(FORM_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Record<string, MiniFormSubmission[]>;
    } catch {
      // ignore
    }
    const seeded: Record<string, MiniFormSubmission[]> = {};
    MINI_FORM_PRESETS.forEach((p) => {
      seeded[p.id] = p.seedRows.map((vals, i) => ({
        id: `seed_${p.id}_${i}`,
        submittedAt: new Date(Date.now() - (i + 1) * 3600000).toLocaleString('vi-VN'),
        values: vals,
      }));
    });
    return seeded;
  });

  useEffect(() => {
    try {
      localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(allSubmissions));
    } catch {
      // ignore
    }
  }, [allSubmissions]);

  const submissions = allSubmissions[presetId] || [];

  const switchPreset = (id: string) => {
    const found = MINI_FORM_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPresetId(id);
    setCustomTitle(found.title);
    setFields(found.fields);
    setFormInput({});
  };

  const handleAddCustomField = () => {
    const label = newFieldLabel.trim();
    if (!label) return;
    setFields((prev) => [...prev, { id: `f_${Date.now()}`, label, kind: 'text' }]);
    setNewFieldLabel('');
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const values: Record<string, string> = {};
    fields.forEach((f) => {
      values[f.id] = (formInput[f.id] || (f.kind === 'select' ? f.options?.[0] || '' : '')).trim();
    });
    if (!Object.values(values).some(Boolean)) return;
    const item: MiniFormSubmission = {
      id: `sub_${Date.now()}`,
      submittedAt: new Date().toLocaleString('vi-VN'),
      values,
    };
    setAllSubmissions((prev) => ({
      ...prev,
      [presetId]: [item, ...(prev[presetId] || [])],
    }));
    setFormInput({});
    setTab('results');
  };

  // Summary chart for the first select field
  const chartStats = useMemo(() => {
    const selectField = fields.find((f) => f.kind === 'select');
    if (!selectField) return null;
    const counts: Record<string, number> = {};
    submissions.forEach((s) => {
      const k = s.values[selectField.id] || 'Khác';
      counts[k] = (counts[k] || 0) + 1;
    });
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return { fieldLabel: selectField.label, entries, total: Math.max(1, submissions.length) };
  }, [fields, submissions]);

  const handleExportVinaSheet = () => {
    if (!onCreateExcelDoc) return;
    const rows: string[][] = [
      ['STT', 'Thời gian ghi nhận', ...fields.map((f) => f.label)],
      ...submissions.map((s, idx) => [
        String(idx + 1),
        s.submittedAt,
        ...fields.map((f) => s.values[f.id] || ''),
      ]),
    ];
    onCreateExcelDoc(
      `Kết quả Biểu mẫu - ${customTitle}`,
      buildExcelPayload('KetQuaBieuMau', rows),
      'Khảo sát & Đăng ký'
    );
    onClose();
  };

  const handleExportSummaryDoc = () => {
    if (!onCreateWordDoc) return;
    const headerCells = fields.map((f) => `<th style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(f.label)}</th>`).join('');
    const bodyRows = submissions
      .map(
        (s, idx) =>
          `<tr><td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${idx + 1}</td>${fields
            .map((f) => `<td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(s.values[f.id] || '')}</td>`)
            .join('')}</tr>`
      )
      .join('');
    const html = `
      <h2 style="text-align:center;margin-bottom:4px;">BÁO CÁO TỔNG HỢP: ${escapeHtml(customTitle.toUpperCase())}</h2>
      <p style="text-align:center;color:#475569;margin-bottom:14px;">Tổng số lượt phản hồi ghi nhận: <strong>${submissions.length}</strong></p>
      <table style="width:100%;border-collapse:collapse;font-size:11.5pt;">
        <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:6px;">STT</th>${headerCells}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
    `;
    onCreateWordDoc(
      `Báo cáo ${customTitle}`,
      {
        html,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        orientation: 'portrait',
        margins: 'normal',
        lineSpacing: 1.4,
        headerText: '',
        footerText: '',
        zoom: 100,
      },
      'Khảo sát & Đăng ký'
    );
    onClose();
  };

  const handleCopyInternalShareText = async () => {
    try {
      const shareSummary = `[VinaOffice Form] ${customTitle}\nCác mục cần điền: ${fields.map((f) => f.label).join(' · ')}\nLink truy cập: ${window.location.origin}/?view=app`;
      await navigator.clipboard.writeText(shareSummary);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Biểu mẫu Đăng ký / Khảo sát Nội bộ → VinaSheet (0đ)' : 'Mini Office Registration & Survey Forms → VinaSheet (0đ)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi ? 'Ghi nhận đăng ký tăng ca, sự kiện, khảo sát · Thống kê biểu đồ tự động · Xuất VinaSheet 1 chạm' : 'Collect registrations & surveys · Instant bar summary · 1-click VinaSheet export'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Preset Picker & Mode Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {MINI_FORM_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchPreset(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    presetId === p.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setTab('fill')}
                className={`px-3 py-1 rounded-md font-semibold ${
                  tab === 'fill' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                }`}
              >
                {isVi ? 'Thiết kế & Điền phiếu' : 'Design & Fill'}
              </button>
              <button
                type="button"
                onClick={() => setTab('results')}
                className={`px-3 py-1 rounded-md font-semibold ${
                  tab === 'results' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                }`}
              >
                {isVi ? `Kết quả (${submissions.length})` : `Responses (${submissions.length})`}
              </button>
            </div>
          </div>

          {tab === 'fill' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <form
                onSubmit={handleSubmitEntry}
                className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Tiêu đề biểu mẫu' : 'Form Title'}</label>
                  <input
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>
                {fields.map((field) => (
                  <div key={field.id}>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{field.label}</label>
                    {field.kind === 'select' ? (
                      <select
                        value={formInput[field.id] ?? field.options?.[0] ?? ''}
                        onChange={(e) => setFormInput((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : field.kind === 'date' ? (
                      <input
                        type="date"
                        value={formInput[field.id] || ''}
                        onChange={(e) => setFormInput((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    ) : (
                      <input
                        value={formInput[field.id] || ''}
                        onChange={(e) => setFormInput((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        placeholder={`${isVi ? 'Nhập' : 'Enter'} ${field.label.toLowerCase()}...`}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    )}
                  </div>
                ))}
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Ghi nhận phản hồi vào bảng' : 'Record Response'}</span>
                </button>
              </form>

              <div className="lg:col-span-5 space-y-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isVi ? 'Thêm trường câu hỏi tùy chỉnh' : 'Add Custom Field'}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newFieldLabel}
                      onChange={(e) => setNewFieldLabel(e.target.value)}
                      placeholder={isVi ? 'VD: Số điện thoại, Mã nhân viên...' : 'e.g. Employee ID...'}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomField}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Thêm' : 'Add'}</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isVi ? 'Gửi lời mời điền phiếu nhanh qua Zalo / Email' : 'Quick Share Form Invite'}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {isVi
                      ? 'Sao chép nhanh tin nhắn mời điền biểu mẫu kèm danh sách các trường để gửi vào nhóm Zalo phòng ban.'
                      : 'Copy a ready-made invite snippet to share with your department.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyInternalShareText}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? (isVi ? 'Đã chép nội dung mời' : 'Copied') : isVi ? 'Chép tin nhắn mời điền phiếu' : 'Copy Invite Snippet'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {chartStats && chartStats.entries.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-sky-600" />
                    <span>{isVi ? `Thống kê nhanh theo "${chartStats.fieldLabel}"` : `Summary by "${chartStats.fieldLabel}"`}</span>
                  </div>
                  <div className="space-y-2">
                    {chartStats.entries.map(([label, count]) => {
                      const pct = Math.round((count / chartStats.total) * 100);
                      return (
                        <div key={label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">{count} ({pct}%)</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full bg-sky-600 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2 px-3">#</th>
                      {fields.map((f) => (
                        <th key={f.id} className="py-2 px-3 font-semibold">{f.label}</th>
                      ))}
                      <th className="py-2 px-3 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {submissions.map((s, i) => (
                      <tr key={s.id}>
                        <td className="py-2 px-3 text-slate-400">{i + 1}</td>
                        {fields.map((f) => (
                          <td key={f.id} className="py-2 px-3 text-slate-800 dark:text-slate-200">{s.values[f.id] || '—'}</td>
                        ))}
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setAllSubmissions((prev) => ({
                                ...prev,
                                [presetId]: (prev[presetId] || []).filter((x) => x.id !== s.id),
                              }))
                            }
                            className="p-1 rounded text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-end gap-2">
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={handleExportSummaryDoc}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo Báo cáo VinaDoc' : 'Create Report VinaDoc'}</span>
            </button>
          )}
          {onCreateExcelDoc && (
            <button
              type="button"
              onClick={handleExportVinaSheet}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất kết quả sang VinaSheet' : 'Export to VinaSheet'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 8. CHAT-TO-ACTION & BRIEF EXTRACTOR (0đ LOCAL PARSER + OPTIONAL AI)
// ============================================================================
interface ExtractedBrief {
  summaryTitle: string;
  decisions: string[];
  actionItems: { task: string; owner: string; deadline: string; priority: string }[];
  openQuestions: string[];
}

function parseChatLocally(rawText: string, contextTitle: string): ExtractedBrief {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 4);

  const decisions: string[] = [];
  const actionItems: { task: string; owner: string; deadline: string; priority: string }[] = [];
  const openQuestions: string[] = [];

  for (const line of lines) {
    const cleaned = line.replace(/^(\[?\d{1,2}:\d{2}\]?\s*)/, '').trim();
    const speakerMatch = cleaned.match(/^([^:]{2,28}):\s*(.+)$/);
    const speaker = speakerMatch ? speakerMatch[1].trim() : '';
    const body = speakerMatch ? speakerMatch[2].trim() : cleaned;

    if (/\?$|cần xác nhận|hỏi lại|chưa rõ|nhờ kiểm tra lại/i.test(body)) {
      openQuestions.push(body);
    }

    if (/(chốt|đồng ý|thống nhất|duyệt|ok phương án|xác nhận chọn)/i.test(body)) {
      decisions.push(body);
    }

    if (/(làm|gửi|soạn|chỉnh|cập nhật|liên hệ|báo giá|hoàn thành|nộp|kiểm tra|phụ trách|nhờ\s+|@\w+)/i.test(body)) {
      const ownerMatch = body.match(/@([A-Za-zÀ-ỹ0-9_ ]{2,20})/) || body.match(/(?:Anh|Chị|Bạn|Em)\s+([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+)?)/);
      const deadlineMatch = body.match(/(trước\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|ngày\s+\d{1,2}\/\d{1,2}|thứ\s+[2-7]|chủ nhật|hôm nay|ngày mai|tuần này|cuối tuần|cuối tháng|\d{1,2}h\d{0,2})/i);
      const isUrgent = /(gấp|khẩn|ngay|hôm nay|sáng mai)/i.test(body);
      actionItems.push({
        task: body,
        owner: ownerMatch ? ownerMatch[1].trim() : speaker || 'Chưa chỉ định',
        deadline: deadlineMatch ? deadlineMatch[1].trim() : 'Chưa chốt',
        priority: isUrgent ? 'Cao' : 'Trung bình',
      });
    }
  }

  return {
    summaryTitle: contextTitle.trim() || 'Biên bản Chốt việc từ Hội thoại',
    decisions: decisions.slice(0, 8),
    actionItems: actionItems.slice(0, 12),
    openQuestions: openQuestions.slice(0, 8),
  };
}

const SAMPLE_ZALO_CHAT = `Sếp Hùng: Chốt chọn gói báo giá của Minh Anh nhé mọi người, tổng 199,8 triệu gồm VAT.
Lan HCNS: Dạ vâng ạ, em sẽ soạn Hợp đồng và gửi ký trình trước 15h ngày mai 18/05.
Sếp Hùng: Nhờ @Tuấn Kế toán chuẩn bị thủ tục tạm ứng 30% trước ngày 20/05 để kịp tiến độ giao hàng.
Tuấn Kế toán: Ok sếp, em làm ngay. Nhưng cho em hỏi lại bên Minh Anh có xuất hóa đơn điện tử 8% ngay khi tạm ứng không ạ?
Minh IT: Anh @Nam Vận hành nhớ dọn sẵn phòng họp tầng 4 vào sáng thứ 6 để nhận bàn giao 10 bộ laptop nhé.
Lan HCNS: Thống nhất lịch bàn giao lúc 9h00 sáng thứ 6 ngày 22/05.`;

export const ChatToActionBriefModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [contextTitle, setContextTitle] = useState('Chốt phương án mua sắm thiết bị văn phòng Q2/2026');
  const [rawChat, setRawChat] = useState(SAMPLE_ZALO_CHAT);
  const [brief, setBrief] = useState<ExtractedBrief>(() =>
    parseChatLocally(SAMPLE_ZALO_CHAT, 'Chốt phương án mua sắm thiết bị văn phòng Q2/2026')
  );
  const [loadingAi, setLoadingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLocalExtract = () => {
    setError(null);
    setBrief(parseChatLocally(rawChat, contextTitle));
  };

  const handleAiExtract = async () => {
    if (!rawChat.trim()) return;
    setLoadingAi(true);
    setError(null);
    try {
      const resp = await memberAuthFetch('/api/ai/chat-to-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawChat, contextTitle, lang }),
      });
      const contentType = resp.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await resp.json() : null;
      if (!resp.ok || !data?.brief) {
        throw new Error(data?.error || (isVi ? 'Không thể gọi AI lúc này, đã giữ kết quả tách 0đ.' : 'AI unavailable; local parse kept.'));
      }
      setBrief(data.brief);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi kết nối AI');
    } finally {
      setLoadingAi(false);
    }
  };

  const buildBriefHtml = () => {
    const decHtml =
      brief.decisions.length > 0
        ? `<ul>${brief.decisions.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>`
        : '<p><em>Chưa ghi nhận quyết định cụ thể.</em></p>';
    const actRows = brief.actionItems
      .map(
        (a, i) => `<tr>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${i + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(a.task)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;font-weight:600;">${escapeHtml(a.owner)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${escapeHtml(a.deadline)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${escapeHtml(a.priority)}</td>
        </tr>`
      )
      .join('');
    const qHtml =
      brief.openQuestions.length > 0
        ? `<ul>${brief.openQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}</ul>`
        : '<p><em>Không có vướng mắc tồn đọng.</em></p>';

    return `
      <h2 style="text-align:center;margin-bottom:4px;">BIÊN BẢN CHỐT VIỆC TỪ HỘI THOẠI</h2>
      <p style="text-align:center;font-style:italic;margin-bottom:14px;">${escapeHtml(brief.summaryTitle)}</p>
      <h3>1. Các quyết định đã thống nhất</h3>
      ${decHtml}
      <h3>2. Danh sách đầu việc cần triển khai</h3>
      <table style="width:100%;border-collapse:collapse;font-size:11.5pt;margin:8px 0;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1;padding:6px;">STT</th>
            <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Nội dung đầu việc</th>
            <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Người phụ trách</th>
            <th style="border:1px solid #cbd5e1;padding:6px;">Hạn chót</th>
            <th style="border:1px solid #cbd5e1;padding:6px;">Ưu tiên</th>
          </tr>
        </thead>
        <tbody>${actRows || '<tr><td colspan="5" style="border:1px solid #cbd5e1;padding:6px;text-align:center;">Chưa có đầu việc</td></tr>'}</tbody>
      </table>
      <h3>3. Vấn đề còn bỏ ngỏ / Cần xác nhận thêm</h3>
      ${qHtml}
    `;
  };

  const handleExportExcel = () => {
    if (!onCreateExcelDoc) return;
    const rows: string[][] = [
      ['STT', 'Nội dung đầu việc', 'Người phụ trách', 'Hạn chót', 'Ưu tiên', 'Trạng thái'],
      ...brief.actionItems.map((a, i) => [String(i + 1), a.task, a.owner, a.deadline, a.priority, 'Chưa thực hiện']),
    ];
    onCreateExcelDoc(
      `Bảng Giao việc - ${brief.summaryTitle.slice(0, 36)}`,
      buildExcelPayload('GiaoViecChat', rows),
      'Chốt việc & Cuộc họp'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <MessageSquareText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Chuyển Chuỗi Chat Zalo / Email Dài → Biên bản Chốt việc (0đ + AI)' : 'Chat-to-Action & Brief Extractor (0đ + AI)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi ? 'Dán chuỗi tin nhắn dài → Lọc ngay Quyết định đã chốt · Bảng Giao việc (Ai làm – Hạn chót) · Câu hỏi bỏ ngỏ' : 'Paste long Zalo/Slack/Email thread → Decisions · Action Items (Owner/Deadline) · Open Questions'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Raw Chat Input */}
          <div className="lg:col-span-5 space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Tiêu đề chủ đề / dự án' : 'Topic / Project Title'}</label>
              <input
                value={contextTitle}
                onChange={(e) => setContextTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">{isVi ? 'Dán đoạn chat Zalo / Email / Slack tại đây' : 'Paste Chat / Email Thread'}</label>
              <textarea
                rows={12}
                value={rawChat}
                onChange={(e) => setRawChat(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs leading-relaxed"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleLocalExtract}
                className="flex-1 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold"
              >
                {isVi ? 'Tách nhanh tại máy (0đ)' : 'Instant Local Extract (0đ)'}
              </button>
              <button
                type="button"
                onClick={handleAiExtract}
                disabled={loadingAi}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-semibold"
              >
                {loadingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{isVi ? 'Tóm tắt sâu bằng AI' : 'Deep AI Summary'}</span>
              </button>
            </div>
            {error && <p className="text-xs text-amber-700 dark:text-amber-400">{error}</p>}
          </div>

          {/* Right: Structured Output */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 space-y-1.5">
              <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                1. {isVi ? `Quyết định đã chốt (${brief.decisions.length})` : `Decisions (${brief.decisions.length})`}
              </div>
              {brief.decisions.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-800 dark:text-slate-200">
                  {brief.decisions.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">{isVi ? 'Chưa phát hiện quyết định.' : 'No decisions detected.'}</p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                2. {isVi ? `Bảng Đầu việc cần làm (${brief.actionItems.length})` : `Action Items (${brief.actionItems.length})`}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-1.5 pr-2">{isVi ? 'Đầu việc' : 'Task'}</th>
                      <th className="py-1.5 px-2 whitespace-nowrap">{isVi ? 'Phụ trách' : 'Owner'}</th>
                      <th className="py-1.5 px-2 whitespace-nowrap">{isVi ? 'Hạn chót' : 'Deadline'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {brief.actionItems.map((a, i) => (
                      <tr key={i}>
                        <td className="py-1.5 pr-2 text-slate-800 dark:text-slate-200">{a.task}</td>
                        <td className="py-1.5 px-2 font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{a.owner}</td>
                        <td className="py-1.5 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">{a.deadline}</td>
                      </tr>
                    ))}
                    {brief.actionItems.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-3 text-center text-slate-400">
                          {isVi ? 'Chưa tách được đầu việc.' : 'No action items detected.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 p-3.5 space-y-1.5">
              <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                3. {isVi ? `Câu hỏi / Điểm cần xác nhận lại (${brief.openQuestions.length})` : `Open Questions (${brief.openQuestions.length})`}
              </div>
              {brief.openQuestions.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-800 dark:text-slate-200">
                  {brief.openQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">{isVi ? 'Không có câu hỏi tồn đọng.' : 'No open questions.'}</p>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-end gap-2">
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildBriefHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold"
            >
              <span>{isVi ? 'Chèn vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
          {onCreateExcelDoc && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-semibold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất Bảng việc VinaSheet' : 'Export Action VinaSheet'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(
                  brief.summaryTitle,
                  {
                    html: buildBriefHtml(),
                    fontFamily: 'Times New Roman',
                    pageSize: 'A4',
                    orientation: 'portrait',
                    margins: 'normal',
                    lineSpacing: 1.4,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'Chốt việc & Cuộc họp'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo Biên bản VinaDoc' : 'Create Brief VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
