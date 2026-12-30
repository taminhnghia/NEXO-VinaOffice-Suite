import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import {
  AlertTriangle,
  Barcode,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Layers,
  Link2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ErpProductMaster,
  ErpProductType,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { ROAR_COFFEE_CATEGORIES } from '../../data/roarCoffeeCategories';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { canRbacAction, resolveEffectiveErpRbac } from '../../utils/erpRbacContext';
import { normalizeProductSalesChannels } from '../../utils/erpRbacPermissions';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpProductCatalogTabProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
  isManager?: boolean;
}

interface ParsedImportProductRow {
  rowNumber: number;
  sku: string;
  name: string;
  barcode: string;
  productType: ErpProductType;
  category: ErpProductMaster['category'];
  unit: string;
  standardCostVnd: number;
  baseListPriceVnd: number;
  defaultVatPct: number;
  minStockQty: number;
  shelfLifeDays: number;
  defaultVendor: string;
  description: string;
  salesChannels: { erpFmcg: boolean; posFnb: boolean; posRetail: boolean };
  errors: string[];
  existsInCatalog: boolean;
}

function parseBoolCell(raw: unknown, fallback = false): boolean {
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback;
  const s = String(raw).trim().toLowerCase();
  if (['1', 'true', 'yes', 'y', 'co', 'có', 'x', 'on', 'bat', 'bật'].includes(s)) return true;
  if (['0', 'false', 'no', 'n', 'khong', 'không', 'off', 'tat', 'tắt'].includes(s)) return false;
  return fallback;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export const PRODUCT_TYPE_META: Record<
  ErpProductType,
  { label: string; shortLabel: string; tone: string }
> = {
  storable_lot: {
    label: 'Hàng theo Lô / HSD',
    shortLabel: 'Hàng Lô/HSD',
    tone: 'text-sky-700 dark:text-sky-400',
  },
  consumable: {
    label: 'Sản phẩm tiêu dùng / Bao bì',
    shortLabel: 'Tiêu dùng',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  service: {
    label: 'Dịch vụ / Phi vật lý',
    shortLabel: 'Dịch vụ',
    tone: 'text-indigo-700 dark:text-indigo-400',
  },
};

export const PRODUCT_CATEGORY_LABELS: Record<ErpProductMaster['category'], string> = {
  fmcg_dry: 'Hàng khô & Cà phê FMCG',
  fmcg_beverage: 'Đồ uống đóng lon / chai',
  fnb_fresh: 'Nguyên liệu F&B tươi / lạnh',
  packaging: 'Bao bì & Vật tư tiêu hao',
  retail_goods: 'Hàng bán lẻ tiêu dùng',
  service_fee: 'Dịch vụ & Setup / Vận chuyển',
};

function calcDaysLeft(expiryDate?: string): number {
  if (!expiryDate) return 999;
  const target = new Date(`${expiryDate}T00:00:00`);
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - todayMid.getTime()) / 86400_000);
}

export const ErpProductCatalogTab: React.FC<ErpProductCatalogTabProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  onOpenDetail,
  isManager = false,
}) => {
  const rbac = useMemo(() => resolveEffectiveErpRbac(state, isManager), [state, isManager]);
  const canCreateProduct = canRbacAction(rbac, 'products', 'create');
  const canEditProduct = canRbacAction(rbac, 'products', 'edit');
  const canDeleteProduct = canRbacAction(rbac, 'products', 'delete');
  const canExport = rbac.canExportExcel;
  const canViewCost = rbac.canViewCostAndMargin;

  const [typeFilter, setTypeFilter] = useState<'all' | ErpProductType>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<'all' | 'erpFmcg' | 'posFnb' | 'posRetail' | 'all3'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedSku, setExpandedSku] = useState<string | null>(null);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    standardCostVnd: number;
    baseListPriceVnd: number;
    minStockQty: number;
    defaultVendor: string;
    salesChannels: { erpFmcg: boolean; posFnb: boolean; posRetail: boolean };
  }>({
    standardCostVnd: 0,
    baseListPriceVnd: 0,
    minStockQty: 0,
    defaultVendor: '',
    salesChannels: { erpFmcg: true, posFnb: false, posRetail: true },
  });

  // Bulk Import Excel/CSV state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    rows: ParsedImportProductRow[];
  } | null>(null);
  const [importUpdateExisting, setImportUpdateExisting] = useState(true);

  // Create Product Form state
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [productType, setProductType] = useState<ErpProductType>('storable_lot');
  const [category, setCategory] = useState<ErpProductMaster['category']>('fmcg_dry');
  const [unit, setUnit] = useState('thùng');
  const [standardCostVnd, setStandardCostVnd] = useState(120000);
  const [baseListPriceVnd, setBaseListPriceVnd] = useState(195000);
  const [defaultVatPct, setDefaultVatPct] = useState<0 | 5 | 8 | 10>(8);
  const [minStockQty, setMinStockQty] = useState(25);
  const [shelfLifeDays, setShelfLifeDays] = useState(180);
  const [defaultVendor, setDefaultVendor] = useState('');
  const [description, setDescription] = useState('');
  const [salesChannels, setSalesChannels] = useState<{
    erpFmcg: boolean;
    posFnb: boolean;
    posRetail: boolean;
  }>({ erpFmcg: true, posFnb: true, posRetail: true });
  // Optional initial stock lot
  const [addInitialLot, setAddInitialLot] = useState(true);
  const [warehouseId, setWarehouseId] = useState(state.warehouses?.[0]?.id || 'wh_dc_hcm');
  const [initialQty, setInitialQty] = useState(50);
  const [initialLotNumber, setInitialLotNumber] = useState('');
  const [initialMfgDate, setInitialMfgDate] = useState(new Date().toISOString().slice(0, 10));
  const [initialExpiryDate, setInitialExpiryDate] = useState(
    new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10)
  );

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const catalog = state.productCatalog || [];
  const stockLots = state.stockLots || [];
  const warehouses = state.warehouses || [];
  const today = new Date().toISOString().slice(0, 10);

  // Per-SKU live lot summary
  const lotsBySku = useMemo(() => {
    const map = new Map<
      string,
      {
        validQty: number;
        expiredQty: number;
        nearExpiryCount: number;
        lotCount: number;
        totalValueVnd: number;
        lots: typeof stockLots;
      }
    >();
    for (const lot of stockLots) {
      const k = lot.sku.toUpperCase();
      const cur = map.get(k) || {
        validQty: 0,
        expiredQty: 0,
        nearExpiryCount: 0,
        lotCount: 0,
        totalValueVnd: 0,
        lots: [],
      };
      cur.lots.push(lot);
      if (lot.qtyOnHand > 0) {
        cur.lotCount += 1;
        const dLeft = calcDaysLeft(lot.expiryDate);
        if (lot.expiryDate && dLeft <= 0) {
          cur.expiredQty += lot.qtyOnHand;
        } else {
          cur.validQty += lot.qtyOnHand;
          cur.totalValueVnd += Math.round(lot.qtyOnHand * lot.unitCostVnd);
          if (lot.expiryDate && dLeft <= 30) cur.nearExpiryCount += 1;
        }
      }
      map.set(k, cur);
    }
    return map;
  }, [stockLots]);

  const groupCounts = useMemo(() => {
    const countsMap = new Map<string, number>();
    let otherCount = 0;
    for (const p of catalog) {
      if (p.catalogGroupKey) {
        countsMap.set(p.catalogGroupKey, (countsMap.get(p.catalogGroupKey) || 0) + 1);
      } else {
        otherCount += 1;
      }
    }
    return { countsMap, otherCount };
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((p) => {
      if (typeFilter !== 'all' && p.productType !== typeFilter) return false;
      if (groupFilter === 'other') {
        if (p.catalogGroupKey) return false;
      } else if (groupFilter !== 'all') {
        if (p.catalogGroupKey !== groupFilter) return false;
      }
      if (channelFilter !== 'all') {
        const sc = normalizeProductSalesChannels(p);
        if (channelFilter === 'all3' && !(sc.erpFmcg && sc.posFnb && sc.posRetail)) return false;
        if (channelFilter === 'erpFmcg' && !sc.erpFmcg) return false;
        if (channelFilter === 'posFnb' && !sc.posFnb) return false;
        if (channelFilter === 'posRetail' && !sc.posRetail) return false;
      }
      if (
        q &&
        !p.sku.toLowerCase().includes(q) &&
        !p.name.toLowerCase().includes(q) &&
        !(p.nameEn || '').toLowerCase().includes(q) &&
        !(p.barcode || '').toLowerCase().includes(q) &&
        !(p.catalogGroup || '').toLowerCase().includes(q) &&
        !(p.subCategory || '').toLowerCase().includes(q) &&
        !(p.originRegion || '').toLowerCase().includes(q) &&
        !(p.defaultVendor || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catalog, typeFilter, groupFilter, channelFilter, search]);

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(filteredCatalog.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);
  const visibleCatalog = useMemo(() => {
    if (pageSize <= 0) return filteredCatalog;
    const start = (safePage - 1) * pageSize;
    return filteredCatalog.slice(start, start + pageSize);
  }, [filteredCatalog, safePage, pageSize]);

  const counts = useMemo(() => {
    let storable = 0;
    let consumable = 0;
    let service = 0;
    let lowStock = 0;
    for (const p of catalog) {
      if (p.productType === 'storable_lot') storable += 1;
      else if (p.productType === 'consumable') consumable += 1;
      else service += 1;
      if (p.productType !== 'service' && p.minStockQty > 0) {
        const valid = lotsBySku.get(p.sku.toUpperCase())?.validQty || 0;
        if (valid < p.minStockQty) lowStock += 1;
      }
    }
    return { storable, consumable, service, lowStock };
  }, [catalog, lotsBySku]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateProduct) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền thêm sản phẩm mới.' });
      return;
    }
    if (!sku.trim() || !name.trim()) {
      setNotice({ type: 'err', text: 'Vui lòng nhập Mã SKU và Tên sản phẩm / dịch vụ.' });
      return;
    }
    if (!salesChannels.erpFmcg && !salesChannels.posFnb && !salesChannels.posRetail) {
      setNotice({ type: 'err', text: 'Vui lòng bật ít nhất 1 kênh bán hàng (ERP FMCG / POS F&B / POS Bán lẻ).' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/catalog/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: sku.trim().toUpperCase(),
          barcode: barcode.trim(),
          name: name.trim(),
          productType,
          category,
          unit: unit.trim() || (productType === 'service' ? 'gói' : 'cái'),
          standardCostVnd,
          baseListPriceVnd,
          defaultVatPct,
          minStockQty: productType === 'service' ? 0 : minStockQty,
          shelfLifeDays: productType === 'storable_lot' ? shelfLifeDays : 0,
          trackLots: productType === 'storable_lot',
          defaultVendor: defaultVendor.trim(),
          description: description.trim(),
          salesChannels,
          initialQty: productType !== 'service' && addInitialLot ? initialQty : 0,
          warehouseId,
          initialLotNumber: initialLotNumber.trim(),
          initialMfgDate,
          initialExpiryDate,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không tạo được sản phẩm mới.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã thêm sản phẩm ${sku.trim().toUpperCase()} (${PRODUCT_TYPE_META[productType].shortLabel}) vào danh mục ERP.`,
      });
      setSku('');
      setBarcode('');
      setName('');
      setDescription('');
      setInitialLotNumber('');
      setShowCreate(false);
    } catch {
      setNotice({ type: 'err', text: 'Không thể kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (prod: ErpProductMaster) => {
    if (!canEditProduct) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền chỉnh sửa sản phẩm.' });
      return;
    }
    if (!editDraft.salesChannels.erpFmcg && !editDraft.salesChannels.posFnb && !editDraft.salesChannels.posRetail) {
      setNotice({ type: 'err', text: 'Sản phẩm cần liên kết tối thiểu 1 kênh bán hàng.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/catalog/products/${prod.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editDraft),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không cập nhật được thông tin sản phẩm.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setEditingProdId(null);
      setNotice({ type: 'ok', text: `Đã cập nhật giá, định mức & kênh bán cho ${prod.sku}.` });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (prod: ErpProductMaster) => {
    if (!canDeleteProduct) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền xóa sản phẩm.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/catalog/products/${prod.id}`, {
        method: 'DELETE',
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        archived?: boolean;
        deleted?: boolean;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không xóa được sản phẩm.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setConfirmDeleteId(null);
      setNotice({
        type: 'ok',
        text: data?.archived
          ? `Đã chuyển ${prod.sku} sang Ngừng kinh doanh (vì đang có tồn kho hoặc phát sinh đơn hàng).`
          : `Đã xóa sản phẩm ${prod.sku} khỏi danh mục.`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP khi xóa sản phẩm.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSyncRoarCoffee = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/catalog/sync-roar-coffee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRefresh: true }),
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        totalRoarSkus?: number;
        addedCount?: number;
        updatedCount?: number;
        lotsAddedCount?: number;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không thể đồng bộ danh mục ROAR Coffee.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã đồng bộ Danh mục ROAR Coffee Vietnam (${data?.totalRoarSkus || 279} SKU): thêm ${data?.addedCount || 0} SKU, cập nhật ${data?.updatedCount || 0} SKU, khởi tạo ${data?.lotsAddedCount || 0} lô tồn kho.`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP khi đồng bộ danh mục ROAR Coffee.' });
    } finally {
      setBusy(false);
    }
  };

  const buildStandardExportRows = () =>
    filteredCatalog.map((p) => {
      const sc = normalizeProductSalesChannels(p);
      const lotInfo = lotsBySku.get(p.sku.toUpperCase());
      const marginPct =
        p.baseListPriceVnd > 0
          ? Math.round(((p.baseListPriceVnd - p.standardCostVnd) / p.baseListPriceVnd) * 1000) / 10
          : 0;
      return {
        SKU: p.sku,
        TenSanPham: p.name,
        MaVach: p.barcode,
        LoaiSanPham: p.productType,
        NhomHang: p.category,
        DonViTinh: p.unit,
        GiaVon: canViewCost ? p.standardCostVnd : 0,
        GiaBanNiemYet: p.baseListPriceVnd,
        VAT: p.defaultVatPct,
        TonToiThieu: p.minStockQty,
        HanSuDungNgay: p.shelfLifeDays,
        NCCMacDinh: p.defaultVendor,
        Kenh_ERP_FMCG: sc.erpFmcg ? 'CO' : 'KHONG',
        Kenh_POS_FnB: sc.posFnb ? 'CO' : 'KHONG',
        Kenh_POS_BanLe: sc.posRetail ? 'CO' : 'KHONG',
        TonKhaDung: p.productType === 'service' ? 0 : lotInfo?.validQty || 0,
        BienLoiNhuanPct: canViewCost ? marginPct : '',
        MoTa: p.description || '',
      };
    });

  const downloadImportTemplateExcel = () => {
    const sampleRows = [
      {
        SKU: 'NEXO-CF-ARABICA-500G',
        TenSanPham: 'Cà phê Hạt Arabica Cầu Đất 500g',
        MaVach: '8938501209011',
        LoaiSanPham: 'storable_lot',
        NhomHang: 'fmcg_dry',
        DonViTinh: 'gói',
        GiaVon: 145000,
        GiaBanNiemYet: 245000,
        VAT: 8,
        TonToiThieu: 30,
        HanSuDungNgay: 365,
        NCCMacDinh: 'Nông sản Cầu Đất Đà Lạt',
        Kenh_ERP_FMCG: 'CO',
        Kenh_POS_FnB: 'CO',
        Kenh_POS_BanLe: 'CO',
        MoTa: 'Bán đồng thời cả 3 kênh ERP FMCG, POS F&B và POS Chuỗi bán lẻ',
      },
      {
        SKU: 'NEXO-LY-GIAY-500ML',
        TenSanPham: 'Ly giấy 2 lớp 500ml (Lốc 50 cái)',
        MaVach: '8938501209028',
        LoaiSanPham: 'consumable',
        NhomHang: 'packaging',
        DonViTinh: 'lốc',
        GiaVon: 38000,
        GiaBanNiemYet: 58000,
        VAT: 8,
        TonToiThieu: 50,
        HanSuDungNgay: 0,
        NCCMacDinh: 'Bao bì Nhựa Sài Gòn',
        Kenh_ERP_FMCG: 'CO',
        Kenh_POS_FnB: 'KHONG',
        Kenh_POS_BanLe: 'CO',
        MoTa: 'Vật tư tiêu hao đóng gói',
      },
    ];
    const guideRows = [
      { Cot: 'SKU', BatBuoc: 'Bắt buộc', QuyTac: 'Mã duy nhất không khoảng trắng (VD: NEXO-CF-01)' },
      { Cot: 'TenSanPham', BatBuoc: 'Bắt buộc', QuyTac: 'Tên đầy đủ của sản phẩm / dịch vụ' },
      { Cot: 'LoaiSanPham', BatBuoc: 'Tùy chọn', QuyTac: 'storable_lot | consumable | service (mặc định storable_lot)' },
      { Cot: 'NhomHang', BatBuoc: 'Tùy chọn', QuyTac: 'fmcg_dry | fmcg_beverage | fnb_fresh | packaging | retail_goods | service_fee' },
      { Cot: 'DonViTinh', BatBuoc: 'Bắt buộc', QuyTac: 'thùng, gói, hộp, chai, lon, kg, cái...' },
      { Cot: 'GiaVon / GiaBanNiemYet', BatBuoc: 'Bắt buộc', QuyTac: 'Số nguyên >= 0 (VNĐ)' },
      { Cot: 'VAT', BatBuoc: 'Tùy chọn', QuyTac: 'Chỉ nhận 0, 5, 8 hoặc 10 (mặc định 8)' },
      { Cot: 'Kenh_ERP_FMCG / Kenh_POS_FnB / Kenh_POS_BanLe', BatBuoc: 'Bắt buộc >=1 kênh', QuyTac: 'Nhập CO (hoặc 1/YES) để bật, KHONG (hoặc 0/NO) để tắt' },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sampleRows), 'Mau_Nhap_SanPham');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(guideRows), 'HuongDan_Cot');
    XLSX.writeFile(wb, `ERP_NEXO_FileMau_NhapSanPham.xlsx`);
    setNotice({ type: 'ok', text: 'Đã tải xuống File mẫu Excel chuẩn (gồm sheet Mẫu nhập & Hướng dẫn định dạng cột).' });
  };

  const exportCatalogExcel = () => {
    if (!canExport) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền xuất file Excel/CSV.' });
      return;
    }
    const ws = XLSX.utils.json_to_sheet(buildStandardExportRows());
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DanhMuc_SanPham');
    XLSX.writeFile(wb, `ERP_NEXO_DanhMuc_SanPham_${today}.xlsx`);
  };

  const exportCatalogCsv = () => {
    if (!canExport) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền xuất file Excel/CSV.' });
      return;
    }
    const ws = XLSX.utils.json_to_sheet(buildStandardExportRows());
    const csv = '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ERP_NEXO_DanhMuc_SanPham_${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!canCreateProduct) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền nhập hàng loạt sản phẩm.' });
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      const wb = await XLSX.readAsync(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      if (rawJson.length === 0) {
        setNotice({ type: 'err', text: 'File tải lên không có dòng dữ liệu nào.' });
        return;
      }
      const existingSkus = new Set(catalog.map((p) => p.sku.toUpperCase()));
      const seenInFile = new Set<string>();
      const validTypes: ErpProductType[] = ['storable_lot', 'consumable', 'service'];
      const validCats: ErpProductMaster['category'][] = [
        'fmcg_dry',
        'fmcg_beverage',
        'fnb_fresh',
        'packaging',
        'retail_goods',
        'service_fee',
      ];
      const validVats = [0, 5, 8, 10];

      const pick = (row: Record<string, unknown>, keys: string[]): unknown => {
        for (const k of keys) {
          if (row[k] !== undefined && String(row[k]).trim() !== '') return row[k];
        }
        return '';
      };

      const parsed: ParsedImportProductRow[] = rawJson.slice(0, 500).map((r, idx) => {
        const rowNumber = idx + 2;
        const skuVal = String(pick(r, ['SKU', 'sku', 'Mã SKU', 'MaSKU'])).trim().toUpperCase().replace(/\s+/g, '-');
        const nameVal = String(pick(r, ['TenSanPham', 'name', 'Tên sản phẩm / Dịch vụ', 'Tên sản phẩm'])).trim();
        const barcodeVal = String(pick(r, ['MaVach', 'barcode', 'Mã vạch GS1-13', 'Mã vạch'])).trim();
        const rawType = String(pick(r, ['LoaiSanPham', 'productType', 'Phân loại'])).trim().toLowerCase();
        const productTypeVal: ErpProductType = validTypes.includes(rawType as ErpProductType)
          ? (rawType as ErpProductType)
          : rawType.includes('dich') || rawType.includes('service')
            ? 'service'
            : rawType.includes('tieu') || rawType.includes('consumable')
              ? 'consumable'
              : 'storable_lot';
        const rawCat = String(pick(r, ['NhomHang', 'category'])).trim() as ErpProductMaster['category'];
        const categoryVal: ErpProductMaster['category'] = validCats.includes(rawCat)
          ? rawCat
          : productTypeVal === 'service'
            ? 'service_fee'
            : 'fmcg_dry';
        const unitVal = String(pick(r, ['DonViTinh', 'unit', 'ĐVT'])).trim();
        const costNum = Number(String(pick(r, ['GiaVon', 'standardCostVnd', 'Giá vốn chuẩn (VNĐ)']) || '0').replace(/,/g, ''));
        const priceNum = Number(String(pick(r, ['GiaBanNiemYet', 'baseListPriceVnd', 'Giá niêm yết (VNĐ)']) || '0').replace(/,/g, ''));
        const vatRaw = pick(r, ['VAT', 'defaultVatPct', 'Thuế VAT (%)']);
        const vatNum = vatRaw === '' ? 8 : Number(vatRaw);
        const minStockNum = Number(pick(r, ['TonToiThieu', 'minStockQty', 'Định mức tồn tối thiểu']) || 10);
        const shelfNum = Number(pick(r, ['HanSuDungNgay', 'shelfLifeDays']) || 365);
        const vendorVal = String(pick(r, ['NCCMacDinh', 'defaultVendor', 'NCC mặc định'])).trim();
        const descVal = String(pick(r, ['MoTa', 'description'])).trim();

        const hasChannelCols =
          r['Kenh_ERP_FMCG'] !== undefined ||
          r['Kenh_POS_FnB'] !== undefined ||
          r['Kenh_POS_BanLe'] !== undefined;
        const sc = hasChannelCols
          ? {
              erpFmcg: parseBoolCell(r['Kenh_ERP_FMCG'], false),
              posFnb: parseBoolCell(r['Kenh_POS_FnB'], false),
              posRetail: parseBoolCell(r['Kenh_POS_BanLe'], false),
            }
          : { erpFmcg: true, posFnb: false, posRetail: true };

        const errs: string[] = [];
        if (!skuVal) errs.push('Thiếu mã SKU');
        else if (seenInFile.has(skuVal)) errs.push(`Trùng mã SKU "${skuVal}" ngay trong file`);
        else seenInFile.add(skuVal);
        if (!nameVal) errs.push('Thiếu tên sản phẩm');
        if (!unitVal) errs.push('Thiếu đơn vị tính');
        if (!Number.isFinite(costNum) || costNum < 0) errs.push('Giá vốn phải là số >= 0');
        if (!Number.isFinite(priceNum) || priceNum < 0) errs.push('Giá bán phải là số >= 0');
        if (!Number.isFinite(vatNum) || !validVats.includes(vatNum)) errs.push('VAT chỉ nhận 0, 5, 8 hoặc 10');
        if (!sc.erpFmcg && !sc.posFnb && !sc.posRetail) errs.push('Chưa bật kênh bán nào (ERP / POS F&B / POS Bán lẻ)');

        return {
          rowNumber,
          sku: skuVal,
          name: nameVal,
          barcode: barcodeVal,
          productType: productTypeVal,
          category: categoryVal,
          unit: unitVal,
          standardCostVnd: Number.isFinite(costNum) ? Math.round(costNum) : 0,
          baseListPriceVnd: Number.isFinite(priceNum) ? Math.round(priceNum) : 0,
          defaultVatPct: Number.isFinite(vatNum) ? vatNum : 8,
          minStockQty: Number.isFinite(minStockNum) ? Math.max(0, Math.round(minStockNum)) : 10,
          shelfLifeDays: Number.isFinite(shelfNum) ? Math.max(0, Math.round(shelfNum)) : 365,
          defaultVendor: vendorVal,
          description: descVal,
          salesChannels: sc,
          errors: errs,
          existsInCatalog: skuVal ? existingSkus.has(skuVal) : false,
        };
      });

      setImportPreview({ fileName: file.name, rows: parsed });
      setNotice(null);
    } catch {
      setNotice({ type: 'err', text: 'Không đọc được file Excel/CSV. Vui lòng dùng đúng File mẫu chuẩn.' });
    }
  };

  const handleConfirmBulkImport = async () => {
    if (!importPreview) return;
    const validRows = importPreview.rows.filter((r) => r.errors.length === 0);
    if (validRows.length === 0) {
      setNotice({ type: 'err', text: 'Không có dòng hợp lệ nào để nhập. Vui lòng sửa các dòng báo lỗi trong file.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/catalog/products/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updateExisting: importUpdateExisting,
          rows: validRows,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        createdCount?: number;
        updatedCount?: number;
        skippedCount?: number;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không thể nhập hàng loạt sản phẩm.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setImportPreview(null);
      setNotice({
        type: 'ok',
        text: `Nhập hàng loạt thành công: thêm mới ${data?.createdCount || 0} SKU, cập nhật ${data?.updatedCount || 0} SKU${data?.skippedCount ? `, bỏ qua ${data.skippedCount} dòng` : ''}.`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP khi nhập hàng loạt.' });
    } finally {
      setBusy(false);
    }
  };

  // Interlink helper: find linked SOs and POs for a SKU
  const getLinkedDocsForSku = (targetSku: string) => {
    const key = targetSku.toUpperCase();
    const sos = (state.salesOrders || []).filter((so) =>
      so.lines.some((l) => l.sku.toUpperCase() === key)
    );
    const pos = (state.rfqs || []).filter(
      (r) =>
        (r.sku || '').toUpperCase() === key ||
        (r.lines || []).some((l) => l.sku.toUpperCase() === key)
    );
    return { sos: sos.slice(0, 5), pos: pos.slice(0, 5) };
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-3 text-[11px] underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Hàng quản lý Lô / HSD</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-sky-700 dark:text-sky-400">
            {counts.storable} SKU
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Sản phẩm tiêu dùng / Bao bì</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {counts.consumable} SKU
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Dịch vụ (Không tạo phiếu kho)</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
            {counts.service} gói
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">SKU dưới định mức tối thiểu</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">
            {counts.lowStock} SKU
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {canCreateProduct && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              {showCreate ? 'Thu gọn biểu mẫu' : 'Thêm Sản phẩm mới'}
            </button>
          )}

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: `Tất cả (${catalog.length})` },
                { id: 'storable_lot', label: `Lô/HSD (${counts.storable})` },
                { id: 'consumable', label: `Tiêu dùng (${counts.consumable})` },
                { id: 'service', label: `Dịch vụ (${counts.service})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setTypeFilter(f.id);
                  setPage(1);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  typeFilter === f.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            value={channelFilter}
            onChange={(e) => {
              setChannelFilter(e.target.value as typeof channelFilter);
              setPage(1);
            }}
            aria-label="Lọc theo kênh bán đồng bộ"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả kênh bán</option>
            <option value="erpFmcg">Kênh ERP FMCG</option>
            <option value="posFnb">Kênh POS F&amp;B</option>
            <option value="posRetail">Kênh POS Chuỗi bán lẻ</option>
            <option value="all3">Liên kết đủ cả 3 kênh</option>
          </select>

          <select
            value={groupFilter}
            onChange={(e) => {
              setGroupFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo danh mục ROAR Coffee"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả danh mục ({catalog.length} SKU)</option>
            {ROAR_COFFEE_CATEGORIES.map((cat) => {
              const cnt = groupCounts.countsMap.get(cat.key) || 0;
              return (
                <option key={cat.key} value={cat.key}>
                  ROAR · {cat.labelVi} ({cnt})
                </option>
              );
            })}
            {groupCounts.otherCount > 0 && (
              <option value="other">Sản phẩm &amp; Dịch vụ khác ({groupCounts.otherCount})</option>
            )}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm SKU, GS1-13, tên SP..."
              className="h-9 w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={downloadImportTemplateExcel}
            title="Tải file Excel mẫu chuẩn để nhập sản phẩm hàng loạt"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            File mẫu
          </button>

          {canCreateProduct && (
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              title="Nhập sản phẩm hàng loạt từ file Excel hoặc CSV theo form chuẩn"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <Upload className="h-3.5 w-3.5" />
              Nhập Excel/CSV
            </button>
          )}

          {canExport && (
            <>
              <button
                type="button"
                onClick={exportCatalogExcel}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất Excel
              </button>
              <button
                type="button"
                onClick={exportCatalogCsv}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                CSV
              </button>
            </>
          )}

          {canEditProduct && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSyncRoarCoffee}
              title="Cập nhật & đồng bộ toàn bộ 96 sản phẩm / 279 SKU chuẩn GS1-13 của ROAR Coffee Vietnam"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-900/50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              Đồng bộ ROAR
            </button>
          )}
        </div>
      </div>

      {/* Bulk Import Validation Preview Panel */}
      {importPreview && (() => {
        const validCount = importPreview.rows.filter((r) => r.errors.length === 0).length;
        const invalidRows = importPreview.rows.filter((r) => r.errors.length > 0);
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Kiểm tra dữ liệu Nhập hàng loạt — {importPreview.fileName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tổng <strong className="font-mono-num">{importPreview.rows.length}</strong> dòng ·{' '}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {validCount} dòng hợp lệ
                  </span>{' '}
                  ·{' '}
                  <span className={invalidRows.length > 0 ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>
                    {invalidRows.length} dòng báo lỗi định dạng
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {invalidRows.length > 0 && (
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/40">
                <div className="font-semibold text-rose-800 dark:text-rose-300 mb-1.5">
                  Chi tiết dòng bị lỗi (sẽ tự động bỏ qua khi nhập):
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {invalidRows.map((r) => (
                    <div key={`${r.rowNumber}_${r.sku}`} className="text-[11px] text-rose-700 dark:text-rose-300">
                      <span className="font-mono-num font-semibold">Dòng {r.rowNumber}</span> ({r.sku || 'Trống SKU'}):{' '}
                      {r.errors.join(' · ')}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="max-h-60 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                    <th className="px-2.5 py-1.5 font-medium">Dòng</th>
                    <th className="px-2.5 py-1.5 font-medium">SKU</th>
                    <th className="px-2.5 py-1.5 font-medium">Tên sản phẩm</th>
                    <th className="px-2.5 py-1.5 font-medium">ĐVT</th>
                    <th className="px-2.5 py-1.5 text-right font-medium">Giá bán</th>
                    <th className="px-2.5 py-1.5 font-medium">Kênh bán</th>
                    <th className="px-2.5 py-1.5 font-medium">Kiểm tra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {importPreview.rows.slice(0, 50).map((r) => (
                    <tr key={`${r.rowNumber}_${r.sku}`} className={r.errors.length > 0 ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''}>
                      <td className="px-2.5 py-1.5 font-mono-num text-slate-500">{r.rowNumber}</td>
                      <td className="px-2.5 py-1.5 font-mono-num font-semibold">{r.sku || '—'}</td>
                      <td className="px-2.5 py-1.5">{r.name || '—'}</td>
                      <td className="px-2.5 py-1.5">{r.unit || '—'}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono-num">{fmtVnd(r.baseListPriceVnd)}</td>
                      <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300">
                        {[
                          r.salesChannels.erpFmcg ? 'ERP' : '',
                          r.salesChannels.posFnb ? 'POS F&B' : '',
                          r.salesChannels.posRetail ? 'POS Retail' : '',
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Không có'}
                      </td>
                      <td className="px-2.5 py-1.5">
                        {r.errors.length > 0 ? (
                          <span className="font-medium text-rose-600 dark:text-rose-400">{r.errors.join('; ')}</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            {r.existsInCatalog ? 'Hợp lệ (Cập nhật)' : 'Hợp lệ (Mới)'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={importUpdateExisting}
                  onChange={(e) => setImportUpdateExisting(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Cập nhật đè thông tin nếu mã SKU đã tồn tại</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={busy || validCount === 0}
                  onClick={handleConfirmBulkImport}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Xác nhận nhập {validCount} dòng hợp lệ
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add New Product Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateProduct}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Khai báo Sản phẩm / Vật tư Tiêu dùng / Dịch vụ mới
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Đồng bộ tự động sang Đơn Bán hàng (SO), Đơn Mua hàng (PO), Bảng giá Kênh và Quản lý Lô WMS.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Product Type Selector */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(['storable_lot', 'consumable', 'service'] as ErpProductType[]).map((t) => {
              const active = productType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setProductType(t);
                    if (t === 'service') {
                      setCategory('service_fee');
                      setUnit('gói');
                      setAddInitialLot(false);
                    } else if (t === 'consumable') {
                      setCategory('packaging');
                      setUnit('lốc');
                    } else {
                      setCategory('fmcg_dry');
                      setUnit('thùng');
                    }
                  }}
                  className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-200'
                  }`}
                >
                  <div className="text-xs font-semibold">{PRODUCT_TYPE_META[t].label}</div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    {t === 'storable_lot'
                      ? 'Theo dõi tồn kho chặt theo Số Lô, NSX/HSD & xuất FEFO'
                      : t === 'consumable'
                        ? 'Vật tư tiêu hao, bao bì, ly nắp — theo dõi tồn định mức'
                        : 'Phí giao hàng, setup, đào tạo — bỏ qua xuất kho vật lý'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Mã SKU *</span>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="VD: FMCG-TRA-CHANH-24"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono-num uppercase dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Mã vạch (Barcode EAN-13)</span>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Để trống sẽ tự sinh mã 893..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono-num dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium text-slate-700 dark:text-slate-300">Tên sản phẩm / Dịch vụ *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Thùng Trà Chanh Sả 24 lon hoặc Gói Bảo trì Máy pha"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Nhóm hàng</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ErpProductMaster['category'])}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {(Object.keys(PRODUCT_CATEGORY_LABELS) as ErpProductMaster['category'][]).map((k) => (
                  <option key={k} value={k}>
                    {PRODUCT_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Đơn vị tính</span>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Giá vốn chuẩn (VNĐ)</span>
              <input
                type="number"
                min={0}
                step={500}
                value={standardCostVnd}
                onChange={(e) => setStandardCostVnd(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono-num tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Giá niêm yết bán lẻ (VNĐ)</span>
              <input
                type="number"
                min={0}
                step={500}
                value={baseListPriceVnd}
                onChange={(e) => setBaseListPriceVnd(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono-num tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Thuế VAT mặc định</span>
              <select
                value={defaultVatPct}
                onChange={(e) => setDefaultVatPct(Number(e.target.value) as 0 | 5 | 8 | 10)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value={0}>0% (Không chịu thuế)</option>
                <option value={5}>5%</option>
                <option value={8}>8% (Giảm thuế GTGT)</option>
                <option value={10}>10%</option>
              </select>
            </label>
            {productType !== 'service' && (
              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Định mức tồn tối thiểu</span>
                <input
                  type="number"
                  min={0}
                  value={minStockQty}
                  onChange={(e) => setMinStockQty(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono-num tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
            )}
            {productType === 'storable_lot' && (
              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Hạn sử dụng chuẩn (Ngày)</span>
                <input
                  type="number"
                  min={0}
                  value={shelfLifeDays}
                  onChange={(e) => setShelfLifeDays(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono-num tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
            )}
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Nhà cung cấp mặc định</span>
              <input
                type="text"
                value={defaultVendor}
                onChange={(e) => setDefaultVendor(e.target.value)}
                placeholder="VD: Công ty CP Đồ uống Nam Việt"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </label>
          </div>

          {/* Multi-Channel Realtime Sync Selector */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-slate-500" />
                Kênh bán đồng bộ tự động (ERP FMCG / POS F&amp;B / POS Chuỗi bán lẻ)
              </div>
              <button
                type="button"
                onClick={() => setSalesChannels({ erpFmcg: true, posFnb: true, posRetail: true })}
                className="text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
              >
                Bật liên kết cả 3 kênh
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={salesChannels.erpFmcg}
                  onChange={(e) => setSalesChannels((s) => ({ ...s, erpFmcg: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                <span>Bán trên ERP FMCG (Đơn sỉ SO / Đại lý)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={salesChannels.posFnb}
                  onChange={(e) => setSalesChannels((s) => ({ ...s, posFnb: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                <span>Bán trên POS F&amp;B (Quán / Nhà hàng)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={salesChannels.posRetail}
                  onChange={(e) => setSalesChannels((s) => ({ ...s, posRetail: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                <span>Bán trên POS Chuỗi bán lẻ (Quầy thu ngân)</span>
              </label>
            </div>
          </div>

          {productType !== 'service' && (
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800 space-y-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addInitialLot}
                  onChange={(e) => setAddInitialLot(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Khởi tạo ngay Lô tồn đầu tiên vào Kho WMS</span>
              </label>

              {addInitialLot && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-500">Kho nhận lô</span>
                    <select
                      value={warehouseId}
                      onChange={(e) => setWarehouseId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-500">Số Lô (Lot #)</span>
                    <input
                      type="text"
                      value={initialLotNumber}
                      onChange={(e) => setInitialLotNumber(e.target.value)}
                      placeholder="Tự sinh nếu trống"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono-num uppercase dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-500">SL nhập đầu</span>
                    <input
                      type="number"
                      min={1}
                      value={initialQty}
                      onChange={(e) => setInitialQty(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-mono-num tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-500">Ngày sản xuất</span>
                    <input
                      type="date"
                      value={initialMfgDate}
                      onChange={(e) => setInitialMfgDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono-num dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-500">Hạn sử dụng (HSD)</span>
                    <input
                      type="date"
                      value={initialExpiryDate}
                      onChange={(e) => setInitialExpiryDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono-num dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Biên lợi nhuận niêm yết dự kiến:{' '}
              <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                {baseListPriceVnd > 0
                  ? `${(((baseListPriceVnd - standardCostVnd) / baseListPriceVnd) * 100).toFixed(1)}%`
                  : '0%'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Save className="h-3.5 w-3.5" />
                Lưu sản phẩm vào ERP
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Product Master Table with Expandable Lot & Cross-Module Interlink View */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <th className="px-3.5 py-2.5 font-medium">SKU / Mã vạch & Sản phẩm</th>
              <th className="px-3 py-2.5 font-medium">Phân loại</th>
              <th className="px-3 py-2.5 text-right font-medium">Giá vốn chuẩn</th>
              <th className="px-3 py-2.5 text-right font-medium">Giá niêm yết</th>
              <th className="px-3 py-2.5 text-right font-medium">Biên LN</th>
              <th className="px-3 py-2.5 text-right font-medium">Tồn khả dụng / Min</th>
              <th className="px-3 py-2.5 text-right font-medium">Thao tác & Lô</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {visibleCatalog.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  Không tìm thấy sản phẩm nào khớp bộ lọc.
                </td>
              </tr>
            ) : (
              visibleCatalog.map((prod) => {
                const lotInfo = lotsBySku.get(prod.sku.toUpperCase());
                const validQty = lotInfo?.validQty || 0;
                const isLow = prod.productType !== 'service' && prod.minStockQty > 0 && validQty < prod.minStockQty;
                const marginPct =
                  prod.baseListPriceVnd > 0
                    ? ((prod.baseListPriceVnd - prod.standardCostVnd) / prod.baseListPriceVnd) * 100
                    : 0;
                const expanded = expandedSku === prod.sku;
                const editing = editingProdId === prod.id;
                const linkedDocs = expanded ? getLinkedDocsForSku(prod.sku) : null;

                return (
                  <React.Fragment key={prod.id}>
                    <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-3.5 py-3">
                        <div className="flex items-start gap-2.5">
                          {prod.imageUrl && (
                            <img
                              src={prod.imageUrl}
                              alt={prod.name}
                              loading="lazy"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = 'none';
                              }}
                              className="h-9 w-9 shrink-0 rounded-md border border-slate-200 bg-slate-50 object-cover dark:border-slate-700 dark:bg-slate-800"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">{prod.name}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                                {prod.sku}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-mono-num">
                                <Barcode className="h-3 w-3 opacity-60" />
                                {prod.barcode}
                              </span>
                              <span>·</span>
                              <span>ĐVT: {prod.unit}</span>
                              <span>·</span>
                              <span>VAT {prod.defaultVatPct}%</span>
                              {prod.originRegion && (
                                <>
                                  <span>·</span>
                                  <span>{prod.originRegion}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className={`font-semibold ${PRODUCT_TYPE_META[prod.productType].tone}`}>
                          {prod.catalogGroup || PRODUCT_TYPE_META[prod.productType].shortLabel}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {prod.subCategory
                            ? `${prod.subCategory} · ${PRODUCT_TYPE_META[prod.productType].shortLabel}`
                            : PRODUCT_CATEGORY_LABELS[prod.category]}
                        </div>
                        {editing ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-700 dark:text-slate-300">
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editDraft.salesChannels.erpFmcg}
                                onChange={(e) =>
                                  setEditDraft((d) => ({
                                    ...d,
                                    salesChannels: { ...d.salesChannels, erpFmcg: e.target.checked },
                                  }))
                                }
                              />
                              <span>ERP</span>
                            </label>
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editDraft.salesChannels.posFnb}
                                onChange={(e) =>
                                  setEditDraft((d) => ({
                                    ...d,
                                    salesChannels: { ...d.salesChannels, posFnb: e.target.checked },
                                  }))
                                }
                              />
                              <span>POS F&amp;B</span>
                            </label>
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editDraft.salesChannels.posRetail}
                                onChange={(e) =>
                                  setEditDraft((d) => ({
                                    ...d,
                                    salesChannels: { ...d.salesChannels, posRetail: e.target.checked },
                                  }))
                                }
                              />
                              <span>POS Bán lẻ</span>
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setEditDraft((d) => ({
                                  ...d,
                                  salesChannels: { erpFmcg: true, posFnb: true, posRetail: true },
                                }))
                              }
                              className="font-semibold text-sky-700 underline cursor-pointer dark:text-sky-400"
                            >
                              Cả 3
                            </button>
                          </div>
                        ) : (
                          (() => {
                            const sc = normalizeProductSalesChannels(prod);
                            const activeLabels = [
                              sc.erpFmcg ? 'ERP FMCG' : '',
                              sc.posFnb ? 'POS F&B' : '',
                              sc.posRetail ? 'POS Bán lẻ' : '',
                            ].filter(Boolean);
                            return (
                              <div className="mt-1 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400">
                                {activeLabels.join(' · ') || 'Chưa gắn kênh'}
                              </div>
                            );
                          })()
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num tabular-nums text-slate-700 dark:text-slate-300">
                        {!canViewCost ? (
                          <span className="text-slate-400">•••</span>
                        ) : editing ? (
                          <input
                            type="number"
                            value={editDraft.standardCostVnd}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, standardCostVnd: Number(e.target.value) }))
                            }
                            className="h-7 w-24 rounded border border-slate-300 bg-white px-2 text-right text-xs font-mono-num dark:border-slate-700 dark:bg-slate-950"
                          />
                        ) : (
                          fmtVnd(prod.standardCostVnd)
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {editing ? (
                          <input
                            type="number"
                            value={editDraft.baseListPriceVnd}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, baseListPriceVnd: Number(e.target.value) }))
                            }
                            className="h-7 w-24 rounded border border-slate-300 bg-white px-2 text-right text-xs font-mono-num dark:border-slate-700 dark:bg-slate-950"
                          />
                        ) : (
                          <div>
                            <div>{fmtVnd(prod.baseListPriceVnd)}</div>
                            {typeof prod.priceUsd === 'number' && prod.priceUsd > 0 && (
                              <div className="text-[10px] font-normal text-slate-400">
                                ~${prod.priceUsd.toFixed(2)} USD
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num font-semibold tabular-nums">
                        <span
                          className={
                            marginPct >= 30
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : marginPct >= 18
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {marginPct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        {prod.productType === 'service' ? (
                          <span className="text-[11px] text-slate-400">Không quản tồn kho</span>
                        ) : (
                          <div>
                            <div
                              className={`font-mono-num font-semibold tabular-nums ${
                                isLow
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {validQty.toLocaleString('vi-VN')} / Min{' '}
                              {editing ? (
                                <input
                                  type="number"
                                  value={editDraft.minStockQty}
                                  onChange={(e) =>
                                    setEditDraft((d) => ({ ...d, minStockQty: Number(e.target.value) }))
                                  }
                                  className="ml-1 h-6 w-14 rounded border border-slate-300 bg-white px-1 text-right text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                              ) : (
                                prod.minStockQty.toLocaleString('vi-VN')
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {lotInfo?.lotCount || 0} lô
                              {isLow && (
                                <span className="ml-1.5 font-medium text-rose-600 dark:text-rose-400">
                                  · Thiếu tồn
                                </span>
                              )}
                              {(lotInfo?.nearExpiryCount || 0) > 0 && (
                                <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                                  · {lotInfo?.nearExpiryCount} cận date
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {editing ? (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSaveEdit(prod)}
                                className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-[11px] font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                              >
                                <Save className="h-3 w-3" />
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingProdId(null)}
                                className="h-7 rounded-md border border-slate-200 px-2 text-[11px] text-slate-500 cursor-pointer dark:border-slate-700"
                              >
                                Hủy
                              </button>
                            </>
                          ) : (
                            <>
                              {canEditProduct && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProdId(prod.id);
                                    setConfirmDeleteId(null);
                                    setEditDraft({
                                      standardCostVnd: prod.standardCostVnd,
                                      baseListPriceVnd: prod.baseListPriceVnd,
                                      minStockQty: prod.minStockQty,
                                      defaultVendor: prod.defaultVendor,
                                      salesChannels: normalizeProductSalesChannels(prod),
                                    });
                                  }}
                                  title="Sửa giá, định mức & kênh bán đồng bộ"
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Sửa
                                </button>
                              )}
                              {canDeleteProduct && (
                                confirmDeleteId === prod.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleDeleteProduct(prod)}
                                      className="h-7 rounded-md bg-rose-600 px-2 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                                    >
                                      Xác nhận xóa
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="h-7 rounded-md border border-slate-200 px-1.5 text-[11px] text-slate-500 cursor-pointer dark:border-slate-700"
                                    >
                                      Hủy
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(prod.id)}
                                    title="Xóa hoặc ngừng kinh doanh sản phẩm"
                                    className="inline-flex h-7 items-center justify-center rounded-md border border-slate-200 px-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )
                              )}
                              <button
                                type="button"
                                onClick={() => setExpandedSku(expanded ? null : prod.sku)}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                <Layers className="h-3 w-3" />
                                {prod.productType === 'service' ? 'Liên kết' : 'Lô'}
                                {expanded ? (
                                  <ChevronUp className="h-3 w-3" />
                                ) : (
                                  <ChevronDown className="h-3 w-3" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>

                    {expanded && (
                      <tr className="bg-slate-50/70 dark:bg-slate-950/50">
                        <td colSpan={7} className="px-4 py-3.5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <div>
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                NCC mặc định:
                              </span>{' '}
                              {prod.defaultVendor || 'Chưa gắn NCC'}
                              {prod.description ? ` · ${prod.description}` : ''}
                            </div>
                            <div className="flex items-center gap-3">
                              {onNavigateModule && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onNavigateModule('sales_fmcg')}
                                    className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                                  >
                                    Bảng giá & Biên LN <ExternalLink className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onNavigateModule('procurement_rfq')}
                                    className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline cursor-pointer dark:text-indigo-400"
                                  >
                                    Đặt mua NCC <ExternalLink className="h-3 w-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Lots table */}
                          {prod.productType !== 'service' && (
                            <div>
                              <div className="mb-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                Chi tiết Lô tồn kho ({(lotInfo?.lots || []).length} lô)
                              </div>
                              {(lotInfo?.lots || []).length === 0 ? (
                                <div className="rounded-lg border border-dashed border-slate-200 px-3 py-2.5 text-[11px] text-slate-400 dark:border-slate-800">
                                  Chưa có lô tồn kho nào cho SKU này. Có thể nhập hàng qua Đơn Mua hàng (PO) hoặc tab Nhập lô WMS.
                                </div>
                              ) : (
                                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                                  <table className="w-full text-left text-[11px]">
                                    <thead>
                                      <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-800">
                                        <th className="px-2.5 py-1.5 font-medium">Số Lô</th>
                                        <th className="px-2.5 py-1.5 font-medium">Kho lưu trữ</th>
                                        <th className="px-2.5 py-1.5 font-medium">NSX / HSD</th>
                                        <th className="px-2.5 py-1.5 text-right font-medium">Tồn kho</th>
                                        <th className="px-2.5 py-1.5 text-right font-medium">Giá vốn lô</th>
                                        <th className="px-2.5 py-1.5 text-right font-medium">Nguồn nhập</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                      {(lotInfo?.lots || []).map((l) => {
                                        const dLeft = calcDaysLeft(l.expiryDate);
                                        return (
                                          <tr key={l.id}>
                                            <td className="px-2.5 py-1.5 font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                                              {l.lotNumber}
                                            </td>
                                            <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300">
                                              {l.warehouseName}
                                            </td>
                                            <td className="px-2.5 py-1.5 font-mono-num">
                                              <span>{l.mfgDate || '—'}</span>
                                              <span className="mx-1 text-slate-300">/</span>
                                              <span
                                                className={
                                                  dLeft <= 0
                                                    ? 'font-semibold text-rose-600 dark:text-rose-400'
                                                    : dLeft <= 30
                                                      ? 'font-semibold text-amber-600 dark:text-amber-400'
                                                      : 'text-slate-700 dark:text-slate-300'
                                                }
                                              >
                                                {l.expiryDate || 'Không HSD'}
                                                {l.expiryDate ? ` (${dLeft <= 0 ? 'Hết hạn' : `còn ${dLeft}d`})` : ''}
                                              </span>
                                            </td>
                                            <td className="px-2.5 py-1.5 text-right font-mono-num font-semibold tabular-nums">
                                              {l.qtyOnHand.toLocaleString('vi-VN')} {l.unit}
                                            </td>
                                            <td className="px-2.5 py-1.5 text-right font-mono-num tabular-nums">
                                              {fmtVnd(l.unitCostVnd)}
                                            </td>
                                            <td className="px-2.5 py-1.5 text-right font-mono-num text-slate-500">
                                              {l.sourceRef || 'Tồn đầu kỳ'}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Cross-Module Interlinks for this SKU */}
                          {linkedDocs && (linkedDocs.sos.length > 0 || linkedDocs.pos.length > 0) && (
                            <div className="flex flex-wrap items-center gap-4 border-t border-slate-200/70 pt-2.5 text-[11px] dark:border-slate-800">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-slate-500">Đơn Bán (SO) liên quan:</span>
                                {linkedDocs.sos.length === 0 ? (
                                  <span className="text-slate-400">Chưa có</span>
                                ) : (
                                  linkedDocs.sos.map((so) => (
                                    <button
                                      key={so.id}
                                      type="button"
                                      onClick={() => onOpenDetail?.({ type: 'so', id: so.id })}
                                      className="font-mono-num font-semibold text-sky-700 underline decoration-sky-300 hover:text-sky-900 cursor-pointer dark:text-sky-400"
                                    >
                                      {so.code}
                                    </button>
                                  ))
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-slate-500">Đơn Mua (PO/RFQ) liên quan:</span>
                                {linkedDocs.pos.length === 0 ? (
                                  <span className="text-slate-400">Chưa có</span>
                                ) : (
                                  linkedDocs.pos.map((po) => (
                                    <button
                                      key={po.id}
                                      type="button"
                                      onClick={() => onOpenDetail?.({ type: 'rfq', id: po.id })}
                                      className="font-mono-num font-semibold text-indigo-700 underline decoration-indigo-300 hover:text-indigo-900 cursor-pointer dark:text-indigo-400"
                                    >
                                      {po.code}
                                    </button>
                                  ))
                                )}
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>

        {filteredCatalog.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
            <div>
              Đang hiển thị{' '}
              <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {pageSize > 0
                  ? `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filteredCatalog.length)}`
                  : `1–${filteredCatalog.length}`}
              </span>{' '}
              trên tổng{' '}
              <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {filteredCatalog.length}
              </span>{' '}
              SKU
            </div>
            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value={25}>25 / trang</option>
                <option value={50}>50 / trang</option>
                <option value={100}>100 / trang</option>
                <option value={0}>Xem tất cả</option>
              </select>
              {pageSize > 0 && totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium hover:bg-slate-100 disabled:opacity-40 cursor-pointer dark:border-slate-700 dark:bg-slate-900"
                  >
                    Trước
                  </button>
                  <span className="px-1.5 font-mono-num text-[11px]">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-medium hover:bg-slate-100 disabled:opacity-40 cursor-pointer dark:border-slate-700 dark:bg-slate-900"
                  >
                    Sau
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {counts.lowStock > 0 && onNavigateModule && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Có <strong className="font-mono-num">{counts.lowStock}</strong> sản phẩm đang dưới định mức tồn kho tối thiểu. Bạn có thể gom đặt mua bổ sung tự động 1 chạm.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateModule('procurement_rfq')}
            className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
          >
            <Package className="h-3.5 w-3.5" />
            Mở Mua hàng để đặt bổ sung
          </button>
        </div>
      )}
    </div>
  );
};
