import type { RealtimeConfigStatus } from '../realtime/realtimeProvider.js';

export interface VinaOfficeCollaborationStatus {
  ok: true;
  modules: string[];
  storageBackend: string;
  persistentDocumentStorage: boolean;
  realtimeMode: RealtimeConfigStatus['mode'];
  degradedModeActive: boolean;
  degradedReason?: string;
  externalRealtimeRequiredForLivePresence: boolean;
  requiredEnvVar: string;
  capabilities: {
    documentsVersionHistory: boolean;
    rbacCompanyScopedSharing: boolean;
    erpWorkflowBridge: boolean;
    pollingFallbackEnabled: boolean;
    signedFileAccess: boolean;
    tenantCacheIsolationOnSwitch: boolean;
    internalApprovalVsLegalDigitalSignature: 'distinct';
  };
  erpLinkDomains: Array<'customer' | 'supplier' | 'employee' | 'project' | 'contract' | 'order' | 'invoice'>;
  unifiedWorkspaceFeatures: string[];
  noticeVi: string;
}

export function buildVinaOfficeCollaborationStatus(params: {
  realtimeConfig: RealtimeConfigStatus;
  storageBackend: string;
  objectStorageConfigured: boolean;
}): VinaOfficeCollaborationStatus {
  const degraded = params.realtimeConfig.mode === 'graceful_polling_fallback';
  return {
    ok: true,
    modules: [
      'vinadoc',
      'vinasheet',
      'vinaslide',
      'vinapdf',
      'vinaboard',
      'vinavault',
      'vinatask',
      'vinabook',
      'vinachat',
      'vinasnap',
      'vinamood',
    ],
    storageBackend: params.storageBackend,
    persistentDocumentStorage: params.objectStorageConfigured || params.storageBackend === 'postgres',
    realtimeMode: params.realtimeConfig.mode,
    degradedModeActive: degraded,
    ...(degraded
      ? {
          degradedReason:
            'Môi trường serverless không duy trì kết nối WebSocket liên tục; hệ thống đang dùng cơ chế polling an toàn.',
        }
      : {}),
    externalRealtimeRequiredForLivePresence: degraded,
    requiredEnvVar: 'NEXO_REALTIME_WS_URL',
    capabilities: {
      documentsVersionHistory: true,
      rbacCompanyScopedSharing: true,
      erpWorkflowBridge: true,
      pollingFallbackEnabled: true,
      signedFileAccess: true,
      tenantCacheIsolationOnSwitch: true,
      internalApprovalVsLegalDigitalSignature: 'distinct',
    },
    erpLinkDomains: ['customer', 'supplier', 'employee', 'project', 'contract', 'order', 'invoice'],
    unifiedWorkspaceFeatures: [
      'globalSearch',
      'recentFiles',
      'sharedDocuments',
      'permissions',
      'versionHistory',
      'commentsMentions',
      'approvals',
      'notifications',
      'aiAssist',
    ],
    noticeVi: degraded
      ? 'Chế độ hạ cấp an toàn đang bật cho cộng tác thời gian thực. Cấu hình NEXO_REALTIME_WS_URL để bật đồng bộ tức thì.'
      : 'VinaOffice đã sẵn sàng chế độ cộng tác và liên thông ERP.',
  };
}
