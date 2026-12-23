-- Rollback script for 002_v214_fx_vinaoffice_billing.sql
BEGIN;

DROP TABLE IF EXISTS migration_checkpoints;
DROP TABLE IF EXISTS billing_manual_invoices;
DROP TABLE IF EXISTS vinaoffice_document_versions;
DROP TABLE IF EXISTS vinaoffice_documents;
DROP TABLE IF EXISTS exchange_rates;
DELETE FROM schema_migrations WHERE version = '002_v214_fx_vinaoffice_billing';

COMMIT;
