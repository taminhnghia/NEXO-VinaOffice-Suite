-- Rollback script for 001_v213_enterprise_schema.sql
-- WARNING: Destructive. Execute ONLY on isolated staging or after verified backup.

BEGIN;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
DROP FUNCTION IF EXISTS prevent_immutable_mutation();
DROP TABLE IF EXISTS nexo_one_events;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS idempotency_keys;
DROP TABLE IF EXISTS inventory_balances;
DROP TABLE IF EXISTS journal_lines;
DROP TABLE IF EXISTS journal_entries;
DROP TABLE IF EXISTS accounting_periods;
DROP TABLE IF EXISTS user_company_memberships;
DROP TABLE IF EXISTS warehouses;
DROP TABLE IF EXISTS branches;
DROP TABLE IF EXISTS companies;
DROP TABLE IF EXISTS groups;
DROP TABLE IF EXISTS tenants;
DELETE FROM schema_migrations WHERE version = '001_v213_enterprise_schema';

COMMIT;
