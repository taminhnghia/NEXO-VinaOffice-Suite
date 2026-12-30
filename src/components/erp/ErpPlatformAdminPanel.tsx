import React, { useEffect, useState } from 'react';
import { ShieldCheck, Database, Activity, AlertTriangle, RefreshCw, Server, Lock, CheckCircle2, PlugZap, Copy, Check } from 'lucide-react';
import { apiClient } from '../../utils/apiClient';
import { memberAuthFetch } from '../../utils/memberAuth';

interface PlatformOverviewData {
  ok: boolean;
  generatedAt: string;
  tenants: { total: number; active: number };
  companies: { total: number; active: number };
  storage: { backend: string; durable: boolean; distributedCas?: boolean; warning?: string };
  securityTelemetry: { totalClassifiedHits: number; unclassifiedBlocked: number; scopeConflictsRejected: number; legacyUnauthObserved: number; breakGlassCount: number };
  migrationInventory: { totalApiRoutes?: number; unclassifiedRoutes?: number; readJsonFileCalls?: number; writeJsonFileCalls?: number } | null;
  openIncidents: number;
  secretsConfigured: Record<string, boolean>;
  realtime: { mode: string };
}

interface InfraCheck {
  id: string;
  label: string;
  requiredForCommercial: boolean;
  status: 'not_configured' | 'configured_unverified' | 'connected_verified' | 'degraded' | 'error';
  canonicalStatus?: 'NOT_CONFIGURED' | 'CONFIGURED_NOT_VERIFIED' | 'CONNECTED_VERIFIED' | 'DEGRADED' | 'FAILED';
  latencyMs?: number;
  lastCheckedAt?: string;
  detail: string;
  setupHint: string;
  remediationVi?: string;
  configUrl?: string;
  serverlessCompatible?: boolean;
  envVars?: string[];
  requiredEnvVars?: string[];
  optionalEnvVars?: string[];
  envVarFormatExamples?: Record<string, string>;
  setupStepsVi?: string[];
  ownerActionVi?: string;
  deploymentEnvironment?: string;
  wizardStep?: number;
  estimatedMonthlyCostTier?: string;
  lastVerifiedAt?: string;
  errorDiagnosis?: string;
}

interface InfraReport {
  version?: string;
  mode: string;
  releaseChannel?: string;
  deploymentEnvironment?: string;
  operationalReadiness?: string;
  commercialProductionAllowed: boolean;
  diagnosticOnly?: boolean;
  secretNeverExposed?: boolean;
  vercelServerlessChecklist?: {
    isVercelRuntime: boolean;
    usesLocalDiskWarning: boolean;
    externalPostgresConfigured: boolean;
    externalRedisConfigured: boolean;
    externalRealtimeConfigured: boolean;
  };
  summary?: {
    totalServices: number;
    configuredCount: number;
    verifiedCount: number;
    requiredMissingCount: number;
  };
  blockers: string[];
  services: InfraCheck[];
  checkedAt: string;
}

const STATUS_STYLE: Record<InfraCheck['status'], { label: string; color: string; border: string }> = {
  connected_verified: { label: 'Đã kết nối', color: '#00CC83', border: '#00CC83' },
  configured_unverified: { label: 'Chờ kiểm tra', color: '#087BFA', border: '#087BFA' },
  degraded: { label: 'Hạ cấp an toàn', color: '#D97706', border: '#D97706' },
  not_configured: { label: 'Chưa cấu hình', color: '#64748B', border: '#CBD5E1' },
  error: { label: 'Lỗi kết nối', color: '#DC2626', border: '#DC2626' },
};

export const ErpPlatformAdminPanel: React.FC = () => {
  const [data, setData] = useState<PlatformOverviewData | null>(null);
  const [infra, setInfra] = useState<InfraReport | null>(null);
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [gates, setGates] = useState<{
    releaseStatus: string;
    summary: { pass: number; partial: number; blocked: number; notExecuted: number };
    gates: Array<{ id: string; labelVi: string; status: string; detailVi: string }>;
  } | null>(null);
  const [hubSummary, setHubSummary] = useState<{ totalIntegrations: number; configuredCount: number; liveVerifiedCount: number } | null>(null);

  const copyEnvVar = async (name: string) => {
    try {
      await navigator.clipboard.writeText(name);
      setCopiedKey(name);
      setTimeout(() => setCopiedKey((prev) => (prev === name ? null : prev)), 1500);
    } catch {
      // Clipboard blocked in sandboxed iframes — silently ignore
    }
  };

  const downloadSetupGuide = async () => {
    const res = await memberAuthFetch('/api/v2/platform-admin/setup-guide.md');
    if (res.ok) {
      const md = await res.text();
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'NEXO-V3.0.0-Owner-Setup-Guide-VI.md';
      a.click();
      URL.revokeObjectURL(url);
    } else {
      setError('Không thể tải hướng dẫn cấu hình.');
    }
  };

  const load = async () => {
    setLoading(true);
    setError('');
    const [ov, inf, gt, hub] = await Promise.all([
      apiClient.get<PlatformOverviewData>('/api/v2/platform-admin/overview'),
      apiClient.get<InfraReport>('/api/v2/platform-admin/infrastructure'),
      apiClient.get<{
        releaseStatus: string;
        summary: { pass: number; partial: number; blocked: number; notExecuted: number };
        gates: Array<{ id: string; labelVi: string; status: string; detailVi: string }>;
      }>('/api/v2/platform-admin/readiness-gates'),
      apiClient.get<{ totalIntegrations: number; configuredCount: number; liveVerifiedCount: number }>('/api/v2/platform-admin/integrations-hub'),
    ]);
    if (ov.ok && ov.data) setData(ov.data);
    else setError(ov.error || 'Không thể tải dữ liệu vận hành nền tảng.');
    if (inf.ok && inf.data) setInfra(inf.data);
    if (gt.ok && gt.data) setGates(gt.data);
    if (hub.ok && hub.data) setHubSummary(hub.data);
    setLoading(false);
  };

  const runLiveProbe = async () => {
    setTesting(true);
    const res = await apiClient.post<InfraReport>('/api/v2/platform-admin/infrastructure/test', {});
    if (res.ok && res.data) setInfra(res.data);
    setTesting(false);
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="bg-white border border-[#0829BE]/20 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0829BE]/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0829BE] text-white flex items-center justify-center">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0829BE]">Trung tâm Thiết lập Hạ tầng V10 &amp; Nghiệm thu V3.3.0 RC</h2>
            <p className="text-xs text-slate-600">Trình hướng dẫn 15 bước (CODE_READY → CONFIGURED → CONNECTED → VERIFIED), 12 chốt nghiêm ngặt (PARTIAL ≠ PASS) và hướng dẫn chủ sở hữu đồng nhất biến môi trường.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void downloadSetupGuide()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#0829BE] text-[#0829BE] bg-white hover:bg-slate-50"
          >
            Tải hướng dẫn VI
          </button>
          <button
            onClick={runLiveProbe}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#00CC83] text-white hover:opacity-90 disabled:opacity-60"
          >
            <PlugZap className={`w-3.5 h-3.5 ${testing ? 'animate-pulse' : ''}`} />
            {testing ? 'Đang kiểm tra...' : 'Test kết nối'}
          </button>
          <button
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#087BFA] text-white hover:bg-[#0829BE] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      {gates && (
        <div className="border border-[#0829BE]/15 rounded-lg p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#0829BE]">
              12 Chốt Nghiệm thu V3.3.0 RC — Đạt: <span className="text-[#00CC83]">{gates.summary.pass}</span> · Một phần (chưa đạt): <span className="text-[#087BFA]">{gates.summary.partial}</span> · Bị chặn: <span className="text-red-600">{gates.summary.blocked}</span> · Chưa chạy: <span className="text-slate-600">{gates.summary.notExecuted}</span>
            </div>
            {hubSummary && (
              <div className="text-[11px] font-semibold text-slate-600">
                Integration Hub: {hubSummary.configuredCount}/{hubSummary.totalIntegrations} đã khai báo · {hubSummary.liveVerifiedCount} xác minh live
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {gates.gates.map((g) => (
              <div key={g.id} className="border border-slate-200 rounded-md p-2 text-[11px]">
                <div className="flex items-center justify-between gap-1 font-semibold text-[#0829BE]">
                  <span className="truncate">{g.labelVi}</span>
                  <span
                    className="shrink-0 font-bold"
                    style={{
                      color:
                        g.status === 'PASS'
                          ? '#00CC83'
                          : g.status === 'PARTIAL'
                            ? '#087BFA'
                            : g.status === 'BLOCKED'
                              ? '#DC2626'
                              : '#64748B',
                    }}
                  >
                    {g.status}
                  </span>
                </div>
                <div className="text-slate-500 mt-0.5">{g.detailVi}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="border border-red-300 bg-red-50 text-red-800 text-xs rounded-lg p-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {infra && (
        <div className="border border-[#0829BE]/15 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#0829BE]">
              <Lock className="w-4 h-4 text-[#087BFA]" />
              <span>Chế độ phát hành: <span className="px-2 py-0.5 rounded bg-[#0829BE] text-white text-xs">{infra.mode}</span></span>
              {infra.releaseChannel && (
                <span className="px-2 py-0.5 rounded border border-[#087BFA]/40 text-[#087BFA] text-xs font-semibold">Kênh: {infra.releaseChannel}</span>
              )}
              {infra.deploymentEnvironment && (
                <span className="px-2 py-0.5 rounded border border-slate-300 text-slate-700 text-xs font-semibold">Môi trường: {infra.deploymentEnvironment}</span>
              )}
              {infra.operationalReadiness && (
                <span
                  className="px-2 py-0.5 rounded text-white text-xs font-semibold"
                  style={{
                    backgroundColor:
                      infra.operationalReadiness === 'ready'
                        ? '#00CC83'
                        : infra.operationalReadiness === 'pilot_only'
                          ? '#087BFA'
                          : '#DC2626',
                  }}
                >
                  {infra.operationalReadiness === 'ready'
                    ? 'Sẵn sàng thương mại'
                    : infra.operationalReadiness === 'pilot_only'
                      ? 'Chỉ chạy Pilot'
                      : 'Đang bị chặn'}
                </span>
              )}
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: infra.commercialProductionAllowed ? '#00CC83' : '#DC2626' }}>
              {infra.commercialProductionAllowed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              <span>{infra.commercialProductionAllowed ? 'Đủ điều kiện COMMERCIAL_PRODUCTION' : `Bị chặn (${infra.blockers.length} chốt bắt buộc)`}</span>
            </div>
          </div>

          {infra.summary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="border border-[#0829BE]/15 rounded-lg px-3 py-2 bg-white">
                <div className="text-[10px] uppercase text-slate-500 font-semibold">Đã cấu hình</div>
                <div className="text-sm font-bold text-[#0829BE]">{infra.summary.configuredCount} / {infra.summary.totalServices}</div>
              </div>
              <div className="border border-[#00CC83]/30 rounded-lg px-3 py-2 bg-white">
                <div className="text-[10px] uppercase text-slate-500 font-semibold">Đã xác minh live</div>
                <div className="text-sm font-bold text-[#00CC83]">{infra.summary.verifiedCount}</div>
              </div>
              <div className="border border-red-200 rounded-lg px-3 py-2 bg-white">
                <div className="text-[10px] uppercase text-slate-500 font-semibold">Bắt buộc còn thiếu</div>
                <div className="text-sm font-bold text-red-600">{infra.summary.requiredMissingCount}</div>
              </div>
              <div className="border border-[#087BFA]/30 rounded-lg px-3 py-2 bg-white">
                <div className="text-[10px] uppercase text-slate-500 font-semibold">Chế độ kiểm tra</div>
                <div className="text-sm font-bold text-[#087BFA]">{infra.diagnosticOnly ? 'Chẩn đoán tĩnh' : 'Kiểm tra trực tiếp'}</div>
              </div>
            </div>
          )}

          {infra.vercelServerlessChecklist?.usesLocalDiskWarning && (
            <div className="border border-blue-200 bg-blue-50 rounded-lg p-3 text-xs text-[#0829BE]">
              <strong>Lưu ý Vercel Serverless:</strong> Không dùng ổ đĩa cục bộ hoặc bộ nhớ RAM cho dữ liệu production. Hãy kết nối PostgreSQL &amp; Object Storage bền vững trước khi kích hoạt thương mại.
            </div>
          )}

          {infra.blockers.length > 0 && (
            <div className="border border-amber-300 bg-amber-50 rounded-lg p-3 text-xs text-amber-900 space-y-1">
              <div className="font-bold">Chốt chặn trước khi mở thương mại đa khách hàng:</div>
              {infra.blockers.map((b) => (
                <div key={b}>• {b}</div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {infra.services.map((svc) => {
              const st = STATUS_STYLE[svc.status];
              return (
                <div key={svc.id} className="border rounded-lg p-3 bg-white space-y-1" style={{ borderColor: st.border }}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#0829BE] truncate">
                      {svc.wizardStep ? `Bước ${svc.wizardStep}/15 · ` : ''}{svc.label}
                    </div>
                    <span className="text-[11px] font-bold shrink-0" style={{ color: st.color }}>
                      {st.label}{svc.canonicalStatus ? ` (${svc.canonicalStatus})` : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                    <span className={`font-semibold ${svc.requiredForCommercial ? 'text-[#0829BE]' : 'text-slate-500'}`}>
                      {svc.requiredForCommercial ? 'Bắt buộc thương mại' : 'Tùy chọn / Pilot'}
                    </span>
                    {('readinessStage' in svc && (svc as { readinessStage?: string }).readinessStage) ? (
                      <span className="font-semibold text-slate-700">
                        · Giai đoạn: {(svc as { readinessStage?: string }).readinessStage}
                      </span>
                    ) : null}
                    {svc.estimatedMonthlyCostTier && (
                      <span className="text-slate-500">· Chi phí: {svc.estimatedMonthlyCostTier}</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-700">{svc.detail}</div>
                  {svc.errorDiagnosis && (
                    <div className="text-[11px] text-amber-800 font-medium">Chẩn đoán: {svc.errorDiagnosis}</div>
                  )}
                  <div className="text-[11px] text-slate-500">{svc.remediationVi || svc.setupHint}</div>
                  {svc.setupStepsVi && svc.setupStepsVi.length > 0 && (
                    <details className="text-[11px] text-slate-600 pt-0.5">
                      <summary className="cursor-pointer font-semibold text-[#0829BE]">Hướng dẫn thiết lập ({svc.setupStepsVi.length} bước)</summary>
                      <ol className="list-decimal pl-4 mt-1 space-y-0.5">
                        {svc.setupStepsVi.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                      {svc.ownerActionVi && (
                        <div className="mt-1 text-[10px] font-medium text-[#0829BE]">Cần chủ sở hữu: {svc.ownerActionVi}</div>
                      )}
                    </details>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {svc.envVars && svc.envVars.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {svc.envVars.map((envName) => {
                          const isReq = svc.requiredEnvVars?.includes(envName);
                          return (
                            <button
                              key={envName}
                              type="button"
                              onClick={() => void copyEnvVar(envName)}
                              title={svc.envVarFormatExamples?.[envName] || `Sao chép ${envName}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono bg-white hover:bg-slate-50"
                              style={{ borderColor: isReq ? '#0829BE' : '#CBD5E1', color: isReq ? '#0829BE' : '#475569' }}
                            >
                              <span>{envName}</span>
                              {copiedKey === envName ? <Check className="w-2.5 h-2.5 text-[#00CC83]" /> : <Copy className="w-2.5 h-2.5" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {svc.configUrl && /^https:\/\//.test(svc.configUrl) && (
                      <a
                        href={svc.configUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-semibold text-[#087BFA] hover:underline"
                      >
                        Mở trang đăng ký ↗
                      </a>
                    )}
                  </div>
                  {svc.lastCheckedAt && (
                    <div className="text-[10px] text-slate-400">
                      Kiểm tra lúc: {new Date(svc.lastCheckedAt).toLocaleString('vi-VN')}
                      {svc.lastVerifiedAt ? ` · Xác minh live: ${new Date(svc.lastVerifiedAt).toLocaleTimeString('vi-VN')}` : ''}
                      {typeof svc.latencyMs === 'number' ? ` · ${svc.latencyMs}ms` : ''}
                      {svc.deploymentEnvironment ? ` · ${svc.deploymentEnvironment}` : ''}
                      {typeof svc.serverlessCompatible === 'boolean' ? ` · Serverless: ${svc.serverlessCompatible ? 'Có' : 'Cần WS ngoài'}` : ''}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="border border-[#0829BE]/15 rounded-lg p-3 bg-white">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Tenant Hoạt động</div>
            <div className="text-xl font-bold text-[#0829BE] mt-1">{data.tenants.active} / {data.tenants.total}</div>
            <div className="text-[11px] text-slate-500">Pháp nhân: {data.companies.active} / {data.companies.total}</div>
          </div>
          <div className="border border-[#0829BE]/15 rounded-lg p-3 bg-white">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Phân loại API</div>
            <div className="text-xl font-bold text-[#00CC83] mt-1">{data.migrationInventory?.unclassifiedRoutes ?? 0} trống</div>
            <div className="text-[11px] text-slate-500">Tổng: {data.migrationInventory?.totalApiRoutes ?? 0} route</div>
          </div>
          <div className="border border-[#0829BE]/15 rounded-lg p-3 bg-white">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Di chuyển JSON cũ</div>
            <div className="text-xl font-bold text-[#087BFA] mt-1">{data.migrationInventory?.readJsonFileCalls ?? 0} / {data.migrationInventory?.writeJsonFileCalls ?? 0}</div>
            <div className="text-[11px] text-slate-500">Đọc / Ghi chờ cutover</div>
          </div>
          <div className="border border-[#0829BE]/15 rounded-lg p-3 bg-white">
            <div className="text-[11px] font-semibold uppercase text-slate-500">An ninh &amp; Sự cố</div>
            <div className="text-xl font-bold text-[#0829BE] mt-1">{data.openIncidents} mở</div>
            <div className="text-[11px] text-slate-500">Xung đột scope: {data.securityTelemetry.scopeConflictsRejected}</div>
          </div>
        </div>
      )}

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 border-t border-slate-200 pt-3">
          <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#00CC83]" /><span>Realtime: <strong>{data.realtime.mode}</strong> · Legacy unauth observed: <strong>{data.securityTelemetry.legacyUnauthObserved}</strong></span></div>
          <div className="flex items-center gap-2"><Database className="w-4 h-4 text-[#0829BE]" /><Activity className="w-3.5 h-3.5 text-[#087BFA]" /><span>Cập nhật: {new Date(data.generatedAt).toLocaleTimeString('vi-VN')}</span></div>
        </div>
      )}
    </div>
  );
};
export default ErpPlatformAdminPanel;
