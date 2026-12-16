import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  Copy,
  Eye,
  EyeOff,
  Grid2x2,
  Link2,
  MessageCircleQuestion,
  PenTool,
  Plus,
  QrCode,
  RefreshCw,
  ThumbsUp,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  SlideItem,
  SlideLinkedChartData,
  SlideQaQuestion,
} from '../types';
import { evaluateCell } from '../utils/formulaEngine';

export const SlideGridViewModal: React.FC<{
  lang: AppLanguage;
  slides: SlideItem[];
  activeIdx: number;
  themeBg: string;
  themeAccent: string;
  onSelectSlide: (idx: number) => void;
  onMoveSlide: (fromIdx: number, toIdx: number) => void;
  onToggleSkip: (idx: number) => void;
  onDuplicateSlide: (idx: number) => void;
  onDeleteSlide: (idx: number) => void;
  onClose: () => void;
}> = ({
  lang,
  slides,
  activeIdx,
  themeBg,
  themeAccent,
  onSelectSlide,
  onMoveSlide,
  onToggleSkip,
  onDuplicateSlide,
  onDeleteSlide,
  onClose,
}) => {
  const isVi = lang === 'vi';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[88vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Grid2x2 className="w-4 h-4 text-orange-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? `Chế độ Lưới Slide (Grid View · ${slides.length} slide)` : `Slide Grid View (${slides.length} slides)`}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isVi ? 'Sắp xếp thứ tự, nhân bản hoặc Ẩn slide (Skip Slide) khi thuyết trình' : 'Reorder, duplicate, or skip slides during presentation'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {slides.map((s, idx) => {
            const isActive = idx === activeIdx;
            const headingEl = s.elements.find((e) => e.type === 'heading') || s.elements[0];
            return (
              <div
                key={s.id}
                className={`rounded-xl border p-2 flex flex-col gap-2 transition-colors ${
                  isActive
                    ? 'border-orange-500 bg-orange-50/40 dark:bg-orange-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectSlide(idx);
                    onClose();
                  }}
                  style={{ backgroundColor: s.bgOverride || themeBg }}
                  className={`relative aspect-[16/9] w-full rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 text-left overflow-hidden flex flex-col justify-between ${
                    s.skipped ? 'opacity-45 grayscale' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span style={{ color: themeAccent }}>#{idx + 1}</span>
                    {s.skipped && (
                      <span className="text-rose-600 font-semibold">
                        {isVi ? 'Đã ẩn khi chiếu' : 'Skipped'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-slate-800 line-clamp-2">
                    {headingEl?.content || s.title}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {s.elements.length} {isVi ? 'phần tử' : 'elements'}
                  </div>
                </button>

                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveSlide(idx, idx - 1)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-white dark:hover:bg-slate-800"
                      title={isVi ? 'Chuyển sang trái' : 'Move left'}
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={() => onMoveSlide(idx, idx + 1)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 hover:bg-white dark:hover:bg-slate-800"
                      title={isVi ? 'Chuyển sang phải' : 'Move right'}
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onToggleSkip(idx)}
                      className={`p-1 rounded border transition-colors ${
                        s.skipped
                          ? 'border-amber-500 bg-amber-50 text-amber-700'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900'
                      }`}
                      title={s.skipped ? (isVi ? 'Bỏ ẩn slide' : 'Unskip slide') : isVi ? 'Ẩn slide khi chiếu (Skip Slide)' : 'Skip slide'}
                    >
                      {s.skipped ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateSlide(idx)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600"
                      title={isVi ? 'Nhân bản' : 'Duplicate'}
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {slides.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteSlide(idx)}
                        className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                        title={isVi ? 'Xóa slide' : 'Delete'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const AudienceQaModal: React.FC<{
  lang: AppLanguage;
  deckTitle: string;
  questions: SlideQaQuestion[];
  spotlightQuestionId: string | null;
  onAddQuestion: (author: string, text: string) => void;
  onUpvote: (id: string) => void;
  onToggleSpotlight: (id: string | null) => void;
  onToggleAnswered: (id: string) => void;
  onClose: () => void;
}> = ({
  lang,
  deckTitle,
  questions,
  spotlightQuestionId,
  onAddQuestion,
  onUpvote,
  onToggleSpotlight,
  onToggleAnswered,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [author, setAuthor] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [copied, setCopied] = useState(false);

  const sessionCode = useMemo(() => {
    const hash = Array.from(deckTitle || 'vina').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return `QA-${(1000 + (hash % 8999)).toString()}`;
  }, [deckTitle]);

  const qaUrl = useMemo(() => {
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('qa', sessionCode);
      return u.toString();
    } catch {
      return `https://vinaoffice.ai/?qa=${sessionCode}`;
    }
  }, [sessionCode]);

  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(qaUrl)}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(qaUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircleQuestion className="w-4 h-4 text-orange-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Hỏi đáp Khán giả (Audience Q&A · Mã QR trực tiếp)' : 'Audience Q&A Session'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isVi ? `Phiên ${sessionCode} — Khán giả quét QR gửi câu hỏi, diễn giả bấm chiếu lên Slide` : `Session ${sessionCode} — Scan QR to ask live questions`}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left: QR Code + Session Link + Simulate / Add Question */}
          <div className="md:col-span-5 space-y-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col items-center text-center gap-2">
              <div className="w-32 h-32 rounded-lg bg-white p-1.5 border border-slate-200 flex items-center justify-center overflow-hidden">
                <img
                  src={qrImgUrl}
                  alt="Audience Q&A QR"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="text-xs font-bold font-mono text-slate-900 dark:text-white flex items-center gap-1">
                <QrCode className="w-3.5 h-3.5 text-orange-600" />
                <span>{sessionCode}</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="w-full py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-orange-500"
              >
                {copied ? (isVi ? '✓ Đã sao chép link Q&A' : '✓ Copied Q&A Link') : isVi ? 'Sao chép link gửi khán giả' : 'Copy Audience Link'}
              </button>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {isVi ? 'Ghi nhận câu hỏi mới' : 'Submit a Question'}
              </div>
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder={isVi ? 'Tên khán giả (tùy chọn)' : 'Attendee name (optional)'}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <textarea
                rows={2}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder={isVi ? 'Nhập câu hỏi hoặc góp ý từ hội trường...' : 'Type audience question...'}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!questionText.trim()) return;
                  onAddQuestion(author.trim() || (isVi ? 'Khán giả ẩn danh' : 'Anonymous'), questionText.trim());
                  setQuestionText('');
                }}
                className="w-full py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold"
              >
                {isVi ? '+ Thêm vào danh sách Q&A' : '+ Add Question'}
              </button>
            </div>
          </div>

          {/* Right: Live Questions Queue */}
          <div className="md:col-span-7 space-y-2.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isVi ? `Câu hỏi nhận được (${questions.length})` : `Incoming Questions (${questions.length})`}
            </div>
            {questions.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                {isVi
                  ? 'Chưa có câu hỏi nào. Chia sẻ mã QR cho khán giả hoặc nhập thử câu hỏi bên trái.'
                  : 'No questions yet. Share the QR code or add one on the left.'}
              </div>
            ) : (
              [...questions]
                .sort((a, b) => b.votes - a.votes)
                .map((q) => {
                  const isSpot = spotlightQuestionId === q.id;
                  return (
                    <div
                      key={q.id}
                      className={`p-3 rounded-xl border space-y-2 ${
                        isSpot
                          ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-medium text-slate-900 dark:text-white leading-relaxed">
                          {q.text}
                        </div>
                        <button
                          type="button"
                          onClick={() => onUpvote(q.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-orange-500 shrink-0"
                        >
                          <ThumbsUp className="w-3 h-3 text-orange-600" />
                          <span className="tabular-nums">{q.votes}</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-500">
                          {q.author} {q.answered ? (isVi ? '· Đã trả lời' : '· Answered') : ''}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleAnswered(q.id)}
                            className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold ${
                              q.answered
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 dark:border-slate-700 text-slate-500'
                            }`}
                          >
                            <Check className="w-3 h-3 inline mr-0.5" />
                            {isVi ? 'Đã giải đáp' : 'Answered'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSpotlight(isSpot ? null : q.id)}
                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                              isSpot
                                ? 'bg-orange-600 text-white'
                                : 'bg-slate-900 dark:bg-slate-800 text-white hover:bg-orange-600'
                            }`}
                          >
                            {isSpot ? (isVi ? 'Đang chiếu trên Slide' : 'Presenting') : isVi ? 'Chiếu lên Slide' : 'Present'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export function extractLinkedChartFromDoc(
  doc: OfficeDocument,
  sheetId: string,
  labelCol: string,
  valueCol: string,
  startRow: number,
  endRow: number,
  chartType: 'bar' | 'line' | 'pie'
): SlideLinkedChartData | null {
  if (doc.type !== 'excel') return null;
  const excelPayload = doc.payload as ExcelPayload;
  const sheet = excelPayload.sheets.find((s) => s.id === sheetId) || excelPayload.sheets[0];
  if (!sheet) return null;

  const labels: string[] = [];
  const values: number[] = [];
  for (let r = Math.max(1, startRow); r <= Math.max(startRow, endRow); r++) {
    const lbl = String(evaluateCell(`${labelCol}${r}`, sheet.cells, new Set(), sheet.namedRanges) ?? '').trim();
    const rawVal = evaluateCell(`${valueCol}${r}`, sheet.cells, new Set(), sheet.namedRanges);
    const num = Number(String(rawVal ?? '').replace(/,/g, ''));
    if (lbl || (!Number.isNaN(num) && String(rawVal).trim() !== '')) {
      labels.push(lbl || `Row ${r}`);
      values.push(Number.isNaN(num) ? 0 : num);
    }
  }

  return {
    sourceDocId: doc.id,
    sourceDocTitle: doc.title,
    sheetId: sheet.id,
    sheetName: sheet.name,
    labelCol,
    valueCol,
    startRow,
    endRow,
    chartType,
    labels: labels.length ? labels : ['Q1', 'Q2', 'Q3', 'Q4'],
    values: values.length ? values : [120, 180, 240, 310],
    lastSyncedAt: Date.now(),
  };
}

export const InsertLinkedSheetChartModal: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onInsertChart: (chartData: SlideLinkedChartData) => void;
  onClose: () => void;
}> = ({ lang, allDocs, onInsertChart, onClose }) => {
  const isVi = lang === 'vi';
  const excelDocs = useMemo(() => allDocs.filter((d) => d.type === 'excel'), [allDocs]);
  const [selectedDocId, setSelectedDocId] = useState(excelDocs[0]?.id || '');
  const selectedDoc = excelDocs.find((d) => d.id === selectedDocId) || excelDocs[0];
  const sheets = selectedDoc ? (selectedDoc.payload as ExcelPayload).sheets : [];
  const [sheetId, setSheetId] = useState(sheets[0]?.id || '');
  const [labelCol, setLabelCol] = useState('A');
  const [valueCol, setValueCol] = useState('B');
  const [startRow, setStartRow] = useState(2);
  const [endRow, setEndRow] = useState(6);
  const [chartType, setChartType] = useState<'bar' | 'line' | 'pie'>('bar');

  const handleInsert = () => {
    if (!selectedDoc) {
      onInsertChart({
        sourceDocId: 'sample_sheet',
        sourceDocTitle: isVi ? 'Dữ liệu mẫu Doanh thu' : 'Sample Revenue Sheet',
        sheetId: 'sheet1',
        sheetName: 'Sheet1',
        labelCol: 'A',
        valueCol: 'B',
        startRow: 2,
        endRow: 5,
        chartType,
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        values: [145, 210, 265, 340],
        lastSyncedAt: Date.now(),
      });
      onClose();
      return;
    }
    const extracted = extractLinkedChartFromDoc(
      selectedDoc,
      sheetId || sheets[0]?.id || '',
      labelCol.toUpperCase() || 'A',
      valueCol.toUpperCase() || 'B',
      startRow,
      endRow,
      chartType
    );
    if (extracted) onInsertChart(extracted);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Nhúng Biểu đồ sống từ VinaSheet' : 'Insert Linked VinaSheet Chart'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          {excelDocs.length > 0 ? (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Chọn tệp bảng tính VinaSheet' : 'Select VinaSheet Workbook'}
                </label>
                <select
                  value={selectedDoc?.id || ''}
                  onChange={(e) => {
                    setSelectedDocId(e.target.value);
                    const nextDoc = excelDocs.find((d) => d.id === e.target.value);
                    const nextSheets = nextDoc ? (nextDoc.payload as ExcelPayload).sheets : [];
                    setSheetId(nextSheets[0]?.id || '');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {excelDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
              {sheets.length > 1 && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Sheet</label>
                  <select
                    value={sheetId || sheets[0]?.id || ''}
                    onChange={(e) => setSheetId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {sheets.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          ) : (
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
              {isVi
                ? 'Chưa có tệp VinaSheet nào trong không gian — sẽ chèn biểu đồ mẫu Doanh thu 4 Quý.'
                : 'No VinaSheet document found yet — will insert a sample quarterly chart.'}
            </div>
          )}

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">{isVi ? 'Cột nhãn' : 'Label Col'}</label>
              <input
                value={labelCol}
                onChange={(e) => setLabelCol(e.target.value.toUpperCase().slice(0, 2))}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">{isVi ? 'Cột số' : 'Value Col'}</label>
              <input
                value={valueCol}
                onChange={(e) => setValueCol(e.target.value.toUpperCase().slice(0, 2))}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">{isVi ? 'Từ hàng' : 'From Row'}</label>
              <input
                type="number"
                min={1}
                value={startRow}
                onChange={(e) => setStartRow(Number(e.target.value) || 2)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">{isVi ? 'Đến hàng' : 'To Row'}</label>
              <input
                type="number"
                min={1}
                value={endRow}
                onChange={(e) => setEndRow(Number(e.target.value) || 6)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isVi ? 'Loại biểu đồ' : 'Chart Type'}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'bar' as const, label: isVi ? 'Cột (Bar)' : 'Bar' },
                  { id: 'line' as const, label: isVi ? 'Đường (Line)' : 'Line' },
                  { id: 'pie' as const, label: isVi ? 'Tỷ trọng (Donut)' : 'Donut' },
                ]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChartType(t.id)}
                  className={`py-1.5 rounded-lg border text-xs font-semibold ${
                    chartType === t.id
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleInsert}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isVi ? 'Nhúng Biểu đồ sống' : 'Insert Linked Chart'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LinkedSlideChartSvg: React.FC<{
  chart: SlideLinkedChartData;
  accent: string;
  onSync?: () => void;
  lang: AppLanguage;
  presenting?: boolean;
}> = ({ chart, accent, onSync, lang, presenting }) => {
  const maxVal = Math.max(...chart.values.map((v) => Math.abs(v)), 1);
  const colors = [accent, '#059669', '#ea580c', '#6366f1', '#0891b2', '#d97706'];
  const total = chart.values.reduce((a, b) => a + Math.max(0, b), 0) || 1;

  return (
    <div className="w-full h-full flex flex-col bg-white/95 rounded-lg border border-slate-200 p-2.5 text-slate-900 overflow-hidden">
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
        <div className="min-w-0">
          <div className="text-[11px] font-bold truncate">{chart.sourceDocTitle}</div>
          <div className="text-[9.5px] text-slate-500 truncate">
            {chart.sheetName} · {chart.labelCol}
            {chart.startRow}:{chart.valueCol}
            {chart.endRow}
          </div>
        </div>
        {!presenting && onSync && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSync();
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-semibold shrink-0"
            title={lang === 'vi' ? 'Đồng bộ lại số liệu mới nhất từ VinaSheet' : 'Sync latest data from VinaSheet'}
          >
            <RefreshCw className="w-2.5 h-2.5" />
            <span>{lang === 'vi' ? 'Cập nhật' : 'Sync'}</span>
          </button>
        )}
      </div>

      <div className="flex-1 flex items-end gap-2 pt-2 min-h-0">
        {chart.chartType === 'bar' &&
          chart.values.map((v, i) => {
            const pct = Math.max(8, Math.round((Math.abs(v) / maxVal) * 100));
            return (
              <div key={`${chart.labels[i]}_${i}`} className="flex-1 h-full flex flex-col justify-end items-center gap-1 min-w-0">
                <span className="text-[9px] font-mono tabular-nums text-slate-600 truncate">
                  {v.toLocaleString('vi-VN')}
                </span>
                <div
                  className="w-full max-w-[38px] rounded-t"
                  style={{ height: `${pct}%`, backgroundColor: colors[i % colors.length] }}
                />
                <span className="text-[9.5px] font-semibold text-slate-700 truncate w-full text-center">
                  {chart.labels[i]}
                </span>
              </div>
            );
          })}

        {chart.chartType === 'line' && (
          <svg viewBox="0 0 300 120" className="w-full h-full">
            <polyline
              fill="none"
              stroke={accent}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={chart.values
                .map((v, i) => {
                  const x = 20 + (i * 260) / Math.max(1, chart.values.length - 1);
                  const y = 98 - (Math.abs(v) / maxVal) * 78;
                  return `${x},${y}`;
                })
                .join(' ')}
            />
            {chart.values.map((v, i) => {
              const x = 20 + (i * 260) / Math.max(1, chart.values.length - 1);
              const y = 98 - (Math.abs(v) / maxVal) * 78;
              return (
                <g key={`${chart.labels[i]}_${i}`}>
                  <circle cx={x} cy={y} r="4" fill={accent} />
                  <text x={x} y="114" textAnchor="middle" fontSize="9" fill="#475569">
                    {chart.labels[i]?.slice(0, 8)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {chart.chartType === 'pie' && (
          <div className="w-full h-full flex items-center justify-around gap-3 px-2">
            <div className="w-24 h-24 rounded-full shrink-0" style={{
              background: (() => {
                let acc = 0;
                const stops = chart.values.map((v, i) => {
                  const deg = (Math.max(0, v) / total) * 360;
                  const s = `${colors[i % colors.length]} ${acc}deg ${acc + deg}deg`;
                  acc += deg;
                  return s;
                });
                return `conic-gradient(${stops.join(', ')})`;
              })(),
            }} />
            <div className="flex-1 space-y-1 min-w-0">
              {chart.labels.slice(0, 5).map((lbl, i) => (
                <div key={`${lbl}_${i}`} className="flex items-center justify-between text-[10px] gap-1.5">
                  <span className="flex items-center gap-1 truncate">
                    <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: colors[i % colors.length] }} />
                    <span className="truncate">{lbl}</span>
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    {Math.round((Math.max(0, chart.values[i] || 0) / total) * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface PresenterStroke {
  color: string;
  points: { x: number; y: number }[];
}

export const PresenterDrawingOverlay: React.FC<{
  active: boolean;
  color: string;
  strokes: PresenterStroke[];
  onAddStroke: (stroke: PresenterStroke) => void;
}> = ({ active, color, strokes, onAddStroke }) => {
  const [currentPoints, setCurrentPoints] = useState<{ x: number; y: number }[] | null>(null);

  const getRel = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    };
  };

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={`absolute inset-0 w-full h-full z-30 ${active ? 'cursor-crosshair pointer-events-auto' : 'pointer-events-none'}`}
      onPointerDown={(e) => {
        if (!active) return;
        e.stopPropagation();
        setCurrentPoints([getRel(e)]);
      }}
      onPointerMove={(e) => {
        if (!active || !currentPoints) return;
        e.stopPropagation();
        setCurrentPoints((prev) => (prev ? [...prev, getRel(e)] : null));
      }}
      onPointerUp={(e) => {
        if (!active || !currentPoints) return;
        e.stopPropagation();
        if (currentPoints.length > 1) {
          onAddStroke({ color, points: currentPoints });
        }
        setCurrentPoints(null);
      }}
    >
      {[...strokes, ...(currentPoints ? [{ color, points: currentPoints }] : [])].map((st, idx) => (
        <polyline
          key={idx}
          fill="none"
          stroke={st.color}
          strokeWidth="0.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.85"
          points={st.points.map((p) => `${p.x},${p.y}`).join(' ')}
        />
      ))}
    </svg>
  );
};

export const PresenterDrawingControls: React.FC<{
  lang: AppLanguage;
  drawMode: boolean;
  drawColor: string;
  strokeCount: number;
  onToggleDraw: () => void;
  onChangeColor: (c: string) => void;
  onUndoStroke: () => void;
  onClearStrokes: () => void;
}> = ({ lang, drawMode, drawColor, strokeCount, onToggleDraw, onChangeColor, onUndoStroke, onClearStrokes }) => {
  const isVi = lang === 'vi';
  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={onToggleDraw}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
          drawMode ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
        }`}
        title={isVi ? 'Bút vẽ highlight trực tiếp lên slide' : 'Highlight drawing pen'}
      >
        <PenTool className="w-3.5 h-3.5" />
        <span>{isVi ? 'Bút vẽ' : 'Pen'}</span>
      </button>
      {drawMode && (
        <div className="inline-flex items-center gap-1 bg-slate-800 px-1.5 py-1 rounded-lg">
          {['#facc15', '#ef4444', '#38bdf8', '#22c55e'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChangeColor(c)}
              style={{ backgroundColor: c }}
              className={`w-4 h-4 rounded-full ${drawColor === c ? 'ring-2 ring-white' : ''}`}
            />
          ))}
          {strokeCount > 0 && (
            <>
              <button
                type="button"
                onClick={onUndoStroke}
                className="p-0.5 text-slate-300 hover:text-white"
                title={isVi ? 'Hoàn tác nét vẽ' : 'Undo stroke'}
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClearStrokes}
                className="p-0.5 text-rose-400 hover:text-rose-300"
                title={isVi ? 'Xóa toàn bộ nét vẽ' : 'Clear drawing'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
