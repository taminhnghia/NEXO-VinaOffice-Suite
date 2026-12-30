-- NEXO Business OS x VinaOffice — Migration 004 (V3.3.0 / V3.3.1 Hardened)
-- Adds durable tenant-isolated schemas for VinaMail, unified business workflow events,
-- ROAR Coffee batch traceability, SaaS payment event deduplication, optimistic locks,
-- and hash-chained security audit logs.
-- V3.3.1 hardening: wrapped in transaction, added composite tenant-scoped foreign keys
-- preventing cross-tenant VinaMail account/message/signature links, non-empty tenant checks,
-- and schema_migrations ledger registration matching migrations 001-003.

BEGIN;

CREATE TABLE IF NOT EXISTS vinamail_accounts (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL CHECK (btrim(tenant_id) <> ''),
  company_id VARCHAR(64),
  owner_sub VARCHAR(128) NOT NULL,
  scope VARCHAR(24) NOT NULL CHECK (scope IN ('personal', 'organizational', 'shared_department')),
  department VARCHAR(64),
  provider VARCHAR(24) NOT NULL CHECK (provider IN ('gmail_oauth', 'microsoft_graph', 'imap_smtp', 'demo_local')),
  email_address VARCHAR(254) NOT NULL,
  display_name VARCHAR(160) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'disabled_until_configured'
    CHECK (status IN ('active', 'disabled_until_configured', 'token_expired', 'revoked', 'error')),
  encrypted_credentials TEXT,
  credential_key_id VARCHAR(48),
  is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, email_address),
  UNIQUE (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS idx_vinamail_accounts_tenant_owner ON vinamail_accounts (tenant_id, owner_sub);
CREATE INDEX IF NOT EXISTS idx_vinamail_accounts_scope ON vinamail_accounts (tenant_id, scope, status);

CREATE TABLE IF NOT EXISTS vinamail_messages (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL CHECK (btrim(tenant_id) <> ''),
  account_id VARCHAR(64) NOT NULL,
  thread_id VARCHAR(64) NOT NULL,
  folder VARCHAR(24) NOT NULL DEFAULT 'inbox'
    CHECK (folder IN ('inbox', 'sent', 'drafts', 'archive', 'spam', 'trash', 'scheduled')),
  direction VARCHAR(16) NOT NULL CHECK (direction IN ('inbound', 'outbound', 'draft')),
  sender_address VARCHAR(254) NOT NULL,
  sender_name VARCHAR(160),
  to_addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  cc_addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  bcc_addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  subject VARCHAR(500) NOT NULL,
  body_text TEXT NOT NULL,
  snippet VARCHAR(320),
  labels JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  is_starred BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_to VARCHAR(128),
  internal_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_entity_type VARCHAR(32)
    CHECK (linked_entity_type IS NULL OR linked_entity_type IN ('lead', 'order', 'quotation', 'invoice', 'task', 'calendar', 'project', 'customer', 'supplier')),
  linked_entity_id VARCHAR(64),
  scheduled_send_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (tenant_id, account_id) REFERENCES vinamail_accounts (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_vinamail_messages_tenant_folder ON vinamail_messages (tenant_id, folder, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vinamail_messages_account_thread ON vinamail_messages (tenant_id, account_id, thread_id);
CREATE INDEX IF NOT EXISTS idx_vinamail_messages_entity ON vinamail_messages (tenant_id, linked_entity_type, linked_entity_id);

CREATE TABLE IF NOT EXISTS vinamail_templates (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL CHECK (btrim(tenant_id) <> ''),
  owner_sub VARCHAR(128) NOT NULL,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'general',
  subject_template VARCHAR(500) NOT NULL,
  body_template TEXT NOT NULL,
  is_shared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vinamail_templates_tenant ON vinamail_templates (tenant_id, is_shared);

CREATE TABLE IF NOT EXISTS vinamail_signatures (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL CHECK (btrim(tenant_id) <> ''),
  account_id VARCHAR(64),
  owner_sub VARCHAR(128) NOT NULL,
  label VARCHAR(120) NOT NULL,
  signature_text TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (tenant_id, account_id) REFERENCES vinamail_accounts (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_vinamail_signatures_tenant_account ON vinamail_signatures (tenant_id, account_id);

CREATE TABLE IF NOT EXISTS workflow_events (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL CHECK (btrim(tenant_id) <> ''),
  company_id VARCHAR(64),
  workflow_type VARCHAR(48) NOT NULL
    CHECK (workflow_type IN (
      'lead_to_cash',
      'procure_to_pay',
      'plan_to_produce',
      'hire_to_onboard',
      'email_to_crm_task',
      'project_to_finance'
    )),
  stage VARCHAR(64) NOT NULL,
  idempotency_key VARCHAR(160) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  actor_sub VARCHAR(128) NOT NULL,
  required_permission VARCHAR(64),
  summary_vi VARCHAR(500) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_workflow_events_entity ON workflow_events (tenant_id, entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workflow_events_type ON workflow_events (tenant_id, workflow_type, created_at DESC);

CREATE TABLE IF NOT EXISTS roar_master_batches (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL CHECK (btrim(tenant_id) <> ''),
  batch_code VARCHAR(64) NOT NULL,
  sku VARCHAR(64) NOT NULL,
  bom_code VARCHAR(64),
  raw_lot_code VARCHAR(64),
  quantity_kg NUMERIC(18, 4) NOT NULL CHECK (quantity_kg >= 0),
  yield_pct NUMERIC(6, 2) CHECK (yield_pct IS NULL OR (yield_pct >= 0 AND yield_pct <= 100)),
  qc_status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (qc_status IN ('pending', 'passed', 'quarantine', 'rejected')),
  unit_cost_vnd NUMERIC(18, 2) CHECK (unit_cost_vnd IS NULL OR unit_cost_vnd >= 0),
  is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, batch_code)
);
CREATE INDEX IF NOT EXISTS idx_roar_batches_tenant_sku ON roar_master_batches (tenant_id, sku, qc_status);

CREATE TABLE IF NOT EXISTS saas_subscription_events (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL CHECK (btrim(tenant_id) <> ''),
  provider VARCHAR(32) NOT NULL CHECK (provider IN ('payos', 'nexo_one', 'manual_owner')),
  environment VARCHAR(16) NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox', 'live')),
  event_id VARCHAR(128) NOT NULL,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  event_type VARCHAR(64) NOT NULL,
  amount_vnd NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (amount_vnd >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'applied', 'rejected', 'duplicate')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, environment, event_id)
);

CREATE TABLE IF NOT EXISTS optimistic_locks (
  tenant_id VARCHAR(64) NOT NULL CHECK (btrim(tenant_id) <> ''),
  resource_key VARCHAR(160) NOT NULL,
  revision BIGINT NOT NULL DEFAULT 1,
  updated_by VARCHAR(128) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, resource_key)
);

CREATE TABLE IF NOT EXISTS security_audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64),
  actor_sub VARCHAR(128) NOT NULL,
  action VARCHAR(96) NOT NULL,
  outcome VARCHAR(16) NOT NULL CHECK (outcome IN ('allow', 'deny', 'error')),
  resource_type VARCHAR(48),
  resource_id VARCHAR(96),
  reason TEXT,
  chain_hash VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_security_audit_tenant_time ON security_audit_logs (tenant_id, created_at DESC);

INSERT INTO schema_migrations (version, checksum)
VALUES ('004_v330_enterprise_complete', 'v3.3.1-composite-fk')
ON CONFLICT (version) DO NOTHING;

COMMIT;
