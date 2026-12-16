import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Coins,
  Factory,
  Gamepad2,
  Globe,
  KeyRound,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Workflow,
} from 'lucide-react';
import type { Language } from '../types';

interface Tier1CardSpec {
  id: string;
  code: string;
  icon: React.FC<{ className?: string }>;
  titleVi: string;
  titleEn: string;
  metricValue: string;
  metricLabelVi: string;
  metricLabelEn: string;
  descVi: string;
  descEn: string;
  bulletsVi: string[];
  bulletsEn: string[];
}

const TIER1_MODULES: Tier1CardSpec[] = [
  {
    id: 'three_way',
    code: '01 · PROCUREMENT',
    icon: ShieldCheck,
    titleVi: '3-Way Match, Đấu thầu RFQ & Chấm điểm OTIF',
    titleEn: '3-Way Match, RFQ Matrix & Vendor OTIF',
    metricValue: '0% lệch',
    metricLabelVi: 'Khóa chi tự động nếu lệch > 2%',
    metricLabelEn: 'Auto-blocks >2% invoice variance',
    descVi:
      'Đối chiếu tự động 3 chiều PO ↔ Phiếu Nhập kho ↔ Hóa đơn VAT đầu vào, so sánh 3 báo giá chốt thầu tạo PO 1 chạm và xếp hạng năng lực nhà cung cấp.',
    descEn:
      'Automatically reconciles PO, goods receipt, and VAT invoice with variance blocks, 3-quote RFQ award workflows, and OTIF vendor scorecards.',
    bulletsVi: ['Khóa giải ngân lệch đơn giá/SL', 'So sánh 3 báo giá & chốt PO 1 chạm', 'Bảng điểm OTIF: Đúng hạn · Đủ hàng · QC'],
    bulletsEn: ['Auto-lock price/qty mismatches', '3-quote matrix to 1-tap PO', 'OTIF vendor tiering & defect tracking'],
  },
  {
    id: 'budget_fx',
    code: '02 · TREASURY & FX',
    icon: Coins,
    titleVi: 'Khóa Ngân sách, Khấu hao TSCĐ & Đa tiền tệ FX',
    titleEn: 'Budget Hard-Guard, Assets & Multi-Currency FX',
    metricValue: 'TK 211/413',
    metricLabelVi: 'Chuẩn TT200 & Chênh lệch tỷ giá',
    metricLabelEn: 'Statutory depreciation & FX reval',
    descVi:
      'Đặt hạn mức ngân sách theo phòng ban có chế độ khóa cứng vượt mức, chạy khấu hao TSCĐ/CCDC cuối tháng hàng loạt và đánh giá tỷ giá USD/EUR/CNY/SGD.',
    descEn:
      'Enforce hard-block departmental budgets, run 1-tap monthly fixed asset depreciation, and revalue USD/EUR/CNY/SGD foreign currency balances.',
    bulletsVi: ['Khóa cứng đề nghị chi vượt ngân sách', 'Khấu hao TSCĐ & CCDC 1 chạm cuối kỳ', 'Đánh giá lại tỷ giá hối đoái tự động'],
    bulletsEn: ['Hard-block over-budget spend', '1-tap batch monthly depreciation', 'Automated end-of-period FX revaluation'],
  },
  {
    id: 'nocode',
    code: '03 · NO-CODE STUDIO',
    icon: Workflow,
    titleVi: 'Quy tắc Tự động No-Code & Custom Fields',
    titleEn: 'No-Code Workflow Rules & Custom Fields',
    metricValue: 'SLA 4h',
    metricLabelVi: 'Tự leo thang duyệt theo hạn mức',
    metricLabelEn: 'Automated SLA escalation routing',
    descVi:
      'Tự thiết lập điều kiện NẾU–THÌ không cần lập trình (chặn bán dưới biên lãi, leo thang duyệt CEO khi quá giờ) và mở rộng trường dữ liệu riêng cho từng biểu mẫu.',
    descEn:
      'Build IF–THEN governance rules without code (margin floors, timed CEO escalations) and extend customers, products, or orders with custom fields.',
    bulletsVi: ['Thiết kế luồng duyệt đa cấp linh hoạt', 'Chạy mô phỏng quy tắc trước khi bật', 'Thêm trường tùy chỉnh vào mọi danh mục'],
    bulletsEn: ['Flexible multi-level approval triggers', 'Dry-run rule simulation before launch', 'Custom fields on any ERP entity'],
  },
  {
    id: 'shopfloor',
    code: '04 · MRP II & OEE',
    icon: Factory,
    titleVi: 'Sản xuất MRP II, Màn hình Xưởng & Hiệu suất OEE',
    titleEn: 'Shop-Floor Kiosk, Routing & Live OEE',
    metricValue: '84,3%',
    metricLabelVi: 'Giám sát OEE theo dây chuyền máy',
    metricLabelEn: 'Live work-center OEE telemetry',
    descVi:
      'Màn hình tablet tại xưởng cho tổ trưởng bấm Bắt đầu/Tạm dừng/Báo sản lượng & phế phẩm theo công đoạn, tự tính giá thành thực tế so với định mức BoM.',
    descEn:
      'Tablet shop-floor console to start/pause work centers, record output and scrap by operation, and compare actual production cost against BoM standards.',
    bulletsVi: ['Theo dõi Sẵn sàng · Tốc độ · Chất lượng', 'Báo sản lượng & phế phẩm ngay tại xưởng', 'Đối chiếu Giá thành Thực tế vs. Định mức'],
    bulletsEn: ['Availability, performance & quality OEE', 'Instant output & scrap logging', 'Actual vs. standard cost variance'],
  },
  {
    id: 'ecom_api',
    code: '05 · OMNICHANNEL & API',
    icon: ShoppingBag,
    titleVi: 'Đối soát Sàn TMĐT/COD & Open REST API',
    titleEn: 'Shopee/TikTok/COD Settlement & Open API',
    metricValue: 'HTTP 200',
    metricLabelVi: 'REST API Keys & Real-Time Webhooks',
    metricLabelEn: 'Developer API keys & live webhooks',
    descVi:
      'Bóc tách phí sàn Shopee, TikTok Shop, Lazada và tiền thu hộ COD (GHN/GHTK) hạch toán thẳng về P&L, kèm Developer Hub cấp API Key và bắn sự kiện Webhook.',
    descEn:
      'Reconcile Shopee, TikTok Shop, Lazada fees and COD payouts directly into P&L alongside a self-serve Developer Hub for API keys and real-time webhooks.',
    bulletsVi: ['Bóc tách phí sàn, voucher & hoàn hủy', 'Cấp khóa API nx_live_* theo phạm vi quyền', 'Webhook thời gian thực cho đơn & tồn kho'],
    bulletsEn: ['Fee, voucher & return payout breakdown', 'Scoped nx_live_* REST API keys', 'Real-time order & stock webhooks'],
  },
  {
    id: 'recurring_prj',
    code: '06 · BILLING & PROJECTS',
    icon: Briefcase,
    titleVi: 'Hợp đồng Định kỳ (MRR) & Lãi lỗ Dự án',
    titleEn: 'Recurring Billing (MRR) & Project P&L',
    metricValue: 'Auto',
    metricLabelVi: 'Sinh hóa đơn định kỳ & cảnh báo gia hạn',
    metricLabelEn: 'Scheduled billing & margin tracking',
    descVi:
      'Tự động phát hành hóa đơn định kỳ Tháng/Quý/Năm cho dịch vụ B2B, kho 3PL, bảo trì SLA và theo dõi giờ công, chi phí trực tiếp, biên lãi từng dự án.',
    descEn:
      'Automate monthly, quarterly, or annual B2B contract invoicing while tracking billable hours, direct expenses, and live net margin per client project.',
    bulletsVi: ['Xuất hóa đơn 1 chạm & tự đẩy kỳ kế tiếp', 'Cảnh báo hợp đồng sắp đến hạn gia hạn', 'Kiểm soát giờ công & biên lãi ròng dự án'],
    bulletsEn: ['1-tap invoice & next-cycle roll', 'Renewal alerts before contract expiry', 'Live labor hours & project net margin'],
  },
];

const PUBLIC_PORTAL_ITEMS = [
  { vi: 'Cổng Đặt sỉ B2B 24/7', en: '24/7 B2B Wholesale Portal', slug: '?b2b=...' },
  { vi: 'Báo giá & Ký số Online', en: 'Interactive Quote & e-Sign', slug: '?quote=...' },
  { vi: 'Hợp đồng Điện tử SHA-256', en: 'SHA-256 Digital e-Contract', slug: '?contract=...' },
  { vi: 'Phòng Giao dịch Deal Room', en: 'Executive Deal Room', slug: '?deal=...' },
  { vi: 'QR Đặt món / Thanh toán Bàn', en: 'Table QR Self-Order', slug: '?table=...' },
  { vi: 'Màn hình Phụ Khách hàng POS', en: 'POS Customer Display', slug: '?display=...' },
  { vi: 'Đặt lịch Hẹn & Dịch vụ 24/7', en: '24/7 Appointment Booking', slug: '?book=...' },
  { vi: 'Tra cứu Bảo hành & Sửa chữa', en: 'Repair & Warranty Tracker', slug: '?track=...' },
  { vi: 'Danh thiếp Số Sales e-Card', en: 'Digital Sales e-Card', slug: '?card=...' },
  { vi: 'Khảo sát Hài lòng CSAT', en: 'Post-Order CSAT Rating', slug: '?rate=...' },
];

interface NexoTier1ShowcaseSectionProps {
  lang: Language;
  onStartTrial: () => void;
}

export const NexoTier1ShowcaseSection: React.FC<NexoTier1ShowcaseSectionProps> = ({
  lang,
  onStartTrial,
}) => {
  const isEn = lang === 'en';
  const [selectedId, setSelectedId] = useState<string>('three_way');

  return (
    <>
      {/* FLAGSHIP TIER-1 ERP SHOWCASE (DARK EDITORIAL CONTRAST BAND) */}
      <section
        id="tier1-erp"
        className="py-20 lg:py-28 bg-[#060B14] text-white border-b border-slate-800/80 relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.14] [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:64px_64px]"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-mono-num font-bold uppercase tracking-[0.18em] text-emerald-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? 'NEXO TIER-1 ENTERPRISE ARCHITECTURE' : '6 CHUẨN MỰC TIER-1 ERP TRÊN NEXO'}</span>
              </div>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                {isEn
                  ? 'Global enterprise controls—built natively without six-month consulting bills.'
                  : 'Chuẩn kiểm soát của ERP toàn cầu — vận hành sẵn sàng mà không tốn 6 tháng tùy biến.'}
              </h2>
              <p className="text-base text-slate-400 leading-relaxed">
                {isEn
                  ? 'Beyond POS, WMS 3PL, and Field DMS, NEXO ships native 3-Way Match procurement, hard-block budgets, No-Code workflows, shop-floor OEE, marketplace settlement, and Open REST APIs.'
                  : 'Vượt xa một phần mềm bán hàng hay kho cơ bản: NEXO tích hợp sẵn đối chiếu 3 chiều, khóa ngân sách, quy tắc No-Code, màn hình xưởng OEE, đối soát sàn TMĐT và Open API ngay trong lõi.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onStartTrial}
              className="h-11 px-5 rounded-xl bg-white text-slate-950 hover:bg-slate-100 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 self-start lg:self-end transition-colors"
            >
              <span>{isEn ? 'Experience Tier-1 Sandbox' : 'Trải nghiệm Tier-1 Sandbox'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* 6 Architectural Bento Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {TIER1_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              const isSelected = selectedId === mod.id;
              return (
                <motion.div
                  key={mod.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.42, delay: idx * 0.055, ease: [0.22, 1, 0.36, 1] }}
                  onMouseEnter={() => setSelectedId(mod.id)}
                  onClick={() => setSelectedId(mod.id)}
                  className={`rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col justify-between space-y-5 ${
                    isSelected
                      ? 'border-blue-500/70 bg-slate-900/95 shadow-[0_0_0_1px_rgba(59,130,246,0.25)]'
                      : 'border-slate-800 bg-slate-900/55 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold tracking-wider text-slate-400">
                        {mod.code}
                      </span>
                      <span className="w-9 h-9 rounded-xl bg-slate-800/90 border border-slate-700/80 flex items-center justify-center text-blue-400">
                        <Icon className="w-4 h-4" />
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-display text-lg font-extrabold text-white leading-snug">
                        {isEn ? mod.titleEn : mod.titleVi}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                        {isEn ? mod.descEn : mod.descVi}
                      </p>
                    </div>

                    <ul className="space-y-1.5 pt-1">
                      {(isEn ? mod.bulletsEn : mod.bulletsVi).map((b) => (
                        <li key={b} className="flex items-start gap-2 text-xs text-slate-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex items-baseline justify-between gap-2">
                    <span className="font-display font-mono-num tabular-nums text-lg font-extrabold text-emerald-400">
                      {mod.metricValue}
                    </span>
                    <span className="text-[11px] text-slate-400 text-right">
                      {isEn ? mod.metricLabelEn : mod.metricLabelVi}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* 7 Next-Gen Frontier 2026+ Capabilities Strip */}
          <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-emerald-950/30 p-6 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono-num font-bold uppercase tracking-[0.16em] text-emerald-400">
                  {isEn ? 'NEW · NEXO FRONTIER 2026+ AUTONOMOUS LAYER' : 'MỚI · LỚP TRÍ TUỆ TỐI TÂN NEXO FRONTIER 2026+'}
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  {isEn
                    ? '7 next-generation capabilities built beyond conventional ERPs.'
                    : '7 đột phá công nghệ đi trước một thế hệ so với ERP truyền thống.'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onStartTrial}
                className="h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <span>{isEn ? 'Try Frontier Suite Live' : 'Dùng thử Frontier 2026+'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(isEn
                ? [
                    { code: 'F1', name: 'AI Action Copilot & OCR', desc: 'Natural-language draft POs & Vision VAT invoice extraction' },
                    { code: 'F2', name: 'Process Mining X-Ray', desc: 'O2C & P2P live bottleneck & bypass detection' },
                    { code: 'F3', name: 'Multi-Entity & What-If 13W', desc: 'Intercompany elimination & rolling cashflow twin' },
                    { code: 'F4', name: 'Demand & 2D Warehouse Map', desc: 'Dynamic safety stock & pick-path slotting heat-map' },
                    { code: 'F5', name: 'QR Traceability & ESG CO₂', desc: 'Lot genealogy passport & Scope 1–2–3 EU CBAM ledger' },
                    { code: 'F6', name: 'Smart Bank & Early-Pay', desc: 'Multi-invoice VietQR matching & dynamic discounts' },
                    { code: 'F7', name: 'Fraud Shield & Swipe Mobile', desc: 'Real-time PO-split/bank-change blocks & offline PDA sync' },
                    { code: 'ALL', name: '100% Native in NEXO', desc: 'Zero external add-on fees — live inside one workspace' },
                  ]
                : [
                    { code: 'F1', name: 'AI Action Copilot & OCR', desc: 'Ra lệnh tiếng Việt lập chứng từ & quét hóa đơn VAT tự động' },
                    { code: 'F2', name: 'Process Mining X-Quang', desc: 'Đo điểm nghẽn O2C / P2P & phát hiện đi vòng quy trình' },
                    { code: 'F3', name: 'Hợp nhất & Giả lập 13 Tuần', desc: 'Loại trừ giao dịch nội bộ đa pháp nhân & dòng tiền What-If' },
                    { code: 'F4', name: 'Dự báo & Bản đồ Nhiệt Kho', desc: 'Safety Stock động & tối ưu đường nhặt hàng theo từng Bin' },
                    { code: 'F5', name: 'QR Truy xuất & Sổ cái ESG', desc: 'Hộ chiếu lô hàng 1 chạm & đo CO₂ Scope 1–2–3 chuẩn EU CBAM' },
                    { code: 'F6', name: 'Ngân hàng & Chiết khấu Sớm', desc: 'Khớp sao kê VietQR/đơn gộp & sinh lời từ trả sớm NCC' },
                    { code: 'F7', name: 'Fraud Shield & Duyệt 1 Tay', desc: 'Chặn tách PO/đổi STK lạ thời gian thực & đồng bộ PDA offline' },
                    { code: 'ALL', name: 'Tích hợp Lõi NEXO', desc: 'Không cần mua thêm phần mềm rời — chạy sẵn trong 1 nền tảng' },
                  ]
              ).map((item) => (
                <div
                  key={item.code}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-1"
                >
                  <div className="font-mono-num text-[10px] font-bold text-emerald-400">{item.code}</div>
                  <div className="text-xs font-bold text-white">{item.name}</div>
                  <div className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 5 Beyond-Frontier NEXO Apex 2027+ Capabilities Strip */}
          <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-cyan-950/30 p-6 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono-num font-bold uppercase tracking-[0.16em] text-cyan-400">
                  {isEn ? 'NEW · NEXO APEX 2027+ BEYOND-FRONTIER SUITE' : 'MỚI · NEXO APEX 2027+ · 5 ĐỘT PHÁ VƯỢT GIỚI HẠN'}
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  {isEn
                    ? 'Voice Multi-Agent Ops, AI Elasticity Pricing, Vision/IoT, Supplier EDI & Zero-Trust Sandbox.'
                    : 'Điều hành Giọng nói Multi-Agent, Định giá Động AI, Vision/IoT, Cổng EDI/ASN & Zero-Trust Sandbox.'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onStartTrial}
                className="h-10 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <span>{isEn ? 'Launch Apex 2027+' : 'Trải nghiệm Apex 2027+'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {(isEn
                ? [
                    { code: 'A1', name: 'Voice Live & Multi-Agent', desc: 'Hands-free executive briefing & coordinated multi-agent actions' },
                    { code: 'A2', name: 'Dynamic AI Pricing', desc: 'Demand-elasticity pricing & FEFO golden-hour combos' },
                    { code: 'A3', name: 'Vision Shelf & IoT', desc: 'AI Camera DMS planogram scoring & predictive asset alerts' },
                    { code: 'A4', name: 'EDI / ASN & Contracts', desc: 'SSCC pallet auto-receive & AI supplier counter-proposals' },
                    { code: 'A5', name: 'Zero-Trust & Sandbox', desc: 'Attribute-based ABAC simulator & 1-click staging branches' },
                  ]
                : [
                    { code: 'A1', name: 'Giọng nói & Multi-Agent', desc: 'Ra lệnh giọng nói điều phối đồng bộ Tài chính · Kho · DMS' },
                    { code: 'A2', name: 'Định giá Động AI & FEFO', desc: 'Tối ưu giá theo co giãn cầu & combo xả lô cận date giờ vàng' },
                    { code: 'A3', name: 'AI Chấm Kệ & IoT Máy', desc: 'Camera AI chấm điểm trưng bày DMS & dự báo hỏng kho lạnh' },
                    { code: 'A4', name: 'EDI / ASN & Đàm phán HĐ', desc: 'NCC gửi mã kiện SSCC nhập kho 1 chạm & AI thương thảo HĐ' },
                    { code: 'A5', name: 'Zero-Trust & Sandbox', desc: 'Phân quyền động ABAC & nhân bản nhánh thử nghiệm 1 chạm' },
                  ]
              ).map((item) => (
                <div
                  key={item.code}
                  className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-1"
                >
                  <div className="font-mono-num text-[10px] font-bold text-cyan-400">{item.code}</div>
                  <div className="text-xs font-bold text-white">{item.name}</div>
                  <div className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 4 NEXO Horizon 2028+ Scale & Capital Capabilities Strip */}
          <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-amber-950/25 p-6 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono-num font-bold uppercase tracking-[0.16em] text-amber-400">
                  {isEn ? 'NEW · NEXO HORIZON 2028+ · SCALE & CAPITAL SUITE' : 'MỚI · NEXO HORIZON 2028+ · MỞ RỘNG CHUỖI & VỐN'}
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  {isEn
                    ? 'Automated Franchise Split, AI VRP Fleet Routing, Reverse Auctions & Live Investor Audit Room.'
                    : 'Chia Doanh thu Nhượng quyền, AI Định tuyến Đội xe VRP, Đấu giá Ngược NCC & Cổng Cổ đông.'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onStartTrial}
                className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <span>{isEn ? 'Explore Horizon 2028+' : 'Khám phá Horizon 2028+'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(isEn
                ? [
                    { code: 'H1', name: 'Smart Franchise Split', desc: 'Auto daily royalty & marketing fee split with instant VietQR settlement' },
                    { code: 'H2', name: 'AI Fleet VRP Routing', desc: 'Multi-stop route consolidation reducing fleet fuel & idle capacity' },
                    { code: 'H3', name: 'Supplier Reverse Auction', desc: 'Live downward bidding room with 1-click PO award to winning vendor' },
                    { code: 'H4', name: 'Investor & Bank Audit Room', desc: 'Passcode-protected real-time P&L portal, CFO memo & SHA-256 trail' },
                  ]
                : [
                    { code: 'H1', name: 'Chia Doanh thu Nhượng quyền', desc: 'Tự động tách phí Royalty & quỹ Marketing cuối ngày kèm VietQR tức thì' },
                    { code: 'H2', name: 'AI Định tuyến Đội xe VRP', desc: 'Ghép chuyến & tối ưu lộ trình đa điểm giảm chi phí xăng dầu đội xe' },
                    { code: 'H3', name: 'Sàn Đấu giá Ngược NCC', desc: 'Phòng đấu giá giảm dần thời gian thực & chốt đơn PO chỉ với 1 chạm' },
                    { code: 'H4', name: 'Cổng Cổ đông & Kiểm toán', desc: 'Cổng chỉ đọc có mật khẩu xem P&L trực tiếp, AI CFO Memo & mã SHA-256' },
                  ]
              ).map((item) => (
                <div
                  key={item.code}
                  className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-1"
                >
                  <div className="font-mono-num text-[10px] font-bold text-amber-400">{item.code}</div>
                  <div className="text-xs font-bold text-white">{item.name}</div>
                  <div className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 10 BRANDED SELF-SERVICE PORTALS + 18 UTILITIES + 5 TEAM MINI-GAMES */}
      <section className="py-16 lg:py-24 bg-slate-50/80 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 cols: 10 Branded Public Portals */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                  <Globe className="w-3.5 h-3.5" />
                  <span>{isEn ? '10 Client-Facing Portals on nexoerp.asia' : '10 Cổng Trực tuyến Thương hiệu Riêng'}</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {isEn
                    ? 'Let customers, dealers, and diners self-serve—while every action syncs straight to ERP.'
                    : 'Khách hàng & đại lý tự thao tác 24/7 — mọi dữ liệu đổ thẳng vào ERP.'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PUBLIC_PORTAL_ITEMS.map((item) => (
                  <div
                    key={item.slug}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {isEn ? item.en : item.vi}
                      </span>
                    </div>
                    <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                      {item.slug}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 5 cols: Built-In Productivity Utilities & Team Culture */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isEn ? '18 Built-in Business Utilities' : '18 Tiện ích Thực chiến Tích hợp sẵn'}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'No external add-ons required: VietQR generator, thermal K80/barcode label studio, voice-to-order assistant, TV War-Room dashboard, Excel bulk onboarding, and 6-variant PNG Brand Logo Kit.'
                    : 'Không cần cài thêm phần mềm phụ: Tạo mã VietQR, in tem mã vạch & bill nhiệt K80, trợ lý giọng nói lên đơn, màn hình TV War-Room, nhập Excel kiểm lỗi tự động và Bộ xuất 6 Logo PNG độ phân giải cao.'}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(isEn
                    ? ['VietQR Auto-Match', 'WebSerial ESC/POS', 'TV War-Room', 'Excel Importer', 'PWA Offline', 'PNG Brand Kit']
                    : ['VietQR Đối soát', 'In nhiệt ESC/POS', 'TV War-Room', 'Nhập Excel chuẩn', 'PWA Ngoại tuyến', 'Xuất Logo PNG']
                  ).map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-900 dark:border-slate-700 bg-slate-950 text-white p-6 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-emerald-400">
                  <Gamepad2 className="w-4 h-4" />
                  <span>{isEn ? 'Team Engagement · 5 Built-in Mini-Games' : 'Gắn kết Nội bộ · 5 Mini-Games Giải trí'}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Boost shift morale and internal competitions with 5 lightweight HTML5 break-time games and team leaderboards built right into the employee workspace.'
                    : 'Nâng tinh thần đội ngũ sau giờ cao điểm với 5 trò chơi nhẹ giải trí giữa ca & bảng xếp hạng thi đua tích hợp sẵn trong không gian làm việc nội bộ.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default NexoTier1ShowcaseSection;
