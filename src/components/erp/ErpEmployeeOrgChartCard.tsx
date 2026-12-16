import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  GitBranch,
  Network,
  Users,
} from 'lucide-react';
import type { ErpEmployeeProfile } from '../../types/erpTypes';
import {
  buildCompanyOrgTree,
  getInitials,
  resolveEmployeeOrgRelations,
  type EmployeeOrgTreeNode,
} from '../../utils/erpEmployeeOrgChart';

interface ErpEmployeeOrgChartCardProps {
  profiles: ErpEmployeeProfile[];
  activeEmployee: ErpEmployeeProfile;
  onSelectEmployee: (emp: ErpEmployeeProfile) => void;
  defaultMode?: 'focused' | 'full_tree';
  compact?: boolean;
}

const DEPT_AVATAR_TONE: Record<string, string> = {
  bod: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900',
  finance_audit: 'bg-emerald-600 text-white',
  hr_legal: 'bg-violet-600 text-white',
  sales: 'bg-indigo-600 text-white',
  marketing_ecom: 'bg-rose-600 text-white',
  supply_wms: 'bg-amber-600 text-white',
  retail_ops: 'bg-sky-600 text-white',
  it_admin: 'bg-teal-600 text-white',
};

const TreeBranchItem: React.FC<{
  node: EmployeeOrgTreeNode;
  activeId: string;
  depth: number;
  onSelect: (emp: ErpEmployeeProfile) => void;
}> = ({ node, activeId, depth, onSelect }) => {
  const [expanded, setExpanded] = useState(depth < 3);
  const isCurrent = node.employee.id === activeId;
  const hasKids = node.children.length > 0;
  const avatarCls = DEPT_AVATAR_TONE[node.employee.departmentId] || 'bg-slate-700 text-white';

  return (
    <div className="select-none">
      <div
        className={`group flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
          isCurrent
            ? 'border-indigo-500 bg-indigo-50/90 dark:border-indigo-400 dark:bg-indigo-950/50'
            : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
        }`}
      >
        {hasKids ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            title={expanded ? 'Thu gọn nhánh' : 'Mở rộng nhánh'}
          >
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="w-5 shrink-0" />
        )}

        <button
          type="button"
          onClick={() => onSelect(node.employee)}
          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-2">
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${avatarCls}`}
            >
              {getInitials(node.employee.fullName)}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                {node.employee.fullName}
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {node.employee.jobTitle}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>{node.employee.employeeCode}</span>
            {node.totalSubordinates > 0 && (
              <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                · {node.totalSubordinates} cấp dưới
              </span>
            )}
          </div>
        </button>
      </div>

      {hasKids && expanded && (
        <div className="ml-4 mt-1.5 space-y-1.5 border-l border-slate-200 pl-3.5 dark:border-slate-700/80">
          {node.children.map((child) => (
            <TreeBranchItem
              key={child.employee.id}
              node={child}
              activeId={activeId}
              depth={depth + 1}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const ErpEmployeeOrgChartCard: React.FC<ErpEmployeeOrgChartCardProps> = ({
  profiles,
  activeEmployee,
  onSelectEmployee,
  defaultMode = 'focused',
  compact = false,
}) => {
  const [mode, setMode] = useState<'focused' | 'full_tree'>(defaultMode);
  const [showPeers, setShowPeers] = useState(false);

  const relations = useMemo(
    () => resolveEmployeeOrgRelations(profiles, activeEmployee),
    [profiles, activeEmployee]
  );

  const fullTree = useMemo(() => buildCompanyOrgTree(profiles), [profiles]);

  const activeAvatarCls =
    DEPT_AVATAR_TONE[activeEmployee.departmentId] || 'bg-indigo-600 text-white';

  return (
    <div className="flex flex-col space-y-3">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Network className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            Sơ đồ Tổ chức (Org Chart)
          </h4>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('focused')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'focused'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Cấp trên / Dưới
          </button>
          <button
            type="button"
            onClick={() => setMode('full_tree')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              mode === 'full_tree'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Toàn công ty ({profiles.length})
          </button>
        </div>
      </div>

      {mode === 'focused' ? (
        <div className="space-y-0">
          {/* 1. UPWARD REPORTING CHAIN (ANCESTORS: BOD -> CEO -> ... -> DIRECT MANAGER) */}
          {relations.ancestors.length > 0 ? (
            <div className="space-y-0">
              <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Chuỗi báo cáo Cấp trên ({relations.ancestors.length} cấp)
              </div>
              {relations.ancestors.map((sup, idx) => {
                const isDirectMgr = idx === relations.ancestors.length - 1;
                const supAvatar = DEPT_AVATAR_TONE[sup.departmentId] || 'bg-slate-700 text-white';
                return (
                  <div key={sup.id} className="flex flex-col items-stretch">
                    <button
                      type="button"
                      onClick={() => onSelectEmployee(sup)}
                      style={{ marginLeft: `${Math.min(idx * 10, 24)}px` }}
                      className="group flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition-colors hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/60 cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${supAvatar}`}
                        >
                          {getInitials(sup.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-300">
                            {sup.fullName}
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {sup.jobTitle}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        {isDirectMgr ? 'Quản lý trực tiếp' : `Cấp trên #${idx + 1}`}
                      </span>
                    </button>
                    {/* Vertical Tree Connector */}
                    <div
                      style={{ marginLeft: `${Math.min(idx * 10, 24) + 22}px` }}
                      className="h-3.5 w-px bg-slate-300 dark:bg-slate-700"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
              Vị trí cấp cao nhất trong sơ đồ tổ chức · Báo cáo: {activeEmployee.managerName || 'Đại hội đồng Cổ đông'}
            </div>
          )}

          {/* 2. FOCUSED CURRENT EMPLOYEE NODE */}
          <div className="rounded-lg border-2 border-indigo-600 bg-indigo-50/70 p-3 dark:border-indigo-400 dark:bg-indigo-950/40">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${activeAvatarCls}`}
                >
                  {getInitials(activeEmployee.fullName)}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {activeEmployee.fullName}
                  </div>
                  <div className="truncate text-[11px] font-medium text-indigo-800 dark:text-indigo-300">
                    {activeEmployee.jobTitle}
                  </div>
                  <div className="truncate text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {activeEmployee.employeeCode} · {activeEmployee.departmentName}
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                <div className="font-bold text-indigo-700 dark:text-indigo-300">
                  {relations.directReports.length} trực tiếp
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Tổng {relations.totalSubordinates} nhân sự
                </div>
              </div>
            </div>

            {relations.peers.length > 0 && (
              <div className="mt-2 border-t border-indigo-200/70 pt-2 dark:border-indigo-900/60">
                <button
                  type="button"
                  onClick={() => setShowPeers((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 hover:underline dark:text-indigo-300 cursor-pointer"
                >
                  <Users className="h-3 w-3" />
                  {showPeers ? 'Ẩn' : 'Xem'} {relations.peers.length} đồng cấp cùng quản lý
                </button>
                {showPeers && (
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                    {relations.peers.map((peer) => (
                      <button
                        key={peer.id}
                        type="button"
                        onClick={() => onSelectEmployee(peer)}
                        className="text-[11px] text-slate-700 hover:text-indigo-700 hover:underline dark:text-slate-300 dark:hover:text-indigo-300 cursor-pointer"
                      >
                        {peer.fullName} ({peer.jobTitle})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. DOWNWARD DIRECT REPORTS & LEVEL-2 PREVIEW */}
          {relations.directReports.length > 0 ? (
            <div className="pl-4">
              <div className="ml-2 h-3.5 w-px bg-slate-300 dark:bg-slate-700" />
              <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Cấp dưới trực tiếp ({relations.directReports.length}) — bấm vào tên để mở hồ sơ
              </div>
              <div className="space-y-2 border-l border-slate-300 pl-3.5 dark:border-slate-700">
                {relations.directReports.map(({ employee: sub, totalSubordinates, directChildren }) => {
                  const subAvatar = DEPT_AVATAR_TONE[sub.departmentId] || 'bg-slate-700 text-white';
                  return (
                    <div key={sub.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => onSelectEmployee(sub)}
                        className="group flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition-colors hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/60 cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${subAvatar}`}
                          >
                            {getInitials(sub.fullName)}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-300">
                              {sub.fullName}
                            </div>
                            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {sub.jobTitle}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                          {totalSubordinates > 0 ? (
                            <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                              +{totalSubordinates}
                            </span>
                          ) : (
                            <span className="text-slate-400">{sub.employeeCode}</span>
                          )}
                        </div>
                      </button>

                      {/* Level-2 Direct Subordinates Preview */}
                      {!compact && directChildren.length > 0 && (
                        <div className="ml-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-l border-slate-200 pl-2.5 text-[11px] dark:border-slate-800">
                          <GitBranch className="h-3 w-3 text-slate-400 shrink-0" />
                          {directChildren.map((grand) => (
                            <button
                              key={grand.id}
                              type="button"
                              onClick={() => onSelectEmployee(grand)}
                              className="text-slate-600 hover:text-indigo-700 hover:underline dark:text-slate-300 dark:hover:text-indigo-300 cursor-pointer"
                            >
                              {grand.fullName}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-2 rounded-lg border border-dashed border-slate-200 px-3 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nhân sự này hiện chưa có cấp dưới trực tiếp trong sơ đồ tổ chức.
            </div>
          )}
        </div>
      ) : (
        /* FULL COMPANY ORG TREE */
        <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
          {fullTree.map((rootNode) => (
            <TreeBranchItem
              key={rootNode.employee.id}
              node={rootNode}
              activeId={activeEmployee.id}
              depth={0}
              onSelect={onSelectEmployee}
            />
          ))}
        </div>
      )}
    </div>
  );
};
