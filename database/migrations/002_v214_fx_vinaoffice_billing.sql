-- NEXO BUSINESS OS V2.14.0 — FX Rates, VinaOffice Persistence, Manual Pilot Billing & Migration Checkpoints

BEGIN;

CREATE TABLE IF NOT EXISTS exchange_rates (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  base_currency CHAR(3) NOT NULL,
  quote_currency CHAR(3) NOT NULL,
  rate_numeric NUMERIC(20, 8) NOT NULL CHECK (rate_numeric > 0),
  effective_date DATE NOT NULL,
  source VARCHAR(64) NOT NULL DEFAULT 'manual',
  created_by VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, base_currency, quote_currency, effective_date)
);

CREATE TABLE IF NOT EXISTS vinaoffice_documents (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  company_id VARCHAR(64) NOT NULL REFERENCES companies(id),
  app_type VARCHAR(32) NOT NULL CHECK (app_type IN ('vinadoc','vinasheet','vinaslide','vinapdf','vinabook','vinachat','vinatask','vinaboard','vinasnap','vinamood','sme_studio')),
  title VARCHAR(240) NOT NULL,
  linked_erp_module VARCHAR(64),
  linked_erp_doc_id VARCHAR(80),
  visibility VARCHAR(24) NOT NULL DEFAULT 'company' CHECK (visibility IN ('company','department','restricted')),
  current_version INTEGER NOT NULL DEFAULT 1,
  storage_ref VARCHAR(512),
  created_by VARCHAR(128) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vinaoffice_docs_scope ON vinaoffice_documents (tenant_id, company_id, app_type);

CREATE TABLE IF NOT EXISTS vinaoffice_document_versions (
  id VARCHAR(64) PRIMARY KEY,
  document_id VARCHAR(64) NOT NULL REFERENCES vinaoffice_documents(id),
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  version_number INTEGER NOT NULL,
  content_sha256 CHAR(64) NOT NULL,
  storage_ref VARCHAR(512) NOT NULL,
  created_by VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, version_number)
);

-- Admin-approved manual invoice & pilot activation ledger (NEVER stores card details!)
CREATE TABLE IF NOT EXISTS billing_manual_invoices (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL REFERENCES tenants(id),
  plan_id VARCHAR(32) NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'VND',
  payment_ref VARCHAR(120) NOT NULL UNIQUE,
  approved_by VARCHAR(128) NOT NULL,
  status VARCHAR(32) NOT NULL CHECK (status IN ('pending_reconciliation','reconciled_pilot','active_paid','voided')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS migration_checkpoints (
  module_id VARCHAR(64) PRIMARY KEY,
  status VARCHAR(32) NOT NULL CHECK (status IN ('pending','dry_run_ok','reconciled','cutover_complete','rolled_back')),
  source_count INTEGER NOT NULL DEFAULT 0,
  target_count INTEGER NOT NULL DEFAULT 0,
  source_checksum VARCHAR(64),
  approved_by VARCHAR(128),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (version, checksum)
VALUES ('002_v214_fx_vinaoffice_billing', 'v2.14.0-initial')
ON CONFLICT (version) DO NOTHING;

COMMIT;
