import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CreditCard,
  ExternalLink,
  GraduationCap,
  IdCard,
  Mail,
  MapPin,
  Phone,
  Printer,
  X,
} from 'lucide-react';
import type { ErpEmployeeProfile, ErpSubModuleId } from '../../types/erpTypes';
import {
  ERP_OPEN_EMPLOYEE_PROFILE_EVENT,
  getInitials,
  resolveEmployeeProfile,
  type OpenEmployeeProfileQuery,
} from '../../utils/erpEmployeeOrgChart';
import { printEmployeeHrProfileDossier } from '../../utils/erpPrintDocuments';
import { ErpEmployeeOrgChartCard } from './ErpEmployeeOrgChartCard';

interface ErpEmployeeProfileModalProps {
  profiles: ErpEmployeeProfile[];
  onNavigateModule?: (sub: ErpSubModuleId) => void;
}

type ModalTab = 'work' | 'private' | 'edu' | 'bank';

const fmtVnd = (n?: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const MARITAL_LABELS: Record<ErpEmployeeProfile['maritalStatus'], string> = {
  single: 'Độc thân',
  married: 'Đã kết hôn',
  divorced: 'Đã ly hôn',
  widowed: 'Góa',
};

const EDU_LABELS: Record<ErpEmployeeProfile['educationLevel'], string> = {
  high_school: 'THPT',
  vocational: 'Trung cấp nghề',
  college: 'Cao đẳng',
  bachelor: 'Đại học (Cử nhân / Kỹ sư)',
  master: 'Thạc sĩ (MBA / MSc)',
  phd: 'Tiến sĩ (PhD)',
};

const CONTRACT_LABELS: Record<ErpEmployeeProfile['contractType'], string> = {
  indefinite: 'HĐLĐ Không xác định thời hạn',
  fixed_36m: 'HĐLĐ Có thời hạn 36 tháng',
  fixed_12m: 'HĐLĐ Có thời hạn 12 tháng',
  probation: 'Hợp đồng Thử việc (2 tháng)',
  collaborator: 'Hợp đồng Cộng tác viên / Dịch vụ',
};

const STATUS_META: Record<ErpEmployeeProfile['employmentStatus'], { label: string; cls: string }> = {
  active: { label: 'Đang làm việc', cls: 'text-emerald-700 dark:text-emerald-400' },
  probation: { label: 'Đang thử việc', cls: 'text-amber-700 dark:text-amber-400' },
  on_leave: { label: 'Nghỉ phép / Thai sản', cls: 'text-sky-700 dark:text-sky-400' },
  resigned: { label: 'Đã nghỉ việc', cls: 'text-rose-700 dark:text-rose-400' },
};

const FieldRow: React.FC<{ label: string; value?: string | number | null; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="space-y-0.5">
    <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
    <div
      className={`text-xs font-medium text-slate-900 dark:text-slate-100 ${
        mono ? 'font-mono tabular-nums' : ''
      }`}
    >
      {value !== undefined && value !== null && String(value).trim() !== '' ? value : '—'}
    </div>
  </div>
);

export const ErpEmployeeProfileModal: React.FC<ErpEmployeeProfileModalProps> = ({
  profiles,
  onNavigateModule,
}) => {
  const [selected, setSelected] = useState<ErpEmployeeProfile | null>(null);
  const [tab, setTab] = useState<ModalTab>('work');
  const [orgMode, setOrgMode] = useState<'focused' | 'full_tree'>('focused');

  useEffect(() => {
    const handler = (ev: Event) => {
      const q = (ev as CustomEvent<OpenEmployeeProfileQuery>).detail;
      if (!q) return;
      const found = resolveEmployeeProfile(profiles, q) || profiles[0] || null;
      if (found) {
        setSelected(found);
        setTab('work');
        setOrgMode(q.focusOrgChart ? 'full_tree' : 'focused');
      }
    };
    window.addEventListener(ERP_OPEN_EMPLOYEE_PROFILE_EVENT, handler as EventListener);
    return () =>
      window.removeEventListener(ERP_OPEN_EMPLOYEE_PROFILE_EVENT, handler as EventListener);
  }, [profiles]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  if (!selected) return null;

  const statusMeta = STATUS_META[selected.employmentStatus] || STATUS_META.active;
  const totalMonthlyIncome =
    (selected.baseSalaryVnd || 0) +
    (selected.positionAllowanceVnd || 0) +
    (selected.mealAllowanceVnd || 0) +
    (selected.transportPhoneAllowanceVnd || 0);

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-[2px]"
      onClick={() => setSelected(null)}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
              {getInitials(selected.fullName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                  {selected.fullName}
                </h3>
                <span className="font-mono text-xs text-slate-500">{selected.employeeCode}</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className={`text-xs font-semibold ${statusMeta.cls}`}>
                  {statusMeta.label}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-medium">{selected.jobTitle}</span>
                <span>·</span>
                <span>{selected.departmentName}</span>
                {selected.linkedUsername && (
                  <>
                    <span>·</span>
                    <span className="font-mono text-indigo-700 dark:text-indigo-400">
                      @{selected.linkedUsername}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => printEmployeeHrProfileDossier(selected)}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              In Sơ yếu lý lịch (A4)
            </button>
            {onNavigateModule && (
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  onNavigateModule('hrm_suite');
                }}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Mở sửa ở Nhân sự (HRM)
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Đóng hồ sơ nhân sự"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Odoo Split Body: Left Detailed HR Dossier + Right Interactive Org Chart */}
        <div className="grid flex-1 min-h-0 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Left 7 Cols: Contact Strip + 4 Odoo Detail Tabs */}
          <div className="space-y-4 border-b border-slate-200 p-5 lg:col-span-7 lg:border-b-0 lg:border-r dark:border-slate-800">
            {/* Quick Contact Strip */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-slate-100 pb-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {selected.workEmail}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {selected.workPhone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {selected.workLocation}
              </span>
            </div>

            {/* 4 Odoo Tabs */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/70">
              {(
                [
                  { id: 'work', label: 'Công việc & HĐLĐ', icon: Briefcase },
                  { id: 'private', label: 'CCCD, Quê quán & Hôn nhân', icon: IdCard },
                  { id: 'edu', label: 'Bằng cấp & Bằng lái', icon: GraduationCap },
                  { id: 'bank', label: 'Ngân hàng, Lương & Phúc lợi', icon: CreditCard },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      tab === t.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {tab === 'work' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldRow label="Chức danh công việc" value={selected.jobTitle} />
                <FieldRow label="Phòng ban / Khối" value={selected.departmentName} />
                <div className="space-y-0.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Quản lý trực tiếp</div>
                  <button
                    type="button"
                    onClick={() => {
                      const mgr = resolveEmployeeProfile(profiles, { name: selected.managerName });
                      if (mgr && mgr.id !== selected.id) setSelected(mgr);
                    }}
                    className="text-left text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400 cursor-pointer"
                  >
                    {selected.managerName || 'Ban Lãnh đạo'}
                  </button>
                </div>
                <FieldRow label="Địa điểm / Chi nhánh" value={selected.workLocation} />
                <FieldRow label="Loại Hợp đồng lao động" value={CONTRACT_LABELS[selected.contractType]} />
                <FieldRow label="Ngày gia nhập công ty" value={selected.hireDate} mono />
                <FieldRow label="Số ngày phép năm" value={`${selected.annualLeaveDays || 12} ngày / năm`} mono />
                <FieldRow label="Tài khoản đăng nhập ERP" value={selected.linkedUsername ? `@${selected.linkedUsername}` : 'Chưa liên kết'} mono />
                <div className="sm:col-span-2">
                  <FieldRow label="Tài sản công ty cấp phát" value={selected.assignedAssets} />
                </div>
              </div>
            )}

            {tab === 'private' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FieldRow label="Số CCCD / CMND" value={selected.nationalId} mono />
                <FieldRow label="Ngày cấp CCCD" value={selected.nationalIdIssueDate} mono />
                <FieldRow label="Nơi cấp CCCD" value={selected.nationalIdIssuePlace} />
                <FieldRow label="Mã số thuế cá nhân (MST)" value={selected.personalTaxCode} mono />
                <FieldRow label="Số sổ BHXH" value={selected.socialInsuranceNo} mono />
                <FieldRow label="Số thẻ BHYT" value={selected.healthInsuranceNo} mono />
                <FieldRow label="Ngày sinh" value={selected.dateOfBirth} mono />
                <FieldRow label="Tình trạng hôn nhân" value={MARITAL_LABELS[selected.maritalStatus]} />
                <FieldRow label="Người phụ thuộc (TNCN)" value={`${selected.dependentsCount || 0} người`} mono />
                <div className="sm:col-span-3">
                  <FieldRow label="Quê quán / Nguyên quán" value={selected.hometown} />
                </div>
                <div className="sm:col-span-3">
                  <FieldRow label="Địa chỉ Thường trú" value={selected.permanentAddress} />
                </div>
                <div className="sm:col-span-3">
                  <FieldRow label="Địa chỉ Tạm trú / Chỗ ở hiện tại" value={selected.currentAddress} />
                </div>
                <FieldRow label="Liên hệ khẩn cấp" value={selected.emergencyContactName} />
                <FieldRow label="SĐT Khẩn cấp" value={selected.emergencyContactPhone} mono />
                <FieldRow label="Mối quan hệ" value={selected.emergencyContactRelation} />
              </div>
            )}

            {tab === 'edu' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldRow label="Trình độ học vấn" value={EDU_LABELS[selected.educationLevel]} />
                <FieldRow label="Chuyên ngành đào tạo" value={selected.major} />
                <FieldRow label="Trường Đại học / Cao đẳng" value={selected.university} />
                <FieldRow label="Năm tốt nghiệp" value={selected.graduationYear} mono />
                <div className="sm:col-span-2">
                  <FieldRow
                    label="Chứng chỉ chuyên môn & Ngoại ngữ"
                    value={(selected.certifications || []).join(' · ')}
                  />
                </div>
                <div className="sm:col-span-2 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
                  Giấy phép Lái xe (GPLX)
                </div>
                <FieldRow
                  label="Hạng Bằng lái"
                  value={
                    selected.driverLicenseClass === 'none'
                      ? 'Chưa có GPLX'
                      : `Hạng ${selected.driverLicenseClass}`
                  }
                  mono
                />
                <FieldRow label="Số Giấy phép Lái xe" value={selected.driverLicenseNo} mono />
                <FieldRow label="Ngày cấp GPLX" value={selected.driverLicenseIssueDate} mono />
                <FieldRow label="Ngày hết hạn GPLX" value={selected.driverLicenseExpiryDate} mono />
              </div>
            )}

            {tab === 'bank' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldRow label="Ngân hàng nhận lương" value={selected.bankName} />
                <FieldRow label="Số tài khoản ngân hàng" value={selected.bankAccountNo} mono />
                <FieldRow label="Tên chủ tài khoản" value={selected.bankAccountHolder} />
                <FieldRow label="Chi nhánh ngân hàng" value={selected.bankBranch} />
                <FieldRow label="Lương cơ bản / tháng" value={fmtVnd(selected.baseSalaryVnd)} mono />
                <FieldRow label="Lương đóng BHXH" value={fmtVnd(selected.insuranceSalaryVnd)} mono />
                <FieldRow label="Phụ cấp chức vụ" value={fmtVnd(selected.positionAllowanceVnd)} mono />
                <FieldRow
                  label="Phụ cấp ăn trưa + Xăng/ĐT"
                  value={`${fmtVnd(selected.mealAllowanceVnd)} + ${fmtVnd(selected.transportPhoneAllowanceVnd)}`}
                  mono
                />
                <div className="sm:col-span-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-emerald-900 dark:text-emerald-200">
                      Tổng thu nhập cố định (Gross) / tháng
                    </span>
                    <span className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtVnd(totalMonthlyIncome)}
                    </span>
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Chế độ Phúc lợi & Đãi ngộ
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-slate-800 dark:text-slate-200">
                    {(selected.benefits || []).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Right 5 Cols: Always-Visible Odoo Reporting Org Chart */}
          <div className="bg-slate-50/60 p-5 lg:col-span-5 dark:bg-slate-950/40">
            <ErpEmployeeOrgChartCard
              key={`${selected.id}-${orgMode}`}
              profiles={profiles}
              activeEmployee={selected}
              onSelectEmployee={(emp) => setSelected(emp)}
              defaultMode={orgMode}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
