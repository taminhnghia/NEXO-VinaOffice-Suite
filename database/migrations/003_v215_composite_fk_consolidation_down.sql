-- Rollback script for 003_v215_composite_fk_consolidation.sql
BEGIN;

DROP TABLE IF EXISTS tenant_backup_verifications;
DROP TABLE IF EXISTS nexo_one_commission_ledger;
DROP TABLE IF EXISTS consolidation_eliminations;
DROP TABLE IF EXISTS intercompany_transactions;
DROP TABLE IF EXISTS budget_plans;
DROP INDEX IF EXISTS uq_warehouses_tenant_company_id;
DROP INDEX IF EXISTS uq_branches_tenant_company_id;
DROP INDEX IF EXISTS uq_companies_tenant_id;
DELETE FROM schema_migrations WHERE version = '003_v215_composite_fk_consolidation';

COMMIT;
