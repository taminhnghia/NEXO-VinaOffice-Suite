import React, { useEffect, useState } from 'react';
import { ShieldCheck, Database, Activity, AlertTriangle, RefreshCw, Server, Lock } from 'lucide-react';
import { apiClient } from '../../utils/apiClient';

interface PlatformOverviewData {
  ok: boolean;
  generatedAt: string;
  tenants: { total: number; active: number };
  companies: { total: number; active: number };
  storage: { backend: string; durable: boolean; distributedCas?: boolean; warning?: string };
  databaseArchitecture: { postgresConfigured: boolean; redisKvConfigured: boolean; firebaseConfigured: boolean; recommendedLedgerBackend: string };
  realtime: { mode: string; liveCollaborationSupported?: boolean };
  securityRegistry: { ruleCount: number; defaultPolicy: string; enforceAllStrict: boolean };
  securityTelemetry: { totalClassifiedHits: number; unclassifiedBlocked: number; scopeConflictsRejected: number; legacyUnauthObserved: number; breakGlassCount: number };
  migrationInventory: { totalApiRoutes?: number; unclassifiedRoutes?: number; nonPublicMissingInlineAuth?: number; readJsonFileCalls?: number; writeJsonFileCalls?: number } | null;
  openIncidents: number;
  secretsConfigured: Record<string, boolean>;
}

export const ErpPlatformAdminPanel: React.FC = () => {
  const [data, setData] = useState<PlatformOverviewData | null>(null);
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    const res = await apiClient.get<PlatformOverviewData>('/api/v2/platform-admin/overview');
    if (res.ok && res.data) {
      setData(res.data);
    } else {
      setError(res.error || 'Không thể tải dữ liệu vận hành nền tảng.');
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="bg-white border border-[#0829BE]/15 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0829BE]/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0829BE] text-white flex items-center justify-center">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0829BE]">Vận hành Nền tảng &amp; An ninh Zero-Trust</h2>
            <p className="text-xs text-slate-600">Giám sát thời gian thực trạng thái Tenant, cơ sở dữ liệu, di chuyển API và độ sẵn sàng thương mại.</p>
          </div>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-[#087BFA] text-white hover:bg-[#0829BE] transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {error && (
        <div className="border border-red-300 bg-red-50 text-red-800 text-xs rounded-lg p-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="border border-[#0829BE]/15 rounded-lg p-3.5 bg-white">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tenant Hoạt động</div>
              <div className="text-2xl font-bold text-[#0829BE] mt-1">{data.tenants.active} / {data.tenants.total}</div>
              <div className="text-[11px] text-slate-500 mt-1">Pháp nhân: {data.companies.active} / {data.companies.total}</div>
            </div>
            <div className="border border-[#0829BE]/15 rounded-lg p-3.5 bg-white">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Lưu trữ &amp; CAS</div>
              <div className="text-sm font-bold text-[#0829BE] mt-1 truncate">{data.storage.backend}</div>
              <div className="text-[11px] mt-1 font-medium" style={{ color: data.storage.distributedCas ? '#00CC83' : '#087BFA' }}>
                {data.storage.distributedCas ? 'Atomic CAS sẵn sàng' : 'Cần cấu hình Redis/PostgreSQL'}
              </div>
            </div>
            <div className="border border-[#0829BE]/15 rounded-lg p-3.5 bg-white">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Phân loại API</div>
              <div className="text-2xl font-bold text-[#00CC83] mt-1">
                {data.migrationInventory?.unclassifiedRoutes ?? 0} chưa phân loại
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Tổng: {data.migrationInventory?.totalApiRoutes ?? 0} route
              </div>
            </div>
            <div className="border border-[#0829BE]/15 rounded-lg p-3.5 bg-white">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Sự cố Đang mở</div>
              <div className="text-2xl font-bold text-[#0829BE] mt-1">{data.openIncidents}</div>
              <div className="text-[11px] text-slate-500 mt-1">Break-glass: {data.securityTelemetry.breakGlassCount}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-[#0829BE]/15 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0829BE]">
                <ShieldCheck className="w-4 h-4 text-[#00CC83]" />
                <span>Thống kê Bảo mật &amp; Kiểm soát Phạm vi</span>
              </div>
              <div className="text-xs text-slate-700 space-y-1.5">
                <div className="flex justify-between"><span>Lượt request đã phân loại:</span><span className="font-semibold">{data.securityTelemetry.totalClassifiedHits}</span></div>
                <div className="flex justify-between"><span>Chặn route chưa phân loại:</span><span className="font-semibold">{data.securityTelemetry.unclassifiedBlocked}</span></div>
                <div className="flex justify-between"><span>Từ chối xung đột tenant/company:</span><span className="font-semibold">{data.securityTelemetry.scopeConflictsRejected}</span></div>
                <div className="flex justify-between"><span>Route legacy gọi chưa kèm token:</span><span className="font-semibold">{data.securityTelemetry.legacyUnauthObserved}</span></div>
                <div className="flex justify-between"><span>Chế độ Realtime:</span><span className="font-semibold text-[#087BFA]">{data.realtime.mode}</span></div>
              </div>
            </div>

            <div className="border border-[#0829BE]/15 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0829BE]">
                <Lock className="w-4 h-4 text-[#087BFA]" />
                <span>Sẵn sàng Biến Môi trường (Chỉ cờ trạng thái)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {Object.entries(data.secretsConfigured).map(([k, ok]) => (
                  <div key={k} className="flex items-center justify-between border border-slate-200 rounded px-2.5 py-1.5">
                    <span className="truncate text-slate-700">{k}</span>
                    <span className={`font-bold ml-2 ${ok ? 'text-[#00CC83]' : 'text-amber-600'}`}>
                      {ok ? 'OK' : 'THIẾU'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="border border-[#0829BE]/15 rounded-lg p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0829BE]" />
              <span>
                Độ phủ di chuyển JSON: còn <strong>{data.migrationInventory?.readJsonFileCalls ?? 0}</strong> đọc /{' '}
                <strong>{data.migrationInventory?.writeJsonFileCalls ?? 0}</strong> ghi legacy JSON chờ chuyển sang PostgreSQL.
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[#0829BE] font-semibold">
              <Activity className="w-3.5 h-3.5" />
              <span>Cập nhật: {new Date(data.generatedAt).toLocaleTimeString('vi-VN')}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
export default ErpPlatformAdminPanel;
