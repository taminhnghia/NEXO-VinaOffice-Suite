import React from 'react';
import {
  Activity,
  ArrowUpRight,
  Barcode,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  GitBranch,
  Globe,
  Keyboard,
  MapPin,
  MessageSquare,
  QrCode,
  Receipt,
  ShieldCheck,
  Sparkles,
  Store,
  Target,
  Truck,
  Wallet,
  Workflow,
  Wrench,
} from 'lucide-react';
import type { Language } from '../types';

export type PreviewSuiteKey =
  | 'crm'
  | 'dms'
  | 'workspace'
  | 'posSupply'
  | 'financeTax'
  | 'servicePortals'
  | 'erpEnterprise'
  | 'vinaOffice';

interface KovaSuiteLivePreviewProps {
  suite: PreviewSuiteKey;
  lang?: Language;
}

export const KovaSuiteLivePreview: React.FC<KovaSuiteLivePreviewProps> = ({
  suite,
  lang = 'vi',
}) => {
  const isEn = lang === 'en';

  const windowTitleMap: Record<PreviewSuiteKey, string> = isEn
    ? {
        crm: 'NEXO · CRM 360°, Auto-Routing, VoIP QA & Sales Automation',
        dms: 'NEXO · Field DMS GPS Routes, Shelf Audit & B2B Distributor Network',
        workspace: 'NEXO · OKR Trees, Projects, Multi-Tier Approvals, SOPs & Payroll',
        posSupply: 'NEXO · Camera POS, Multi-Branch Stock, Packing & Supply Chain',
        financeTax: 'NEXO · Live P&L, Cash Approvals, AR/AP & Decree 123 E-Invoicing',
        servicePortals: 'NEXO · Session Cards, Warranty, Tech Dispatch & 10 Public Portals',
        erpEnterprise: 'NEXO · Enterprise ERP, 360° Control, What-If Forecast & Flowcharts',
        vinaOffice: 'VinaOffice × NEXO · Word, Excel, Slide, PDF OCR, ERP Sync & NétViệt IME',
      }
    : {
        crm: 'NEXO · CRM 360°, Chia số tự động, VoIP & Automation Bán hàng',
        dms: 'NEXO · DMS Tuyến thị trường GPS, Kiểm kệ & Hệ thống Đại lý B2B',
        workspace: 'NEXO · OKR, Dự án, Phê duyệt đa cấp, SOP & Bảng lương HRM',
        posSupply: 'NEXO · POS Camera, Kho Đa chi nhánh, Đóng gói & Chuỗi cung ứng',
        financeTax: 'NEXO · Báo cáo P&L, Duyệt chi chứng từ, Công nợ & HĐĐT ND123',
        servicePortals: 'NEXO · Thẻ liệu trình, Bảo hành, Điều phối KTV & 10 Cổng Công khai',
        erpEnterprise: 'NEXO · ERP Doanh nghiệp, Kiểm soát 360°, Dự báo What-If & Lưu đồ Quy trình',
        vinaOffice: 'VinaOffice × NEXO · Word, Excel, Slide, PDF OCR, Đồng bộ ERP & Bộ gõ NétViệt',
      };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
      {/* Clean Architectural Preview Bar */}
      <div className="h-10 px-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
          {windowTitleMap[suite]}
        </span>
        <span className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400 font-medium shrink-0">
          {isEn ? 'Interactive View' : 'Giao diện mẫu'}
        </span>
      </div>

      {/* Suite-specific realistic UI preview */}
      <div className="p-5 sm:p-6">
        {suite === 'crm' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Auto-routed leads' : 'Số mới chia tự động'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                  {isEn ? '64 leads' : '64 khách'}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {isEn ? 'Deduplicated · 8 Reps' : 'Chống trùng · Chia 8 Sales'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'E-Sign Quote Pipeline' : 'Phễu báo giá ký số'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {isEn ? '218.5M' : '218,5 tr'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? '14 active deals' : '14 cơ hội đang chốt'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'RFM Repeat Rate' : 'Tỷ lệ tái mua RFM'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                  {isEn ? '41.6%' : '41,6%'}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {isEn ? 'Ad ROAS 5.4×' : 'ROAS quảng cáo 5,4×'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>
                  {isEn
                    ? 'Omnichannel Nurturing, VoIP QA & Closing Feed'
                    : 'Luồng chăm sóc, VoIP QA & Chốt đơn đa kênh'}
                </span>
                <span>{isEn ? 'Lead Score · Channel' : 'Điểm tiềm năng · Kênh'}</span>
              </div>
              {(isEn
                ? [
                    {
                      customer: 'Ms. Pham Thanh Huyen · Huong Sen Aesthetic',
                      stage: 'Quote e-signed online · Auto-generated VietQR invoice',
                      value: '36,800,000 VND',
                      meta: 'Score 92 · Zalo OA',
                      accent: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      customer: 'Mr. Do Quang Hai · Minh Khoi Corp',
                      stage: 'VoIP call recorded 04:12 · Enrolled in Day-3 drip playbook',
                      value: '54,200,000 VND',
                      meta: 'Score 86 · VoIP Call',
                      accent: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      customer: '18 VIP Buyers Entering Repeat Window (RFM Radar)',
                      stage: 'Auto-sent birthday vouchers, points & callback reminder',
                      value: 'Est. 85M VND',
                      meta: 'Auto-Nurturing',
                      accent: 'text-slate-700 dark:text-slate-300',
                    },
                  ]
                : [
                    {
                      customer: 'Chị Phạm Thanh Huyền · Thẩm mỹ Hương Sen',
                      stage: 'Đã ký báo giá online · Tự tạo mã VietQR thanh toán',
                      value: '36.800.000đ',
                      meta: '92 điểm · Zalo OA',
                      accent: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      customer: 'Anh Đỗ Quang Hải · Công ty Minh Khôi',
                      stage: 'Ghi âm VoIP 04:12 · Đã gán kịch bản chăm sóc ngày 3',
                      value: '54.200.000đ',
                      meta: '86 điểm · Tổng đài VoIP',
                      accent: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      customer: '18 khách VIP sắp đến chu kỳ tái mua (Radar RFM)',
                      stage: 'Tự động gửi voucher sinh nhật, tích điểm & nhắc gọi lại',
                      value: 'Ước tính 85 tr',
                      meta: 'Nuôi dưỡng tự động',
                      accent: 'text-slate-700 dark:text-slate-300',
                    },
                  ]
              ).map((row) => (
                <div
                  key={row.customer}
                  className="p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {row.customer}
                      </span>
                    </div>
                    <div className={`mt-1 text-xs font-medium ${row.accent}`}>{row.stage}</div>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <div className="font-mono-num tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                      {row.value}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.meta}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                {isEn
                  ? 'Includes Sales Roleplay Arena, Ad ROAS Attribution, Affiliate Payouts & Voucher Studio'
                  : 'Gồm đấu trường luyện tư vấn, đo hiệu quả quảng cáo, hoa hồng CTV & tạo ảnh voucher'}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </div>
          </div>
        )}

        {suite === 'dms' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'GPS Visits Today' : 'Viếng thăm GPS hôm nay'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  112 / 120
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? '93.3% route coverage' : 'Độ phủ tuyến đạt 93,3%'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'On-Site B2B Orders' : 'Đơn sỉ đặt tại điểm bán'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {isEn ? '346.8M' : '346,8 tr'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? '38 dealers & outlets' : '38 đại lý & cửa hàng'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Display & Shelf Scans' : 'Ảnh trưng bày & Quét kệ'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                  {isEn ? '98 photos' : '98 ảnh'}
                </div>
                <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                  {isEn ? '6 low-stock alerts' : '6 điểm báo sắp đứt hàng'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {(isEn
                ? [
                    {
                      icon: MapPin,
                      title: 'Field Rep Tran Quoc Bao · Hoang Gia Distributor (Tan Binh)',
                      detail: 'GPS Check-in 09:14 (12m offset) · 3 shelf photos & lot stock audit',
                      rightTop: '42,500,000 VND',
                      rightSub: 'Tier-1 Wholesale',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: Truck,
                      title: 'East Delivery Route #T04 · 14 Dealer Stops',
                      detail: '11/14 delivered · Consignment reconciled & on-site COD logged',
                      rightTop: '78.6% complete',
                      rightSub: 'At Stop #12',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      icon: CheckCircle2,
                      title: 'B2B Self-Order Portal · Phuong Nam Dealer (Can Tho)',
                      detail: 'After-hours restock at custom tier price · Credit limit verified',
                      rightTop: '68,000,000 VND',
                      rightSub: 'Ready to Dispatch',
                      rightCls: 'text-slate-700 dark:text-slate-300',
                    },
                  ]
                : [
                    {
                      icon: MapPin,
                      title: 'NVKD Trần Quốc Bảo · NPP Hoàng Gia (Quận Tân Bình)',
                      detail: 'Check-in GPS 09:14 (lệch 12m) · Chụp 3 ảnh kệ trưng bày & quét tồn lô',
                      rightTop: '42.500.000đ',
                      rightSub: 'Đơn sỉ chiết khấu cấp 1',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: Truck,
                      title: 'Tuyến giao hàng Miền Đông #T04 · 14 điểm đại lý',
                      detail: 'Đã giao 11/14 điểm · Đối soát hàng ký gửi & thu hộ tiền mặt tại điểm bán',
                      rightTop: '78,6% lộ trình',
                      rightSub: 'Đang giao điểm #12',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      icon: CheckCircle2,
                      title: 'Cổng B2B Tự đặt hàng · Đại lý Phương Nam (Cần Thơ)',
                      detail: 'Đặt đơn ngoài giờ theo bảng giá sỉ riêng · Tự kiểm tra hạn mức công nợ',
                      rightTop: '68.000.000đ',
                      rightSub: 'Chờ kho tổng xuất',
                      rightCls: 'text-slate-700 dark:text-slate-300',
                    },
                  ]
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.detail}</div>
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <div className="font-mono-num tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                        {item.rightTop}
                      </div>
                      <div className={`text-[11px] font-semibold ${item.rightCls}`}>{item.rightSub}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {suite === 'workspace' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Quarterly OKR Progress' : 'Tiến độ OKR Quý này'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {isEn ? '78.4%' : '78,4%'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? '4 departments · 16 objectives' : '4 phòng ban · 16 mục tiêu'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Pending Approvals' : 'Đề xuất chờ duyệt'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                  {isEn ? '5 requests' : '5 phiếu'}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {isEn ? 'Avg. sign-off 18 mins' : 'Duyệt trung bình 18 phút'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'QR Attendance Today' : 'Chấm công QR hôm nay'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  46 / 48
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? '2 approved leaves' : '2 đơn phép đã duyệt'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {(isEn
                ? [
                    {
                      icon: Target,
                      title: 'OKR Goal Tree · Expand 150 New Retail Dealers in South Region',
                      detail: 'Completion auto-synced directly from live orders & dealer signups',
                      rightTop: '82% achieved',
                      rightSub: 'On Track',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: ClipboardCheck,
                      title: 'Approval #DX-408 · Customer Conference Advance Request',
                      detail: 'Dept Lead submitted → Chief Accountant approved → Pending CEO',
                      rightTop: '15,000,000 VND',
                      rightSub: '1-Tap Approve',
                      rightCls: 'text-amber-600 dark:text-amber-400',
                    },
                    {
                      icon: GitBranch,
                      title: 'Q3 Product Launch Project & Warehouse Receiving SOP',
                      detail: '24/28 tasks done · 6 action items auto-extracted from briefing notes',
                      rightTop: '85.7% done',
                      rightSub: '0 overdue',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                  ]
                : [
                    {
                      icon: Target,
                      title: 'Cây mục tiêu OKR · Mở rộng 150 điểm đại lý mới khu vực phía Nam',
                      detail: 'Tự động cập nhật tỷ lệ hoàn thành từ doanh số và đơn hàng thực tế',
                      rightTop: '82% đạt mục tiêu',
                      rightSub: 'Đúng tiến độ',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: ClipboardCheck,
                      title: 'Phiếu đề xuất #DX-408 · Tạm ứng chi phí hội nghị khách hàng',
                      detail: 'Trưởng phòng gửi → Kế toán trưởng đã duyệt → Chờ Giám đốc phê duyệt',
                      rightTop: '15.000.000đ',
                      rightSub: 'Phê duyệt 1 chạm',
                      rightCls: 'text-amber-600 dark:text-amber-400',
                    },
                    {
                      icon: GitBranch,
                      title: 'Dự án Ra mắt bộ sản phẩm Q3 & Quy trình chuẩn hóa SOP Nhập kho',
                      detail: '24/28 đầu việc hoàn thành · Tự tách 6 đầu việc từ biên bản họp giao ban',
                      rightTop: '85,7% xong',
                      rightSub: '0 việc quá hạn',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                  ]
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.detail}</div>
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <div className="font-mono-num tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                        {item.rightTop}
                      </div>
                      <div className={`text-[11px] font-semibold ${item.rightCls}`}>{item.rightSub}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                {isEn
                  ? 'Built-in internal comms, asset registry, automated payroll, audit logs & backups'
                  : 'Tích hợp truyền thông nội bộ, quản lý tài sản, bảng lương, nhật ký kiểm toán & sao lưu'}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </div>
          </div>
        )}

        {suite === 'posSupply' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              {(isEn
                ? [
                    { name: 'District 1 Store (HCMC)', rev: '64.2M', stock: '1,284 SKUs' },
                    { name: 'Cau Giay Store (Hanoi)', rev: '51.8M', stock: '942 SKUs' },
                    { name: 'Binh Duong Central WH', rev: '3 transfers', stock: '4,610 SKUs' },
                  ]
                : [
                    { name: 'CN Quận 1 (HCM)', rev: '64,2 tr', stock: '1.284 SP' },
                    { name: 'CN Cầu Giấy (HN)', rev: '51,8 tr', stock: '942 SP' },
                    { name: 'Kho Tổng Bình Dương', rev: '3 phiếu chuyển', stock: '4.610 SP' },
                  ]
              ).map((b) => (
                <div key={b.name}>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{b.name}</div>
                  <div className="mt-0.5 font-display font-mono-num tabular-nums text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    {b.rev}
                  </div>
                  <div className="text-[11px] font-mono-num tabular-nums text-indigo-600 dark:text-indigo-400 font-medium">
                    {isEn ? `Stock ${b.stock}` : `Tồn ${b.stock}`}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <Barcode className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    {isEn ? 'Camera POS · #KV-8841' : 'Quầy POS Camera · #KV-8841'}
                  </span>
                  <span className="font-mono-num tabular-nums text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    {isEn ? '15 sec/order' : '15 giây/đơn'}
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-700 dark:text-slate-200">
                    <span>
                      {isEn ? 'Skincare Bundle (Lot Exp 11/27)' : 'Combo Chăm sóc Da (Lô HSD 11/27)'}
                    </span>
                    <span className="font-mono-num tabular-nums font-semibold">
                      {isEn ? '1,780,000' : '1.780.000đ'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-700 dark:text-slate-200">
                    <span>
                      {isEn ? 'Skin Analyzer (Serial #SN924)' : 'Máy soi da (Seri #SN924)'}
                    </span>
                    <span className="font-mono-num tabular-nums font-semibold">
                      {isEn ? '3,450,000' : '3.450.000đ'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between font-bold text-slate-900 dark:text-white">
                    <span>{isEn ? 'Customer VietQR Screen' : 'Màn hình phụ VietQR'}</span>
                    <span className="font-mono-num tabular-nums text-indigo-600 dark:text-indigo-400">
                      {isEn ? '5,230,000 VND' : '5.230.000đ'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <Store className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    {isEn ? 'Packing & Inter-Store Transfers' : 'Đóng gói & Luân chuyển kho'}
                  </span>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    {isEn ? '100% Matched' : 'Khớp 100%'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Signed handover for 42 shipments today · Forecast flags 3 SKUs nearing stockout in 7 days & 4 slow-movers ready for bundle clearance.'
                    : 'Biên bản bàn giao 42 vận đơn hôm nay · Dự báo 3 mã sắp hết hàng trong 7 ngày tới & 4 mã tồn chậm cần xả combo.'}
                </div>
                <div className="pt-1 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">
                    {isEn ? 'Barcode Labels & Supplier PO' : 'In tem mã vạch & Đơn nhập PO'}
                  </span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {isEn ? 'Create PO' : 'Tạo đơn nhập'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {suite === 'financeTax' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Monthly Revenue' : 'Doanh thu tháng này'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                  {isEn ? '1.84B' : '1,84 tỷ'}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {isEn ? '94.6% cash collected' : 'Đã thu thực 94,6%'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Net Profit Margin' : 'Biên lợi nhuận ròng'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {isEn ? '26.8%' : '26,8%'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'After COGS & ad spend' : 'Sau giá vốn & quảng cáo'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Decree 123 E-Invoices' : 'Hóa đơn ND123'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {isEn ? '312 issued' : '312 số'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Signed & VAT matched' : 'Đã ký & đối soát VAT'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {(isEn
                ? [
                    {
                      icon: FileCheck2,
                      title: 'E-Invoice #0000312 · An Thinh Trading Ltd.',
                      meta: '8% VAT · Issued directly from order & bank statement auto-matched',
                      amount: '48,600,000 VND',
                      status: 'Tax Code Issued',
                      statusCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: Wallet,
                      title: 'Petty Cash Approval · Hanoi Batch Freight Fee',
                      meta: 'Receipt scanned via camera OCR · Awaiting manager sign-off',
                      amount: '2,350,000 VND',
                      status: '1-Tap Pending',
                      statusCls: 'text-amber-600 dark:text-amber-400',
                    },
                    {
                      icon: Receipt,
                      title: 'Two-Way AR/AP Aging & Recurring Renewal Contracts',
                      meta: '4 partners due this week · Auto-generated balance statements',
                      amount: '96,400,000 VND',
                      status: 'Monitoring',
                      statusCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                  ]
                : [
                    {
                      icon: FileCheck2,
                      title: 'HĐĐT #0000312 · Công ty TNHH An Thịnh',
                      meta: 'Thuế suất 8% · Xuất thẳng từ đơn bán & tự đối soát sao kê ngân hàng',
                      amount: '48.600.000đ',
                      status: 'Đã cấp mã CQT',
                      statusCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: Wallet,
                      title: 'Duyệt chi quỹ tiền mặt · Phí vận chuyển lô Hà Nội',
                      meta: 'Quét ảnh hóa đơn bằng camera tự trích số tiền · Chờ quản lý duyệt',
                      amount: '2.350.000đ',
                      status: 'Chờ duyệt 1 chạm',
                      statusCls: 'text-amber-600 dark:text-amber-400',
                    },
                    {
                      icon: Receipt,
                      title: 'Báo cáo tuổi nợ 2 chiều & Hợp đồng tái gia hạn định kỳ',
                      meta: '4 đối tác đến hạn thanh toán tuần này · Tự tạo bảng sao kê công nợ',
                      amount: '96.400.000đ',
                      status: 'Đang theo dõi',
                      statusCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                  ]
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.meta}
                        </div>
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <div className="font-mono-num tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                        {item.amount}
                      </div>
                      <div className={`text-[11px] font-semibold ${item.statusCls}`}>{item.status}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {suite === 'servicePortals' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Active Session Cards' : 'Thẻ gói đang hoạt động'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {isEn ? '164 cards' : '164 thẻ'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Auto-deduct on check-in' : 'Tự trừ buổi khi check-in'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Public Web Portals' : 'Cổng công khai online'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                  {isEn ? '10 portals' : '10 cổng'}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {isEn ? 'Zero app install needed' : 'Không cần khách cài app'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'CSAT Score' : 'Điểm hài lòng CSAT'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {isEn ? '4.9 / 5' : '4,9 / 5'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Auto post-order survey' : 'Khảo sát tự động sau mua'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {(isEn
                ? [
                    {
                      icon: CalendarClock,
                      title: 'VIP Room 02 Dispatch · Specialist Tran Bao Ngoc (09:30 – 11:00)',
                      detail: 'Client: Ms. Le Phuong Anh · Intensive Care Package (Session 6/10)',
                      rightTop: 'In Progress',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: Wrench,
                      title: 'Repair Ticket #RP-2409 & 90-Day Maintenance Reminder',
                      detail: 'Client scans QR to inspect live repair progress & Serial warranty',
                      rightTop: 'Completed',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      icon: Globe,
                      title: '10 Public Portals: Booking, Order Lookup, E-Sign & B2B Wholesale',
                      detail: 'Share link via chat for 24/7 self-service synced live to NEXO',
                      rightTop: 'Live 24/7',
                      rightCls: 'text-slate-700 dark:text-slate-300',
                    },
                  ]
                : [
                    {
                      icon: CalendarClock,
                      title: 'Điều phối Phòng VIP 02 · KTV Trần Bảo Ngọc (09:30 — 11:00)',
                      detail: 'Khách: Chị Lê Phương Anh · Thẻ gói Chăm sóc chuyên sâu (Buổi 6/10)',
                      rightTop: 'Đang phục vụ',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: Wrench,
                      title: 'Phiếu sửa chữa #RP-2409 & Lịch nhắc bảo dưỡng định kỳ 90 ngày',
                      detail: 'Khách quét mã tra cứu trực tiếp tiến độ sửa chữa & hạn bảo hành theo số Seri',
                      rightTop: 'Đã hoàn tất',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      icon: Globe,
                      title: 'Bộ 10 cổng công khai: Đặt lịch, Tra cứu đơn, Ký báo giá, Cổng sỉ B2B',
                      detail: 'Gửi thẳng link qua Zalo để khách tự thao tác 24/7 và đồng bộ về NEXO tức thì',
                      rightTop: 'Hoạt động 24/7',
                      rightCls: 'text-slate-700 dark:text-slate-300',
                    },
                  ]
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.detail}</div>
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${item.rightCls}`}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.rightTop}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {suite === 'erpEnterprise' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? '360° Cross-Control' : 'Kiểm soát chéo 360°'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {isEn ? '8 / 8 OK' : '8 / 8 khớp'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'TT200 Ledger · Stock · Cash' : 'Sổ cái TT200 · Kho · Quỹ'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? '90-Day What-If' : 'Dự báo 90 ngày What-If'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {isEn ? '+1.42B' : '+1,42 tỷ'}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {isEn ? 'Projected net cashflow' : 'Dòng tiền ròng dự kiến'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Multi-Tier Approvals' : 'Phê duyệt đa cấp'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                  {isEn ? '1–3 tiers' : '1–3 cấp'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'In-place Revision Loop' : 'Vòng lặp Điều chỉnh tại chỗ'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {(isEn
                ? [
                    {
                      icon: Activity,
                      title: '360° Control Matrix & BI Charts (AR/AP, FEFO, Revenue & Margin)',
                      detail: 'Auto cross-reconcile sales, COGS, allocated costs, cash & 1-click Excel audit export',
                      rightTop: '0 variances',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: Workflow,
                      title: '4 Interactive Live Flowcharts (O2C · P2P · Approvals · Period Close)',
                      detail: 'Click any workflow node to inspect stuck vouchers, overdue AR & low-stock alerts',
                      rightTop: '4 live flows',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      icon: ShieldCheck,
                      title: '1–3 Tier Approval Builder, MRP/BOM, QC, Landed Cost & Guardrails',
                      detail: 'Request in-place revisions without cancelling, block negative stock & close TT200 periods',
                      rightTop: 'Enterprise Ready',
                      rightCls: 'text-slate-700 dark:text-slate-300',
                    },
                  ]
                : [
                    {
                      icon: Activity,
                      title: 'Ma trận Kiểm soát 360° & Biểu đồ BI (AR/AP, FEFO, Doanh thu — Biên lãi)',
                      detail: 'Tự động đối chiếu chéo doanh thu, giá vốn, phân bổ chi phí, quỹ tiền & xuất báo cáo Excel 1 chạm',
                      rightTop: '0 sai lệch',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: Workflow,
                      title: '4 Lưu đồ Quy trình Tương tác (O2C · P2P · Phê duyệt · Khóa sổ Kế toán)',
                      detail: 'Nhấp trực tiếp từng bước trên lưu đồ để soi điểm nghẽn chứng từ, công nợ quá hạn & hàng sắp hết',
                      rightTop: '4 lưu đồ sống',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      icon: ShieldCheck,
                      title: 'Trình dựng Luồng Duyệt 1–3 cấp, MRP/BOM, QC, Landed Cost & Chặn Rủi ro',
                      detail: 'Yêu cầu Điều chỉnh trực tiếp không hủy phiếu, chặn xuất âm/vượt hạn mức nợ & khóa sổ kỳ TT200',
                      rightTop: 'Chuẩn Quản trị',
                      rightCls: 'text-slate-700 dark:text-slate-300',
                    },
                  ]
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.detail}</div>
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${item.rightCls}`}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.rightTop}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {suite === 'vinaOffice' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'ERP-Synced Docs' : 'Tài liệu đồng bộ ERP'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-teal-700 dark:text-teal-400">
                  {isEn ? '128 files' : '128 hồ sơ'}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {isEn ? 'Two-way live sync' : 'Đồng bộ 2 chiều tức thì'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Office Compatibility' : 'Tương thích định dạng'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                  DOCX · XLSX
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Slide · PDF · Local OCR' : 'Slide · PDF · OCR tại máy'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Vietnamese IME' : 'Bộ gõ tích hợp'}
                </div>
                <div className="mt-0.5 font-display font-mono-num tabular-nums text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  NétViệt VI
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  {isEn ? 'Telex · VNI · Spellcheck' : 'Telex · VNI · Chính tả'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {(isEn
                ? [
                    {
                      icon: FileText,
                      title: 'Word, Spreadsheet & Slide Editor with 2-Way NEXO ERP Bridge',
                      detail: 'Pull HR profiles, TT200 accounting journals & orders straight into docs and push finalized reports back',
                      rightTop: 'Synced',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: FileCheck2,
                      title: 'PDF Studio, SHA-256 Digital Signature & On-Device Vietnamese OCR',
                      detail: 'Merge/split PDFs, verify contract integrity with SHA-256 hashes & extract Vietnamese text offline',
                      rightTop: 'SHA-256 Ready',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      icon: Keyboard,
                      title: 'NétViệt Vietnamese IME · Office Macros, Word Memory & Encoding Converter',
                      detail: 'Telex/VNI/Simple Telex/VIQR, 1-click spellcheck fix, English auto-restore & TCVN3/VNI conversion',
                      rightTop: '0ms Client',
                      rightCls: 'text-teal-700 dark:text-teal-400',
                    },
                  ]
                : [
                    {
                      icon: FileText,
                      title: 'Soạn thảo Word, Bảng tính Excel & Slide liên thông 2 chiều NEXO ERP',
                      detail: 'Kéo trực tiếp hồ sơ nhân sự, bút toán TT200 & đơn hàng vào văn bản rồi đồng bộ ngược về kho tài liệu ERP',
                      rightTop: 'Đã đồng bộ',
                      rightCls: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      icon: FileCheck2,
                      title: 'Xử lý PDF, Ký số SHA-256 & Nhận dạng OCR Tiếng Việt tại máy',
                      detail: 'Gộp/tách/đóng dấu PDF, ký hợp đồng xác thực mã băm SHA-256 và trích xuất chữ từ ảnh chụp ngay trên trình duyệt',
                      rightTop: 'Chuẩn SHA-256',
                      rightCls: 'text-indigo-600 dark:text-indigo-400',
                    },
                    {
                      icon: Keyboard,
                      title: 'Bộ gõ tiếng Việt NétViệt · Gõ tắt văn phòng, Nhớ từ & Chuyển mã',
                      detail: 'Hỗ trợ Telex/VNI/VIQR, sửa chính tả 1 chạm, khôi phục từ tiếng Anh, gợi ý Tab & chuyển mã Unicode/TCVN3/VNI',
                      rightTop: 'Thuần Client',
                      rightCls: 'text-teal-700 dark:text-teal-400',
                    },
                  ]
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-teal-700 dark:text-teal-400 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.detail}</div>
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${item.rightCls}`}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.rightTop}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
