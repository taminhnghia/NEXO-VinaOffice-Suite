/**
 * Unified typed domain repository interfaces for NEXO Business OS V2.13.0.
 * Allows seamless cutover between StorageAdapter (KV/dev), PostgreSQL (financial ledger),
 * and Firestore (collaboration/docs) without rewriting business logic.
 */
export interface RepoQueryScope {
  tenantId: string;
  companyId?: string;
  branchId?: string;
}

export interface TransactionContext {
  readonly transactionId: string;
  readonly startedAt: string;
  readonly isolation: 'read_committed' | 'serializable';
}

export interface IdempotencyRecord<T = unknown> {
  key: string;
  tenantId: string;
  status: 'processing' | 'completed' | 'failed';
  response?: T;
  createdAt: string;
  expiresAt: string;
}

export interface BaseDomainRepository<T extends { id: string; tenantId?: string }> {
  findById(scope: RepoQueryScope, id: string): Promise<T | null>;
  list(scope: RepoQueryScope, opts?: { limit?: number; cursor?: string }): Promise<{ items: T[]; nextCursor?: string }>;
  save(scope: RepoQueryScope, entity: T, opts?: { expectedRevision?: number; actorId?: string }): Promise<T>;
  delete(scope: RepoQueryScope, id: string, actorId: string): Promise<boolean>;
}

export interface EnterpriseRepositoryRegistry {
  readonly backend: 'postgresql' | 'upstash_redis_kv' | 'local_fs_dev' | 'hybrid';
  readonly supportsAcidTransactions: boolean;
  runInTransaction<R>(fn: (tx: TransactionContext) => Promise<R>, isolation?: 'read_committed' | 'serializable'): Promise<R>;
  checkAndReserveIdempotency<T>(tenantId: string, key: string, ttlSeconds: number): Promise<{ acquired: boolean; existing?: IdempotencyRecord<T> }>;
  completeIdempotency<T>(tenantId: string, key: string, response: T): Promise<void>;
  healthCheck(): Promise<{ ok: boolean; backend: string; latencyMs: number; note?: string }>;
}

export type MigrationModuleId =
  | 'auth_memberships'
  | 'tenants_companies'
  | 'master_data'
  | 'sales_purchasing'
  | 'inventory_warehouses'
  | 'finance_gl'
  | 'hrm_payroll'
  | 'crm_customers'
  | 'vinaoffice_documents'
  | 'billing_subscriptions'
  | 'audit_logs'
  | 'notifications_automation';

export const MIGRATION_PRIORITY_ORDER: MigrationModuleId[] = [
  'auth_memberships',
  'tenants_companies',
  'master_data',
  'sales_purchasing',
  'inventory_warehouses',
  'finance_gl',
  'hrm_payroll',
  'crm_customers',
  'vinaoffice_documents',
  'billing_subscriptions',
  'audit_logs',
  'notifications_automation',
];
