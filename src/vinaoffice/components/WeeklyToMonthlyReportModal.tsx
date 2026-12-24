import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  FileText,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface WeeklyEntry {
  id: string;
  weekLabel: string;
  done: string;
  blockers: string;
  nextPlan: string;
  oneOnOne: string;
}

interface MonthlySynthesis {
  executiveSummary: string;
  keyAchievements: string[];
  challengesAndRisks: string[];
  nextMonthPriorities: string[];
}

const STORAGE_KEY = 'vinaoffice_weekly_logbook_v1';

const DEFAULT_WEEKS: WeeklyEntry[] = [
  {
    id: 'w1',
    weekLabel: 'Tuần 1 (01/05 – 07/05)',
    done: '- Hoàn tất ký kết 03 hợp đồng doanh nghiệp mới (tổng giá trị 420 triệu).\n- Chuẩn hóa bộ biểu mẫu NĐ 30 cho Phòng Hành chính.',
    blockers: '- Đối tác Alpha chậm gửi hồ sơ nghiệm thu bản cứng.',
    nextPlan: '- Theo sát công nợ đợt 1 & triển khai đào tạo người dùng.',
    oneOnOne: 'Sếp góp ý ưu tiên tự động hóa khâu đối chiếu bảng kê VAT.',
  },
  {
    id: 'w2',
    weekLabel: 'Tuần 2 (08/05 – 14/05)',
    done: '- Tổ chức 02 buổi đào tạo sử dụng VinaDoc & VinaSheet cho 45 nhân sự.\n- Thu hồi 85% công nợ đúng hạn Quý 2.',
    blockers: '- Cần bổ sung thêm mẫu báo giá song ngữ cho khách hàng FDI.',
    nextPlan: '- Hoàn thiện mẫu báo giá VietQR & tổng kết KPI giữa tháng.',
    oneOnOne: 'Đề xuất tăng ngân sách chạy webinar khách hàng tháng tới.',
  },
  {
    id: 'w3',
    weekLabel: 'Tuần 3 (15/05 – 21/05)',
    done: '- Bàn giao hệ thống cho Chi nhánh Miền Trung vượt tiến độ 02 ngày.\n- Rà soát 14 hợp đồng nhà cung cấp cùng Phòng Pháp chế.',
    blockers: '- Thiếu nhân sự hỗ trợ nhập liệu danh sách tài sản kiểm kê.',
    nextPlan: '- Dùng công cụ In Tem QR Tài sản để hoàn tất kiểm kê kho.',
    oneOnOne: 'Thống nhất lịch đánh giá thử việc 02 chuyên viên mới.',
  },
  {
    id: 'w4',
    weekLabel: 'Tuần 4 (22/05 – 31/05)',
    done: '- Hoàn thành 108% chỉ tiêu doanh thu tháng & bàn giao 100% biên bản nghiệm thu.\n- Chốt kế hoạch hành động tháng tới cùng 04 trưởng nhóm.',
    blockers: '- Không có vướng mắc lớn tồn đọng.',
    nextPlan: '- Khởi động chiến dịch bán hàng Q3 & nâng cấp quy trình duyệt 3 cấp.',
    oneOnOne: 'Đạt đánh giá vượt kỳ vọng; chuẩn bị mục tiêu OKR Quý 3.',
  },
];

function splitBullets(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-•*+]+/, '').trim())
    .filter(Boolean);
}

function buildLocalMonthlySynthesis(entries: WeeklyEntry[], monthLabel: string, department: string): MonthlySynthesis {
  const doneAll = entries.flatMap((e) => splitBullets(e.done));
  const blockersAll = entries
    .flatMap((e) => splitBullets(e.blockers))
    .filter((b) => !/^không có/i.test(b));
  const nextAll = entries.slice(-2).flatMap((e) => splitBullets(e.nextPlan));
  return {
    executiveSummary: `Trong ${monthLabel}, bộ phận ${department} đã duy trì tiến độ ổn định qua ${entries.length} tuần làm việc, hoàn thành ${doneAll.length} đầu việc trọng tâm và phối hợp xử lý kịp thời các vướng mắc phát sinh.`,
    keyAchievements: doneAll.slice(0, 10),
    challengesAndRisks: blockersAll.length ? blockersAll.slice(0, 6) : ['Tiến độ tổng thể ổn định, không có vướng mắc lớn tồn đọng.'],
    nextMonthPriorities: nextAll.length ? nextAll.slice(0, 6) : ['Tiếp tục bám sát mục tiêu OKR và tối ưu quy trình phối hợp liên phòng ban.'],
  };
}

export const WeeklyToMonthlyReportModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const [monthLabel, setMonthLabel] = useState(() => {
    const now = new Date();
    return `Tháng ${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  });
  const [author, setAuthor] = useState('Nguyễn Minh Tuấn');
  const [department, setDepartment] = useState('Phòng Kinh doanh & Vận hành');
  const [entries, setEntries] = useState<WeeklyEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_WEEKS;
  });
  const [activeWeekId, setActiveWeekId] = useState<string>(() => entries[0]?.id || 'w1');
  const [aiSynthesis, setAiSynthesis] = useState<MonthlySynthesis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore storage errors
    }
  }, [entries]);

  const activeEntry = useMemo(
    () => entries.find((e) => e.id === activeWeekId) || entries[0],
    [entries, activeWeekId]
  );

  const effectiveSynthesis = useMemo(
    () => aiSynthesis || buildLocalMonthlySynthesis(entries, monthLabel, department),
    [aiSynthesis, entries, monthLabel, department]
  );

  const updateActive = (patch: Partial<WeeklyEntry>) => {
    if (!activeEntry) return;
    setAiSynthesis(null);
    setEntries((prev) => prev.map((e) => (e.id === activeEntry.id ? { ...e, ...patch } : e)));
  };

  const addWeek = () => {
    const nextIdx = entries.length + 1;
    const item: WeeklyEntry = {
      id: `w_${Date.now()}`,
      weekLabel: `Tuần ${nextIdx}`,
      done: '- ',
      blockers: '',
      nextPlan: '- ',
      oneOnOne: '',
    };
    setEntries((prev) => [...prev, item]);
    setActiveWeekId(item.id);
    setAiSynthesis(null);
  };

  const runAiSynthesis = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await memberAuthFetch('/api/ai/weekly-to-monthly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monthLabel, author, department, entries, lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tổng hợp bằng AI.');
      if (data.summary) setAiSynthesis(data.summary);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Lỗi kết nối AI');
    } finally {
      setAiLoading(false);
    }
  };

  const buildMonthlyReportHtml = () => {
    const achHtml = effectiveSynthesis.keyAchievements.map((a) => `<li>${escapeHtml(a)}</li>`).join('');
    const riskHtml = effectiveSynthesis.challengesAndRisks.map((r) => `<li>${escapeHtml(r)}</li>`).join('');
    const nextHtml = effectiveSynthesis.nextMonthPriorities.map((p) => `<li>${escapeHtml(p)}</li>`).join('');
    const weeklyRows = entries
      .map(
        (e) => `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:6px;font-weight:600;width:135px;">${escapeHtml(e.weekLabel)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;white-space:pre-line;">${escapeHtml(e.done)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;white-space:pre-line;">${escapeHtml(e.oneOnOne || e.blockers || '—')}</td>
      </tr>`
      )
      .join('');

    return `
      <h2 style="text-align:center;font-size:14.5pt;margin-bottom:4px;">BÁO CÁO TỔNG KẾT CÔNG VIỆC ${escapeHtml(monthLabel.toUpperCase())}</h2>
      <p style="text-align:center;color:#475569;font-size:10.5pt;margin:0 0 14px 0;">Người lập: <strong>${escapeHtml(author)}</strong> · Bộ phận: <strong>${escapeHtml(department)}</strong></p>

      <div style="border-left:4px solid #2563eb;background:#eff6ff;padding:10px 12px;margin-bottom:14px;font-size:11pt;">
        <strong>I. TÓM TẮT ĐIỀU HÀNH:</strong><br/>
        ${escapeHtml(effectiveSynthesis.executiveSummary)}
      </div>

      <h3 style="font-size:11.5pt;margin:10px 0 6px 0;">II. KẾT QUẢ &amp; THÀNH TỰU NỔI BẬT TRONG THÁNG</h3>
      <ul style="margin:4px 0 12px 20px;">${achHtml}</ul>

      <h3 style="font-size:11.5pt;margin:10px 0 6px 0;">III. VƯỚNG MẮC, RỦI RO &amp; ĐỀ XUẤT THÁO GỠ</h3>
      <ul style="margin:4px 0 12px 20px;">${riskHtml}</ul>

      <h3 style="font-size:11.5pt;margin:10px 0 6px 0;">IV. TRỌNG TÂM KẾ HOẠCH THÁNG TỚI</h3>
      <ul style="margin:4px 0 14px 20px;">${nextHtml}</ul>

      <h3 style="font-size:11.5pt;margin:12px 0 6px 0;">V. PHỤ LỤC NHẬT KÝ THEO TUẦN &amp; CHECK-IN 1-1</h3>
      <table style="width:100%;border-collapse:collapse;font-size:10pt;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Tuần</th>
            <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Công việc đã hoàn thành</th>
            <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Ghi chú 1-1 / Vướng mắc</th>
          </tr>
        </thead>
        <tbody>${weeklyRows}</tbody>
      </table>
    `;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <CalendarRange className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Nhật ký Báo cáo Tuần & 1-1 → Tổng hợp Báo cáo Tháng (0đ + AI)' : 'Weekly Logbook & 1-1 → Monthly Report Synthesizer (0đ + AI)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi ? 'Lưu nhật ký từng tuần ngay tại máy, 1 chạm gộp thành Báo cáo Tổng kết Tháng chuẩn sếp duyệt.' : 'Log weekly wins & 1-1 notes locally and roll up 4 weeks into an executive monthly report.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Kỳ báo cáo tháng' : 'Report Month'}</label>
              <input value={monthLabel} onChange={(e) => setMonthLabel(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Người báo cáo' : 'Author'}</label>
              <input value={author} onChange={(e) => setAuthor(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Phòng ban' : 'Department'}</label>
              <input value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Weekly Selector + Form */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {entries.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setActiveWeekId(e.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      activeEntry?.id === e.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {e.weekLabel.split('(')[0].trim()}
                  </button>
                ))}
                <button type="button" onClick={addWeek} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Thêm tuần' : 'Add Week'}</span>
                </button>
              </div>

              {activeEntry && (
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={activeEntry.weekLabel}
                      onChange={(e) => updateActive({ weekLabel: e.target.value })}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                    />
                    {entries.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = entries.filter((x) => x.id !== activeEntry.id);
                          setEntries(next);
                          setActiveWeekId(next[0]?.id || '');
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mb-1">{isVi ? '1. Việc đã hoàn thành' : '1. Completed'}</label>
                    <textarea rows={3} value={activeEntry.done} onChange={(e) => updateActive({ done: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1">{isVi ? '2. Đang vướng / Rủi ro' : '2. Blockers'}</label>
                      <textarea rows={2} value={activeEntry.blockers} onChange={(e) => updateActive({ blockers: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-blue-700 dark:text-blue-400 mb-1">{isVi ? '3. Kế hoạch tuần tới' : '3. Next Week Plan'}</label>
                      <textarea rows={2} value={activeEntry.nextPlan} onChange={(e) => updateActive({ nextPlan: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? '4. Ghi chú họp 1-1 với Quản lý' : '4. 1-on-1 Check-in Notes'}</label>
                    <input value={activeEntry.oneOnOne} onChange={(e) => updateActive({ oneOnOne: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                  </div>
                </div>
              )}
            </div>

            {/* Right: Live Monthly Synthesis Preview */}
            <div className="lg:col-span-5 p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                  {aiSynthesis ? (isVi ? 'Bản tổng hợp bằng AI' : 'AI Executive Roll-up') : (isVi ? 'Bản tổng hợp nhanh (0đ tại máy)' : 'Instant 0đ Roll-up')}
                </div>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={runAiSynthesis}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-semibold"
                >
                  {aiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  <span>{isVi ? 'Trau chuốt AI' : 'Polish with AI'}</span>
                </button>
              </div>
              {aiError && <div className="text-[11px] text-rose-600">{aiError}</div>}

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900/70 p-2.5 rounded-lg border border-indigo-100 dark:border-indigo-900/60">
                {effectiveSynthesis.executiveSummary}
              </p>

              <div className="space-y-2 text-xs">
                <div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                    {isVi ? `Thành tựu chính (${effectiveSynthesis.keyAchievements.length})` : `Key Achievements`}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700 dark:text-slate-300">
                    {effectiveSynthesis.keyAchievements.slice(0, 5).map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                </div>
                <div>
                  <div className="font-bold text-blue-700 dark:text-blue-400 mb-1">
                    {isVi ? 'Trọng tâm tháng tới' : 'Next Month Priorities'}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700 dark:text-slate-300">
                    {effectiveSynthesis.nextMonthPriorities.slice(0, 4).map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2">
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildMonthlyReportHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn Báo cáo Tháng vào VinaDoc' : 'Insert Monthly Report'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(
                  `Báo cáo Tổng kết ${monthLabel} - ${author}`,
                  {
                    html: buildMonthlyReportHtml(),
                    fontFamily: 'Times New Roman',
                    pageSize: 'A4',
                    orientation: 'portrait',
                    margins: 'normal',
                    lineSpacing: 1.4,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'Báo cáo Định kỳ'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo Báo cáo Tháng VinaDoc' : 'Create Monthly VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
