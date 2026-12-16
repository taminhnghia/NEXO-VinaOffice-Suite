import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  FileText,
  Heart,
  Layers,
  Plus,
  Presentation,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  CommunityTemplateCategory,
  CommunityTemplateItem,
  DocType,
  OfficeDocument,
} from '../types';
import {
  deleteCommunityTemplate,
  incrementCommunityTemplateClone,
  publishCommunityTemplate,
  subscribeCommunityTemplates,
  toggleLikeCommunityTemplate,
} from '../services/officeStore';

interface VinaBookTemplatesTabProps {
  user: User | null;
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  onSignIn: () => void;
  onCloneTemplate: (tpl: CommunityTemplateItem) => void;
  onNotify: (msg: string) => void;
}

const CATEGORY_OPTIONS: { id: CommunityTemplateCategory; label: string }[] = [
  { id: 'office', label: 'Văn phòng & Hợp đồng' },
  { id: 'accounting', label: 'Kế toán & Tài chính' },
  { id: 'hr', label: 'Nhân sự & Hành chính' },
  { id: 'sales', label: 'Kinh doanh & Báo giá' },
  { id: 'student', label: 'Học tập & Sinh viên' },
  { id: 'design', label: 'Thuyết trình & Pitch' },
];

// Curated starter community showcase templates so the gallery is immediately rich & usable in 1 click
const CURATED_STARTER_TEMPLATES: CommunityTemplateItem[] = [
  {
    id: 'starter_tpl_hd_dichvu',
    authorId: 'vinaoffice_team',
    authorName: 'VinaOffice Editorial',
    authorPhoto: '',
    docType: 'word',
    category: 'office',
    title: 'Hợp đồng Cung cấp Dịch vụ Chuẩn Nghị định 30 (2026)',
    description:
      'Mẫu hợp đồng dịch vụ song phương đầy đủ điều khoản thanh toán, bảo mật NDA, phạt vi phạm và khung ký số 2 bên.',
    tags: ['hopdong', 'nd30', 'phaply'],
    payloadJson: JSON.stringify({
      html: `<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/><u>Độc lập - Tự do - Hạnh phúc</u></p><h1 style="text-align:center;">HỢP ĐỒNG CUNG CẤP DỊCH VỤ</h1><p style="text-align:center;"><em>Số: ....../2026/HĐDV</em></p><p>Hôm nay, ngày ..... tháng ..... năm 2026, tại TP. Hồ Chí Minh, chúng tôi gồm có:</p><p><strong>BÊN A (BÊN SỬ DỤNG DỊCH VỤ):</strong> Công ty TNHH ....................................<br/>Địa chỉ: .................................................... · MST: ............................<br/>Đại diện: Ông/Bà ........................................ · Chức vụ: Giám đốc</p><p><strong>BÊN B (BÊN CUNG CẤP DỊCH VỤ):</strong> Công ty Cổ phần ...............................<br/>Địa chỉ: .................................................... · MST: ............................<br/>Đại diện: Ông/Bà ........................................ · Chức vụ: Giám đốc</p><h2>Điều 1. Nội dung dịch vụ &amp; Phạm vi công việc</h2><p>Bên B cam kết cung cấp dịch vụ tư vấn, triển khai và bàn giao sản phẩm đúng tiến độ theo Phụ lục 01 đính kèm.</p><h2>Điều 2. Giá trị Hợp đồng &amp; Phương thức thanh toán</h2><p>Tổng giá trị hợp đồng: <strong>120.000.000 VNĐ</strong> (đã bao gồm thuế GTGT 8%). Thanh toán làm 02 đợt qua chuyển khoản ngân hàng.</p><h2>Điều 3. Bảo mật thông tin &amp; Cam kết chung</h2><p>Hai bên cam kết bảo mật tuyệt đối dữ liệu, tài liệu kỹ thuật trong suốt thời gian thực hiện và 24 tháng sau khi thanh lý.</p>`,
      headerText: 'Hợp đồng Cung cấp Dịch vụ · VinaDoc',
      footerText: 'Trang 1 · Bản chuẩn VinaOffice AI',
      pageSize: 'a4',
      orientation: 'portrait',
      margins: 'normal',
      lineSpacing: 1.5,
      columns: 1,
      zoom: 100,
    }),
    likesCount: 42,
    likedByUids: [],
    cloneCount: 168,
    createdAt: Date.now() - 86_400_000 * 5,
    updatedAt: Date.now() - 86_400_000 * 5,
  },
  {
    id: 'starter_tpl_cashflow',
    authorId: 'vinaoffice_team',
    authorName: 'VinaOffice Finance Lab',
    authorPhoto: '',
    docType: 'excel',
    category: 'accounting',
    title: 'Bảng Quản trị Dòng tiền & Chi phí Quý (Tự động =SUM & Pivot)',
    description:
      'Sẵn công thức tổng thu/chi, biên lợi nhuận theo tháng, sẵn dữ liệu mẫu để bấm 1 chạm chạy Biểu đồ Pivot & Cảnh báo bất thường.',
    tags: ['dongtien', 'ketoan', 'pivot'],
    payloadJson: JSON.stringify({
      activeSheetId: 'sh_cf_1',
      sheets: [
        {
          id: 'sh_cf_1',
          name: 'Dòng tiền Q1-Q2',
          cells: {
            A1: 'Hạng mục',
            B1: 'Phòng ban',
            C1: 'Doanh thu',
            D1: 'Chi phí',
            E1: 'Lợi nhuận',
            A2: 'Gói phần mềm SaaS',
            B2: 'Kinh doanh',
            C2: '185000000',
            D2: '42000000',
            E2: '=C2-D2',
            A3: 'Dịch vụ Triển khai',
            B3: 'Kỹ thuật',
            C3: '140000000',
            D3: '55000000',
            E3: '=C3-D3',
            A4: 'Chiến dịch Quảng cáo',
            B4: 'Marketing',
            C4: '95000000',
            D4: '68000000',
            E4: '=C4-D4',
            A5: 'Bảo trì Doanh nghiệp',
            B5: 'Kỹ thuật',
            C5: '110000000',
            D5: '28000000',
            E5: '=C5-D5',
            A6: 'Đào tạo Khách hàng',
            B6: 'Kinh doanh',
            C6: '64000000',
            D6: '19000000',
            E6: '=C6-D6',
            A7: 'Chi phí Hạ tầng đột biến',
            B7: 'Vận hành',
            C7: '12000000',
            D7: '215000000',
            E7: '=C7-D7',
            A8: 'TỔNG CỘNG',
            B8: '',
            C8: '=SUM(C2:C7)',
            D8: '=SUM(D2:D7)',
            E8: '=SUM(E2:E7)',
          },
          styles: {
            A1: { bold: true, bg: '#ecfdf5', color: '#065f46' },
            B1: { bold: true, bg: '#ecfdf5', color: '#065f46' },
            C1: { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'right' },
            D1: { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'right' },
            E1: { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'right' },
            C2: { format: 'vnd', align: 'right' },
            D2: { format: 'vnd', align: 'right' },
            E2: { format: 'vnd', align: 'right', bold: true },
            C3: { format: 'vnd', align: 'right' },
            D3: { format: 'vnd', align: 'right' },
            E3: { format: 'vnd', align: 'right', bold: true },
            C4: { format: 'vnd', align: 'right' },
            D4: { format: 'vnd', align: 'right' },
            E4: { format: 'vnd', align: 'right', bold: true },
            C5: { format: 'vnd', align: 'right' },
            D5: { format: 'vnd', align: 'right' },
            E5: { format: 'vnd', align: 'right', bold: true },
            C6: { format: 'vnd', align: 'right' },
            D6: { format: 'vnd', align: 'right' },
            E6: { format: 'vnd', align: 'right', bold: true },
            C7: { format: 'vnd', align: 'right' },
            D7: { format: 'vnd', align: 'right' },
            E7: { format: 'vnd', align: 'right', bold: true },
            A8: { bold: true, bg: '#eff6ff', color: '#1e3a8a' },
            C8: { bold: true, bg: '#eff6ff', color: '#1e3a8a', format: 'vnd', align: 'right' },
            D8: { bold: true, bg: '#eff6ff', color: '#1e3a8a', format: 'vnd', align: 'right' },
            E8: { bold: true, bg: '#eff6ff', color: '#1e3a8a', format: 'vnd', align: 'right' },
          },
          colWidths: { A: 210, B: 120, C: 135, D: 135, E: 140 },
          freezeRow1: true,
        },
      ],
    }),
    likesCount: 58,
    likedByUids: [],
    cloneCount: 214,
    createdAt: Date.now() - 86_400_000 * 3,
    updatedAt: Date.now() - 86_400_000 * 3,
  },
  {
    id: 'starter_tpl_pitchdeck',
    authorId: 'vinaoffice_team',
    authorName: 'VinaSlide Studio',
    authorPhoto: '',
    docType: 'ppt',
    category: 'design',
    title: 'Pitch Deck Gọi vốn & Báo cáo Ban Giám đốc (5 Slide + Ghi chú)',
    description:
      'Bộ slide chuẩn trình bày có sẵn Speaker Notes chi tiết để thử ngay chế độ Presenter Studio & điều khiển QR từ điện thoại.',
    tags: ['pitchdeck', 'baocao', 'presenter'],
    payloadJson: JSON.stringify({
      activeSlideIndex: 0,
      theme: 'navy',
      slides: [
        {
          id: 'sl_p1',
          layout: 'title',
          title: 'KẾ HOẠCH TĂNG TRƯỞNG 2026',
          subtitle: 'Báo cáo Chiến lược & Lộ trình Chuyển đổi số Doanh nghiệp',
          bullets: ['Mục tiêu doanh thu tăng trưởng +48% YoY', 'Tự động hóa 80% quy trình văn phòng'],
          speakerNotes: 'Chào mừng Ban Giám đốc. Hôm nay chúng ta sẽ đi qua 3 trọng tâm tăng trưởng trong 10 phút.',
        },
        {
          id: 'sl_p2',
          layout: 'content',
          title: 'Bối cảnh Thị trường & Cơ hội',
          subtitle: 'Xu hướng chuyển dịch số của SMEs Việt Nam',
          bullets: [
            'Hơn 85% doanh nghiệp vừa và nhỏ cần bộ công cụ All-in-One nhẹ, nhanh',
            'Nhu cầu tự động hóa báo cáo, hợp đồng và đối chiếu hóa đơn tăng 3 lần',
            'Chi phí vận hành giảm 35% khi hợp nhất tài liệu lên nền tảng Cloud',
          ],
          speakerNotes: 'Nhấn mạnh con số 35% tiết kiệm chi phí vận hành và thời gian duyệt hồ sơ giảm từ 3 ngày xuống 2 giờ.',
        },
        {
          id: 'sl_p3',
          layout: 'two-column',
          title: 'Giải pháp & Lợi thế Cạnh tranh',
          subtitle: 'Hệ sinh thái tích hợp liền mạch',
          bullets: [
            'Soạn thảo chuẩn Nghị định 30 & Ký số trực tiếp',
            'Bảng tính thông minh kèm Pivot Charts & Cảnh báo bất thường',
            'Trình chiếu chuyên nghiệp điều khiển từ xa bằng điện thoại QR',
            'Cộng tác nội bộ, mạng xã hội & lưu trữ đám mây bảo mật',
          ],
          speakerNotes: 'Mở demo nhanh tính năng quét QR Remote ngay trên slide này để gây ấn tượng!',
        },
        {
          id: 'sl_p4',
          layout: 'content',
          title: 'Lộ trình Triển khai 4 Quý',
          subtitle: 'Cam kết KPI rõ ràng từng giai đoạn',
          bullets: [
            'Quý 1: Chuẩn hóa biểu mẫu & đào tạo 100% đội ngũ cốt lõi',
            'Quý 2: Mở rộng tự động hóa tài chính & kết nối khách hàng B2B',
            'Quý 3–4: Tối ưu hiệu suất & nhân rộng mô hình toàn quốc',
          ],
          speakerNotes: 'Kêu gọi chốt ngân sách Quý 1 và phân công trưởng nhóm triển khai ngay tuần tới.',
        },
      ],
    }),
    likesCount: 35,
    likedByUids: [],
    cloneCount: 129,
    createdAt: Date.now() - 86_400_000 * 2,
    updatedAt: Date.now() - 86_400_000 * 2,
  },
  {
    id: 'starter_tpl_bienban',
    authorId: 'vinaoffice_team',
    authorName: 'Hành chính Pro',
    authorPhoto: '',
    docType: 'word',
    category: 'hr',
    title: 'Biên bản Họp Giao ban Tuần & Bảng Phân công Action Items',
    description:
      'Bố cục rõ ràng gồm thành phần tham dự, nội dung thảo luận, quyết nghị và bảng theo dõi đầu việc có hạn hoàn thành.',
    tags: ['bienban', 'hop', 'hanhchinh'],
    payloadJson: JSON.stringify({
      html: `<h1 style="text-align:center;">BIÊN BẢN HỌP GIAO BAN TUẦN</h1><p><strong>Thời gian:</strong> 09:00 ngày ...../...../2026 · <strong>Địa điểm:</strong> Phòng họp A1 / Trực tuyến</p><p><strong>Chủ trì:</strong> .............................. · <strong>Thư ký:</strong> ..............................</p><h2>1. Điểm lại tiến độ tuần trước</h2><ul><li>Hoàn thành bàn giao giai đoạn 1 cho nhóm khách hàng doanh nghiệp.</li><li>Tỷ lệ xử lý yêu cầu hỗ trợ đúng hạn đạt 96%.</li></ul><h2>2. Bảng phân công công việc tuần mới (Action Items)</h2><table border="1" cellpadding="6" cellspacing="0" style="width:100%;border-collapse:collapse;"><thead><tr><th>STT</th><th>Đầu việc trọng tâm</th><th>Người phụ trách</th><th>Hạn hoàn thành</th><th>Trạng thái</th></tr></thead><tbody><tr><td>1</td><td>Hoàn thiện báo giá khách hàng Q2</td><td>Nguyễn Minh Anh</td><td>Thứ Tư</td><td>Đang làm</td></tr><tr><td>2</td><td>Rà soát dòng tiền &amp; công nợ tháng</td><td>Trần Quốc Bảo</td><td>Thứ Sáu</td><td>Chưa bắt đầu</td></tr></tbody></table>`,
      headerText: 'Biên bản Họp Giao ban · VinaDoc',
      footerText: 'Lưu hành nội bộ',
      pageSize: 'a4',
      orientation: 'portrait',
      margins: 'normal',
      lineSpacing: 1.5,
      columns: 1,
      zoom: 100,
    }),
    likesCount: 29,
    likedByUids: [],
    cloneCount: 112,
    createdAt: Date.now() - 86_400_000,
    updatedAt: Date.now() - 86_400_000,
  },
];

export const VinaBookTemplatesTab: React.FC<VinaBookTemplatesTabProps> = ({
  user,
  lang,
  officeDocs,
  onSignIn,
  onCloneTemplate,
  onNotify,
}) => {
  const [communityTemplates, setCommunityTemplates] = useState<CommunityTemplateItem[]>([]);
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | DocType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CommunityTemplateCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPublishModal, setShowPublishModal] = useState(false);

  // Publish form state
  const [selectedDocId, setSelectedDocId] = useState<string>(officeDocs[0]?.id || '');
  const [pubTitle, setPubTitle] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [pubCategory, setPubCategory] = useState<CommunityTemplateCategory>('office');
  const [pubTags, setPubTags] = useState('');
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    const unsub = subscribeCommunityTemplates((items) => setCommunityTemplates(items));
    return () => unsub();
  }, []);

  const mergedTemplates = useMemo(() => {
    const ids = new Set(communityTemplates.map((t) => t.id));
    return [...communityTemplates, ...CURATED_STARTER_TEMPLATES.filter((s) => !ids.has(s.id))];
  }, [communityTemplates]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedTemplates.filter((t) => {
      if (docTypeFilter !== 'all' && t.docType !== docTypeFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.description} ${t.authorName} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mergedTemplates, docTypeFilter, categoryFilter, searchQuery]);

  const openPublishModal = () => {
    if (!user) {
      onSignIn();
      return;
    }
    const first = officeDocs[0];
    if (first) {
      setSelectedDocId(first.id);
      setPubTitle(first.title);
      setPubDesc(`Mẫu ${first.type === 'word' ? 'VinaDoc' : first.type === 'excel' ? 'VinaSheet' : 'VinaSlide'} chia sẻ từ không gian làm việc của tôi.`);
    }
    setPubTags('');
    setShowPublishModal(true);
  };

  const handlePublish = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    const doc = officeDocs.find((d) => d.id === selectedDocId);
    if (!doc) {
      onNotify('Vui lòng chọn 1 tài liệu để chia sẻ lên Kho Mẫu!');
      return;
    }
    const payloadJson = JSON.stringify(doc.payload || {});
    if (payloadJson.length > 440_000) {
      onNotify('Tài liệu này có ảnh nhúng quá lớn (>440KB). Hãy giảm dung lượng ảnh trước khi đăng lên Kho Mẫu.');
      return;
    }

    setPublishing(true);
    try {
      await publishCommunityTemplate(user, {
        docType: doc.type,
        category: pubCategory,
        title: pubTitle.trim() || doc.title,
        description: pubDesc.trim() || 'Mẫu chia sẻ 1 chạm trên VinaBook.',
        tags: pubTags
          .split(/[,\s#]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 6),
        payloadJson,
      });
      setShowPublishModal(false);
      onNotify('🎉 Đã chia sẻ mẫu của bạn lên Kho Mẫu Cộng đồng VinaBook!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể đăng mẫu lúc này.');
    } finally {
      setPublishing(false);
    }
  };

  const handleUseTemplate = (tpl: CommunityTemplateItem) => {
    if (!tpl.id.startsWith('starter_tpl_') && user) {
      void incrementCommunityTemplateClone(tpl).catch(() => {});
    }
    onCloneTemplate(tpl);
  };

  const handleLikeTemplate = async (tpl: CommunityTemplateItem) => {
    if (!user) {
      onSignIn();
      return;
    }
    if (tpl.id.startsWith('starter_tpl_')) {
      onNotify('Đã thả tim cho mẫu tiêu biểu của VinaOffice!');
      return;
    }
    try {
      await toggleLikeCommunityTemplate(user, tpl);
    } catch {
      onNotify('Không thể thả tim mẫu này lúc này.');
    }
  };

  const handleDeleteTemplate = async (tpl: CommunityTemplateItem) => {
    try {
      await deleteCommunityTemplate(tpl.id);
      onNotify('Đã gỡ mẫu khỏi Kho Mẫu Cộng đồng.');
    } catch {
      onNotify('Không thể xóa mẫu này.');
    }
  };

  const docBadge = (type: DocType) => {
    if (type === 'word') {
      return {
        label: 'VinaDoc',
        cls: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        Icon: FileText,
      };
    }
    if (type === 'excel') {
      return {
        label: 'VinaSheet',
        cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        Icon: FileSpreadsheet,
      };
    }
    return {
      label: 'VinaSlide',
      cls: 'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
      Icon: Presentation,
    };
  };

  return (
    <div className="space-y-4">
      {/* Banner & Action */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-full mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Kho Mẫu Cộng đồng VinaBook · 1 chạm nhân bản</span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold">
            {lang === 'vi'
              ? 'Chia sẻ & Dùng ngay mẫu VinaDoc, VinaSheet, VinaSlide của cộng đồng'
              : 'Share & 1-Click Clone Community Templates'}
          </h2>
          <p className="text-xs text-blue-100 mt-0.5">
            Bấm "Dùng mẫu này" để sao chép trọn vẹn công thức, bố cục & ghi chú về không gian của bạn và mở chỉnh sửa tức thì.
          </p>
        </div>
        <button
          type="button"
          onClick={openPublishModal}
          className="px-4 py-2.5 rounded-xl bg-white text-indigo-700 hover:bg-blue-50 font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm shrink-0 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Đăng mẫu từ tài liệu của tôi</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm mẫu hợp đồng, dòng tiền, pitch deck, tag..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
          {([
            ['all', 'Tất cả'],
            ['word', 'VinaDoc'],
            ['excel', 'VinaSheet'],
            ['ppt', 'VinaSlide'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setDocTypeFilter(id)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                docTypeFilter === id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | CommunityTemplateCategory)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
        >
          <option value="all">Tất cả lĩnh vực</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Templates Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 text-xs">
          Không tìm thấy mẫu phù hợp. Hãy thử từ khóa khác hoặc là người đầu tiên đăng mẫu trong lĩnh vực này!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((tpl) => {
            const badge = docBadge(tpl.docType);
            const BadgeIcon = badge.Icon;
            const liked = Boolean(user && tpl.likedByUids.includes(user.uid));
            const isOwner = Boolean(user && tpl.authorId === user.uid);
            const catLabel = CATEGORY_OPTIONS.find((c) => c.id === tpl.category)?.label || tpl.category;

            return (
              <div
                key={tpl.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${badge.cls}`}>
                      <BadgeIcon className="w-3 h-3" />
                      <span>{badge.label}</span>
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{catLabel}</span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                    {tpl.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                    {tpl.description}
                  </p>

                  {tpl.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {tpl.tags.map((tg) => (
                        <span
                          key={tg}
                          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-300"
                        >
                          #{tg}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-medium truncate max-w-[55%]">
                      Bởi <strong className="text-slate-700 dark:text-slate-300">{tpl.authorName}</strong>
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handleLikeTemplate(tpl)}
                        className={`inline-flex items-center gap-1 font-semibold transition ${
                          liked ? 'text-rose-600' : 'hover:text-rose-500'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-600' : ''}`} />
                        <span>{tpl.likesCount}</span>
                      </button>
                      <span className="inline-flex items-center gap-1">
                        <Copy className="w-3 h-3" />
                        <span>{tpl.cloneCount}</span>
                      </span>
                      {isOwner && !tpl.id.startsWith('starter_tpl_') && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteTemplate(tpl)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Xóa mẫu của tôi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUseTemplate(tpl)}
                    className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Dùng mẫu này (1 chạm)</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Publish Template Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>Đăng mẫu lên Kho Cộng đồng VinaBook</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Chọn tài liệu từ không gian của bạn
                </label>
                <select
                  value={selectedDocId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedDocId(id);
                    const found = officeDocs.find((d) => d.id === id);
                    if (found) setPubTitle(found.title);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
                >
                  {officeDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.type === 'word' ? 'VinaDoc' : d.type === 'excel' ? 'VinaSheet' : 'VinaSlide'}] {d.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tiêu đề mẫu hiển thị trên Kho
                </label>
                <input
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  maxLength={140}
                  placeholder="VD: Mẫu Báo cáo Tài chính Quý chuẩn Thông tư 200..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Lĩnh vực</label>
                  <select
                    value={pubCategory}
                    onChange={(e) => setPubCategory(e.target.value as CommunityTemplateCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Thẻ tìm kiếm (cách bởi dấu phẩy)
                  </label>
                  <input
                    value={pubTags}
                    onChange={(e) => setPubTags(e.target.value)}
                    placeholder="hopdong, ketoan, baocao"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mô tả ngắn gọn công dụng của mẫu
                </label>
                <textarea
                  rows={3}
                  value={pubDesc}
                  onChange={(e) => setPubDesc(e.target.value)}
                  maxLength={500}
                  placeholder="Giới thiệu điểm nổi bật, công thức có sẵn hoặc đối tượng nên dùng mẫu này..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={publishing || !selectedDocId}
                  onClick={() => void handlePublish()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{publishing ? 'Đang đăng...' : 'Chia sẻ lên Kho Mẫu'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
