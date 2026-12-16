import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fmtCompactVnd, fmtVnd } from '../../utils/erpReport360Export';

export const ODOO_PASTELS = {
  blue: '#93C5FD',
  blueStrong: '#3B82F6',
  rose: '#FDA4AF',
  roseStrong: '#F43F5E',
  mint: '#86EFAC',
  mintStrong: '#10B981',
  peach: '#FDBA74',
  amberStrong: '#F59E0B',
  lavender: '#C4B5FD',
  cyan: '#67E8F9',
  slate: '#CBD5E1',
  teal: '#0F766E',
};

export const ODOO_SLICE_COLORS = [
  '#93C5FD',
  '#FDA4AF',
  '#86EFAC',
  '#FDBA74',
  '#C4B5FD',
  '#67E8F9',
  '#FDE68A',
  '#94A3B8',
];

export const OdooChartCard: React.FC<{
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, rightSlot, children, className = '' }) => (
  <div
    className={`rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 ${className}`}
  >
    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
      <div className="min-w-0">
        <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400 truncate">{title}</h4>
        {subtitle && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
    {children}
  </div>
);

export interface DonutSliceDatum {
  name: string;
  value: number;
  color?: string;
}

export const OdooDonutChart: React.FC<{
  title: string;
  subtitle?: string;
  data: DonutSliceDatum[];
  centerLabel: string;
  centerValue: string;
  valueMode?: 'vnd' | 'count' | 'pct';
  height?: number;
}> = ({
  title,
  subtitle,
  data,
  centerLabel,
  centerValue,
  valueMode = 'vnd',
  height = 210,
}) => {
  const clean = data.filter((d) => Number.isFinite(d.value) && d.value > 0);
  const total = clean.reduce((s, d) => s + d.value, 0);

  const fmtVal = (v: number) => {
    if (valueMode === 'vnd') return fmtCompactVnd(v);
    if (valueMode === 'pct') return `${v.toFixed(1)}%`;
    return v.toLocaleString('vi-VN');
  };

  const fmtFull = (v: number) => {
    if (valueMode === 'vnd') return fmtVnd(v);
    if (valueMode === 'pct') return `${v.toFixed(1)}%`;
    return v.toLocaleString('vi-VN');
  };

  return (
    <OdooChartCard title={title} subtitle={subtitle}>
      {clean.length === 0 ? (
        <div
          style={{ height }}
          className="flex items-center justify-center text-xs text-slate-400 dark:text-slate-500"
        >
          Chưa có dữ liệu biểu đồ trong bộ lọc
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
          <div className="sm:col-span-6 relative" style={{ height }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={clean}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="54%"
                  outerRadius="84%"
                  paddingAngle={1.5}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                >
                  {clean.map((entry, idx) => (
                    <Cell
                      key={`${entry.name}-${idx}`}
                      fill={entry.color || ODOO_SLICE_COLORS[idx % ODOO_SLICE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: unknown, name: unknown) => [fmtFull(Number(val || 0)), String(name || '')]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[100px]">
                {centerLabel}
              </span>
              <span className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                {centerValue}
              </span>
            </div>
          </div>

          <div className="sm:col-span-6 space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
            {clean.slice(0, 7).map((item, idx) => {
              const pct = total > 0 ? (item.value / total) * 100 : 0;
              const sw = item.color || ODOO_SLICE_COLORS[idx % ODOO_SLICE_COLORS.length];
              return (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100/80 last:border-0 dark:border-slate-800/80"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: sw }}
                      aria-hidden="true"
                    />
                    <span className="text-slate-700 dark:text-slate-200 truncate">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                    <span className="font-semibold text-slate-900 dark:text-white">{fmtVal(item.value)}</span>
                    <span className="text-[10px] text-slate-500 w-10 text-right">{pct.toFixed(1)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </OdooChartCard>
  );
};

export interface ComboDatum {
  name: string;
  barValue: number;
  lineValue: number;
}

export const OdooComboBarLineChart: React.FC<{
  title: string;
  subtitle?: string;
  data: ComboDatum[];
  barLabel: string;
  lineLabel: string;
  barFormat?: 'vnd' | 'count';
  lineFormat?: 'vnd' | 'pct' | 'count';
  barColor?: string;
  lineColor?: string;
  height?: number;
}> = ({
  title,
  subtitle,
  data,
  barLabel,
  lineLabel,
  barFormat = 'vnd',
  lineFormat = 'pct',
  barColor = ODOO_PASTELS.blue,
  lineColor = ODOO_PASTELS.roseStrong,
  height = 235,
}) => {
  const fmtBarTick = (v: number) => (barFormat === 'vnd' ? fmtCompactVnd(v) : v.toLocaleString('vi-VN'));
  const fmtLineTick = (v: number) =>
    lineFormat === 'vnd' ? fmtCompactVnd(v) : lineFormat === 'pct' ? `${Math.round(v)}%` : v.toLocaleString('vi-VN');

  return (
    <OdooChartCard
      title={title}
      subtitle={subtitle}
      rightSlot={
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: barColor }} />
            {barLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full" style={{ backgroundColor: lineColor }} />
            {lineLabel}
          </span>
        </div>
      }
    >
      {data.length === 0 ? (
        <div style={{ height }} className="flex items-center justify-center text-xs text-slate-400">
          Chưa có dữ liệu so sánh trong bộ lọc
        </div>
      ) : (
        <div style={{ height }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                interval={0}
                tickFormatter={(v) => (String(v).length > 13 ? `${String(v).slice(0, 13)}…` : String(v))}
              />
              <YAxis
                yAxisId="left"
                tickFormatter={(v) => fmtBarTick(Number(v))}
                tick={{ fontSize: 10, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={62}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tickFormatter={(v) => fmtLineTick(Number(v))}
                tick={{ fontSize: 10, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip
                formatter={(val: unknown, name: unknown) => {
                  const key = String(name || '');
                  const num = Number(val || 0);
                  if (key === 'barValue') {
                    return [barFormat === 'vnd' ? fmtVnd(num) : num.toLocaleString('vi-VN'), barLabel];
                  }
                  const lStr =
                    lineFormat === 'vnd'
                      ? fmtVnd(num)
                      : lineFormat === 'pct'
                        ? `${num.toFixed(1)}%`
                        : num.toLocaleString('vi-VN');
                  return [lStr, lineLabel];
                }}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="barValue"
                fill={barColor}
                radius={[4, 4, 0, 0]}
                maxBarSize={42}
                name="barValue"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="lineValue"
                stroke={lineColor}
                strokeWidth={2}
                dot={{ r: 3.5, fill: '#ffffff', stroke: lineColor, strokeWidth: 2 }}
                activeDot={{ r: 5 }}
                name="lineValue"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </OdooChartCard>
  );
};

export interface MultiBarSeries {
  key: string;
  label: string;
  color: string;
  stackId?: string;
}

export const OdooMultiBarChart: React.FC<{
  title: string;
  subtitle?: string;
  data: Array<Record<string, string | number>>;
  xKey: string;
  series: MultiBarSeries[];
  valueFormat?: 'vnd' | 'count' | 'pct';
  height?: number;
}> = ({ title, subtitle, data, xKey, series, valueFormat = 'vnd', height = 225 }) => {
  const fmtAxis = (v: number) =>
    valueFormat === 'vnd' ? fmtCompactVnd(v) : valueFormat === 'pct' ? `${Math.round(v)}%` : v.toLocaleString('vi-VN');

  const fmtTip = (v: number) =>
    valueFormat === 'vnd' ? fmtVnd(v) : valueFormat === 'pct' ? `${v.toFixed(1)}%` : v.toLocaleString('vi-VN');

  return (
    <OdooChartCard title={title} subtitle={subtitle}>
      {data.length === 0 ? (
        <div style={{ height }} className="flex items-center justify-center text-xs text-slate-400">
          Chưa có dữ liệu biểu đồ trong bộ lọc
        </div>
      ) : (
        <div style={{ height }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey={xKey}
                tick={{ fontSize: 10, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                interval={0}
                tickFormatter={(v) => (String(v).length > 14 ? `${String(v).slice(0, 14)}…` : String(v))}
              />
              <YAxis
                tickFormatter={(v) => fmtAxis(Number(v))}
                tick={{ fontSize: 10, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={62}
              />
              <Tooltip
                formatter={(val: unknown, name: unknown) => {
                  const found = series.find((s) => s.key === String(name) || s.label === String(name));
                  return [fmtTip(Number(val || 0)), found ? found.label : String(name || '')];
                }}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Legend
                iconType="square"
                iconSize={9}
                wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }}
              />
              {series.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  stackId={s.stackId}
                  radius={s.stackId ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                  maxBarSize={38}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </OdooChartCard>
  );
};

/**
 * Odoo "Tiêu chuẩn" (Financial Ratios) Semi-Circle Gauge Card
 */
export interface FinancialGaugeProps {
  title: string;
  formula: string;
  value: number;
  displayValue: string;
  min: number;
  max: number;
  status: 'good' | 'warn' | 'risk';
  statusLabel: string;
  benchmarks: string[];
}

export const OdooFinancialGaugeCard: React.FC<FinancialGaugeProps> = ({
  title,
  formula,
  value,
  displayValue,
  min,
  max,
  status,
  statusLabel,
  benchmarks,
}) => {
  const clamped = Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  const ratio = max > min ? (clamped - min) / (max - min) : 0;
  // Semi-circle path radius = 56, circumference of half circle = PI * 56 ≈ 175.93
  const radius = 56;
  const halfCirc = Math.PI * radius;
  const dashOffset = halfCirc * (1 - ratio);

  const arcColor =
    status === 'good' ? '#4ADE80' : status === 'warn' ? '#FBBF24' : '#FB7185';
  const statusTextClass =
    status === 'good'
      ? 'text-emerald-700 dark:text-emerald-400'
      : status === 'warn'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-rose-700 dark:text-rose-400';

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 grid grid-cols-12 gap-3 items-center">
      {/* Left: Semi-circle gauge */}
      <div className="col-span-5 flex flex-col items-center">
        <div className="text-[11px] font-bold text-teal-700 dark:text-teal-400 text-center leading-tight mb-1">
          {title}
        </div>
        <div className="relative w-[136px] h-[78px]">
          <svg viewBox="0 0 140 82" className="w-full h-full overflow-visible">
            {/* Background track */}
            <path
              d="M 14 70 A 56 56 0 0 1 126 70"
              fill="none"
              stroke="currentColor"
              className="text-slate-100 dark:text-slate-800"
              strokeWidth="14"
              strokeLinecap="butt"
            />
            {/* Value arc */}
            <path
              d="M 14 70 A 56 56 0 0 1 126 70"
              fill="none"
              stroke={arcColor}
              strokeWidth="14"
              strokeLinecap="butt"
              strokeDasharray={halfCirc}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 0.35s ease' }}
            />
            {/* Min/Max labels */}
            <text x="14" y="81" textAnchor="middle" className="fill-slate-400 text-[8px] font-mono">
              {min}
            </text>
            <text x="126" y="81" textAnchor="middle" className="fill-slate-400 text-[8px] font-mono">
              {max}
            </text>
          </svg>
          <div className="absolute inset-x-0 bottom-2 text-center">
            <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums leading-none">
              {displayValue}
            </div>
            <div className={`text-[10px] font-semibold mt-0.5 ${statusTextClass}`}>{statusLabel}</div>
          </div>
        </div>
      </div>

      {/* Right: Formula & Benchmark guide (Odoo "Tiêu chuẩn" layout) */}
      <div className="col-span-7 space-y-1 text-[11px] leading-snug border-l border-slate-100 dark:border-slate-800 pl-3">
        <div className="font-semibold text-slate-800 dark:text-slate-100">{formula}</div>
        {benchmarks.map((line, i) => (
          <div key={i} className="text-slate-500 dark:text-slate-400">
            {line}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Odoo "CRM Quy trình" Proportional Funnel Chart
 */
export interface FunnelStageDatum {
  label: string;
  count: number;
  sublabel?: string;
  color: string;
}

export const OdooConversionFunnel: React.FC<{
  title: string;
  subtitle?: string;
  stages: FunnelStageDatum[];
}> = ({ title, subtitle, stages }) => {
  const maxVal = Math.max(...stages.map((s) => s.count), 1);

  return (
    <OdooChartCard title={title} subtitle={subtitle}>
      <div className="space-y-2 py-1">
        {stages.map((stage, idx) => {
          const widthPct = Math.max(16, Math.round((stage.count / maxVal) * 100));
          const convPct = maxVal > 0 ? Math.round((stage.count / maxVal) * 100) : 0;
          return (
            <div key={stage.label} className="grid grid-cols-12 items-center gap-2 text-xs">
              <div className="col-span-4 text-right pr-1">
                <div className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {stage.label}
                </div>
                {stage.sublabel && (
                  <div className="text-[10px] text-slate-400 truncate">{stage.sublabel}</div>
                )}
              </div>
              <div className="col-span-6 flex justify-center">
                <div
                  className="h-8 rounded-xs flex items-center justify-center font-mono text-xs font-bold text-slate-900 tabular-nums transition-all"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: stage.color || ODOO_SLICE_COLORS[idx % ODOO_SLICE_COLORS.length],
                  }}
                >
                  {stage.count.toLocaleString('vi-VN')}
                </div>
              </div>
              <div className="col-span-2 text-right font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                {convPct}%
              </div>
            </div>
          );
        })}
      </div>
    </OdooChartCard>
  );
};
