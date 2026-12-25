/**
 * MEGA 870 — Enterprise Integration Hub Registry (15 integrations).
 * Strictly reports honest configuration/verification status — never claims unverified live operation.
 */

export type IntegrationStatus = 'not_configured' | 'configured_unverified' | 'connected_verified' | 'degraded' | 'contract_only';

export interface IntegrationHubEntry {
  id: string;
  name: string;
  category: 'ecosystem' | 'productivity' | 'messaging' | 'commerce' | 'finance' | 'compliance';
  status: IntegrationStatus;
  liveVerified: boolean;
  envVars: string[];
  permissions: string[];
  officialUrl?: string;
  noteVi: string;
}

export function buildEnterpriseIntegrationHub(): {
  ok: true;
  version: 'v1';
  totalIntegrations: number;
  configuredCount: number;
  liveVerifiedCount: number;
  integrations: IntegrationHubEntry[];
  checkedAt: string;
} {
  const has = (k: string) => Boolean(process.env[k] && String(process.env[k]).trim().length > 0);
  const integrations: IntegrationHubEntry[] = [
    {
      id: 'nexo_one',
      name: 'NEXO One (Phân phối & Đối tác)',
      category: 'ecosystem',
      status: has('NEXO_ONE_SERVICE_SECRET') ? 'configured_unverified' : 'not_configured',
      liveVerified: false,
      envVars: ['NEXO_ONE_SERVICE_SECRET'],
      permissions: ['lead.registered', 'referral.tracked', 'subscription.activated', 'commission.eligible'],
      officialUrl: 'https://nexoone.asia/',
      noteVi: 'Bắt tay HMAC-SHA256 kèm replay guard 409; khóa chi trả tự động (payoutsEnabled=false).',
    },
    {
      id: 'roar_coffee_web',
      name: 'ROAR Coffee Website (DIRECT_WEB)',
      category: 'commerce',
      status: 'contract_only',
      liveVerified: false,
      envVars: ['NEXO_PAYMENT_WEBHOOK_SECRET'],
      permissions: ['orders.ingest', 'catalog.sync'],
      officialUrl: 'https://roarcoffee.vn/',
      noteVi: 'Đã hỗ trợ kênh DIRECT_WEB và mẫu nhập Excel rỗng; chưa kết nối webhook production trực tiếp.',
    },
    {
      id: 'vinaoffice',
      name: 'VinaOffice Suite (11 ứng dụng)',
      category: 'ecosystem',
      status: 'configured_unverified',
      liveVerified: false,
      envVars: ['NEXO_REALTIME_WS_URL', 'R2_BUCKET'],
      permissions: ['documents.read_write', 'erp.link_domains', 'workspace.collab'],
      officialUrl: 'https://vinaoffice.asia/',
      noteVi: 'Liên thông 7 miền ERP & 11 ứng dụng; tự động dùng polling an toàn khi chưa cấu hình WebSocket ngoài.',
    },
    {
      id: 'socivi',
      name: 'SOCIVI Ecosystem',
      category: 'ecosystem',
      status: 'contract_only',
      liveVerified: false,
      envVars: [],
      permissions: ['partner.contract'],
      noteVi: 'Sẵn sàng hợp đồng kết nối API; chờ đặc tả webhook & khóa xác thực từ đối tác.',
    },
    {
      id: 'google_workspace',
      name: 'Google Workspace (OAuth / Drive / Sheets)',
      category: 'productivity',
      status: has('FIREBASE_PROJECT_ID') ? 'configured_unverified' : 'not_configured',
      liveVerified: false,
      envVars: ['FIREBASE_PROJECT_ID'],
      permissions: ['oauth.profile', 'drive.export_optional'],
      officialUrl: 'https://workspace.google.com/',
      noteVi: 'Đăng nhập Google qua Firebase Auth; tích hợp sâu Drive/Sheets cần OAuth scope riêng.',
    },
    {
      id: 'microsoft_365',
      name: 'Microsoft 365',
      category: 'productivity',
      status: 'contract_only',
      liveVerified: false,
      envVars: [],
      permissions: ['sso.entra_id_planned'],
      officialUrl: 'https://www.microsoft.com/microsoft-365',
      noteVi: 'Chưa cấu hình Azure AD/Entra ID app registration.',
    },
    {
      id: 'zalo_oa',
      name: 'Zalo OA (Tin nhắn & CSKH)',
      category: 'messaging',
      status: has('ZALO_OA_SECRET_KEY') ? 'configured_unverified' : 'not_configured',
      liveVerified: false,
      envVars: ['ZALO_OA_SECRET_KEY'],
      permissions: ['webhook.receive', 'oa.notify'],
      officialUrl: 'https://oa.zalo.me/',
      noteVi: 'Webhook đã gia cố kiểm tra xác thực; cần khóa ZALO_OA_SECRET_KEY production.',
    },
    {
      id: 'meta',
      name: 'Meta / Facebook Messenger',
      category: 'messaging',
      status: has('META_APP_SECRET') ? 'configured_unverified' : 'not_configured',
      liveVerified: false,
      envVars: ['META_APP_SECRET'],
      permissions: ['webhook.receive', 'lead.capture'],
      officialUrl: 'https://developers.facebook.com/',
      noteVi: 'Webhook đã gia cố HMAC signature; cần META_APP_SECRET và xác minh app Meta.',
    },
    {
      id: 'telegram',
      name: 'Telegram Bot (Cảnh báo vận hành)',
      category: 'messaging',
      status: 'contract_only',
      liveVerified: false,
      envVars: [],
      permissions: ['alerts.dispatch'],
      officialUrl: 'https://core.telegram.org/bots',
      noteVi: 'Hỗ trợ cấu hình kênh cảnh báo trong thiết lập webhook quản trị.',
    },
    {
      id: 'shipping',
      name: 'Đối tác Vận chuyển (3PL / GHN / GHTK)',
      category: 'commerce',
      status: 'contract_only',
      liveVerified: false,
      envVars: [],
      permissions: ['delivery.tracking', 'cod.reconcile'],
      noteVi: 'Sẵn sàng module theo dõi giao hàng & COD nội bộ; chưa gắn khóa API hãng vận chuyển thật.',
    },
    {
      id: 'einvoicing',
      name: 'Hóa đơn điện tử (VNPT / Viettel / MISA)',
      category: 'compliance',
      status: 'contract_only',
      liveVerified: false,
      envVars: [],
      permissions: ['invoice.issue_draft'],
      noteVi: 'Tách biệt sổ quản trị và chứng từ thuế; chưa kết nối nhà cung cấp hóa đơn điện tử hợp pháp.',
    },
    {
      id: 'digital_signature',
      name: 'Chữ ký số pháp lý (CA)',
      category: 'compliance',
      status: 'contract_only',
      liveVerified: false,
      envVars: [],
      permissions: ['signature.hash_internal'],
      noteVi: 'Phân biệt rõ ký duyệt nội bộ SHA-256 với chữ ký số pháp lý có chứng thư CA.',
    },
    {
      id: 'payment_gateway',
      name: 'PayOS / VietQR (Thanh toán Sandbox)',
      category: 'finance',
      status: has('NEXO_PAYMENT_WEBHOOK_SECRET') ? 'configured_unverified' : 'not_configured',
      liveVerified: false,
      envVars: ['NEXO_PAYMENT_WEBHOOK_SECRET', 'PAYOS_CHECKSUM_KEY'],
      permissions: ['payment.sandbox_order', 'webhook.hmac_verify'],
      officialUrl: 'https://payos.vn/',
      noteVi: 'Hoạt động ở chế độ sandbox an toàn; không lưu thẻ ngân hàng và chưa mở thanh toán thật.',
    },
    {
      id: 'external_crm',
      name: 'CRM bên ngoài (Webhook / REST)',
      category: 'commerce',
      status: 'contract_only',
      liveVerified: false,
      envVars: [],
      permissions: ['contacts.sync'],
      noteVi: 'Sử dụng hợp đồng Webhook có chữ ký HMAC để đồng bộ hai chiều.',
    },
    {
      id: 'external_accounting',
      name: 'Phần mềm kế toán bên ngoài',
      category: 'finance',
      status: 'contract_only',
      liveVerified: false,
      envVars: [],
      permissions: ['journal.export_csv_xlsx'],
      noteVi: 'Hỗ trợ xuất đối chiếu Trial Balance / CSV chuẩn UTF-8 BOM.',
    },
  ];

  return {
    ok: true,
    version: 'v1',
    totalIntegrations: integrations.length,
    configuredCount: integrations.filter((i) => i.status === 'configured_unverified' || i.status === 'connected_verified').length,
    liveVerifiedCount: integrations.filter((i) => i.liveVerified).length,
    integrations,
    checkedAt: new Date().toISOString(),
  };
}
