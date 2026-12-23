# NEXO V2.13.0 — Firestore Rules Emulator Test Specification

Run inside a CI runner with Java + Firebase CLI installed:
```bash
firebase emulators:exec --only firestore "npx tsx --test tests/firestore-rules.emulator.test.mjs"
```

## Mandatory Acceptance Matrix
1. **Tenant Isolation**: Tenant A member attempting `get`/`list`/`create`/`update`/`delete` on `/tenants/tenant_b/**` → **DENY**.
2. **Company Isolation**: Member assigned to `company_a1` attempting to read `/tenants/tenant_a/companies/company_a2/orders/o1` → **DENY**.
3. **Suspended Membership**: Member with `status == 'suspended'` or `'revoked'` reading any tenant document → **DENY**.
4. **Unauthorized Role Escalation**: Non-admin member updating own `/tenants/t1/members/{uid}` role to `group_ceo` or `status` to `active` → **DENY**.
5. **Email Fallback Removed**: User whose email matches a legacy hardcoded admin email but lacks `/admins/{uid}` → **DENY** on platform-admin reads/writes.
6. **Unauthorized Document Sharing**: Setting invalid `visibility` or cross-tenant `tenantId` on `/documents/{docId}` → **DENY**.
7. **Attachment Access**: Cross-tenant read/create on `/attachments/{attId}` → **DENY**.
8. **Export Restrictions**: Non-admin listing `/tenants/{t}/audit_logs` → **DENY**.
9. **Append-Only Audit Logs**: Any client `update` or `delete` on `/tenants/{t}/audit_logs/{logId}` → **DENY**.
