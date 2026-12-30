-- Rollback for Migration 004 (V3.3.0 / V3.3.1 Hardened)
BEGIN;

DROP TABLE IF EXISTS security_audit_logs;
DROP TABLE IF EXISTS optimistic_locks;
DROP TABLE IF EXISTS saas_subscription_events;
DROP TABLE IF EXISTS roar_master_batches;
DROP TABLE IF EXISTS workflow_events;
DROP TABLE IF EXISTS vinamail_signatures;
DROP TABLE IF EXISTS vinamail_templates;
DROP TABLE IF EXISTS vinamail_messages;
DROP TABLE IF EXISTS vinamail_accounts;

DELETE FROM schema_migrations WHERE version = '004_v330_enterprise_complete';

COMMIT;
