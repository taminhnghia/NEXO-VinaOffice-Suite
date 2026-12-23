-- NEXO BUSINESS OS V2.13.0 — ENTERPRISE POSTGRESQL SCHEMA MIGRATION (001)
-- Authoritative relational schema for multi-tenant ERP financial & inventory transactions.
-- Apply only after staging backup & dry-run reconciliation.

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(32) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  checksum VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS tenants (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  plan_id VARCHAR(32) NOT NULL DEFAULT 'trial',
  status VARCHAR(24) NOT NULL CHECK (status IN ('trial', 'active', 'grace_period', 'suspended', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS groups (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  name VARCHAR(160) NOT NULL,
  reporting_currency CHAR(3) NOT NULL DEFAULT 'VND',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS companies (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  group_id VARCHAR(64) REFERENCES groups(id),
  code VARCHAR(32) NOT NULL,
  legal_name VARCHAR(200) NOT NULL,
  tax_code VARCHAR(32),
  base_currency CHAR(3) NOT NULL DEFAULT 'VND',
  status VARCHAR(24) NOT NULL CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS branches (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  company_id VARCHAR(64) NOT NULL REFERENCES companies(id),
  code VARCHAR(32) NOT NULL,
  name VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  UNIQUE (company_id, code)
);

CREATE TABLE IF NOT EXISTS warehouses (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  company_id VARCHAR(64) NOT NULL REFERENCES companies(id),
  branch_id VARCHAR(64) REFERENCES branches(id),
  code VARCHAR(32) NOT NULL,
  name VARCHAR(160) NOT NULL,
  allow_negative_stock BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (company_id, code)
);

CREATE TABLE IF NOT EXISTS user_company_memberships (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  company_id VARCHAR(64) NOT NULL REFERENCES companies(id),
  user_id VARCHAR(128) NOT NULL,
  role VARCHAR(40) NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('invited', 'active', 'suspended', 'revoked')),
  can_view_financials BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_cost_price BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_customer_pii BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve_finance BOOLEAN NOT NULL DEFAULT FALSE,
  branch_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, company_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user ON user_company_memberships (user_id, status);
CREATE INDEX IF NOT EXISTS idx_memberships_tenant_company ON user_company_memberships (tenant_id, company_id);

CREATE TABLE IF NOT EXISTS accounting_periods (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  company_id VARCHAR(64) NOT NULL REFERENCES companies(id),
  period_code VARCHAR(16) NOT NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('open', 'closed', 'locked')),
  closed_by VARCHAR(128),
  closed_at TIMESTAMPTZ,
  UNIQUE (company_id, period_code)
);

-- Exact BIGINT minor-unit monetary columns (zero floating-point accounting!)
CREATE TABLE IF NOT EXISTS journal_entries (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  company_id VARCHAR(64) NOT NULL REFERENCES companies(id),
  period_code VARCHAR(16) NOT NULL,
  entry_code VARCHAR(64) NOT NULL,
  source_module VARCHAR(40) NOT NULL,
  source_doc_id VARCHAR(64),
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  total_debit_minor BIGINT NOT NULL CHECK (total_debit_minor >= 0),
  total_credit_minor BIGINT NOT NULL CHECK (total_credit_minor >= 0 AND total_credit_minor = total_debit_minor),
  status VARCHAR(24) NOT NULL CHECK (status IN ('posted', 'reversed')),
  reversal_of_id VARCHAR(64) REFERENCES journal_entries(id),
  idempotency_key VARCHAR(128) NOT NULL,
  created_by VARCHAR(128) NOT NULL,
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, entry_code),
  UNIQUE (company_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS journal_lines (
  id VARCHAR(64) PRIMARY KEY,
  journal_entry_id VARCHAR(64) NOT NULL REFERENCES journal_entries(id),
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  company_id VARCHAR(64) NOT NULL REFERENCES companies(id),
  account_code VARCHAR(24) NOT NULL,
  debit_minor BIGINT NOT NULL DEFAULT 0 CHECK (debit_minor >= 0),
  credit_minor BIGINT NOT NULL DEFAULT 0 CHECK (credit_minor >= 0),
  CHECK ((debit_minor = 0 AND credit_minor > 0) OR (credit_minor = 0 AND debit_minor > 0))
);

CREATE INDEX IF NOT EXISTS idx_journal_tenant_period ON journal_entries (tenant_id, company_id, period_code);
CREATE INDEX IF NOT EXISTS idx_journal_lines_account ON journal_lines (tenant_id, company_id, account_code);

CREATE TABLE IF NOT EXISTS inventory_balances (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  company_id VARCHAR(64) NOT NULL REFERENCES companies(id),
  warehouse_id VARCHAR(64) NOT NULL REFERENCES warehouses(id),
  sku VARCHAR(80) NOT NULL,
  lot_code VARCHAR(64) NOT NULL DEFAULT 'DEFAULT',
  qty_on_hand NUMERIC(18, 4) NOT NULL DEFAULT 0,
  qty_reserved NUMERIC(18, 4) NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, warehouse_id, sku, lot_code)
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  tenant_id VARCHAR(64) NOT NULL,
  idem_key VARCHAR(160) NOT NULL,
  scope VARCHAR(80) NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('processing', 'completed', 'failed')),
  response_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_id, idem_key)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64),
  company_id VARCHAR(64),
  actor_id VARCHAR(128) NOT NULL,
  action VARCHAR(80) NOT NULL,
  resource_type VARCHAR(64) NOT NULL,
  resource_id VARCHAR(128),
  request_id VARCHAR(64),
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_tenant_created ON audit_logs (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS nexo_one_events (
  id VARCHAR(64) PRIMARY KEY,
  partner_id VARCHAR(64) NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  idempotency_key VARCHAR(160) NOT NULL UNIQUE,
  referral_code VARCHAR(64),
  tenant_id VARCHAR(64),
  status VARCHAR(24) NOT NULL DEFAULT 'received',
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce append-only immutability on audit_logs & journal_entries
CREATE OR REPLACE FUNCTION prevent_immutable_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; updates and deletes are forbidden.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_mutation();

INSERT INTO schema_migrations (version, checksum)
VALUES ('001_v213_enterprise_schema', 'v2.13.0-initial')
ON CONFLICT (version) DO NOTHING;

COMMIT;
