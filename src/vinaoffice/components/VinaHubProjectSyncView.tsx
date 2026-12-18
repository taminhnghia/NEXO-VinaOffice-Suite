import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Link2,
  Plus,
  Presentation,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import { evaluateCell } from '../utils/formulaEngine';
import {
  deleteProjectHubItemCloud,
  subscribeProjectHubItems,
  upsertProjectHubItemCloud,
} from '../services/officeStore';

interface ProjectDossier {
  id: string;
  name: string;
  clientName: string;
  deadline: string;
  progress: number;
  status: 'active' | 'review' | 'completed';
  docIds: string[];
  notes: string;
}

interface LiveSyncBinding {
  id: string;
  label: string;
  sourceExcelId: string;
  sourceCell: string;
  targetDocId: string;
  targetType: 'word' | 'ppt';
  placeholderKey: string;
  lastValue: string;
  lastSyncedAt: number;
}

interface VinaHubProjectSyncViewProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  currentUserId?: string;
  onOpenDoc: (docId: string) => void;
  onUpdateDocPayload: (docId: string, nextPayload: WordPayload | ExcelPayload | PptPayload) => void;
}

const PROJECTS_KEY = 'vinaoffice_vinahub_projects_v1';
const BINDINGS_KEY = 'vinaoffice_vinahub_live_bindings_v1';

function readLiveExcelCell(doc: OfficeDocument | undefined, cellRef: string): string {
  if (!doc || doc.type !== 'excel') return '';
  const payload = doc.payload as ExcelPayload;
  const sheet = payload?.sheets?.find((s) => s.id === payload.activeSheetId) || payload?.sheets?.[0];
  if (!sheet) return '';
  const allSheetsMap: Record<string, Record<string, string>> = {};
  (payload.sheets || []).forEach((s) => {
    allSheetsMap[s.name] = s.cells || {};
  });
  const val = evaluateCell(cellRef.trim().toUpperCase(), sheet.cells || {}, new Set(), sheet.namedRanges, allSheetsMap, sheet.name);
  if (typeof val === 'number') {
    return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(val);
  }
  return String(val ?? '');
}

export const VinaHubProjectSyncView: React.FC<VinaHubProjectSyncViewProps> = ({
  lang,
  allDocs,
  currentUserId,
  onOpenDoc,
  onUpdateDocPayload,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<'dossiers' | 'livesync' | 'timeline'>('livesync');
  const [toastMsg, setToastMsg] = useState('');

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const excelDocs = useMemo(() => allDocs.filter((d) => d.type === 'excel'), [allDocs]);
  const wordOrPptDocs = useMemo(() => allDocs.filter((d) => d.type === 'word' || d.type === 'ppt'), [allDocs]);

  // Project Dossiers state
  const [projects, setProjects] = useState<ProjectDossier[]>(() => {
    try {
      const raw = localStorage.getItem(PROJECTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    if (projects.length === 0 && allDocs.length > 0) {
      setProjects([
        {
          id: 'prj_starter_1',
          name: isVi ? 'Dự án Chuyển đổi Số & Triển khai Q2/2026' : 'Digital Transformation Rollout Q2/2026',
          clientName: isVi ? 'Khối Khách hàng Doanh nghiệp' : 'Enterprise Clients Group',
          deadline: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
          progress: 68,
          status: 'active',
          docIds: allDocs.slice(0, Math.min(3, allDocs.length)).map((d) => d.id),
          notes: isVi
            ? 'Gom trọn bộ Báo giá VinaSheet, Hợp đồng VinaDoc và Slide trình bày Ban Giám đốc.'
            : 'Unified dossier containing Quotation VinaSheet, Contract VinaDoc, and Executive VinaSlide.',
        },
      ]);
    }
  }, [allDocs.length]);

  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects]);

  // Live Sync Bindings state
  const [bindings, setBindings] = useState<LiveSyncBinding[]>(() => {
    try {
      const raw = localStorage.getItem(BINDINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(BINDINGS_KEY, JSON.stringify(bindings));
    } catch {
      // ignore
    }
  }, [bindings]);

  useEffect(() => {
    if (!currentUserId) return;
    const unsub = subscribeProjectHubItems(currentUserId, (cloudItems) => {
      if (cloudItems.length === 0) return;
      const cloudProjects: ProjectDossier[] = [];
      const cloudBindings: LiveSyncBinding[] = [];
      for (const item of cloudItems) {
        try {
          const parsed = JSON.parse(item.payloadJson);
          if (item.kind === 'project' && parsed?.id) cloudProjects.push(parsed as ProjectDossier);
          if (item.kind === 'binding' && parsed?.id) cloudBindings.push(parsed as LiveSyncBinding);
        } catch {
          // ignore
        }
      }
      if (cloudProjects.length > 0) setProjects(cloudProjects);
      if (cloudBindings.length > 0) setBindings(cloudBindings);
    });
    return () => unsub();
  }, [currentUserId]);

  const syncProjectCloud = (p: ProjectDossier) => {
    if (!currentUserId) return;
    void upsertProjectHubItemCloud(currentUserId, {
      id: p.id,
      kind: 'project',
      title: p.name,
      status: p.status,
      payloadJson: JSON.stringify(p),
    }).catch(() => {});
  };

  const syncBindingCloud = (b: LiveSyncBinding) => {
    if (!currentUserId) return;
    void upsertProjectHubItemCloud(currentUserId, {
      id: b.id,
      kind: 'binding',
      title: b.label,
      status: 'active',
      payloadJson: JSON.stringify(b),
    }).catch(() => {});
  };

  // Create Project form state
  const [showNewProject, setShowNewProject] = useState(false);
  const [prjName, setPrjName] = useState('');
  const [prjClient, setPrjClient] = useState('');
  const [prjDeadline, setPrjDeadline] = useState(() => new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10));
  const [prjPickedIds, setPrjPickedIds] = useState<string[]>([]);

  // Create Live Sync Binding form state
  const [bindLabel, setBindLabel] = useState(isVi ? 'Doanh thu tổng hợp' : 'Total Revenue');
  const [bindExcelId, setBindExcelId] = useState(excelDocs[0]?.id || '');
  const [bindCell, setBindCell] = useState('C2');
  const [bindTargetId, setBindTargetId] = useState(wordOrPptDocs[0]?.id || '');

  useEffect(() => {
    if (!bindExcelId && excelDocs[0]) setBindExcelId(excelDocs[0].id);
    if (!bindTargetId && wordOrPptDocs[0]) setBindTargetId(wordOrPptDocs[0].id);
  }, [excelDocs, wordOrPptDocs, bindExcelId, bindTargetId]);

  const previewCellVal = useMemo(() => {
    const src = excelDocs.find((d) => d.id === bindExcelId);
    return readLiveExcelCell(src, bindCell);
  }, [excelDocs, bindExcelId, bindCell]);

  const syncSingleBinding = (b: LiveSyncBinding): { updatedValue: string; ok: boolean } => {
    const srcDoc = allDocs.find((d) => d.id === b.sourceExcelId);
    const tgtDoc = allDocs.find((d) => d.id === b.targetDocId);
    if (!srcDoc || !tgtDoc) return { updatedValue: b.lastValue, ok: false };

    const liveVal = readLiveExcelCell(srcDoc, b.sourceCell) || '0';

    if (tgtDoc.type === 'word') {
      const wp = tgtDoc.payload as WordPayload;
      let html = wp.html || '';
      const spanRegex = new RegExp(
        `<span[^>]*data-vinasync-id="${b.id}"[^>]*>[\\s\\S]*?<\\/span>`,
        'gi'
      );
      const liveBadgeHtml = `<span data-vinasync-id="${b.id}" style="background:#eff6ff;border-bottom:2px solid #2563eb;padding:1px 5px;border-radius:3px;font-weight:700;color:#1e3a8a;">${liveVal}</span>`;
      if (spanRegex.test(html)) {
        html = html.replace(spanRegex, liveBadgeHtml);
      } else if (html.includes(`{{${b.placeholderKey}}}`)) {
        html = html.split(`{{${b.placeholderKey}}}`).join(liveBadgeHtml);
      } else {
        html += `<p style="margin-top:10px;font-size:10.5pt;color:#0f172a;"><strong>${b.label}</strong> (Đồng bộ sống từ <em>${srcDoc.title} · Ô ${b.sourceCell}</em>): ${liveBadgeHtml}</p>`;
      }
      onUpdateDocPayload(tgtDoc.id, { ...wp, html });
      return { updatedValue: liveVal, ok: true };
    }

    if (tgtDoc.type === 'ppt') {
      const pp = tgtDoc.payload as PptPayload;
      const slides = [...(pp.slides || [])];
      if (slides.length > 0) {
        const s0 = { ...slides[0], elements: [...(slides[0].elements || [])] };
        const elId = `sync_${b.id}`;
        const existingIdx = s0.elements.findIndex((e) => e.id === elId);
        const kpiEl = {
          id: elId,
          type: 'kpi' as const,
          x: 68,
          y: 12,
          w: 26,
          h: 22,
          content: liveVal,
          subContent: `${b.label} (${b.sourceCell})`,
          fontSize: 28,
          bold: true,
          align: 'center' as const,
        };
        if (existingIdx >= 0) {
          s0.elements[existingIdx] = { ...s0.elements[existingIdx], content: liveVal, subContent: `${b.label} (${b.sourceCell})` };
        } else {
          s0.elements.push(kpiEl);
        }
        slides[0] = s0;
        onUpdateDocPayload(tgtDoc.id, { ...pp, slides });
        return { updatedValue: liveVal, ok: true };
      }
    }
    return { updatedValue: liveVal, ok: false };
  };

  const handleCreateAndSyncBinding = () => {
    const tgtDoc = allDocs.find((d) => d.id === bindTargetId);
    if (!bindExcelId || !tgtDoc || !bindCell.trim()) return;
    const key = bindLabel
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .toUpperCase()
      .slice(0, 24) || 'KPI_VAL';
    const newBinding: LiveSyncBinding = {
      id: `lsb_${Date.now()}`,
      label: bindLabel.trim() || `Ô ${bindCell.toUpperCase()}`,
      sourceExcelId: bindExcelId,
      sourceCell: bindCell.trim().toUpperCase(),
      targetDocId: tgtDoc.id,
      targetType: tgtDoc.type === 'ppt' ? 'ppt' : 'word',
      placeholderKey: key,
      lastValue: previewCellVal || '0',
      lastSyncedAt: Date.now(),
    };
    const res = syncSingleBinding(newBinding);
    newBinding.lastValue = res.updatedValue;
    setBindings((prev) => [newBinding, ...prev]);
    syncBindingCloud(newBinding);
    notify(
      isVi
        ? `Đã liên kết & đẩy giá trị "${res.updatedValue}" sang "${tgtDoc.title}"!`
        : `Linked & synced "${res.updatedValue}" to "${tgtDoc.title}"!`
    );
  };

  const handleSyncAll = () => {
    let count = 0;
    const now = Date.now();
    setBindings((prev) =>
      prev.map((b) => {
        const res = syncSingleBinding(b);
        if (res.ok) count++;
        return { ...b, lastValue: res.updatedValue, lastSyncedAt: now };
      })
    );
    notify(
      isVi
        ? `Đã đồng bộ dữ liệu sống cho ${count} liên kết xuyên phân hệ!`
        : `Synced ${count} cross-app live data links!`
    );
  };

  const handleCreateProject = () => {
    if (!prjName.trim()) return;
    const item: ProjectDossier = {
      id: `prj_${Date.now()}`,
      name: prjName.trim(),
      clientName: prjClient.trim() || (isVi ? 'Nội bộ doanh nghiệp' : 'Internal'),
      deadline: prjDeadline,
      progress: 25,
      status: 'active',
      docIds: prjPickedIds,
      notes: '',
    };
    setProjects((prev) => [item, ...prev]);
    syncProjectCloud(item);
    setShowNewProject(false);
    setPrjName('');
    setPrjClient('');
    setPrjPickedIds([]);
    notify(isVi ? `Đã tạo Hồ sơ Dự án "${item.name}"!` : `Created project dossier "${item.name}"!`);
  };

  const docIcon = (type: OfficeDocument['type']) => {
    if (type === 'word') return <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
    if (type === 'excel') return <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    return <Presentation className="w-3.5 h-3.5 text-orange-600 shrink-0" />;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            VinaHub · {isVi ? 'Liên kết Dữ liệu Sống & Không gian Hồ sơ Dự án' : 'Live Cross-App Sync & Project Dossiers'}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            {isVi ? 'Sửa 1 số liệu VinaSheet — Tự cập nhật VinaDoc & VinaSlide' : 'Single Source of Truth Across Docs, Sheets & Slides'}
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('livesync')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'livesync'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {isVi ? `Liên kết Dữ liệu Sống (${bindings.length})` : `Live Data Sync (${bindings.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dossiers')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'dossiers'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {isVi ? `Hồ sơ Dự án / Vụ việc (${projects.length})` : `Project Dossiers (${projects.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'timeline'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {isVi ? 'Biểu đồ Gantt & Hạn chót' : 'Gantt & Deadlines'}
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="px-4 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {activeTab === 'livesync' ? (
        <div className="space-y-5">
          {/* Create New Live Binding */}
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Link2 className="w-4 h-4 text-blue-600" />
                <span>{isVi ? 'Tạo Liên kết Dữ liệu Sống mới (VinaSheet → VinaDoc / VinaSlide)' : 'Create New Live Data Binding'}</span>
              </div>
              {bindings.length > 0 && (
                <button
                  type="button"
                  onClick={handleSyncAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Đồng bộ tất cả ngay' : 'Sync All Live Links'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Tên chỉ số hiển thị' : 'Metric Label'}
                </label>
                <input
                  type="text"
                  value={bindLabel}
                  onChange={(e) => setBindLabel(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Nguồn VinaSheet' : 'Source VinaSheet'}
                </label>
                <select
                  value={bindExcelId}
                  onChange={(e) => setBindExcelId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {excelDocs.length === 0 && <option value="">{isVi ? 'Chưa có file VinaSheet' : 'No sheets available'}</option>}
                  {excelDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Ô công thức / số' : 'Cell Ref'}
                </label>
                <input
                  type="text"
                  value={bindCell}
                  onChange={(e) => setBindCell(e.target.value.toUpperCase())}
                  placeholder="C2"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {isVi ? 'Đích nhận (VinaDoc / VinaSlide)' : 'Target VinaDoc / VinaSlide'}
                </label>
                <select
                  value={bindTargetId}
                  onChange={(e) => setBindTargetId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {wordOrPptDocs.length === 0 && <option value="">{isVi ? 'Chưa có file đích' : 'No target docs'}</option>}
                  {wordOrPptDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.type === 'word' ? 'VinaDoc' : 'VinaSlide'}] {d.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                {isVi ? 'Giá trị đọc trực tiếp từ ô' : 'Live value from cell'}{' '}
                <strong className="font-mono text-slate-900 dark:text-white">{bindCell || '—'}</strong>:{' '}
                <strong className="font-mono text-blue-700 dark:text-blue-400 tabular-nums">
                  {previewCellVal || (isVi ? '(Ô trống)' : '(Empty)')}
                </strong>
              </div>
              <button
                type="button"
                onClick={handleCreateAndSyncBinding}
                disabled={!bindExcelId || !bindTargetId || !bindCell.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVi ? 'Gắn liên kết & Đồng bộ ngay' : 'Bind & Push Live Value'}</span>
              </button>
            </div>
          </div>

          {/* Active Bindings Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? 'Danh sách Đường truyền Dữ liệu Sống đang hoạt động' : 'Active Cross-App Data Links'}
              </div>
              <span className="text-xs text-slate-500 tabular-nums">{bindings.length} {isVi ? 'liên kết' : 'links'}</span>
            </div>
            {bindings.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {isVi
                  ? 'Chưa có liên kết sống nào. Chọn một ô VinaSheet ở trên và gắn vào VinaDoc hoặc VinaSlide để tự động đồng bộ chỉ với 1 chạm.'
                  : 'No live bindings yet. Link any VinaSheet cell above to a VinaDoc or VinaSlide.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {bindings.map((b) => {
                  const src = allDocs.find((d) => d.id === b.sourceExcelId);
                  const tgt = allDocs.find((d) => d.id === b.targetDocId);
                  const liveNow = readLiveExcelCell(src, b.sourceCell);
                  const outOfSync = liveNow && liveNow !== b.lastValue;
                  return (
                    <div key={b.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{b.label}</div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                          <button
                            type="button"
                            onClick={() => src && onOpenDoc(src.id)}
                            className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>{src?.title || 'VinaSheet'} ({b.sourceCell})</span>
                          </button>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                          <button
                            type="button"
                            onClick={() => tgt && onOpenDoc(tgt.id)}
                            className="inline-flex items-center gap-1 font-medium text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            {tgt?.type === 'ppt' ? <Presentation className="w-3.5 h-3.5 text-orange-600" /> : <FileText className="w-3.5 h-3.5" />}
                            <span>{tgt?.title || 'Tài liệu đích'}</span>
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                            {liveNow || b.lastValue}
                          </div>
                          <div className={`text-[10.5px] ${outOfSync ? 'text-amber-600 font-semibold' : 'text-slate-400'}`}>
                            {outOfSync
                              ? isVi
                                ? `Có số mới (cũ: ${b.lastValue})`
                                : `Changed (was ${b.lastValue})`
                              : `${isVi ? 'Đã khớp' : 'Synced'} · ${new Date(b.lastSyncedAt).toLocaleTimeString('vi-VN')}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const res = syncSingleBinding(b);
                            setBindings((prev) =>
                              prev.map((x) =>
                                x.id === b.id ? { ...x, lastValue: res.updatedValue, lastSyncedAt: Date.now() } : x
                              )
                            );
                            notify(isVi ? `Đã cập nhật "${b.label}" = ${res.updatedValue}` : `Synced "${b.label}" = ${res.updatedValue}`);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 text-xs font-semibold text-blue-700 dark:text-blue-300"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{isVi ? 'Đồng bộ' : 'Sync'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBindings((prev) => prev.filter((x) => x.id !== b.id))}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Project Dossiers View */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isVi
                ? 'Gom nhóm Hợp đồng VinaDoc, Dự toán VinaSheet và Slide trình bày theo từng Khách hàng / Vụ việc.'
                : 'Group related Docs, Sheets, and Slides by Client or Project.'}
            </div>
            <button
              type="button"
              onClick={() => setShowNewProject((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo Hồ sơ Dự án' : 'New Project Dossier'}</span>
            </button>
          </div>

          {showNewProject && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={prjName}
                  onChange={(e) => setPrjName(e.target.value)}
                  placeholder={isVi ? 'Tên dự án / vụ việc...' : 'Project name...'}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={prjClient}
                  onChange={(e) => setPrjClient(e.target.value)}
                  placeholder={isVi ? 'Tên khách hàng / đối tác...' : 'Client / Partner...'}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <input
                  type="date"
                  value={prjDeadline}
                  onChange={(e) => setPrjDeadline(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/30">
                {allDocs.map((doc) => {
                  const picked = prjPickedIds.includes(doc.id);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() =>
                        setPrjPickedIds((prev) =>
                          prev.includes(doc.id) ? prev.filter((x) => x !== doc.id) : [...prev, doc.id]
                        )
                      }
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs text-left ${
                        picked
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 font-semibold'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {docIcon(doc.type)}
                      <span className="truncate">{doc.title}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewProject(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                >
                  {isVi ? 'Hủy' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleCreateProject}
                  disabled={!prjName.trim()}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {isVi ? 'Lưu Hồ sơ' : 'Save Dossier'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((p) => {
              const attached = p.docIds
                .map((id) => allDocs.find((d) => d.id === id))
                .filter(Boolean) as OfficeDocument[];
              return (
                <div
                  key={p.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>{p.clientName}</span>
                        <span>·</span>
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{p.deadline}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1">{p.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProjects((prev) => prev.filter((x) => x.id !== p.id));
                        if (currentUserId) void deleteProjectHubItemCloud(p.id).catch(() => {});
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Interactive Progress Slider */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{isVi ? 'Tiến độ hoàn thành' : 'Progress'}</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">{p.progress}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={p.progress}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        const nextProj: ProjectDossier = { ...p, progress: val, status: val === 100 ? 'completed' : 'active' };
                        setProjects((prev) => prev.map((x) => (x.id === p.id ? nextProj : x)));
                        syncProjectCloud(nextProj);
                      }}
                      className="w-full accent-blue-600 h-1.5 cursor-pointer"
                    />
                  </div>

                  {/* Documents inside Project */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {isVi ? `Tài liệu liên kết (${attached.length})` : `Linked Files (${attached.length})`}
                    </div>
                    {attached.length === 0 ? (
                      <div className="text-[11px] text-slate-400">{isVi ? 'Chưa gắn tài liệu nào.' : 'No files linked.'}</div>
                    ) : (
                      attached.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onOpenDoc(d.id)}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-xs text-left"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {docIcon(d.type)}
                            <span className="truncate font-medium text-slate-800 dark:text-slate-200">{d.title}</span>
                          </span>
                          <span className="text-[10.5px] text-blue-600 dark:text-blue-400 shrink-0">
                            {isVi ? 'Mở' : 'Open'}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'timeline' && (
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Lộ trình Gantt & Cảnh báo Hạn chót Dự án' : 'Project Gantt Timeline & Deadline Alerts'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Theo dõi trực quan tiến độ, số ngày còn lại và cảnh báo quá hạn trên tất cả hồ sơ dự án.'
                  : 'Track progress bars, days remaining, and overdue alerts across all dossiers.'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">● {isVi ? 'Hoàn tất' : 'Done'}</span>
              <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">● {isVi ? 'Sắp đến hạn (≤3 ngày)' : 'Due soon'}</span>
              <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">● {isVi ? 'Quá hạn' : 'Overdue'}</span>
            </div>
          </div>

          {projects.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {isVi ? 'Chưa có hồ sơ dự án nào để hiển thị biểu đồ Gantt.' : 'No projects yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {projects.map((p) => {
                const daysLeft = Math.ceil((new Date(p.deadline).getTime() - Date.now()) / 86_400_000);
                const isDone = p.progress >= 100 || p.status === 'completed';
                const isOverdue = !isDone && Number.isFinite(daysLeft) && daysLeft < 0;
                const isDueSoon = !isDone && Number.isFinite(daysLeft) && daysLeft >= 0 && daysLeft <= 3;
                const barColor = isDone
                  ? 'bg-emerald-500'
                  : isOverdue
                  ? 'bg-rose-500'
                  : isDueSoon
                  ? 'bg-amber-500'
                  : 'bg-blue-600';
                return (
                  <div key={p.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{p.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.clientName} · {isVi ? 'Hạn' : 'Due'}: <span className="font-mono">{p.deadline}</span>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          isDone
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : isOverdue
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            : isDueSoon
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {isDone
                          ? isVi
                            ? 'Hoàn thành 100%'
                            : 'Completed'
                          : isOverdue
                          ? isVi
                            ? `Quá hạn ${Math.abs(daysLeft)} ngày`
                            : `${Math.abs(daysLeft)}d overdue`
                          : isVi
                          ? `Còn ${daysLeft} ngày · ${p.progress}%`
                          : `${daysLeft}d left · ${p.progress}%`}
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${Math.max(4, Math.min(100, p.progress))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
