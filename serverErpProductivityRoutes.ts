import crypto from 'crypto';
import type express from 'express';
import { createZeroErpSuiteState, type ErpRouterDeps } from './serverErpRoutes.js';
import type {
  ErpAccountingPeriod,
  ErpApprovalRecord,
  ErpCashVault,
  ErpEmployeeContract,
  ErpEmployeeProfile,
  ErpJournalEntry,
  ErpProductMaster,
  ErpRfqRecord,
  ErpSalesOrder,
  ErpStockLot,
  ErpSubModuleId,
  ErpSuiteState,
  ErpWarehouseLocation,
} from './src/types/erpTypes';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min = 0, max = 100_000_000_000): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function appendLog(
  state: ErpSuiteState,
  module: ErpSubModuleId,
  recordCode: string,
  actorName: string,
  summary: string
) {
  state.activityLogs = [
    {
      id: uid('log'),
      module,
      recordCode: clampStr(recordCode, 40),
      actorName: clampStr(actorName || 'Hệ thống', 80),
      summary: clampStr(summary, 240),
      createdAt: new Date().toISOString(),
    },
    ...(state.activityLogs || []),
  ].slice(0, 200);
}

export function registerErpProductivityRoutes(app: express.Express, deps: ErpRouterDeps): void {
  const readState = (): ErpSuiteState => {
    const raw = deps.readJsonFile<ErpSuiteState | null>(deps.erpSuiteStateFile, null);
    if (!raw || typeof raw !== 'object') {
      return createZeroErpSuiteState();
    }
    return raw;
  };

  const writeState = (next: ErpSuiteState) => {
    next.stateVersion = (Number(next.stateVersion) || 0) + 1;
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // 1. Bulk Import from Excel/CSV (Products, Opening Stock Lots FEFO, Warehouses, Employees)
  app.post('/api/erp/productivity/bulk-import', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const entity = clampStr(body.entity, 32);
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 500) : [];
    if (!rows.length) {
      res.status(400).json({ error: 'Không có dòng dữ liệu hợp lệ để nhập.' });
      return;
    }

    const state = readState();
    const actor = session.payload.fullName || session.payload.email || 'Nhân sự';
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    let importedCount = 0;

    if (entity === 'products') {
      const catalog = [...(state.productCatalog || [])];
      const bySku = new Map<string, number>();
      catalog.forEach((p, idx) => bySku.set(p.sku.toUpperCase(), idx));

      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const r = raw as Record<string, unknown>;
        const sku = clampStr(r.sku, 48).toUpperCase();
        const name = clampStr(r.name, 140);
        if (!sku || !name) continue;

        const baseCostVnd = clampNum(r.baseCostVnd ?? r.cost ?? 0);
        const listPriceVnd = clampNum(r.listPriceVnd ?? r.price ?? baseCostVnd);
        const unit = clampStr(r.unit || 'Cái', 24);
        const brand = clampStr(r.brand || 'NEXO', 60);
        const barcode = clampStr(r.barcode || sku, 64);
        const categoryRaw = clampStr(r.category || 'retail_goods', 32);
        const allowedCats: ErpProductMaster['category'][] = [
          'fmcg_dry',
          'fmcg_beverage',
          'fnb_fresh',
          'packaging',
          'retail_goods',
        ];
        const category = (allowedCats.includes(categoryRaw as ErpProductMaster['category'])
          ? categoryRaw
          : 'retail_goods') as ErpProductMaster['category'];

        const existingIdx = bySku.get(sku);
        if (existingIdx !== undefined) {
          catalog[existingIdx] = {
            ...catalog[existingIdx],
            name,
            unit,
            brand,
            barcode,
            standardCostVnd: baseCostVnd,
            baseListPriceVnd: listPriceVnd,
            defaultVatPct: clampNum(
              r.vatRatePct ?? catalog[existingIdx].defaultVatPct ?? 8,
              0,
              10
            ) as 0 | 5 | 8 | 10,
            updatedAt: nowIso,
          };
        } else {
          const item: ErpProductMaster = {
            id: uid('prd'),
            sku,
            barcode,
            name,
            productType: 'storable_lot',
            category,
            subCategory: clampStr(r.subCategory || 'Chung', 60),
            brand,
            unit,
            standardCostVnd: baseCostVnd,
            baseListPriceVnd: listPriceVnd,
            defaultVatPct: clampNum(r.vatRatePct ?? 8, 0, 10) as 0 | 5 | 8 | 10,
            minStockQty: clampNum(r.minStockQty ?? 10, 0, 1_000_000),
            shelfLifeDays: clampNum(r.shelfLifeDays ?? 365, 1, 3650),
            trackLots: true,
            defaultVendor: clampStr(r.defaultVendor || 'NCC Mặc định', 100),
            active: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          bySku.set(sku, catalog.length);
          catalog.unshift(item);
        }
        importedCount += 1;
      }
      state.productCatalog = catalog;
      appendLog(state, 'warehouse_wms', 'IMP-SKU', actor, `Nhập hàng loạt ${importedCount} sản phẩm từ Excel/CSV.`);
    } else if (entity === 'stock_lots') {
      const lots = [...(state.stockLots || [])];
      const defaultWh = (state.warehouses || [])[0];
      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const r = raw as Record<string, unknown>;
        const sku = clampStr(r.sku, 48).toUpperCase();
        const productName = clampStr(r.productName || r.name || sku, 140);
        const qtyOnHand = clampNum(r.qtyOnHand ?? r.qty ?? 0, 0, 100_000_000);
        if (!sku || qtyOnHand <= 0) continue;

        const whName = clampStr(r.warehouseName || defaultWh?.name || 'Kho trung tâm', 100);
        const whMatch = (state.warehouses || []).find(
          (w) => w.name.toLowerCase() === whName.toLowerCase() || w.code.toLowerCase() === whName.toLowerCase()
        );
        const lot: ErpStockLot = {
          id: uid('lot'),
          sku,
          productName,
          category: 'retail_goods',
          unit: clampStr(r.unit || 'Cái', 24),
          warehouseId: whMatch?.id || defaultWh?.id || 'wh_main',
          warehouseName: whMatch?.name || whName,
          lotNumber: clampStr(r.lotNumber || `LOT-${todayIso.replace(/-/g, '')}-${importedCount + 1}`, 48),
          mfgDate: clampStr(r.mfgDate || todayIso, 16),
          expiryDate: clampStr(r.expiryDate || '', 16) || new Date(Date.now() + 180 * 86_400_000).toISOString().slice(0, 10),
          nearExpiryDays: 30,
          openingQty: qtyOnHand,
          qtyOnHand,
          unitCostVnd: clampNum(r.unitCostVnd ?? r.cost ?? 0),
          minStockQty: clampNum(r.minStockQty ?? 10, 0, 1_000_000),
          sourceRef: 'IMP-EXCEL',
          updatedAt: nowIso,
        };
        lots.unshift(lot);
        importedCount += 1;
      }
      state.stockLots = lots;
      appendLog(state, 'warehouse_wms', 'IMP-LOT', actor, `Nhập tồn đầu kỳ ${importedCount} lô hàng FEFO từ Excel/CSV.`);
    } else if (entity === 'warehouses') {
      const managerSession = deps.requireManagerSession(req, res);
      if (!managerSession) return;
      const whs = [...(state.warehouses || [])];
      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const r = raw as Record<string, unknown>;
        const code = clampStr(r.code, 32).toUpperCase();
        const name = clampStr(r.name, 120);
        if (!code || !name) continue;
        if (whs.some((w) => w.code.toUpperCase() === code)) continue;
        const item: ErpWarehouseLocation = {
          id: uid('wh'),
          code,
          name,
          type: 'branch',
          address: clampStr(r.address || 'Chưa cập nhật', 200),
          managerName: clampStr(r.managerName || actor, 80),
          phone: clampStr(r.phone || '', 24) || undefined,
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        whs.push(item);
        importedCount += 1;
      }
      state.warehouses = whs;
      appendLog(state, 'warehouse_wms', 'IMP-WH', actor, `Nhập hàng loạt ${importedCount} kho/chi nhánh từ Excel/CSV.`);
    } else if (entity === 'employees') {
      const managerSession = deps.requireManagerSession(req, res);
      if (!managerSession) return;
      const contracts = [...(state.employeeContracts || [])];
      const profiles = [...(state.employeeProfiles || [])];
      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const r = raw as Record<string, unknown>;
        const fullName = clampStr(r.fullName || r.name, 100);
        if (!fullName) continue;
        const employeeCode = clampStr(
          r.employeeCode || `NV-${String(profiles.length + importedCount + 1).padStart(3, '0')}`,
          32
        ).toUpperCase();
        const department = clampStr(r.department || 'Vận hành', 80);
        const title = clampStr(r.title || 'Nhân viên', 80);
        const baseSalaryVnd = clampNum(r.baseSalaryVnd ?? r.salary ?? 10_000_000);
        const phone = clampStr(r.phone || '', 24);
        const email = clampStr(r.email || '', 120);

        const contract: ErpEmployeeContract = {
          id: uid('ctr'),
          employeeCode,
          fullName,
          department,
          title,
          managerName: clampStr(r.managerName || actor, 80),
          contractType: '1_year',
          startDate: todayIso,
          endDate: new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10),
          baseSalaryVnd,
          annualLeaveQuota: 12,
          annualLeaveUsed: 0,
          status: 'active',
        };
        contracts.unshift(contract);

        if (!profiles.some((p) => p.employeeCode.toUpperCase() === employeeCode)) {
          const profile: ErpEmployeeProfile = {
            id: uid('emp'),
            employeeCode,
            fullName,
            workEmail: email || `${employeeCode.toLowerCase()}@nexoerp.asia`,
            workPhone: phone || '0900000000',
            departmentId: 'dept_general',
            departmentName: department,
            jobTitle: title,
            managerName: clampStr(r.managerName || actor, 80),
            workLocation: clampStr(r.branchName || (state.warehouses || [])[0]?.name || 'Trụ sở chính', 100),
            contractType: 'fixed_12m',
            hireDate: todayIso,
            employmentStatus: 'active',
            gender: 'other',
            dateOfBirth: '1995-01-01',
            nationality: 'Việt Nam',
            nationalId: '',
            nationalIdIssueDate: '',
            nationalIdIssuePlace: '',
            personalTaxCode: '',
            socialInsuranceNo: '',
            healthInsuranceNo: '',
            maritalStatus: 'single',
            dependentsCount: 0,
            hometown: '',
            permanentAddress: '',
            currentAddress: '',
            emergencyContactName: '',
            emergencyContactPhone: '',
            emergencyContactRelation: '',
            educationLevel: 'bachelor',
            major: '',
            university: '',
            graduationYear: '',
            certifications: [],
            driverLicenseClass: 'none',
            bankName: '',
            bankAccountNo: '',
            bankAccountHolder: fullName,
            bankBranch: '',
            baseSalaryVnd,
            positionAllowanceVnd: 0,
            mealAllowanceVnd: 0,
            transportPhoneAllowanceVnd: 0,
            insuranceSalaryVnd: baseSalaryVnd,
            annualLeaveDays: 12,
            benefits: [],
            syncSource: 'hr_manual',
            updatedAt: nowIso,
          };
          profiles.unshift(profile);
        }
        importedCount += 1;
      }
      state.employeeContracts = contracts;
      state.employeeProfiles = profiles;
      appendLog(state, 'hrm_suite', 'IMP-HR', actor, `Nhập hàng loạt ${importedCount} hồ sơ nhân sự từ Excel/CSV.`);
    } else {
      res.status(400).json({ error: 'Loại dữ liệu nhập không được hỗ trợ.' });
      return;
    }

    if (importedCount === 0) {
      res.status(400).json({ error: 'Không tìm thấy dòng nào đạt điều kiện hợp lệ để nhập.' });
      return;
    }

    writeState(state);
    res.json({ ok: true, importedCount, state });
  });

  // 2. One-Click Duplicate Record (SO / PO-RFQ / Approval / Journal Entry)
  app.post('/api/erp/productivity/duplicate', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const type = clampStr(body.type, 24);
    const sourceId = clampStr(body.id, 80);
    if (!type || !sourceId) {
      res.status(400).json({ error: 'Thiếu loại chứng từ hoặc mã bản ghi cần nhân bản.' });
      return;
    }

    const state = readState();
    const actor = session.payload.fullName || session.payload.email || 'Nhân sự';
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const randSuffix = String(Math.floor(100 + Math.random() * 899));

    if (type === 'so') {
      const src = (state.salesOrders || []).find((s) => s.id === sourceId);
      if (!src) {
        res.status(404).json({ error: 'Không tìm thấy Đơn bán SO nguồn.' });
        return;
      }
      const nextCode = `SO-${todayIso.replace(/-/g, '').slice(2)}-${randSuffix}`;
      const cloned: ErpSalesOrder = {
        ...src,
        id: uid('so'),
        code: nextCode,
        status: 'draft',
        deliveryStatus: 'pending',
        paymentStatus: 'unpaid',
        warehouseTransferCode: undefined,
        arCode: undefined,
        revenueJournalCode: undefined,
        cogsJournalCode: undefined,
        depositPaidVnd: 0,
        overpaidRefundVnd: 0,
        note: `Nhân bản từ ${src.code}${src.note ? ` · ${src.note}` : ''}`,
        lines: (src.lines || []).map((l) => ({ ...l, id: uid('sol') })),
        createdAt: nowIso,
      };
      state.salesOrders = [cloned, ...(state.salesOrders || [])];
      appendLog(state, 'sales_fmcg', nextCode, actor, `Nhân bản nhanh Đơn bán ${nextCode} từ ${src.code}.`);
      writeState(state);
      res.json({ ok: true, createdId: cloned.id, createdCode: cloned.code, state });
      return;
    }

    if (type === 'rfq') {
      const src = (state.rfqs || []).find((r) => r.id === sourceId);
      if (!src) {
        res.status(404).json({ error: 'Không tìm thấy Đơn mua / RFQ nguồn.' });
        return;
      }
      const nextCode = `RFQ-${todayIso.replace(/-/g, '').slice(2)}-${randSuffix}`;
      const cloned: ErpRfqRecord = {
        ...src,
        id: uid('rfq'),
        code: nextCode,
        status: 'comparing',
        receivedQty: 0,
        vendorBillQty: 0,
        vendorBillAmountVnd: 0,
        threeWayStatus: 'pending',
        warehouseTransferCode: undefined,
        apCode: undefined,
        journalCode: undefined,
        approvalCode: undefined,
        note: `Nhân bản từ ${src.code}${src.note ? ` · ${src.note}` : ''}`,
        quotes: (src.quotes || []).map((q) => ({ ...q, id: uid('qt'), selected: false })),
        lines: (src.lines || []).map((l) => ({ ...l, id: uid('pol') })),
        createdAt: nowIso,
      };
      state.rfqs = [cloned, ...(state.rfqs || [])];
      appendLog(state, 'procurement_rfq', nextCode, actor, `Nhân bản nhanh RFQ ${nextCode} từ ${src.code}.`);
      writeState(state);
      res.json({ ok: true, createdId: cloned.id, createdCode: cloned.code, state });
      return;
    }

    if (type === 'approval') {
      const src = (state.approvals || []).find((a) => a.id === sourceId);
      if (!src) {
        res.status(404).json({ error: 'Không tìm thấy Phiếu duyệt nguồn.' });
        return;
      }
      const nextCode = `PD-${todayIso.replace(/-/g, '').slice(2)}-${randSuffix}`;
      const cloned: ErpApprovalRecord = {
        ...src,
        id: uid('apr'),
        code: nextCode,
        status: 'pending_l1',
        requesterName: actor,
        decisionNotes: [],
        journalPosted: false,
        journalCode: undefined,
        revisionCount: 0,
        steps: src.steps?.map((s, idx) => ({
          ...s,
          status: idx === 0 ? 'current' : 'waiting',
          actedBy: undefined,
          actedAt: undefined,
          note: undefined,
        })),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.approvals = [cloned, ...(state.approvals || [])];
      appendLog(state, 'approvals', nextCode, actor, `Nhân bản Phiếu duyệt ${nextCode} từ ${src.code}.`);
      writeState(state);
      res.json({ ok: true, createdId: cloned.id, createdCode: cloned.code, state });
      return;
    }

    if (type === 'journal') {
      const src = (state.journalEntries || []).find((j) => j.id === sourceId);
      if (!src) {
        res.status(404).json({ error: 'Không tìm thấy Bút toán nguồn.' });
        return;
      }
      const nextCode = `BT-${todayIso.replace(/-/g, '').slice(2)}-${randSuffix}`;
      const cloned: ErpJournalEntry = {
        ...src,
        id: uid('je'),
        code: nextCode,
        date: todayIso,
        reference: `COPY-${src.code}`,
        description: `[Bản sao] ${src.description}`,
        lines: (src.lines || []).map((l) => ({ ...l })),
        createdBy: actor,
        createdAt: nowIso,
      };
      state.journalEntries = [cloned, ...(state.journalEntries || [])];
      appendLog(state, 'accounting_gl', nextCode, actor, `Nhân bản Bút toán ${nextCode} từ ${src.code}.`);
      writeState(state);
      res.json({ ok: true, createdId: cloned.id, createdCode: cloned.code, state });
      return;
    }

    res.status(400).json({ error: 'Loại chứng từ không hỗ trợ nhân bản.' });
  });

  // 3. Bulk Approve / Confirm (Approvals or Store Remittances)
  app.post('/api/erp/productivity/bulk-action', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const kind = clampStr(body.kind, 32);
    const ids = Array.isArray(body.ids)
      ? body.ids.map((x: unknown) => clampStr(x, 80)).filter(Boolean).slice(0, 100)
      : [];
    const decision = clampStr(body.decision || 'approved', 24);
    const note = clampStr(body.note || 'Xử lý hàng loạt từ Trung tâm Điều hành ERP.', 200);

    if (!ids.length) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 chứng từ để xử lý hàng loạt.' });
      return;
    }

    const state = readState();
    const actor = session.payload.fullName || session.payload.email || 'Quản trị';
    const nowIso = new Date().toISOString();
    const idSet = new Set(ids);
    let processed = 0;

    if (kind === 'approvals') {
      state.approvals = (state.approvals || []).map((item) => {
        if (!idSet.has(item.id)) return item;
        if (item.status !== 'pending_l1' && item.status !== 'pending_l2' && item.status !== 'pending_l3') {
          return item;
        }
        processed += 1;
        const nextStatus: ErpApprovalRecord['status'] =
          decision === 'rejected' ? 'rejected' : 'approved';
        return {
          ...item,
          status: nextStatus,
          decisionNotes: [
            ...(item.decisionNotes || []),
            {
              actor,
              decision: decision === 'rejected' ? 'rejected' : 'approved',
              note,
              at: nowIso,
            },
          ],
          updatedAt: nowIso,
        };
      });
      appendLog(
        state,
        'approvals',
        `BULK-${processed}`,
        actor,
        `${decision === 'rejected' ? 'Từ chối' : 'Phê duyệt'} hàng loạt ${processed} phiếu duyệt.`
      );
    } else if (kind === 'remittances') {
      const vaults = [...(state.cashVaults || [])];
      state.storeRemittances = (state.storeRemittances || []).map((rem) => {
        if (!idSet.has(rem.id) || rem.status !== 'pending_confirm') return rem;
        processed += 1;
        const toVault = vaults.find((v) => v.id === rem.toVaultId);
        if (toVault) {
          toVault.currentBalanceVnd = (toVault.currentBalanceVnd || 0) + (rem.amountVnd || 0);
          toVault.updatedAt = nowIso;
        }
        return {
          ...rem,
          status: 'confirmed',
          confirmedBy: actor,
          confirmedAt: nowIso,
        };
      });
      state.cashVaults = vaults;
      appendLog(state, 'cash_treasury', `BULK-REM`, actor, `Xác nhận thu quỹ hàng loạt ${processed} phiếu nộp tiền.`);
    } else {
      res.status(400).json({ error: 'Nhóm thao tác hàng loạt không hợp lệ.' });
      return;
    }

    writeState(state);
    res.json({ ok: true, processed, state });
  });

  // 4. Smart Auto-Replenishment: Generate Draft RFQs from Low-Stock / Velocity Analysis
  app.post('/api/erp/productivity/auto-replenish', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
    if (!items.length) {
      res.status(400).json({ error: 'Chưa chọn mặt hàng nào để tạo đề nghị mua hàng.' });
      return;
    }

    const state = readState();
    const actor = session.payload.fullName || session.payload.email || 'Mua hàng';
    const nowIso = new Date().toISOString();
    const todayCompact = nowIso.slice(2, 10).replace(/-/g, '');
    const createdCodes: string[] = [];
    const rfqs = [...(state.rfqs || [])];

    items.forEach((raw: unknown, idx: number) => {
      if (!raw || typeof raw !== 'object') return;
      const it = raw as Record<string, unknown>;
      const sku = clampStr(it.sku, 48).toUpperCase();
      const productName = clampStr(it.productName, 140);
      const qty = clampNum(it.qty, 1, 1_000_000);
      const unitCostVnd = clampNum(it.unitCostVnd, 0);
      const supplierName = clampStr(it.supplierName || 'NCC Đề xuất', 100);
      const unit = clampStr(it.unit || 'Cái', 24);
      if (!sku || !productName) return;

      const code = `RFQ-AUTO-${todayCompact}-${String(rfqs.length + idx + 1).padStart(2, '0')}`;
      const total = qty * unitCostVnd;
      const rfq: ErpRfqRecord = {
        id: uid('rfq'),
        code,
        itemName: productName,
        sku,
        requestedQty: qty,
        unit,
        status: 'comparing',
        vendorName: supplierName,
        buyerName: actor,
        expectedDate: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
        subtotalVnd: total,
        taxVnd: Math.round(total * 0.08),
        totalVnd: Math.round(total * 1.08),
        poQty: qty,
        poUnitPriceVnd: unitCostVnd,
        receivedQty: 0,
        vendorBillQty: 0,
        vendorBillAmountVnd: 0,
        threeWayStatus: 'pending',
        note: 'Sinh tự động từ Đề xuất Đặt hàng Thông minh (Auto-Replenishment).',
        quotes: [
          {
            id: uid('qt'),
            vendorName: supplierName,
            unitPriceVnd: unitCostVnd,
            leadTimeDays: 3,
            paymentTerms: 'Công nợ 15 ngày',
            selected: true,
          },
        ],
        createdAt: nowIso,
      };
      rfqs.unshift(rfq);
      createdCodes.push(code);
    });

    if (!createdCodes.length) {
      res.status(400).json({ error: 'Không tạo được phiếu RFQ hợp lệ.' });
      return;
    }

    state.rfqs = rfqs;
    appendLog(
      state,
      'procurement_rfq',
      createdCodes[0],
      actor,
      `Sinh tự động ${createdCodes.length} phiếu RFQ đặt bổ sung tồn kho.`
    );
    writeState(state);
    res.json({ ok: true, createdCodes, state });
  });

  // 5. 5-Minute Business Setup Wizard (Warehouse + Cash/VietQR Vault + Optional Starter SKUs)
  app.post('/api/erp/productivity/setup-wizard', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const state = readState();
    const actor = session.payload.fullName || session.payload.email || 'Quản trị';
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);

    // Step 1: Primary Branch / Warehouse
    const whName = clampStr(body.warehouseName, 120);
    const whCode = clampStr(body.warehouseCode || 'KHO-TT', 32).toUpperCase();
    const whAddress = clampStr(body.warehouseAddress || 'Việt Nam', 200);
    let createdWarehouse: ErpWarehouseLocation | undefined;

    if (whName) {
      const whs = [...(state.warehouses || [])];
      const existing = whs.find((w) => w.code.toUpperCase() === whCode);
      if (existing) {
        existing.name = whName;
        existing.address = whAddress;
        existing.updatedAt = nowIso;
        createdWarehouse = existing;
      } else {
        createdWarehouse = {
          id: uid('wh'),
          code: whCode,
          name: whName,
          type: 'central_dc',
          address: whAddress,
          managerName: clampStr(body.companyOwner || actor, 80),
          legalEntityName: clampStr(body.companyName || '', 140) || undefined,
          taxCode: clampStr(body.taxCode || '', 32) || undefined,
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        whs.unshift(createdWarehouse);
      }
      state.warehouses = whs;
    }

    // Step 2: Cash Drawer + VietQR Bank Account
    const vaults = [...(state.cashVaults || [])];
    const cashOpening = clampNum(body.cashOpeningVnd ?? 0);
    if (body.createCashVault !== false) {
      const hasCash = vaults.some((v) => v.accountCode === '111');
      if (!hasCash) {
        vaults.unshift({
          id: uid('vlt'),
          code: 'QUY-TM-01',
          name: `Két Tiền mặt · ${whName || 'Trụ sở chính'}`,
          branchType: 'hq_safe',
          warehouseId: createdWarehouse?.id,
          warehouseName: createdWarehouse?.name,
          accountCode: '111',
          custodianName: actor,
          openingBalanceVnd: cashOpening,
          currentBalanceVnd: cashOpening,
          floatLimitVnd: 20_000_000,
          active: true,
          updatedAt: nowIso,
        });
      }
    }

    const bankName = clampStr(body.bankName, 80);
    const bankAccountNo = clampStr(body.bankAccountNo, 40);
    const bankAccountHolder = clampStr(body.bankAccountHolder || body.companyName || actor, 100);
    const bankOpening = clampNum(body.bankOpeningVnd ?? 0);
    if (bankName && bankAccountNo) {
      const existingBank = vaults.find((v) => v.bankAccountNo === bankAccountNo);
      if (existingBank) {
        existingBank.bankName = bankName;
        existingBank.bankAccountHolder = bankAccountHolder;
        existingBank.vietQrEnabled = true;
        existingBank.updatedAt = nowIso;
      } else {
        vaults.unshift({
          id: uid('vlt'),
          code: `NH-${bankName.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6) || 'QR'}`,
          name: `Tài khoản ${bankName} (${bankAccountNo.slice(-4)})`,
          branchType: 'bank_account',
          warehouseId: createdWarehouse?.id,
          warehouseName: createdWarehouse?.name,
          accountCode: '112',
          custodianName: actor,
          openingBalanceVnd: bankOpening,
          currentBalanceVnd: bankOpening,
          floatLimitVnd: 0,
          bankName,
          bankAccountNo,
          bankAccountHolder,
          vietQrEnabled: true,
          active: true,
          updatedAt: nowIso,
        });
      }
    }
    state.cashVaults = vaults;

    // Step 3: Optional Starter Products + Opening Stock
    const starterSkus = Array.isArray(body.starterSkus) ? body.starterSkus.slice(0, 20) : [];
    if (starterSkus.length > 0) {
      const catalog = [...(state.productCatalog || [])];
      const lots = [...(state.stockLots || [])];
      for (const raw of starterSkus) {
        if (!raw || typeof raw !== 'object') continue;
        const r = raw as Record<string, unknown>;
        const sku = clampStr(r.sku, 48).toUpperCase();
        const name = clampStr(r.name, 140);
        if (!sku || !name) continue;
        const cost = clampNum(r.costVnd ?? 0);
        const price = clampNum(r.priceVnd ?? cost);
        const qty = clampNum(r.openingQty ?? 0);
        const unit = clampStr(r.unit || 'Cái', 24);

        if (!catalog.some((p) => p.sku.toUpperCase() === sku)) {
          catalog.unshift({
            id: uid('prd'),
            sku,
            barcode: sku,
            name,
            productType: 'storable_lot',
            category: 'retail_goods',
            subCategory: 'Khởi tạo nhanh',
            brand: clampStr(body.companyName || 'NEXO', 60),
            unit,
            standardCostVnd: cost,
            baseListPriceVnd: price,
            defaultVatPct: 8,
            minStockQty: 10,
            shelfLifeDays: 365,
            trackLots: true,
            defaultVendor: 'NCC Mặc định',
            active: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
        if (qty > 0) {
          lots.unshift({
            id: uid('lot'),
            sku,
            productName: name,
            category: 'retail_goods',
            unit,
            warehouseId: createdWarehouse?.id || state.warehouses?.[0]?.id || 'wh_main',
            warehouseName: createdWarehouse?.name || state.warehouses?.[0]?.name || 'Kho trung tâm',
            lotNumber: `INIT-${todayIso.replace(/-/g, '')}`,
            mfgDate: todayIso,
            expiryDate: new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10),
            nearExpiryDays: 30,
            openingQty: qty,
            qtyOnHand: qty,
            unitCostVnd: cost,
            minStockQty: 10,
            sourceRef: 'SETUP-WIZARD',
            updatedAt: nowIso,
          });
        }
      }
      state.productCatalog = catalog;
      state.stockLots = lots;
    }

    appendLog(
      state,
      'power_governance',
      'SETUP-WIZARD',
      actor,
      `Hoàn tất Khởi tạo Doanh nghiệp 5 phút (${whName || 'Kho mặc định'}, ${vaults.length} két/tài khoản).`
    );
    writeState(state);
    res.json({ ok: true, state });
  });

  // 6. Accounting Period Close / Lock (from Month-End Checklist)
  app.post('/api/erp/productivity/close-period', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const period = clampStr(body.period, 7);
    const lock = body.lock !== false;
    if (!/^\d{4}-\d{2}$/.test(period)) {
      res.status(400).json({ error: 'Kỳ kế toán phải theo định dạng YYYY-MM (VD: 2026-12).' });
      return;
    }

    const state = readState();
    const actor = session.payload.fullName || session.payload.email || 'Kế toán trưởng';
    const nowIso = new Date().toISOString();
    const periods = [...(state.accountingPeriods || [])];
    const existing = periods.find((p) => p.period === period);
    const nextStatus: ErpAccountingPeriod['status'] = lock ? 'locked' : 'open';

    if (existing) {
      existing.status = nextStatus;
      existing.lockedBy = lock ? actor : undefined;
      existing.lockedAt = lock ? nowIso : undefined;
      existing.note = clampStr(body.note || existing.note || '', 200);
    } else {
      periods.unshift({
        id: uid('per'),
        period,
        label: `Kỳ kế toán ${period}`,
        status: nextStatus,
        lockedBy: lock ? actor : undefined,
        lockedAt: lock ? nowIso : undefined,
        note: clampStr(body.note || 'Khóa kỳ từ Checklist Chốt tháng Kế toán.', 200),
      });
    }

    state.accountingPeriods = periods;
    appendLog(
      state,
      'accounting_gl',
      period,
      actor,
      `${lock ? 'Khóa sổ' : 'Mở khóa'} kỳ kế toán ${period}.`
    );
    writeState(state);
    res.json({ ok: true, state });
  });
}
