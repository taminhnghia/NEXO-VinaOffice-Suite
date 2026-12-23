import crypto from 'crypto';

export type MasterDataEntityType =
  | 'product'
  | 'customer'
  | 'supplier'
  | 'employee'
  | 'warehouse'
  | 'uom'
  | 'price_list'
  | 'tax'
  | 'chart_of_accounts'
  | 'cost_center';

export const MASTER_DATA_TYPES: MasterDataEntityType[] = [
  'product',
  'customer',
  'supplier',
  'employee',
  'warehouse',
  'uom',
  'price_list',
  'tax',
  'chart_of_accounts',
  'cost_center',
];

export interface MasterDataChangeEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: 'create' | 'update' | 'override' | 'approve' | 'reject' | 'import';
  summary: string;
  timestamp: string;
}

export interface MasterDataRecord {
  id: string;
  tenantId: string;
  groupId: string;
  entityType: MasterDataEntityType;
  code: string;
  name: string;
  scope: 'group_shared' | 'company_override';
  companyId?: string;
  parentMasterId?: string;
  attributes: Record<string, string | number | boolean>;
  status: 'pending_approval' | 'approved' | 'rejected' | 'archived';
  createdBy: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
  history: MasterDataChangeEntry[];
}

export interface MasterDataDuplicateCandidate {
  existingId: string;
  code: string;
  name: string;
  reason: 'exact_code' | 'normalized_name' | 'matching_tax_or_phone';
}

const normalizeKey = (s: unknown) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

export function detectMasterDataDuplicates(
  existing: MasterDataRecord[],
  candidate: {
    tenantId: string;
    entityType: MasterDataEntityType;
    code: string;
    name: string;
    companyId?: string;
    attributes?: Record<string, string | number | boolean>;
  }
): MasterDataDuplicateCandidate[] {
  const codeNorm = normalizeKey(candidate.code);
  const nameNorm = normalizeKey(candidate.name);
  const taxNorm = normalizeKey(candidate.attributes?.taxCode);
  const phoneNorm = normalizeKey(candidate.attributes?.phone);
  const hits: MasterDataDuplicateCandidate[] = [];

  for (const row of existing) {
    if (row.tenantId !== candidate.tenantId || row.entityType !== candidate.entityType || row.status === 'archived') {
      continue;
    }
    if (candidate.companyId && row.scope === 'company_override' && row.companyId !== candidate.companyId) {
      continue;
    }
    if (codeNorm && normalizeKey(row.code) === codeNorm) {
      hits.push({ existingId: row.id, code: row.code, name: row.name, reason: 'exact_code' });
      continue;
    }
    if (nameNorm.length >= 3 && normalizeKey(row.name) === nameNorm) {
      hits.push({ existingId: row.id, code: row.code, name: row.name, reason: 'normalized_name' });
      continue;
    }
    const rTax = normalizeKey(row.attributes?.taxCode);
    const rPhone = normalizeKey(row.attributes?.phone);
    if ((taxNorm.length >= 8 && taxNorm === rTax) || (phoneNorm.length >= 8 && phoneNorm === rPhone)) {
      hits.push({ existingId: row.id, code: row.code, name: row.name, reason: 'matching_tax_or_phone' });
    }
  }
  return hits;
}

export function previewMasterDataImport(
  existing: MasterDataRecord[],
  tenantId: string,
  entityType: MasterDataEntityType,
  rows: Array<Record<string, unknown>>,
  mapping: { codeField: string; nameField: string; taxField?: string; phoneField?: string }
): {
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  errorRows: number;
  preview: Array<{
    rowIndex: number;
    code: string;
    name: string;
    status: 'ready' | 'duplicate' | 'error';
    issues: string[];
  }>;
} {
  let validRows = 0;
  let duplicateRows = 0;
  let errorRows = 0;
  const preview = rows.slice(0, 100).map((r, idx) => {
    const code = String(r[mapping.codeField] ?? '').trim().slice(0, 40);
    const name = String(r[mapping.nameField] ?? '').trim().slice(0, 160);
    const issues: string[] = [];
    if (code.length < 2) issues.push('Mã (code) quá ngắn');
    if (name.length < 2) issues.push('Tên (name) quá ngắn');
    if (issues.length > 0) {
      errorRows += 1;
      return { rowIndex: idx + 1, code, name, status: 'error' as const, issues };
    }
    const attrs: Record<string, string> = {};
    if (mapping.taxField && r[mapping.taxField]) attrs.taxCode = String(r[mapping.taxField]).trim();
    if (mapping.phoneField && r[mapping.phoneField]) attrs.phone = String(r[mapping.phoneField]).trim();
    const dups = detectMasterDataDuplicates(existing, { tenantId, entityType, code, name, attributes: attrs });
    if (dups.length > 0) {
      duplicateRows += 1;
      return {
        rowIndex: idx + 1,
        code,
        name,
        status: 'duplicate' as const,
        issues: dups.map((d) => `Trùng (${d.reason}): ${d.code}`),
      };
    }
    validRows += 1;
    return { rowIndex: idx + 1, code, name, status: 'ready' as const, issues: [] };
  });

  return { totalRows: rows.length, validRows, duplicateRows, errorRows, preview };
}

export function createHistoryEntry(
  actorId: string,
  actorName: string,
  action: MasterDataChangeEntry['action'],
  summary: string
): MasterDataChangeEntry {
  return {
    id: `mdh_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    actorId,
    actorName,
    action,
    summary,
    timestamp: new Date().toISOString(),
  };
}
