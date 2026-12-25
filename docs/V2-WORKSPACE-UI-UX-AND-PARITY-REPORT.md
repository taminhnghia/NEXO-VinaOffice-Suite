# NEXO Workspace V2 — Minimal Enterprise Edition & Dual Interface Report

- **Target URL**: `https://nexoerp.asia/v2` (V1 giữ nguyên tại `/` và `/v1`)
- **Kiến trúc song song vĩnh viễn**: **1 hệ thống xác thực · 1 tầng API · 1 cơ sở dữ liệu · 1 hệ thống phân quyền · 2 giao diện được hỗ trợ chính thức** (`V1 Classic` tại `/` & `/v1`, `V2 Showcase` tại `/v2` & `/v2/*`).
- **Tài liệu hợp nhất cùng chương trình**: `V3.0.0` – Build `#1000` (`RELEASE_CANDIDATE_PILOT_ONLY`).

---

## 1. Kiến trúc & Hệ thống thiết kế V2

- **Hệ màu chuẩn doanh nghiệp (Design System V2)** khai báo trong `src/index.css`:
  - Primary: `#0829BE` · Action: `#087BFA` · Success: `#00CC83` · Background: `#F6F8FC` · Surface: `#FFFFFF` · Text: `#0F172A`.
  - Phông chữ tiếng Việt: **`Be Vietnam Pro`** (kèm hỗ trợ `prefers-reduced-motion: reduce` và `tabular-nums` cho mọi số liệu).
  - Giao diện phẳng, viền mảnh 1px, không gradient trang trí, không chấm trạng thái giả, không thanh bên dày `border-l-4`.
- **Component dùng chung (`src/v2/designSystem.tsx`)**: `V2AppIcon`, `V2SubIcon`, `V2ViewSwitcher`, `V2QuickSwitchButton`, `V2SectionHeading`, `V2EmptyState`, `V2UnsavedSwitchModal`.
- **Cơ chế chuyển đổi V1 ↔ V2**:
  - Có nút chuyển cố định trên thanh tiêu đề V1, thanh tiêu đề V2, menu tài khoản V2 và trong **Cài đặt → Giao diện & Hiển thị**.
  - Lưu lựa chọn giao diện theo từng tài khoản (`localStorage` theo `uid`), giữ nguyên query parameters (tenant/company/branch/mode), giữ phiên đăng nhập và cảnh báo trước khi rời màn hình có thay đổi chưa lưu.
- **Điều hướng 4 cấp & Deep links**:
  - Cấp 1: `/v2` (Kho ứng dụng 16 nhóm & bảng **Hôm nay**)
  - Cấp 2: `/v2/:category` (Trang giới thiệu & danh sách phân hệ của nhóm)
  - Cấp 3: `/v2/:category/:module` (Không gian nghiệp vụ thực tế dùng lại component V1)
  - Cấp 4: `/v2/:category/:module/:recordId` (Đường dẫn sâu tới bản ghi)

---

## 2. Ma trận đối chiếu V1 → V2 (16 Nhóm Chính & 100% Parity)

Tất cả **15 `NavTab` V1**, **37 `ErpSubModuleId`** và **11 ứng dụng VinaOffice** đều được đăng ký duy nhất tại `src/v2/moduleRegistry.ts` (không còn nút chết, không xóa tính năng):

| # | Nhóm V2 (App Showcase) | Đường dẫn | Thành phần V1 tái sử dụng chính |
|---:|---|---|---|
| 01 | Điều hành (Executive) | `/v2/executive` | `DashboardView`, `ErpEnterpriseSuitePanel`, `approvals`, `esign`, `nexo_tier1_suite`, `power_governance`, `DailyClosingBriefModal`, `TvWarRoomOverlay` |
| 02 | Kinh doanh (Sales) | `/v2/sales` | `LeadsView`, `OrdersView`, `PosRetailView`, `ErpSalesFmcgPanel`, `OmnichannelInboxView`, `ErpRetailLoyaltyPanel` |
| 03 | Phân phối (Distribution) | `/v2/distribution` | `ErpDmsFranchisePanel`, `fleet` |
| 04 | Mua hàng (Procurement) | `/v2/procurement` | `procurement_rfq` |
| 05 | Kho vận (Warehouse) | `/v2/warehouse` | `InventoryView`, `ErpWarehouseWmsPanel`, `ErpStoreOpsPanel` |
| 06 | Sản xuất (Manufacturing) | `/v2/manufacturing` | `mrp_qc`, `maintenance` |
| 07 | Tài chính (Finance) | `/v2/finance` | `accounting_gl`, `cash_treasury`, `chain_finance`, `timesheet_budget` |
| 08 | Nhân sự (HR) | `/v2/hr` | `hrm_suite`, `planning_referrals`, `knowledge_lms` |
| 09 | Marketing | `/v2/marketing` | `CampaignsView`, `marketing_campaigns`, `marketing_trade_promo`, `marketing_content_social`, `marketing_crm_leads`, `events_surveys` |
| 10 | Văn phòng (VinaOffice) | `/v2/vinaoffice` | Đủ **11 ứng dụng** (VinaDoc, VinaSheet, VinaSlide, VinaPDF, VinaChat, VinaBook, VinaSnap, VinaMood, VinaTask, VinaBoard, VinaVault) + `docs_sheets_esg`, VinaData OCR, VinaUltra |
| 11 | Dự án (Projects) | `/v2/projects` | `TasksView`, `OperationsWorkspaceView`, `discuss` |
| 12 | Báo cáo (BI) | `/v2/bi` | `reports_360`, `ReportsView` |
| 13 | Trợ lý AI (AI Studio) | `/v2/ai` | `ErpAiCopilotDrawer`, `nexo_frontier_suite`, `nexo_apex_suite`, `nexo_horizon_suite`, `studio` |
| 14 | Tự động hóa (Automation) | `/v2/automation` | `AutomationHubView`, `ErpWorkflowAutomationTab` |
| 15 | Thương mại (Commerce) | `/v2/commerce` | `omnichannel_tax`, `chain_ops`, `pos_restaurant`, `rental` |
| 16 | Quản trị (Administration) | `/v2/admin` | `SettingsView`, `ErpAppLauncherModal`, `ErpCompanyRbacDemoPanel`, `KovaWikiGuidePage`, `AppInstallersCenter`, `GamesArcadeHubView` |

- **13 vai trò mặc định**: Chủ doanh nghiệp, CEO, CFO, COO, Trưởng phòng KD, NV KD, Mua hàng, Kho vận, Sản xuất, Nhân sự, Kế toán, Văn phòng, Quản trị hệ thống.
- **2 chế độ độ sâu**: **Đơn giản** & **Nâng cao** (cùng dữ liệu, cùng quy tắc nghiệp vụ).
- **2 kiểu hiển thị Launcher**: **Biểu tượng** & **Danh sách** (hỗ trợ kéo thả sắp xếp, ghim yêu thích, mật độ Thoáng/Gọn, đặt lại mặc định).
- **Tìm kiếm `Ctrl+K`**: Tìm tiếng Việt có dấu / không dấu trên nhóm, phân hệ, khách hàng, đơn hàng, sản phẩm và công việc.

---

## 3. Lưu ý trung thực về phạm vi & bước tiếp theo

- **Kiểm chứng tự động**: Xem kết quả thực tế `tests/v2-workspace-parity.test.mjs`, `npm test`, `compile_applet`, `lint_applet` và `npm run verify:release` ở cuối lần bàn giao.
- **Chưa chạy trình duyệt thật trong container**: Container hiện không cài sẵn Chromium binary; cấu hình Playwright đã sẵn sàng tại `playwright.config.ts` và `tests/e2e/nexo-smoke.spec.ts` để chạy trên GitHub Actions sau khi push.
- **Cải tiến tiếp theo tùy chọn**: Hiện tại các nghiệp vụ bên trong Level 3/4 tái sử dụng nguyên vẹn component ổn định của V1 để bảo đảm an toàn dữ liệu và không trùng lặp logic; ở chu kỳ tiếp theo có thể tinh chỉnh thêm từng form/bảng con theo phong cách phẳng V2 (Sales/Finance/HR/WMS) dựa trên phản hồi thực tế từ chủ sở hữu.
