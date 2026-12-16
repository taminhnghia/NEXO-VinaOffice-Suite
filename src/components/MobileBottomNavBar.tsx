import React from 'react';
import {
  Crown,
  Home,
  Link2,
  Scale,
  ShoppingBag,
  ShoppingCart,
  Store,
  User,
  Warehouse,
} from 'lucide-react';
import type { ErpSubModuleId } from '../types/erpTypes';
import type { WorkspaceNavTarget } from './erp/erpInterlinkConfig';

interface MobileBottomNavBarProps {
  activeTab: string;
  erpSubModule: ErpSubModuleId;
  lang: 'vi' | 'en';
  mobileMenuOpen: boolean;
  erpInterlinkSheetOpen: boolean;
  pendingOrdersCount?: number;
  unreadNotifCount?: number;
  onSelectWorkspaceTab: (tab: WorkspaceNavTarget) => void;
  onSelectErpSubModule: (sub: ErpSubModuleId) => void;
  onOpenMobileMenu: () => void;
  onOpenErpInterlinkSheet: () => void;
}

const SALES_WMS_ERP_IDS: ErpSubModuleId[] = [
  'sales_fmcg',
  'warehouse_wms',
  'retail_loyalty',
  'chain_ops',
  'store_ops',
  'dms_franchise',
  'pos_restaurant',
  'procurement_rfq',
  'mrp_qc',
];

const FINANCE_ERP_IDS: ErpSubModuleId[] = [
  'accounting_gl',
  'cash_treasury',
  'chain_finance',
  'omnichannel_tax',
  'timesheet_budget',
];

export const MobileBottomNavBar: React.FC<MobileBottomNavBarProps> = ({
  activeTab,
  erpSubModule,
  lang,
  mobileMenuOpen,
  erpInterlinkSheetOpen,
  pendingOrdersCount = 0,
  unreadNotifCount = 0,
  onSelectWorkspaceTab,
  onSelectErpSubModule,
  onOpenMobileMenu,
  onOpenErpInterlinkSheet,
}) => {
  const isInErp = activeTab === 'erp';

  if (isInErp) {
    const isSalesWmsActive = SALES_WMS_ERP_IDS.includes(erpSubModule);
    const isFinanceActive = FINANCE_ERP_IDS.includes(erpSubModule);
    const isCenterHighlighted = erpInterlinkSheetOpen || (!isSalesWmsActive && !isFinanceActive);

    return (
      <nav
        aria-label={lang === 'vi' ? 'Thanh điều hướng ERP di động' : 'Mobile ERP Navigation'}
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-6px_24px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_-6px_24px_-6px_rgba(0,0,0,0.45)]"
      >
        <div className="grid grid-cols-5 h-[62px] items-end pb-1.5 px-1">
          {/* 1. Home (Back to NEXO Dashboard) */}
          <button
            type="button"
            onClick={() => onSelectWorkspaceTab('dashboard')}
            className="relative flex flex-col items-center justify-end gap-1 h-full pt-2 min-h-[48px] text-[11px] font-medium text-slate-500 dark:text-slate-400 active:scale-95 transition-transform cursor-pointer"
          >
            <Home className="w-[21px] h-[21px] stroke-[1.9]" />
            <span className="truncate max-w-[68px] leading-none">
              {lang === 'vi' ? 'Trang chủ' : 'Home'}
            </span>
          </button>

          {/* 2. Sales SO / Warehouse WMS */}
          <button
            type="button"
            onClick={() =>
              onSelectErpSubModule(
                erpSubModule === 'sales_fmcg' ? 'warehouse_wms' : 'sales_fmcg'
              )
            }
            className={`relative flex flex-col items-center justify-end gap-1 h-full pt-2 min-h-[48px] text-[11px] transition-colors active:scale-95 cursor-pointer ${
              isSalesWmsActive
                ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 font-medium'
            }`}
          >
            {isSalesWmsActive && (
              <span className="absolute top-0 w-7 h-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400" />
            )}
            {erpSubModule === 'warehouse_wms' ? (
              <Warehouse className="w-[21px] h-[21px] stroke-[1.9]" />
            ) : (
              <ShoppingCart className="w-[21px] h-[21px] stroke-[1.9]" />
            )}
            <span className="truncate max-w-[68px] leading-none">
              {erpSubModule === 'warehouse_wms'
                ? lang === 'vi'
                  ? 'Kho WMS'
                  : 'WMS'
                : lang === 'vi'
                  ? 'Bán & Kho'
                  : 'Sales'}
            </span>
          </button>

          {/* 3. CENTER ELEVATED ORB: ERP Interlinks & 32 Modules */}
          <button
            type="button"
            onClick={onOpenErpInterlinkSheet}
            aria-label={lang === 'vi' ? 'Mở liên kết và 32 phân hệ ERP' : 'Open ERP Interlinks'}
            className="relative flex flex-col items-center justify-end h-full min-h-[48px] active:scale-95 transition-transform cursor-pointer"
          >
            <span
              className={`relative -mt-6 mb-1 flex h-[50px] w-[50px] items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 via-blue-600 to-indigo-700 text-white ring-[3px] ring-white dark:ring-slate-900 shadow-[0_8px_20px_-4px_rgba(79,70,229,0.5)] transition-transform ${
                isCenterHighlighted ? 'scale-[1.03]' : ''
              }`}
            >
              <Link2 className="w-[22px] h-[22px] stroke-[2.1]" />
            </span>
            <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 leading-none truncate max-w-[70px]">
              {lang === 'vi' ? 'Liên kết' : 'ERP Hub'}
            </span>
          </button>

          {/* 4. Accounting GL / Cash Treasury */}
          <button
            type="button"
            onClick={() =>
              onSelectErpSubModule(
                erpSubModule === 'accounting_gl' ? 'cash_treasury' : 'accounting_gl'
              )
            }
            className={`relative flex flex-col items-center justify-end gap-1 h-full pt-2 min-h-[48px] text-[11px] transition-colors active:scale-95 cursor-pointer ${
              isFinanceActive
                ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 font-medium'
            }`}
          >
            {isFinanceActive && (
              <span className="absolute top-0 w-7 h-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400" />
            )}
            <span className="relative inline-flex">
              <Scale className="w-[21px] h-[21px] stroke-[1.9]" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 dark:bg-indigo-500 text-white text-[10px] font-bold font-mono-num tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                  {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                </span>
              )}
            </span>
            <span className="truncate max-w-[68px] leading-none">
              {lang === 'vi' ? 'Kế toán' : 'Finance'}
            </span>
          </button>

          {/* 5. Account & Full Mobile Menu */}
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className={`relative flex flex-col items-center justify-end gap-1 h-full pt-2 min-h-[48px] text-[11px] transition-colors active:scale-95 cursor-pointer ${
              mobileMenuOpen
                ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 font-medium'
            }`}
          >
            {mobileMenuOpen && (
              <span className="absolute top-0 w-7 h-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400" />
            )}
            <User className="w-[21px] h-[21px] stroke-[1.9]" />
            <span className="truncate max-w-[68px] leading-none">
              {lang === 'vi' ? 'Tài khoản' : 'Menu'}
            </span>
          </button>
        </div>
      </nav>
    );
  }

  // Standard NEXO Workspace Floating-Orb Mobile Navigation Bar
  const isHomeActive = activeTab === 'dashboard';
  const isPosActive = activeTab === 'pos';
  const isOrdersActive = activeTab === 'orders';
  const isMenuActive =
    mobileMenuOpen || !['dashboard', 'pos', 'erp', 'orders'].includes(activeTab);

  return (
    <nav
      aria-label={lang === 'vi' ? 'Thanh điều hướng di động NEXO' : 'NEXO Mobile Navigation'}
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-6px_24px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_-6px_24px_-6px_rgba(0,0,0,0.45)]"
    >
      <div className="grid grid-cols-5 h-[62px] items-end pb-1.5 px-1">
        {/* 1. Trang chủ / Tổng quan */}
        <button
          type="button"
          onClick={() => onSelectWorkspaceTab('dashboard')}
          className={`relative flex flex-col items-center justify-end gap-1 h-full pt-2 min-h-[48px] text-[11px] transition-colors active:scale-95 cursor-pointer ${
            isHomeActive
              ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 font-medium'
          }`}
        >
          {isHomeActive && (
            <span className="absolute top-0 w-7 h-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400" />
          )}
          <Home className="w-[21px] h-[21px] stroke-[1.9]" />
          <span className="truncate max-w-[68px] leading-none">
            {lang === 'vi' ? 'Trang chủ' : 'Home'}
          </span>
        </button>

        {/* 2. POS Bán hàng */}
        <button
          type="button"
          onClick={() => onSelectWorkspaceTab('pos')}
          className={`relative flex flex-col items-center justify-end gap-1 h-full pt-2 min-h-[48px] text-[11px] transition-colors active:scale-95 cursor-pointer ${
            isPosActive
              ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 font-medium'
          }`}
        >
          {isPosActive && (
            <span className="absolute top-0 w-7 h-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400" />
          )}
          <Store className="w-[21px] h-[21px] stroke-[1.9]" />
          <span className="truncate max-w-[68px] leading-none">
            {lang === 'vi' ? 'Bán POS' : 'POS'}
          </span>
        </button>

        {/* 3. CENTER ELEVATED ORB: NEXO ERP */}
        <button
          type="button"
          onClick={() => onSelectWorkspaceTab('erp')}
          aria-label={lang === 'vi' ? 'Mở Trung tâm NEXO ERP' : 'Open NEXO ERP'}
          className="relative flex flex-col items-center justify-end h-full min-h-[48px] active:scale-95 transition-transform cursor-pointer"
        >
          <span className="relative -mt-6 mb-1 flex h-[50px] w-[50px] items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 via-blue-600 to-indigo-700 text-white ring-[3px] ring-white dark:ring-slate-900 shadow-[0_8px_20px_-4px_rgba(79,70,229,0.5)]">
            <Crown className="w-[22px] h-[22px] stroke-[2]" />
          </span>
          <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 leading-none truncate max-w-[70px]">
            NEXO ERP
          </span>
        </button>

        {/* 4. Đơn hàng (with live pending badge) */}
        <button
          type="button"
          onClick={() => onSelectWorkspaceTab('orders')}
          className={`relative flex flex-col items-center justify-end gap-1 h-full pt-2 min-h-[48px] text-[11px] transition-colors active:scale-95 cursor-pointer ${
            isOrdersActive
              ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 font-medium'
          }`}
        >
          {isOrdersActive && (
            <span className="absolute top-0 w-7 h-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400" />
          )}
          <span className="relative inline-flex">
            <ShoppingBag className="w-[21px] h-[21px] stroke-[1.9]" />
            {pendingOrdersCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 dark:bg-indigo-500 text-white text-[10px] font-bold font-mono-num tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                {pendingOrdersCount > 99 ? '99+' : pendingOrdersCount}
              </span>
            )}
          </span>
          <span className="truncate max-w-[68px] leading-none">
            {lang === 'vi' ? 'Đơn hàng' : 'Orders'}
          </span>
        </button>

        {/* 5. Tài khoản & Menu */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className={`relative flex flex-col items-center justify-end gap-1 h-full pt-2 min-h-[48px] text-[11px] transition-colors active:scale-95 cursor-pointer ${
            isMenuActive
              ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 font-medium'
          }`}
        >
          {isMenuActive && (
            <span className="absolute top-0 w-7 h-[3px] rounded-full bg-indigo-600 dark:bg-indigo-400" />
          )}
          <User className="w-[21px] h-[21px] stroke-[1.9]" />
          <span className="truncate max-w-[68px] leading-none">
            {lang === 'vi' ? 'Tài khoản' : 'Account'}
          </span>
        </button>
      </div>
    </nav>
  );
};
