import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Bot, Send, ShieldCheck, X } from 'lucide-react';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

interface CopilotResponse {
  [key: string]: unknown;
  ok: boolean;
  model?: string;
  reply?: string;
  error?: string;
  requiresHumanApproval?: boolean;
  approvalNote?: string;
  estimatedCostUsd?: number;
  remainingHourlyQuota?: number;
  proposedNavigation?: { id: string; labelVi: string; labelEn: string };
}

interface ErpAiCopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigateTab: (tabId: string) => void;
}

const QUICK_PROMPTS = [
  { intent: 'ceo_brief', label: 'Bản tin CEO hôm nay', text: 'Tóm tắt tình hình hiện tại dựa trên dữ liệu thực của công ty và nêu các việc cần ưu tiên hôm nay.' },
  { intent: 'inventory_exceptions', label: 'Ngoại lệ kho & đơn', text: 'Phân tích số lượng đơn bán, đơn mua và rủi ro cần kiểm tra từ dữ liệu thực.' },
  { intent: 'cash_flow', label: 'Kiểm tra dòng tiền / lương', text: 'Tóm tắt tình trạng kỳ lương đã khóa và lưu ý tài chính.' },
  { intent: 'navigate', label: 'Mở Tháp Tập đoàn', text: 'Đưa tôi đến tháp điều hành tập đoàn hợp nhất nội bộ' },
];

export const ErpAiCopilotDrawer: React.FC<ErpAiCopilotDrawerProps> = ({
  open,
  onClose,
  onNavigateTab,
}) => {
  const [lang, setLang] = useState<'vi' | 'en'>('vi');
  const [prompt, setPrompt] = useState('');
  const [intent, setIntent] = useState('ceo_brief');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CopilotResponse | null>(null);

  if (!open) return null;

  const submit = async (customPrompt?: string, customIntent?: string) => {
    const q = (customPrompt ?? prompt).trim();
    if (q.length < 2) return;
    setBusy(true);
    try {
      const res = await memberAuthFetch('/api/v2/ai/copilot', {
        method: 'POST',
        body: JSON.stringify({ prompt: q, intent: customIntent ?? intent, lang }),
      });
      const { data, errorText } = await safeReadApiJson<CopilotResponse>(res);
      setResult(
        res.ok && data
          ? data
          : { ok: false, error: data?.error || errorText || 'Không thể kết nối NEXO Copilot.' }
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40">
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="bg-[#0829BE] text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#00CC83]" />
            <div>
              <div className="text-sm font-extrabold">NEXO AI Copilot</div>
              <div className="text-[11px] text-white/80">Phân quyền theo vai trò · Không bịa số liệu</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
              className="h-7 px-2 rounded bg-[#087BFA] text-white text-[11px] font-bold cursor-pointer"
            >
              {lang.toUpperCase()}
            </button>
            <button type="button" onClick={onClose} className="h-7 w-7 rounded bg-white/15 flex items-center justify-center cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-3">
          <div className="rounded-lg border border-[#087BFA] p-2.5 text-[11px] text-slate-700 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0829BE] shrink-0 mt-0.5" />
            <span>Chỉ trích xuất số liệu thực theo quyền tài khoản. Mọi hành động tài chính/kho/lương đều yêu cầu phê duyệt thủ công.</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                onClick={() => {
                  setPrompt(qp.text);
                  setIntent(qp.intent);
                  void submit(qp.text, qp.intent);
                }}
                className="h-7 px-2.5 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-[#0829BE] hover:border-[#0829BE] cursor-pointer"
              >
                {qp.label}
              </button>
            ))}
          </div>

          {result && (
            <div className={`rounded-xl border p-3.5 text-xs space-y-2 ${result.ok ? 'border-slate-200 bg-slate-50' : 'border-rose-400 bg-rose-50 text-rose-800'}`}>
              {result.ok ? (
                <>
                  <div className="whitespace-pre-wrap leading-relaxed text-slate-900">{result.reply}</div>
                  {result.requiresHumanApproval && (
                    <div className="rounded-lg border border-amber-500 bg-amber-50 p-2 text-[11px] text-amber-900 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{result.approvalNote}</span>
                    </div>
                  )}
                  {result.proposedNavigation && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab(result.proposedNavigation!.id);
                        onClose();
                      }}
                      className="h-8 px-3 rounded-lg bg-[#00CC83] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Mở {lang === 'en' ? result.proposedNavigation.labelEn : result.proposedNavigation.labelVi}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="text-[10px] text-slate-500 flex justify-between pt-1 border-t border-slate-200">
                    <span>Model: {result.model}</span>
                    <span>Còn lại: {result.remainingHourlyQuota ?? '-'} lượt/giờ</span>
                  </div>
                </>
              ) : (
                <div>{result.error}</div>
              )}
            </div>
          )}
        </div>

        <div className="p-3 border-t border-slate-200 flex gap-2">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void submit()}
            placeholder={lang === 'en' ? 'Ask NEXO Copilot...' : 'Hỏi NEXO Copilot...'}
            className="flex-1 h-10 rounded-lg border border-slate-300 px-3 text-xs"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit()}
            className="h-10 px-4 rounded-lg bg-[#0829BE] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{busy ? '...' : 'Gửi'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
