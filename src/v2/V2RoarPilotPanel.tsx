import React, { useState } from 'react';
import { Coffee, Download, FlaskConical, PackageCheck, ShieldAlert, TrendingUp } from 'lucide-react';

/**
 * MEGA 1900–1930 — ROAR Coffee Dedicated Pilot Workspace (V2).
 * Displays approved master-data template download, synthetic test batch traceability,
 * channel structure, and gross-margin proposal checks — strictly separated from production.
 */

const SYNTHETIC_PILOT_BATCHES = [
  { batchCode: 'DEMO-RB-2601', sku: 'DEMO-ARA-250G', rawLot: 'DEMO-RL-DL-01', qtyKg: 50, yieldPct: 82.4, qc: 'passed' },
  { batchCode: 'DEMO-RB-2602', sku: 'DEMO-ROB-500G', rawLot: 'DEMO-RL-BM-02', qtyKg: 100, yieldPct: 84.0, qc: 'passed' },
  { batchCode: 'DEMO-RB-2603', sku: 'DEMO-BLEND-1KG', rawLot: 'DEMO-RL-DL-03', qtyKg: 80, yieldPct: 81.8, qc: 'pending' },
] as const;

const CHANNELS = ['GT', 'MT', 'HORECA', 'B2B', 'ECOMMERCE', 'DIRECT_WEB'] as const;

export function V2RoarPilotPanel() {
  const [scenario, setScenario] = useState<30 | 40 | 50>(40);
  const [cogsPct, setCogsPct] = useState(48);

  const revenueB = scenario;
  const cogsB = Number(((revenueB * cogsPct) / 100).toFixed(2));
  const grossProfitB = Number((revenueB - cogsB).toFixed(2));
  const grossMarginPct = Number((100 - cogsPct).toFixed(1));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white border border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-900 text-amber-50 flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">ROAR Coffee FMCG Pilot Workspace</h2>
            <p className="text-xs text-slate-500">
              Cô lập hoàn toàn dữ liệu thử nghiệm • Không tự động nhập vào môi trường production
            </p>
          </div>
        </div>
        <a
          href="/api/v2/onboarding/templates/roar_coffee_fmcg/import-template.xlsx"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5" /> Tải mẫu Excel 10 sheet (rỗng)
        </a>
      </div>

      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
        <span>
          <strong>Lưu ý minh bạch:</strong> Các lô rang mẫu và tham số mô phỏng dưới đây chỉ dùng để kiểm thử quy trình (synthetic demo).
          Bảng giá thương mại, công thức phối trộn và báo cáo tài chính thực tế chỉ được nạp sau khi chủ sở hữu phê duyệt.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <TrendingUp className="w-4 h-4 text-teal-700" /> Mô phỏng kịch bản AOP (Đề xuất cấu hình)
          </div>
          <div className="flex gap-2">
            {([30, 40, 50] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setScenario(v)}
                className={`px-3 py-1.5 text-xs rounded-lg border font-medium ${
                  scenario === v ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {v} tỷ VND
              </button>
            ))}
          </div>
          <div>
            <label className="flex justify-between text-xs text-slate-600 mb-1">
              <span>Giả định tỷ trọng giá vốn (COGS)</span>
              <span className="font-semibold tabular-nums">{cogsPct}%</span>
            </label>
            <input
              type="range"
              min={40}
              max={55}
              value={cogsPct}
              onChange={(e) => setCogsPct(Number(e.target.value))}
              className="w-full accent-teal-700"
            />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[10px] text-slate-500">Doanh thu KH</div>
              <div className="text-sm font-semibold tabular-nums text-slate-900">{revenueB} tỷ</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[10px] text-slate-500">Giá vốn KH</div>
              <div className="text-sm font-semibold tabular-nums text-slate-900">{cogsB} tỷ</div>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] text-emerald-700">LNG ({grossMarginPct}%)</div>
              <div className="text-sm font-semibold tabular-nums text-emerald-800">{grossProfitB} tỷ</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {CHANNELS.map((ch) => (
              <span key={ch} className="px-2 py-0.5 text-[10px] rounded bg-slate-100 text-slate-600 border border-slate-200">
                {ch}
              </span>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
            <span className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-teal-700" /> Truy xuất lô rang mẫu (DEMO)
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-normal text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              <PackageCheck className="w-3 h-3" /> Synthetic
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="py-1.5 pr-2">Mã lô</th>
                  <th className="py-1.5 pr-2">SKU</th>
                  <th className="py-1.5 pr-2">Lô nhân</th>
                  <th className="py-1.5 pr-2 text-right">SL (kg)</th>
                  <th className="py-1.5 text-right">QC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {SYNTHETIC_PILOT_BATCHES.map((b) => (
                  <tr key={b.batchCode}>
                    <td className="py-2 pr-2 font-mono text-[11px] text-slate-800">{b.batchCode}</td>
                    <td className="py-2 pr-2 text-slate-600">{b.sku}</td>
                    <td className="py-2 pr-2 font-mono text-[11px] text-slate-500">{b.rawLot}</td>
                    <td className="py-2 pr-2 text-right tabular-nums">{b.qtyKg}</td>
                    <td className="py-2 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          b.qc === 'passed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {b.qc === 'passed' ? 'Đạt QC' : 'Chờ QC'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
