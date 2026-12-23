-- NEXO BUSINESS OS V2.15.0 — Migration 003
-- Composite tenant/company constraints, Group Consolidation, Budget vs Actual,
-- NEXO One Commission Ledger (payouts disabled), and Backup Drill Verification Log.
-- Additive migration — does NOT modify migrations 001 or 002.

BEGIN;

-- Composite uniqueness enabling strict tenant-scoped FK enforcement
CREATE UNIQUE INDEX IF NOT EXISTS uq_companies_tenant_id ON companies (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_tenant_company_id ON branches (tenant_id, company_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_warehouses_tenant_company_id ON warehouses (tenant_id, company_id, id);

CREATE TABLE IF NOT EXISTS budget_plans (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  company_id VARCHAR(64) NOT NULL,
  period_code VARCHAR(16) NOT NULL,
  cost_center_code VARCHAR(40) NOT NULL DEFAULT 'GENERAL',
  account_code VARCHAR(24) NOT NULL,
  budget_minor BIGINT NOT NULL CHECK (budget_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  status VARCHAR(24) NOT NULL CHECK (status IN ('draft','approved','locked')),
  approved_by VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (tenant_id, company_id) REFERENCES companies (tenant_id, id),
  UNIQUE (tenant_id, company_id, period_code, cost_center_code, account_code)
);

CREATE TABLE IF NOT EXISTS intercompany_transactions (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  from_company_id VARCHAR(64) NOT NULL,
  to_company_id VARCHAR(64) NOT NULL,
  period_code VARCHAR(16) NOT NULL,
  doc_number VARCHAR(64) NOT NULL,
  txn_type VARCHAR(32) NOT NULL CHECK (txn_type IN ('ic_sale','ic_purchase','ic_receivable','ic_payable','ic_loan')),
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  reporting_amount_minor BIGINT NOT NULL CHECK (reporting_amount_minor > 0),
  fx_rate_used NUMERIC(20, 8) NOT NULL DEFAULT 1,
  reconcile_status VARCHAR(24) NOT NULL CHECK (reconcile_status IN ('open','matched','eliminated','disputed')),
  idempotency_key VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (from_company_id <> to_company_id),
  FOREIGN KEY (tenant_id, from_company_id) REFERENCES companies (tenant_id, id),
  FOREIGN KEY (tenant_id, to_company_id) REFERENCES companies (tenant_id, id),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS consolidation_eliminations (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  period_code VARCHAR(16) NOT NULL,
  intercompany_txn_id VARCHAR(64) REFERENCES intercompany_transactions(id),
  debit_account VARCHAR(24) NOT NULL,
  credit_account VARCHAR(24) NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  reporting_currency CHAR(3) NOT NULL DEFAULT 'VND',
  basis VARCHAR(40) NOT NULL DEFAULT 'MANAGEMENT_AGGREGATION',
  posted_by VARCHAR(128) NOT NULL,
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, intercompany_txn_id)
);

-- NEXO One referral & commission ledger (NO automated payouts enabled)
CREATE TABLE IF NOT EXISTS nexo_one_commission_ledger (
  id VARCHAR(64) PRIMARY KEY,
  partner_id VARCHAR(64) NOT NULL,
  referral_code VARCHAR(64) NOT NULL,
  source_event_id VARCHAR(64) REFERENCES nexo_one_events(id),
  tenant_id VARCHAR(64),
  plan_id VARCHAR(32),
  eligible_basis_minor BIGINT NOT NULL DEFAULT 0 CHECK (eligible_basis_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  status VARCHAR(24) NOT NULL CHECK (status IN ('pending_review','eligible','hold','voided')),
  idempotency_key VARCHAR(160) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tenant_backup_verifications (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  backup_sha256 CHAR(64) NOT NULL,
  encryption_algo VARCHAR(32) NOT NULL DEFAULT 'AES-256-GCM',
  drill_status VARCHAR(24) NOT NULL CHECK (drill_status IN ('verified_staging','failed','pending')),
  measured_rto_seconds INTEGER,
  measured_rpo_seconds INTEGER,
  verified_by VARCHAR(128) NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (version, checksum)
VALUES ('003_v215_composite_fk_consolidation', 'v2.15.0-initial')
ON CONFLICT (version) DO NOTHING;

COMMIT;
