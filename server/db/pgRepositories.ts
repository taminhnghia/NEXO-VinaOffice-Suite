import crypto from 'crypto';
import type pg from 'pg';
import { getPostgresPool, runInPgTransaction } from './postgresAdapter.js';
import { createMoney, moneyEquals, sumMoney, type SupportedCurrency } from './monetary.js';

/**
 * Real parameterized PostgreSQL repositories for NEXO Business OS V2.14.0.
 * Strictly NO string interpolation of untrusted inputs — all values use $1..$n bindings.
 */
export interface PgJournalLineInput {
  accountCode: string;
  debitMinor: bigint | number | string;
  creditMinor: bigint | number | string;
}

export class PgErpLedgerRepository {
  async postBalancedJournal(params: {
    tenantId: string;
    companyId: string;
    periodCode: string;
    sourceModule: string;
    sourceDocId?: string;
    currency?: SupportedCurrency;
    idempotencyKey: string;
    actorId: string;
    lines: PgJournalLineInput[];
  }) {
    const currency: SupportedCurrency = params.currency || 'VND';
    const debits = params.lines.map((l) => createMoney(l.debitMinor, currency));
    const credits = params.lines.map((l) => createMoney(l.creditMinor, currency));
    const totalDebit = sumMoney(debits, currency);
    const totalCredit = sumMoney(credits, currency);
    if (!moneyEquals(totalDebit, totalCredit)) {
      throw new Error(`UNBALANCED_JOURNAL: debit ${totalDebit.minorUnits} != credit ${totalCredit.minorUnits}`);
    }

    return runInPgTransaction(async (client: pg.PoolClient) => {
      const period = await client.query<{ status: string }>(
        'SELECT status FROM accounting_periods WHERE tenant_id = $1 AND company_id = $2 AND period_code = $3 FOR SHARE',
        [params.tenantId, params.companyId, params.periodCode]
      );
      if (period.rows[0] && period.rows[0].status !== 'open') {
        throw new Error(`ACCOUNTING_PERIOD_CLOSED: ${params.periodCode}`);
      }

      const id = `je_${crypto.randomBytes(6).toString('hex')}`;
      const entryCode = `BT-${params.periodCode.replace(/[^0-9]/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      await client.query(
        `INSERT INTO journal_entries
          (id, tenant_id, company_id, period_code, entry_code, source_module, source_doc_id, currency,
           total_debit_minor, total_credit_minor, status, idempotency_key, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'posted',$11,$12)`,
        [
          id,
          params.tenantId,
          params.companyId,
          params.periodCode,
          entryCode,
          params.sourceModule,
          params.sourceDocId || null,
          currency,
          totalDebit.minorUnits,
          totalCredit.minorUnits,
          params.idempotencyKey,
          params.actorId,
        ]
      );

      for (const l of params.lines) {
        await client.query(
          `INSERT INTO journal_lines
            (id, journal_entry_id, tenant_id, company_id, account_code, debit_minor, credit_minor)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            `jl_${crypto.randomBytes(6).toString('hex')}`,
            id,
            params.tenantId,
            params.companyId,
            l.accountCode,
            createMoney(l.debitMinor, currency).minorUnits,
            createMoney(l.creditMinor, currency).minorUnits,
          ]
        );
      }

      return { id, entryCode, totalDebitMinor: totalDebit.minorUnits, totalCreditMinor: totalCredit.minorUnits, currency };
    }, 'SERIALIZABLE');
  }

  async getTrialBalance(tenantId: string, companyId: string, periodCode?: string) {
    const pool = getPostgresPool();
    const res = periodCode
      ? await pool.query<{ account_code: string; debit: string; credit: string }>(
          `SELECT jl.account_code, COALESCE(SUM(jl.debit_minor), 0)::text AS debit, COALESCE(SUM(jl.credit_minor), 0)::text AS credit
           FROM journal_lines jl
           JOIN journal_entries je ON je.id = jl.journal_entry_id
           WHERE jl.tenant_id = $1 AND jl.company_id = $2 AND je.period_code = $3
           GROUP BY jl.account_code ORDER BY jl.account_code ASC`,
          [tenantId, companyId, periodCode]
        )
      : await pool.query<{ account_code: string; debit: string; credit: string }>(
          `SELECT account_code, COALESCE(SUM(debit_minor), 0)::text AS debit, COALESCE(SUM(credit_minor), 0)::text AS credit
           FROM journal_lines
           WHERE tenant_id = $1 AND company_id = $2
           GROUP BY account_code ORDER BY account_code ASC`,
          [tenantId, companyId]
        );
    return res.rows;
  }
}

export class PgInventoryRepository {
  async atomicAdjust(params: {
    tenantId: string;
    companyId: string;
    warehouseId: string;
    sku: string;
    lotCode?: string;
    deltaQty: number;
  }) {
    if (!Number.isFinite(params.deltaQty) || params.deltaQty === 0) {
      throw new Error('INVALID_DELTA_QTY');
    }
    const lotCode = params.lotCode || 'DEFAULT';
    return runInPgTransaction(async (client: pg.PoolClient) => {
      const wh = await client.query<{ allow_negative_stock: boolean }>(
        'SELECT allow_negative_stock FROM warehouses WHERE id = $1 AND tenant_id = $2 AND company_id = $3',
        [params.warehouseId, params.tenantId, params.companyId]
      );
      if (!wh.rows[0]) throw new Error('WAREHOUSE_NOT_FOUND');
      const allowNeg = Boolean(wh.rows[0].allow_negative_stock);

      const cur = await client.query<{ id: string; qty_on_hand: string; qty_reserved: string; revision: number }>(
        `SELECT id, qty_on_hand, qty_reserved, revision
         FROM inventory_balances
         WHERE tenant_id = $1 AND company_id = $2 AND warehouse_id = $3 AND sku = $4 AND lot_code = $5
         FOR UPDATE`,
        [params.tenantId, params.companyId, params.warehouseId, params.sku, lotCode]
      );

      const currentQty = cur.rows[0] ? Number(cur.rows[0].qty_on_hand) : 0;
      const nextQty = currentQty + params.deltaQty;
      if (!allowNeg && nextQty < 0) {
        throw new Error(`NEGATIVE_STOCK_BLOCKED: ${params.sku} (${currentQty} -> ${nextQty})`);
      }

      if (!cur.rows[0]) {
        const id = `inv_${crypto.randomBytes(6).toString('hex')}`;
        const ins = await client.query(
          `INSERT INTO inventory_balances (id, tenant_id, company_id, warehouse_id, sku, lot_code, qty_on_hand, qty_reserved, revision)
           VALUES ($1,$2,$3,$4,$5,$6,$7,0,1)
           RETURNING *`,
          [id, params.tenantId, params.companyId, params.warehouseId, params.sku, lotCode, nextQty]
        );
        return ins.rows[0];
      }

      const upd = await client.query(
        `UPDATE inventory_balances
         SET qty_on_hand = $1, revision = revision + 1, updated_at = NOW()
         WHERE id = $2 AND revision = $3
         RETURNING *`,
        [nextQty, cur.rows[0].id, cur.rows[0].revision]
      );
      if (!upd.rows[0]) throw new Error('OPTIMISTIC_CONCURRENCY_CONFLICT');
      return upd.rows[0];
    }, 'SERIALIZABLE');
  }
}

export class PgAuditLogRepository {
  async append(params: {
    tenantId?: string;
    companyId?: string;
    actorId: string;
    action: string;
    resourceType: string;
    resourceId?: string;
    requestId?: string;
    payload?: Record<string, unknown>;
  }) {
    const pool = getPostgresPool();
    const id = `aud_${crypto.randomBytes(6).toString('hex')}`;
    await pool.query(
      `INSERT INTO audit_logs (id, tenant_id, company_id, actor_id, action, resource_type, resource_id, request_id, payload_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)`,
      [
        id,
        params.tenantId || null,
        params.companyId || null,
        params.actorId,
        params.action,
        params.resourceType,
        params.resourceId || null,
        params.requestId || null,
        JSON.stringify(params.payload || {}),
      ]
    );
    return id;
  }
}

export class PgManualBillingRepository {
  async recordManualInvoice(params: {
    tenantId: string;
    planId: string;
    amountMinor: string;
    currency: string;
    paymentRef: string;
    approvedBy: string;
    notes?: string;
  }) {
    const pool = getPostgresPool();
    const id = `minv_${crypto.randomBytes(6).toString('hex')}`;
    await pool.query(
      `INSERT INTO billing_manual_invoices (id, tenant_id, plan_id, amount_minor, currency, payment_ref, approved_by, status, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'reconciled_pilot',$8)`,
      [id, params.tenantId, params.planId, params.amountMinor, params.currency, params.paymentRef, params.approvedBy, params.notes || null]
    );
    return id;
  }
}
