import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  Loader2,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';

interface StudyFlashcard {
  id: string;
  front: string;
  back: string;
  tag: string;
  mastered?: boolean;
}

interface StudyQuizItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface StudyPackResult {
  topicTitle: string;
  executiveSummary: string;
  keyTakeaways: string[];
  flashcards: StudyFlashcard[];
  quiz: StudyQuizItem[];
}

interface CitationItem {
  id: string;
  author: string;
  year: string;
  title: string;
  publisher: string;
}

const FLASHCARD_STORAGE_KEY = 'vinaoffice_student_study_pack_v1';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatCitation(c: CitationItem, style: 'APA' | 'IEEE' | 'TCVN', index: number): string {
  if (style === 'IEEE') {
    return `[${index + 1}] ${c.author}, "${c.title}," ${c.publisher}, ${c.year}.`;
  }
  if (style === 'TCVN') {
    return `${index + 1}. ${c.author} (${c.year}), ${c.title}, ${c.publisher}.`;
  }
  return `${c.author} (${c.year}). ${c.title}. ${c.publisher}.`;
}

const SAMPLE_LECTURE_TEXT = `CHƯƠNG 4: KINH TẾ VĨ MÔ — LẠM PHÁT, THẤT NGHIỆP VÀ CHÍNH SÁCH TIỀN TỆ

1. Lạm phát (Inflation) là sự tăng lên liên tục của mức giá chung theo thời gian, được đo lường chủ yếu bằng chỉ số giá tiêu dùng (CPI) và chỉ số giảm phát GDP.
2. Phân loại lạm phát: Lạm phát cầu kéo (do tổng cầu AD tăng vượt sản lượng tiềm năng), Lạm phát chi phí đẩy (do giá nguyên liệu, tiền lương tăng đẩy đường tổng cung AS sang trái), và Lạm phát kỳ vọng.
3. Đường cong Phillips ngắn hạn biểu thị mối quan hệ đánh đổi nghịch biến giữa tỷ lệ lạm phát và tỷ lệ thất nghiệp. Trong dài hạn, đường Phillips là đường thẳng đứng tại tỷ lệ thất nghiệp tự nhiên (NAIRU).
4. Ba công cụ chính của Ngân hàng Trung ương (Chính sách tiền tệ):
   - Nghiệp vụ thị trường mở (OMO): Mua trái phiếu để tăng cung tiền, bán trái phiếu để giảm cung tiền.
   - Tỷ lệ dự trữ bắt buộc (rrr): Giảm dự trữ bắt buộc làm tăng số nhân tiền (mM = 1/rrr).
   - Lãi suất chiết khấu: Hạ lãi suất khuyến khích ngân hàng thương mại vay và mở rộng tín dụng.`;

export const StudentStudyAndThesisModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}> = ({ lang, onClose, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'thesis' | 'study'>('study');

  // --- Thesis Builder State ---
  const [university, setUniversity] = useState('TRƯỜNG ĐẠI HỌC KINH TẾ TP. HỒ CHÍ MINH');
  const [faculty, setFaculty] = useState('KHOA CÔNG NGHỆ THÔNG TIN KINH DOANH');
  const [thesisTitle, setThesisTitle] = useState(
    'Ứng dụng Trí tuệ Nhân tạo trong Tự động hóa Quy trình Văn phòng cho Doanh nghiệp SME Việt Nam'
  );
  const [studentName, setStudentName] = useState('Nguyễn Minh Thư');
  const [studentId, setStudentId] = useState('31221024891');
  const [advisorName, setAdvisorName] = useState('TS. Phạm Hoàng Long');
  const [citationStyle, setCitationStyle] = useState<'APA' | 'IEEE' | 'TCVN'>('APA');
  const [citations, setCitations] = useState<CitationItem[]>([
    {
      id: 'c1',
      author: 'Nguyễn, V. H.',
      year: '2024',
      title: 'Chuyển đổi số trong quản trị doanh nghiệp vừa và nhỏ tại Việt Nam',
      publisher: 'NXB Kinh tế TP.HCM',
    },
    {
      id: 'c2',
      author: 'Brynjolfsson, E., Li, D., & Raymond, L.',
      year: '2025',
      title: 'Generative AI at Work: Productivity and Knowledge Diffusion',
      publisher: 'Quarterly Journal of Economics',
    },
  ]);
  const [newCitAuthor, setNewCitAuthor] = useState('');
  const [newCitYear, setNewCitYear] = useState('2025');
  const [newCitTitle, setNewCitTitle] = useState('');
  const [newCitPub, setNewCitPub] = useState('');

  // --- Study Assistant & Flashcards State ---
  const [lectureTitle, setLectureTitle] = useState('Kinh tế Vĩ mô — Chương 4: Lạm phát & Chính sách Tiền tệ');
  const [lectureText, setLectureText] = useState(SAMPLE_LECTURE_TEXT);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedFileBase64, setUploadedFileBase64] = useState('');
  const [uploadedMime, setUploadedMime] = useState('application/pdf');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [studyPack, setStudyPack] = useState<StudyPackResult | null>(() => {
    try {
      const raw = localStorage.getItem(FLASHCARD_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StudyPackResult) : null;
    } catch {
      return null;
    }
  });
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [studyView, setStudyView] = useState<'flashcards' | 'summary' | 'quiz'>('flashcards');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    if (studyPack) {
      try {
        localStorage.setItem(FLASHCARD_STORAGE_KEY, JSON.stringify(studyPack));
      } catch {
        // ignore
      }
    }
  }, [studyPack]);

  const handleUploadLecture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setUploadedMime(file.type || 'application/pdf');
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedFileBase64(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateStudyPack = async () => {
    if (!lectureText.trim() && !uploadedFileBase64) return;
    setLoading(true);
    setError(null);
    try {
      const res = await memberAuthFetch('/api/ai/study-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: lectureTitle,
          content: lectureText,
          fileBase64: uploadedFileBase64,
          mimeType: uploadedMime,
          cardCount: 8,
          language: lang,
        }),
      });
      const raw = await res.text();
      let data: { error?: string; studyPack?: StudyPackResult } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(isVi ? 'Máy chủ đang bận, bạn có thể bấm "Tạo bộ thẻ nhanh 0đ".' : 'Server busy, try Free Local Deck.');
      }
      if (!res.ok) throw new Error(data.error || 'Lỗi tạo bộ ôn tập AI');
      if (data.studyPack) {
        setStudyPack(data.studyPack);
        setCardIndex(0);
        setFlipped(false);
        setSelectedAnswers({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tóm tắt bài giảng lúc này.');
    } finally {
      setLoading(false);
    }
  };

  const handleBuildLocalFlashcards = () => {
    setError(null);
    const lines = lectureText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 12);
    const cards: StudyFlashcard[] = lines.slice(0, 8).map((line, i) => {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 4 && colonIdx < 65) {
        return {
          id: `lfc_${Date.now()}_${i}`,
          front: `${line.slice(0, colonIdx).replace(/^[-•\d.]+\s*/, '')} là gì / gồm những gì?`,
          back: line.slice(colonIdx + 1).trim(),
          tag: `Mục ${i + 1}`,
        };
      }
      return {
        id: `lfc_${Date.now()}_${i}`,
        front: `Ý trọng tâm số ${i + 1} của "${lectureTitle.slice(0, 38)}"?`,
        back: line,
        tag: 'Trọng tâm',
      };
    });
    setStudyPack({
      topicTitle: lectureTitle || 'Bộ Flashcard Ôn thi',
      executiveSummary: lines.slice(0, 2).join(' '),
      keyTakeaways: lines.slice(0, 5),
      flashcards: cards,
      quiz: [],
    });
    setCardIndex(0);
    setFlipped(false);
  };

  const toggleMastered = (id: string) => {
    setStudyPack((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        flashcards: prev.flashcards.map((c) => (c.id === id ? { ...c, mastered: !c.mastered } : c)),
      };
    });
  };

  const handleGenerateThesisDoc = () => {
    const refsHtml = citations
      .map((c, idx) => `<p style="padding-left:24px;text-indent:-24px;">${escapeHtml(formatCitation(c, citationStyle, idx))}</p>`)
      .join('');

    const html = `
      <div style="border:2px double #1e293b;padding:36px 28px;text-align:center;margin-bottom:24px;">
        <p style="font-weight:bold;text-transform:uppercase;margin:0;">BỘ GIÁO DỤC VÀ ĐÀO TẠO</p>
        <p style="font-weight:bold;text-transform:uppercase;margin:4px 0 0;">${escapeHtml(university)}</p>
        <p style="font-weight:bold;margin:4px 0 28px;">${escapeHtml(faculty)}</p>
        <p style="font-size:16px;font-weight:bold;letter-spacing:1px;margin:24px 0 12px;">KHÓA LUẬN TỐT NGHIỆP ĐẠI HỌC</p>
        <h1 style="font-size:20px;text-transform:uppercase;color:#0f172a;line-height:1.45;margin:12px 0 36px;">${escapeHtml(thesisTitle)}</h1>
        <table style="width:82%;margin:0 auto;text-align:left;font-size:13px;border-collapse:collapse;">
          <tr><td style="padding:5px 0;width:45%;"><strong>Sinh viên thực hiện:</strong></td><td>${escapeHtml(studentName)}</td></tr>
          <tr><td style="padding:5px 0;"><strong>Mã số sinh viên (MSSV):</strong></td><td>${escapeHtml(studentId)}</td></tr>
          <tr><td style="padding:5px 0;"><strong>Giảng viên hướng dẫn:</strong></td><td>${escapeHtml(advisorName)}</td></tr>
        </table>
        <p style="margin-top:44px;font-weight:bold;">NĂM ${new Date().getFullYear()}</p>
      </div>
      <div style="page-break-before:always;"></div>
      <h2 style="text-align:center;text-transform:uppercase;">LỜI CAM ĐOAN</h2>
      <p>Tôi xin cam đoan khóa luận tốt nghiệp với đề tài “${escapeHtml(thesisTitle)}” là công trình nghiên cứu độc lập của bản thân dưới sự hướng dẫn khoa học của ${escapeHtml(advisorName)}. Mọi số liệu, trích dẫn đều trung thực và ghi rõ nguồn tham khảo theo chuẩn ${citationStyle}.</p>
      <h2 style="text-align:center;text-transform:uppercase;margin-top:24px;">MỤC LỤC TỰ ĐỘNG</h2>
      <ul>
        <li><strong>CHƯƠNG 1.</strong> TỔNG QUAN VỀ ĐỀ TÀI NGHIÊN CỨU</li>
        <li><strong>CHƯƠNG 2.</strong> CƠ SỞ LÝ THUYẾT VÀ MÔ HÌNH NGHIÊN CỨU</li>
        <li><strong>CHƯƠNG 3.</strong> PHƯƠNG PHÁP NGHIÊN CỨU VÀ PHÂN TÍCH THỰC TRẠNG</li>
        <li><strong>CHƯƠNG 4.</strong> KẾT QUẢ NGHIÊN CỨU, THẢO LUẬN VÀ HÀM Ý QUẢN TRỊ</li>
        <li><strong>TÀI LIỆU THAM KHẢO</strong> (Chuẩn ${citationStyle})</li>
      </ul>
      <div style="page-break-before:always;"></div>
      <h2>CHƯƠNG 1. TỔNG QUAN VỀ ĐỀ TÀI NGHIÊN CỨU</h2>
      <h3>1.1. Tính cấp thiết của đề tài</h3>
      <p>Trình bày bối cảnh thực tiễn, khoảng trống nghiên cứu và lý do lựa chọn đề tài ${escapeHtml(thesisTitle)}.</p>
      <h3>1.2. Mục tiêu và câu hỏi nghiên cứu</h3>
      <p>Xác định mục tiêu tổng quát, mục tiêu cụ thể, đối tượng và phạm vi nghiên cứu.</p>
      <h2>CHƯƠNG 2. CƠ SỞ LÝ THUYẾT VÀ MÔ HÌNH NGHIÊN CỨU</h2>
      <p>Hệ thống hóa các khái niệm nền tảng, lược khảo nghiên cứu trong và ngoài nước, đề xuất giả thuyết nghiên cứu.</p>
      <h2>CHƯƠNG 3. PHƯƠNG PHÁP NGHIÊN CỨU VÀ PHÂN TÍCH THỰC TRẠNG</h2>
      <p>Trình bày thiết kế nghiên cứu, cỡ mẫu, phương pháp thu thập và xử lý dữ liệu.</p>
      <h2>CHƯƠNG 4. KẾT QUẢ VÀ KIẾN NGHỊ</h2>
      <p>Tổng hợp kết quả thực nghiệm, hàm ý giải pháp và hướng nghiên cứu tiếp theo.</p>
      <h2 style="text-align:center;text-transform:uppercase;margin-top:28px;">TÀI LIỆU THAM KHẢO (${citationStyle})</h2>
      ${refsHtml}
    `;

    onCreateWordDoc(
      `Khóa luận - ${thesisTitle.slice(0, 40)}`,
      {
        html,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'custom',
        customMargins: { top: 2.5, bottom: 2.5, left: 3.5, right: 2.0 },
        lineSpacing: 1.5,
        showPageNumbers: true,
        zoom: 100,
      },
      'Học tập & Luận văn'
    );
    onClose();
  };

  const currentCard = studyPack?.flashcards[cardIndex];
  const masteredCount = studyPack?.flashcards.filter((c) => c.mastered).length || 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi
                  ? 'Chế độ Học tập & Luận văn cho Học sinh – Sinh viên (0đ)'
                  : 'Student Study Mode, Thesis Formatter & AI Flashcards (Free)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Tóm tắt bài giảng PDF, tạo thẻ Flashcard + trắc nghiệm ôn thi & căn lề khóa luận chuẩn Đại học VN (3.5/2.0/2.5cm + APA/IEEE).'
                  : 'Summarize lecture PDFs into interactive flashcards & quizzes, or build properly formatted theses with APA/IEEE references.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('study')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 ${
              tab === 'study'
                ? 'border-sky-600 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            <Brain className="w-4 h-4" />
            {isVi ? 'Tóm tắt Bài giảng PDF & Thẻ Flashcard Ôn thi' : 'Lecture Summarizer & Flashcards'}
          </button>
          <button
            type="button"
            onClick={() => setTab('thesis')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 ${
              tab === 'thesis'
                ? 'border-sky-600 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            {isVi ? 'Khung Khóa luận / Đồ án chuẩn lề & Trích dẫn APA/IEEE' : 'Thesis Formatter & APA/IEEE Citations'}
          </button>
        </div>

        {/* TAB 1: STUDY & FLASHCARDS */}
        {tab === 'study' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
            {/* Left: Lecture Upload / Input */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3 overflow-y-auto">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Môn học / Chủ đề ôn tập' : 'Subject / Topic'}
                </label>
                <input
                  value={lectureTitle}
                  onChange={(e) => setLectureTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>

              <div
                onClick={() => fileRef.current?.click()}
                className="p-3.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 cursor-pointer flex items-center gap-3 bg-slate-50 dark:bg-slate-800/40"
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,image/*"
                  onChange={handleUploadLecture}
                  className="hidden"
                />
                <Upload className="w-5 h-5 text-sky-600 shrink-0" />
                <div className="min-w-0 text-xs">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {uploadedFileName || (isVi ? 'Tải lên Slide / Bài giảng PDF hoặc Ảnh chụp bảng' : 'Upload Lecture PDF or Board Photo')}
                  </div>
                  <div className="text-[11px] text-slate-500">PDF, JPG, PNG</div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Hoặc dán ghi chú / giáo trình vào đây' : 'Or paste lecture notes here'}
                </label>
                <textarea
                  value={lectureText}
                  onChange={(e) => setLectureText(e.target.value)}
                  rows={8}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs leading-relaxed resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={loading || (!lectureText.trim() && !uploadedFileBase64)}
                  onClick={handleGenerateStudyPack}
                  className="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {isVi ? 'Tóm tắt & Tạo Thẻ AI' : 'AI Study Pack'}
                </button>
                <button
                  type="button"
                  disabled={!lectureText.trim()}
                  onClick={handleBuildLocalFlashcards}
                  className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {isVi ? 'Tạo Thẻ nhanh 0đ' : 'Instant Local Deck'}
                </button>
              </div>
            </div>

            {/* Right: Interactive Flashcards + Summary + Quiz */}
            <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/30 space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {!studyPack && !loading && (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-6">
                  <Brain className="w-10 h-10 text-sky-500/70 mb-3" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isVi ? 'Sẵn sàng tạo bộ Flashcard & Trắc nghiệm ôn thi' : 'Ready to build your study deck'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                    {isVi
                      ? 'Bấm "Tóm tắt & Tạo Thẻ AI" hoặc "Tạo Thẻ nhanh 0đ" từ bài giảng mẫu Kinh tế Vĩ mô bên trái để trải nghiệm ngay!'
                      : 'Generate interactive flip flashcards, key takeaways, and practice MCQs from any lecture.'}
                  </p>
                </div>
              )}

              {studyPack && !loading && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-xs">
                      <button
                        type="button"
                        onClick={() => setStudyView('flashcards')}
                        className={`px-3 py-1 rounded-lg font-semibold ${
                          studyView === 'flashcards' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Flashcards ({masteredCount}/{studyPack.flashcards.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudyView('summary')}
                        className={`px-3 py-1 rounded-lg font-semibold ${
                          studyView === 'summary' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {isVi ? 'Tóm tắt trọng tâm' : 'Summary'}
                      </button>
                      {studyPack.quiz.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setStudyView('quiz')}
                          className={`px-3 py-1 rounded-lg font-semibold ${
                            studyView === 'quiz' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {isVi ? `Trắc nghiệm (${studyPack.quiz.length})` : `Quiz (${studyPack.quiz.length})`}
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const html = `
                          <h1>TÓM TẮT ÔN THI: ${escapeHtml(studyPack.topicTitle)}</h1>
                          <p>${escapeHtml(studyPack.executiveSummary)}</p>
                          <h2>Ý trọng tâm cần nhớ</h2>
                          <ul>${studyPack.keyTakeaways.map((k) => `<li>${escapeHtml(k)}</li>`).join('')}</ul>
                          <h2>Bộ câu hỏi Flashcard ôn tập</h2>
                          ${studyPack.flashcards
                            .map(
                              (c, i) =>
                                `<p><strong>Câu ${i + 1}: ${escapeHtml(c.front)}</strong><br/><em>Trả lời:</em> ${escapeHtml(c.back)}</p>`
                            )
                            .join('')}
                        `;
                        onCreateWordDoc(
                          `Đề cương ôn thi - ${studyPack.topicTitle.slice(0, 35)}`,
                          { html, fontFamily: 'Times New Roman', pageSize: 'A4', margins: 'normal', zoom: 100 },
                          'Học tập & Luận văn'
                        );
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {isVi ? 'Lưu Đề cương ra VinaDoc' : 'Save Study Sheet'}
                    </button>
                  </div>

                  {/* Interactive Flip Flashcard */}
                  {studyView === 'flashcards' && currentCard && (
                    <div className="space-y-4">
                      <div
                        onClick={() => setFlipped((f) => !f)}
                        className="min-h-[230px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between cursor-pointer hover:border-sky-500 transition-colors select-none"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            Thẻ {cardIndex + 1} / {studyPack.flashcards.length} · {currentCard.tag}
                          </span>
                          <span className="flex items-center gap-1 font-semibold text-sky-600">
                            <RotateCw className="w-3.5 h-3.5" />
                            {flipped ? (isVi ? 'Mặt sau (Đáp án)' : 'Answer') : isVi ? 'Mặt trước (Bấm để lật)' : 'Click to flip'}
                          </span>
                        </div>

                        <div className="my-auto py-4 text-center">
                          <div className={`leading-relaxed ${flipped ? 'text-sm text-slate-800 dark:text-slate-200' : 'text-base sm:text-lg font-bold text-slate-900 dark:text-white'}`}>
                            {flipped ? currentCard.back : currentCard.front}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>{currentCard.mastered ? 'Đã thuộc thẻ này' : 'Đang ôn tập'}</span>
                          <span>{isVi ? 'Chạm vào thẻ để lật mặt' : 'Tap card to flip'}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCardIndex((i) => (i - 1 + studyPack.flashcards.length) % studyPack.flashcards.length);
                            setFlipped(false);
                          }}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          {isVi ? 'Thẻ trước' : 'Prev'}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleMastered(currentCard.id)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                            currentCard.mastered
                              ? 'bg-emerald-600 text-white'
                              : 'border border-emerald-500 text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {currentCard.mastered ? (isVi ? 'Đã thuộc!' : 'Mastered!') : isVi ? 'Đánh dấu đã thuộc' : 'Mark Mastered'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setCardIndex((i) => (i + 1) % studyPack.flashcards.length);
                            setFlipped(false);
                          }}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                        >
                          {isVi ? 'Thẻ tiếp' : 'Next'}
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Summary View */}
                  {studyView === 'summary' && (
                    <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{studyPack.topicTitle}</h4>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{studyPack.executiveSummary}</p>
                      <ul className="space-y-1.5 list-disc pl-5 text-slate-700 dark:text-slate-300">
                        {studyPack.keyTakeaways.map((k, idx) => (
                          <li key={idx}>{k}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Practice Quiz View */}
                  {studyView === 'quiz' && (
                    <div className="space-y-3">
                      {studyPack.quiz.map((q, qi) => {
                        const picked = selectedAnswers[q.id];
                        return (
                          <div
                            key={q.id}
                            className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs"
                          >
                            <div className="font-bold text-slate-900 dark:text-white">
                              Câu {qi + 1}. {q.question}
                            </div>
                            <div className="space-y-1.5">
                              {q.options.map((opt, oi) => {
                                const isSelected = picked === oi;
                                const isCorrect = oi === q.correctIndex;
                                const cls =
                                  picked !== undefined
                                    ? isCorrect
                                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold'
                                      : isSelected
                                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                                        : 'border-slate-200 dark:border-slate-800 opacity-70'
                                    : 'border-slate-200 dark:border-slate-800 hover:border-sky-500';
                                return (
                                  <button
                                    key={oi}
                                    type="button"
                                    onClick={() => setSelectedAnswers((p) => ({ ...p, [q.id]: oi }))}
                                    className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${cls}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {picked !== undefined && q.explanation && (
                              <div className="text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                                <strong>Giải thích:</strong> {q.explanation}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: STANDARD VN THESIS FORMATTER & APA/IEEE/TCVN CITATIONS */}
        {tab === 'thesis' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
            <div className="lg:col-span-6 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3 overflow-y-auto text-xs">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? 'Thông tin Trang bìa & Căn lề chuẩn Khóa luận ĐH (Trái 3.5cm · Phải 2cm · Giãn dòng 1.5)' : 'Thesis Cover & Standard Margins (3.5/2.0/2.5cm)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Trường Đại học / Học viện</span>
                  <input value={university} onChange={(e) => setUniversity(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Khoa / Viện đào tạo</span>
                  <input value={faculty} onChange={(e) => setFaculty(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Tên đề tài Khóa luận / Đồ án</span>
                  <input value={thesisTitle} onChange={(e) => setThesisTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Họ tên Sinh viên</span>
                  <input value={studentName} onChange={(e) => setStudentName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Mã số sinh viên</span>
                  <input value={studentId} onChange={(e) => setStudentId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Giảng viên hướng dẫn</span>
                  <input value={advisorName} onChange={(e) => setAdvisorName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </label>
              </div>
            </div>

            <div className="lg:col-span-6 p-4 sm:p-5 overflow-y-auto space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Danh mục Tài liệu tham khảo tự động' : 'Automated Bibliography Builder'}
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {(['APA', 'IEEE', 'TCVN'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCitationStyle(st)}
                      className={`px-2.5 py-1 rounded-md font-semibold ${
                        citationStyle === st ? 'bg-sky-600 text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-12 gap-1.5">
                <input
                  value={newCitAuthor}
                  onChange={(e) => setNewCitAuthor(e.target.value)}
                  placeholder="Tác giả (VD: Trần, M. A.)"
                  className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  value={newCitYear}
                  onChange={(e) => setNewCitYear(e.target.value)}
                  placeholder="Năm"
                  className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
                <input
                  value={newCitPub}
                  onChange={(e) => setNewCitPub(e.target.value)}
                  placeholder="NXB / Tạp chí"
                  className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <input
                  value={newCitTitle}
                  onChange={(e) => setNewCitTitle(e.target.value)}
                  placeholder="Tên sách / bài báo khoa học..."
                  className="col-span-9 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCitAuthor.trim() || !newCitTitle.trim()) return;
                    setCitations((p) => [
                      ...p,
                      {
                        id: `c_${Date.now()}`,
                        author: newCitAuthor.trim(),
                        year: newCitYear.trim() || '2025',
                        title: newCitTitle.trim(),
                        publisher: newCitPub.trim() || 'Tạp chí Khoa học',
                      },
                    ]);
                    setNewCitAuthor('');
                    setNewCitTitle('');
                    setNewCitPub('');
                  }}
                  className="col-span-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white font-semibold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm
                </button>
              </div>

              <div className="space-y-1.5">
                {citations.map((c, idx) => (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2"
                  >
                    <span className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {formatCitation(c, citationStyle, idx)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCitations((p) => p.filter((x) => x.id !== c.id))}
                      className="text-slate-400 hover:text-rose-600 p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleGenerateThesisDoc}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <GraduationCap className="w-4 h-4" />
                {isVi ? 'Khởi tạo Khóa luận Chuẩn lề & Mục lục trong VinaDoc' : 'Create Formatted Thesis in VinaDoc'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
