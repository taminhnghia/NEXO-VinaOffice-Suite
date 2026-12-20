import type express from 'express';
import type { ErpSubModuleId } from './src/types/erpTypes.js';

export interface ErpIntelligenceDeps {
  erpSuiteStateFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, data: unknown) => void;
  requireMemberSession: (
    req: express.Request,
    res: express.Response
  ) => { payload: { sub: string; fullName?: string; email?: string; role?: string; isSuperAdmin?: boolean } } | null;
  requireManagerSession: (
    req: express.Request,
    res: express.Response
  ) => { payload: { sub: string; fullName?: string; email?: string; role?: string; isSuperAdmin?: boolean } } | null;
  dispatchAlert?: (rule: string, event: string, message: string) => Promise<unknown>;
}

export type ExceptionSeverity = 'critical' | 'warning' | 'info';
export type ExceptionCategory =
  | 'so_stuck'
  | 'po_3way'
  | 'margin_discount'
  | 'fefo_expiry'
  | 'ar_overdue'
  | 'ap_overdue'
  | 'gl_unbalanced'
  | 'bank_unmatched'
  | 'cash_shift';

export interface ErpExceptionItem {
  id: string;
  severity: ExceptionSeverity;
  category: ExceptionCategory;
  code: string;
  title: string;
  detail: string;
  amountVnd: number;
  ageHours: number;
  targetSubModule: ErpSubModuleId;
  detectedAt: string;
}

interface AnyRec {
  [key: string]: unknown;
}

function asArray(val: unknown): AnyRec[] {
  return Array.isArray(val) ? (val as AnyRec[]) : [];
}

function num(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function str(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : val == null ? fallback : String(val);
}

function computeHoursSince(isoOrDate: unknown, nowMs: number): number {
  const s = str(isoOrDate);
  if (!s) return 0;
  const parsed = new Date(s.length === 10 ? `${s}T00:00:00` : s).getTime();
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.round((nowMs - parsed) / 3_600_000));
}

function computeThreeWayRows(suite: AnyRec) {
  const rfqs = asArray(suite.rfqs);
  return rfqs.map((r) => {
    const poQty = num(r.poQty || r.requestedQty);
    const poUnitPrice = num(r.poUnitPriceVnd);
    const poAmount = num(r.totalVnd) > 0 ? num(r.totalVnd) : Math.round(poQty * poUnitPrice);
    const receivedQty = num(r.receivedQty);
    const vendorBillQty = num(r.vendorBillQty);
    const vendorBillAmount = num(r.vendorBillAmountVnd);
    const qtyDeltaPoGrn = receivedQty - poQty;
    const qtyDeltaGrnBill = vendorBillQty > 0 ? vendorBillQty - receivedQty : 0;
    const amountVarianceVnd = vendorBillAmount > 0 && poAmount > 0 ? vendorBillAmount - poAmount : 0;
    const variancePct =
      poAmount > 0 && vendorBillAmount > 0
        ? Math.round((amountVarianceVnd / poAmount) * 1000) / 10
        : 0;

    let computedStatus: 'pending' | 'matched' | 'discrepancy' = 'pending';
    const rawStatus = str(r.threeWayStatus);
    if (rawStatus === 'matched') {
      computedStatus = 'matched';
    } else if (
      rawStatus === 'discrepancy' ||
      (receivedQty > 0 && Math.abs(qtyDeltaPoGrn) > 0.001) ||
      (vendorBillQty > 0 && Math.abs(qtyDeltaGrnBill) > 0.001) ||
      (vendorBillAmount > 0 && Math.abs(variancePct) > 2)
    ) {
      computedStatus = 'discrepancy';
    } else if (receivedQty > 0 && vendorBillAmount > 0 && Math.abs(variancePct) <= 2 && Math.abs(qtyDeltaPoGrn) <= 0.001) {
      computedStatus = 'matched';
    }

    return {
      id: str(r.id),
      code: str(r.code),
      itemName: str(r.itemName),
      sku: str(r.sku),
      vendorName: str(r.vendorName || 'Chưa chọn NCC'),
      status: str(r.status),
      poQty,
      poUnitPriceVnd: poUnitPrice,
      poAmountVnd: poAmount,
      receivedQty,
      vendorBillQty,
      vendorBillAmountVnd: vendorBillAmount,
      qtyDeltaPoGrn,
      qtyDeltaGrnBill,
      amountVarianceVnd,
      variancePct,
      threeWayStatus: computedStatus,
      resolvedNote: str(r.threeWayResolvedNote),
      resolvedBy: str(r.threeWayResolvedBy),
      resolvedAt: str(r.threeWayResolvedAt),
    };
  });
}

function computeSoPipelineRows(suite: AnyRec, nowMs: number) {
  const orders = asArray(suite.salesOrders);
  return orders.map((o) => {
    const status = str(o.status, 'draft');
    const deliveryStatus = str(o.deliveryStatus, 'pending');
    const paymentStatus = str(o.paymentStatus, 'unpaid');
    const createdAt = str(o.createdAt);
    const ageHours = computeHoursSince(createdAt, nowMs);

    const ordered = status !== 'cancelled';
    const dispatched =
      deliveryStatus === 'dispatched' ||
      deliveryStatus === 'partial' ||
      deliveryStatus === 'delivered' ||
      Boolean(o.warehouseTransferCode);
    const delivered = deliveryStatus === 'delivered' || status === 'delivered' || status === 'paid';
    const arPosted = Boolean(o.arCode) || status === 'delivered' || status === 'paid';
    const paid = paymentStatus === 'paid' || status === 'paid';
    const glPosted = Boolean(o.revenueJournalCode) || Boolean(o.cogsJournalCode);

    let completedCount = 0;
    if (ordered) completedCount += 1;
    if (dispatched) completedCount += 1;
    if (delivered) completedCount += 1;
    if (arPosted) completedCount += 1;
    if (paid) completedCount += 1;
    if (glPosted) completedCount += 1;

    let bottleneck = '';
    let isStuck = false;
    if (status !== 'cancelled' && status !== 'draft') {
      if (!dispatched && ageHours >= 24) {
        bottleneck = 'Chờ xuất kho > 24h';
        isStuck = true;
      } else if (dispatched && !delivered && ageHours >= 48) {
        bottleneck = 'Đang giao/COD > 48h';
        isStuck = true;
      } else if (delivered && !paid && ageHours >= 48) {
        bottleneck = 'Đã giao chưa thu tiền';
        isStuck = true;
      } else if (paid && !glPosted) {
        bottleneck = 'Chưa định khoản GL';
        isStuck = true;
      }
    }

    return {
      id: str(o.id),
      code: str(o.code),
      customerName: str(o.customerName),
      channel: str(o.channel || 'direct'),
      totalVnd: num(o.totalVnd),
      discountVnd: num(o.discountVnd),
      status,
      deliveryStatus,
      paymentStatus,
      createdAt,
      dueDate: str(o.dueDate),
      ageHours,
      completedCount,
      stages: {
        ordered,
        dispatched,
        delivered,
        arPosted,
        paid,
        glPosted,
      },
      refs: {
        warehouseTransferCode: str(o.warehouseTransferCode),
        arCode: str(o.arCode),
        revenueJournalCode: str(o.revenueJournalCode),
        cogsJournalCode: str(o.cogsJournalCode),
      },
      bottleneck,
      isStuck,
    };
  });
}

function buildExceptionsList(suite: AnyRec, nowMs: number): ErpExceptionItem[] {
  const nowIso = new Date(nowMs).toISOString();
  const items: ErpExceptionItem[] = [];

  // 1. Stuck SOs & High Discounts
  const soRows = computeSoPipelineRows(suite, nowMs);
  for (const so of soRows) {
    if (so.isStuck) {
      items.push({
        id: `exc_so_${so.id}`,
        severity: so.ageHours >= 72 ? 'critical' : 'warning',
        category: 'so_stuck',
        code: so.code,
        title: `Đơn SO kẹt chặng: ${so.bottleneck}`,
        detail: `${so.customerName} · ${so.completedCount}/6 bước hoàn tất · tuổi ${so.ageHours}h`,
        amountVnd: so.totalVnd,
        ageHours: so.ageHours,
        targetSubModule: 'sales_fmcg',
        detectedAt: nowIso,
      });
    }
    const baseAmount = so.totalVnd + so.discountVnd;
    if (baseAmount > 0 && so.discountVnd / baseAmount > 0.2 && so.status !== 'cancelled') {
      const pct = Math.round((so.discountVnd / baseAmount) * 1000) / 10;
      items.push({
        id: `exc_disc_${so.id}`,
        severity: pct >= 30 ? 'critical' : 'warning',
        category: 'margin_discount',
        code: so.code,
        title: `Chiết khấu cao bất thường (${pct}%)`,
        detail: `${so.customerName} · Giảm ${so.discountVnd.toLocaleString('vi-VN')} ₫`,
        amountVnd: so.discountVnd,
        ageHours: so.ageHours,
        targetSubModule: 'sales_fmcg',
        detectedAt: nowIso,
      });
    }
  }

  // 2. PO 3-Way Discrepancies
  const threeWayRows = computeThreeWayRows(suite);
  for (const po of threeWayRows) {
    if (po.threeWayStatus === 'discrepancy') {
      items.push({
        id: `exc_po_${po.id}`,
        severity: Math.abs(po.variancePct) >= 5 || Math.abs(po.qtyDeltaPoGrn) > 0 ? 'critical' : 'warning',
        category: 'po_3way',
        code: po.code,
        title: `Lệch đối chiếu 3 bên (${po.itemName})`,
        detail: `NCC ${po.vendorName} · Lệch SL PO-GRN: ${po.qtyDeltaPoGrn} · Lệch giá trị: ${po.variancePct}%`,
        amountVnd: Math.abs(po.amountVarianceVnd) || po.poAmountVnd,
        ageHours: 0,
        targetSubModule: 'procurement_rfq',
        detectedAt: nowIso,
      });
    }
  }

  // 3. FEFO Stock Lots Expired / Near Expiry
  for (const lot of asArray(suite.stockLots)) {
    const qty = num(lot.qtyOnHand);
    if (qty <= 0 || !lot.expiryDate) continue;
    const expMs = new Date(`${str(lot.expiryDate).slice(0, 10)}T00:00:00`).getTime();
    if (!Number.isFinite(expMs)) continue;
    const daysLeft = Math.round((expMs - nowMs) / 86_400_000);
    const warnDays = Math.max(7, num(lot.nearExpiryDays, 30));
    if (daysLeft <= warnDays) {
      const value = qty * num(lot.unitCostVnd);
      items.push({
        id: `exc_lot_${str(lot.id)}`,
        severity: daysLeft <= 7 ? 'critical' : 'warning',
        category: 'fefo_expiry',
        code: str(lot.lotCode || lot.sku),
        title: daysLeft < 0 ? `Lô đã quá hạn ${Math.abs(daysLeft)} ngày` : `Lô cận hạn FEFO (còn ${daysLeft} ngày)`,
        detail: `${str(lot.productName || lot.sku)} · Tồn ${qty} ${str(lot.unit)} tại ${str(lot.warehouseName || 'Kho')}`,
        amountVnd: value,
        ageHours: Math.max(0, -daysLeft * 24),
        targetSubModule: 'warehouse_wms',
        detectedAt: nowIso,
      });
    }
  }

  // 4. Overdue AR 131 & AP 331
  for (const d of asArray(suite.debtEntries)) {
    if (d.status === 'paid') continue;
    const rem = num(d.remainingAmountVnd);
    if (rem <= 0) continue;
    const dueMs = d.dueDate ? new Date(`${str(d.dueDate).slice(0, 10)}T00:00:00`).getTime() : nowMs;
    const overdueDays = Math.floor((nowMs - dueMs) / 86_400_000);
    if (d.status === 'overdue' || overdueDays > 0) {
      const isAr = str(d.accountCode) === '131' || d.type === 'receivable';
      items.push({
        id: `exc_debt_${str(d.id)}`,
        severity: overdueDays >= 30 ? 'critical' : 'warning',
        category: isAr ? 'ar_overdue' : 'ap_overdue',
        code: str(d.code || d.reference),
        title: isAr ? `Nợ phải thu 131 quá hạn ${Math.max(1, overdueDays)}N` : `Nợ phải trả 331 quá hạn ${Math.max(1, overdueDays)}N`,
        detail: `${str(d.partnerName || 'Đối tác')} · Còn lại ${rem.toLocaleString('vi-VN')} ₫`,
        amountVnd: rem,
        ageHours: Math.max(24, overdueDays * 24),
        targetSubModule: isAr ? 'sales_fmcg' : 'accounting_gl',
        detectedAt: nowIso,
      });
    }
  }

  // 5. Unbalanced GL Journal Entries
  for (const je of asArray(suite.journalEntries)) {
    const lines = asArray(je.lines);
    let debit = 0;
    let credit = 0;
    for (const ln of lines) {
      debit += num(ln.debitVnd);
      credit += num(ln.creditVnd);
    }
    if (Math.abs(debit - credit) > 1) {
      items.push({
        id: `exc_gl_${str(je.id)}`,
        severity: 'critical',
        category: 'gl_unbalanced',
        code: str(je.code),
        title: 'Bút toán Sổ cái mất cân đối Nợ ≠ Có',
        detail: `Nợ ${debit.toLocaleString('vi-VN')} ₫ vs Có ${credit.toLocaleString('vi-VN')} ₫ (${str(je.description)})`,
        amountVnd: Math.abs(debit - credit),
        ageHours: computeHoursSince(je.createdAt, nowMs),
        targetSubModule: 'accounting_gl',
        detectedAt: nowIso,
      });
    }
  }

  // 6. Unmatched bank statements
  for (const r of asArray(suite.bankReconciliations)) {
    if (r.status === 'unmatched') {
      items.push({
        id: `exc_bank_${str(r.id)}`,
        severity: 'info',
        category: 'bank_unmatched',
        code: str(r.reference || r.id),
        title: 'Giao dịch sao kê NH chưa khớp chứng từ',
        detail: str(r.description || 'Cần kiểm tra đối soát VietQR'),
        amountVnd: Math.abs(num(r.amountVnd)),
        ageHours: computeHoursSince(r.txDate || r.createdAt, nowMs),
        targetSubModule: 'enterprise_suite',
        detectedAt: nowIso,
      });
    }
  }

  // 7. Open cash shifts older than 16h
  for (const sh of asArray(suite.cashShifts)) {
    if (sh.status === 'open') {
      const age = computeHoursSince(sh.openedAt || sh.createdAt, nowMs);
      if (age >= 16) {
        items.push({
          id: `exc_shift_${str(sh.id)}`,
          severity: 'warning',
          category: 'cash_shift',
          code: str(sh.code || sh.id),
          title: `Ca thu ngân chưa chốt (${age}h)`,
          detail: `${str(sh.cashierName || 'Thu ngân')} · ${str(sh.storeName || 'Cửa hàng')}`,
          amountVnd: num(sh.expectedClosingVnd || sh.openingCashVnd),
          ageHours: age,
          targetSubModule: 'cash_treasury',
          detectedAt: nowIso,
        });
      }
    }
  }

  const weight: Record<ExceptionSeverity, number> = { critical: 0, warning: 1, info: 2 };
  items.sort((a, b) => weight[a.severity] - weight[b.severity] || b.amountVnd - a.amountVnd);
  return items;
}

export function registerErpIntelligenceRoutes(app: express.Express, deps: ErpIntelligenceDeps) {
  const readSuite = () => deps.readJsonFile<AnyRec>(deps.erpSuiteStateFile, { stateVersion: 1 });

  app.get('/api/erp/intelligence/exceptions', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const suite = readSuite();
    const exceptions = buildExceptionsList(suite, Date.now());
    const critical = exceptions.filter((e) => e.severity === 'critical').length;
    const warning = exceptions.filter((e) => e.severity === 'warning').length;
    const info = exceptions.filter((e) => e.severity === 'info').length;
    const totalRiskVnd = exceptions.reduce((s, e) => s + (e.severity !== 'info' ? e.amountVnd : 0), 0);
    res.json({
      ok: true,
      stateVersion: num(suite.stateVersion, 1),
      summary: {
        total: exceptions.length,
        critical,
        warning,
        info,
        totalRiskVnd,
      },
      exceptions,
    });
  });

  app.post('/api/erp/intelligence/exceptions/dispatch-alert', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const suite = readSuite();
    const exceptions = buildExceptionsList(suite, Date.now());
    const critical = exceptions.filter((e) => e.severity === 'critical').length;
    const warning = exceptions.filter((e) => e.severity === 'warning').length;
    const riskMil = Math.round(
      exceptions.reduce((s, e) => s + (e.severity !== 'info' ? e.amountVnd : 0), 0) / 1_000_000
    );
    const topItems = exceptions
      .slice(0, 5)
      .map((e) => `• [${e.code}] ${e.title}`)
      .join('\n');
    const message = [
      `[NEXO ERP · Cảnh báo Ngoại lệ ${new Date().toLocaleDateString('vi-VN')}]`,
      `Tổng: ${exceptions.length} ngoại lệ (${critical} nghiêm trọng, ${warning} cảnh báo · rủi ro ${riskMil} tr ₫)`,
      topItems || '• Hệ thống sạch — không có ngoại lệ.',
    ].join('\n');

    if (deps.dispatchAlert) {
      await deps.dispatchAlert('Trung tâm Ngoại lệ ERP', 'exception_digest', message);
    }
    res.json({ ok: true, count: exceptions.length, critical, warning, message });
  });

  app.get('/api/erp/intelligence/so-pipeline', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const suite = readSuite();
    const rows = computeSoPipelineRows(suite, Date.now());
    res.json({
      ok: true,
      stateVersion: num(suite.stateVersion, 1),
      summary: {
        total: rows.length,
        stuck: rows.filter((r) => r.isStuck).length,
        completed: rows.filter((r) => r.completedCount === 6).length,
      },
      rows,
    });
  });

  app.get('/api/erp/intelligence/po-three-way', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const suite = readSuite();
    const rows = computeThreeWayRows(suite);
    res.json({
      ok: true,
      stateVersion: num(suite.stateVersion, 1),
      summary: {
        total: rows.length,
        matched: rows.filter((r) => r.threeWayStatus === 'matched').length,
        discrepancy: rows.filter((r) => r.threeWayStatus === 'discrepancy').length,
        pending: rows.filter((r) => r.threeWayStatus === 'pending').length,
      },
      rows,
    });
  });

  // Optimistic concurrency protected 3-way resolution
  app.post('/api/erp/intelligence/po-three-way/:id/resolve', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const suite = readSuite();
    const currentVer = num(suite.stateVersion, 1);
    const expectedVer = req.body?.expectedStateVersion;
    if (typeof expectedVer === 'number' && Number.isFinite(expectedVer) && expectedVer !== currentVer) {
      res.status(409).json({
        error: `Dữ liệu vừa được người dùng khác cập nhật (v${currentVer}). Vui lòng tải lại trước khi xác nhận.`,
        stateVersion: currentVer,
      });
      return;
    }

    const rfqs = asArray(suite.rfqs);
    const target = rfqs.find((r) => str(r.id) === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy đơn mua / RFQ cần xác nhận đối chiếu.' });
      return;
    }

    const actor = session.payload.fullName || session.payload.email || 'Quản lý Mua hàng';
    const note = str(req.body?.note || 'Đã duyệt chênh lệch đối chiếu 3 bên').trim().slice(0, 260);
    const prevStatus = str(target.threeWayStatus || 'pending');
    const nowIso = new Date().toISOString();

    target.threeWayStatus = 'matched';
    target.threeWayResolvedNote = note;
    target.threeWayResolvedBy = actor;
    target.threeWayResolvedAt = nowIso;

    suite.rfqs = rfqs;
    suite.stateVersion = currentVer + 1;

    const auditLogs = asArray(suite.auditDiffLogs);
    auditLogs.unshift({
      id: `aud_${Date.now().toString(36)}_3w`,
      timestamp: nowIso,
      actor,
      module: 'procurement_rfq',
      entityCode: str(target.code),
      field: 'threeWayStatus',
      beforeValue: prevStatus,
      afterValue: 'matched',
      note,
    });
    suite.auditDiffLogs = auditLogs.slice(0, 400);

    deps.writeJsonFile(deps.erpSuiteStateFile, suite);
    res.json({
      ok: true,
      stateVersion: num(suite.stateVersion, currentVer + 1),
      id: str(target.id),
      code: str(target.code),
      threeWayStatus: 'matched',
    });
  });

  app.get('/api/erp/intelligence/gl-drilldown', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const prefix = str(req.query.account).trim().replace(/[^0-9A-Za-z]/g, '').slice(0, 12);
    const suite = readSuite();
    const journals = asArray(suite.journalEntries);
    const matchedLines: Array<Record<string, unknown>> = [];
    let totalDebit = 0;
    let totalCredit = 0;

    for (const je of journals) {
      for (const ln of asArray(je.lines)) {
        const acc = str(ln.accountCode);
        if (prefix && !acc.startsWith(prefix)) continue;
        const debit = num(ln.debitVnd);
        const credit = num(ln.creditVnd);
        totalDebit += debit;
        totalCredit += credit;
        matchedLines.push({
          id: `${str(je.id)}_${acc}_${matchedLines.length}`,
          journalCode: str(je.code),
          date: str(je.date),
          reference: str(je.reference),
          source: str(je.source),
          accountCode: acc,
          accountName: str(ln.accountName),
          description: str(je.description),
          debitVnd: debit,
          creditVnd: credit,
          createdBy: str(je.createdBy),
        });
      }
    }

    res.json({
      ok: true,
      accountPrefix: prefix || 'ALL',
      totalLines: matchedLines.length,
      totalDebitVnd: totalDebit,
      totalCreditVnd: totalCredit,
      netBalanceVnd: totalDebit - totalCredit,
      lines: matchedLines.slice(0, 2000),
    });
  });

  app.get('/api/erp/intelligence/trial-balance-check', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const suite = readSuite();
    const journals = asArray(suite.journalEntries);
    let totalDebit = 0;
    let totalCredit = 0;
    const unbalancedEntries: Array<{ code: string; debitVnd: number; creditVnd: number; diffVnd: number }> = [];
    const byAccount = new Map<string, { accountCode: string; accountName: string; debitVnd: number; creditVnd: number }>();

    for (const je of journals) {
      let jeD = 0;
      let jeC = 0;
      for (const ln of asArray(je.lines)) {
        const acc = str(ln.accountCode || 'KHAC');
        const name = str(ln.accountName || acc);
        const d = num(ln.debitVnd);
        const c = num(ln.creditVnd);
        jeD += d;
        jeC += c;
        totalDebit += d;
        totalCredit += c;
        const cur = byAccount.get(acc) || { accountCode: acc, accountName: name, debitVnd: 0, creditVnd: 0 };
        cur.debitVnd += d;
        cur.creditVnd += c;
        byAccount.set(acc, cur);
      }
      if (Math.abs(jeD - jeC) > 1) {
        unbalancedEntries.push({
          code: str(je.code),
          debitVnd: jeD,
          creditVnd: jeC,
          diffVnd: jeD - jeC,
        });
      }
    }

    res.json({
      ok: true,
      balanced: unbalancedEntries.length === 0 && Math.abs(totalDebit - totalCredit) <= 1,
      entryCount: journals.length,
      totalDebitVnd: totalDebit,
      totalCreditVnd: totalCredit,
      diffVnd: totalDebit - totalCredit,
      unbalancedEntries,
      accounts: Array.from(byAccount.values()).sort((a, b) => a.accountCode.localeCompare(b.accountCode)),
    });
  });
}
