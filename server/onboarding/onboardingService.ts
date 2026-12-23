export type IndustryTemplateId =
  | 'trading_distribution'
  | 'retail'
  | 'fmcg'
  | 'manufacturing'
  | 'services'
  | 'multi_company_group';

export interface IndustryTemplate {
  id: IndustryTemplateId;
  name: string;
  description: string;
  defaultModules: string[];
  recommendedChartOfAccounts: 'TT200' | 'TT133';
  sampleSteps: string[];
}

export const INDUSTRY_TEMPLATES: IndustryTemplate[] = [
  {
    id: 'trading_distribution',
    name: 'Thương mại & Phân phối',
    description: 'Bán sỉ, đại lý, công nợ 131/331, kho đa chi nhánh và chiết khấu bậc thang.',
    defaultModules: ['crm', 'sales', 'purchasing', 'inventory', 'finance_gl', 'vinaoffice'],
    recommendedChartOfAccounts: 'TT200',
    sampleSteps: ['Import danh mục SKU & bảng giá', 'Nhập tồn kho đầu kỳ', 'Nhập công nợ phải thu/phải trả đầu kỳ', 'Tạo đơn SO đầu tiên'],
  },
  {
    id: 'retail',
    name: 'Bán lẻ & Chuỗi cửa hàng',
    description: 'POS đa cửa hàng, loyalty, đổi trả, kiểm quỹ ca và đối soát COD/QR.',
    defaultModules: ['pos', 'inventory', 'sales', 'finance_gl', 'loyalty'],
    recommendedChartOfAccounts: 'TT133',
    sampleSteps: ['Khai báo chi nhánh/cửa hàng', 'Thiết lập ca thu ngân', 'Đồng bộ SKU bán lẻ', 'Phát hành bill POS đầu tiên'],
  },
  {
    id: 'fmcg',
    name: 'FMCG & Tiêu dùng nhanh',
    description: 'Quản lý lô/hạn dùng FEFO, tuyến bán hàng DMS, khuyến mãi và giao nhận.',
    defaultModules: ['dms', 'sales', 'inventory_fefo', 'delivery', 'finance_gl'],
    recommendedChartOfAccounts: 'TT200',
    sampleSteps: ['Thiết lập tuyến giao hàng', 'Nhập lô FEFO & cảnh báo cận hạn', 'Cấu hình chiết khấu đại lý', 'Chốt tuyến giao đầu tiên'],
  },
  {
    id: 'manufacturing',
    name: 'Sản xuất & Gia công',
    description: 'BOM định mức, lệnh sản xuất, WIP, kiểm tra chất lượng QC và tính giá thành.',
    defaultModules: ['bom', 'mrp', 'qc', 'inventory', 'purchasing', 'finance_gl'],
    recommendedChartOfAccounts: 'TT200',
    sampleSteps: ['Khai báo NVL & thành phẩm', 'Thiết lập BOM chuẩn', 'Chạy lệnh sản xuất thử', 'Nhập kho thành phẩm & kiểm tra QC'],
  },
  {
    id: 'services',
    name: 'Dịch vụ & Tư vấn',
    description: 'Báo giá, hợp đồng thông minh, dự án/timesheet, hóa đơn và theo dõi dòng tiền.',
    defaultModules: ['crm', 'projects', 'contracts', 'finance_gl', 'hrm', 'vinaoffice'],
    recommendedChartOfAccounts: 'TT133',
    sampleSteps: ['Thiết lập hồ sơ pháp nhân SSoT', 'Cấu hình mẫu hợp đồng VinaDoc', 'Nhập danh sách nhân sự', 'Phát hành báo giá đầu tiên'],
  },
  {
    id: 'multi_company_group',
    name: 'Tập đoàn Đa Pháp nhân',
    description: 'Control Tower hợp nhất quản trị, giao dịch nội bộ, Master Data dùng chung và phân quyền sâu.',
    defaultModules: ['group_tower', 'master_data', 'sales', 'purchasing', 'inventory', 'finance_gl', 'hrm', 'vinaoffice'],
    recommendedChartOfAccounts: 'TT200',
    sampleSteps: ['Tạo các pháp nhân & chi nhánh', 'Phân quyền userId theo công ty', 'Xuất bản Master Data tập đoàn', 'Đối chiếu giao dịch nội bộ'],
  },
];

export const ONBOARDING_JOURNEY_STAGES = [
  'website',
  'demo',
  'registration',
  'verification',
  'tenant_creation',
  'company_setup',
  'master_data_import',
  'team_invitation',
  'module_activation',
  'trial',
  'subscription',
] as const;

export type OnboardingStage = (typeof ONBOARDING_JOURNEY_STAGES)[number];

export interface TenantOnboardingState {
  tenantId: string;
  templateId: IndustryTemplateId;
  currentStage: OnboardingStage;
  completedStages: OnboardingStage[];
  openingBalancesImported: boolean;
  openingInventoryImported: boolean;
  firstTransactionCompleted: boolean;
  demoWorkspaceIsolated: true;
  updatedAt: string;
}

export function getOnboardingProgressPercent(state: TenantOnboardingState): number {
  const total = ONBOARDING_JOURNEY_STAGES.length;
  const done = new Set(state.completedStages).size;
  return Math.min(100, Math.round((done / total) * 100));
}
