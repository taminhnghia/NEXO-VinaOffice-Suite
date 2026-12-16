import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';

interface RemoteSlideState {
  docTitle: string;
  currentIndex: number;
  totalSlides: number;
  currentTitle: string;
  nextTitle: string;
  notes: string;
  elapsedSec: number;
  timerRunning: boolean;
}

interface VinaSlideRemoteControllerProps {
  roomCode: string;
  onExit: () => void;
}

export const VinaSlideRemoteController: React.FC<VinaSlideRemoteControllerProps> = ({
  roomCode,
  onExit,
}) => {
  const [connected, setConnected] = useState(false);
  const [lastFeedback, setLastFeedback] = useState('Đang kết nối với màn hình trình chiếu VinaSlide...');
  const [state, setState] = useState<RemoteSlideState>({
    docTitle: 'VinaSlide Presenter Studio',
    currentIndex: 0,
    totalSlides: 1,
    currentTitle: 'Đang chờ đồng bộ từ máy trình chiếu...',
    nextTitle: '',
    notes: '',
    elapsedSec: 0,
    timerRunning: false,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const clientIdRef = useRef(`rem_${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    const channelId = `slide_remote:${roomCode}`;
    let closed = false;

    const applyIncomingState = (payload: Record<string, unknown>) => {
      setState({
        docTitle: String(payload.docTitle || 'VinaSlide'),
        currentIndex: typeof payload.currentIndex === 'number' ? payload.currentIndex : 0,
        totalSlides: typeof payload.totalSlides === 'number' ? Math.max(1, payload.totalSlides) : 1,
        currentTitle: String(payload.currentTitle || ''),
        nextTitle: String(payload.nextTitle || ''),
        notes: String(payload.notes || ''),
        elapsedSec: typeof payload.elapsedSec === 'number' ? payload.elapsedSec : 0,
        timerRunning: Boolean(payload.timerRunning),
      });
      setConnected(true);
      setLastFeedback('Đã kết nối thời gian thực với VinaSlide');
    };

    // BroadcastChannel fallback (same-device multi-tab instant sync)
    try {
      const bc = new BroadcastChannel(channelId);
      bcRef.current = bc;
      bc.onmessage = (evt) => {
        if (evt.data?.type === 'slide:state') {
          applyIncomingState(evt.data as Record<string, unknown>);
        }
      };
      bc.postMessage({ type: 'slide:control', action: 'sync_request', senderId: clientIdRef.current });
    } catch {
      // ignore unsupported BroadcastChannel
    }

    // Real WebSocket cross-device sync (/ws/collab)
    const connectWs = () => {
      if (closed) return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
        wsRef.current = ws;
        ws.onopen = () => {
          setConnected(true);
          setLastFeedback('Đã kết nối máy chủ điều khiển trực tiếp');
          ws.send(
            JSON.stringify({
              type: 'room:join',
              docId: channelId,
              clientId: clientIdRef.current,
              userId: clientIdRef.current,
              name: 'Remote Điện thoại',
              color: '#F97316',
              locationLabel: 'Remote',
            })
          );
          ws.send(JSON.stringify({ type: 'slide:control', action: 'sync_request' }));
        };
        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(String(evt.data));
            if (msg.type === 'slide:state') {
              applyIncomingState(msg as Record<string, unknown>);
            }
          } catch {
            // ignore
          }
        };
        ws.onclose = () => {
          setConnected(false);
          if (!closed) {
            window.setTimeout(connectWs, 2500);
          }
        };
      } catch {
        setConnected(false);
      }
    };

    connectWs();

    return () => {
      closed = true;
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      try {
        bcRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, [roomCode]);

  const sendControl = (
    action: 'next' | 'prev' | 'first' | 'last' | 'laser_ping' | 'timer_toggle' | 'sync_request'
  ) => {
    const payload = { type: 'slide:control', action, senderId: clientIdRef.current };
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
    try {
      bcRef.current?.postMessage(payload);
    } catch {
      // ignore
    }
    if (navigator.vibrate) {
      try {
        navigator.vibrate(18);
      } catch {
        // ignore
      }
    }
    const labelMap: Record<string, string> = {
      next: 'Đã chuyển trang tiếp theo →',
      prev: '← Đã lùi về trang trước',
      first: 'Đã về trang đầu tiên',
      last: 'Đã tới trang cuối cùng',
      laser_ping: '🔴 Đã bật tia Laser chỉ điểm trên màn hình!',
      timer_toggle: 'Đã bật/tạm dừng đồng hồ diễn giả',
      sync_request: 'Đang đồng bộ trạng thái slide...',
    };
    setLastFeedback(labelMap[action] || 'Đã gửi lệnh');
  };

  const mins = String(Math.floor(state.elapsedSec / 60)).padStart(2, '0');
  const secs = String(state.elapsedSec % 60).padStart(2, '0');

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-4 sm:p-6 select-none">
      {/* Top Status Header */}
      <div className="max-w-md w-full mx-auto space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{state.docTitle}</div>
              <div className="flex items-center gap-1.5 text-[11px]">
                {connected ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                    <Wifi className="w-3 h-3" /> Đã kết nối · Mã {roomCode}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                    <WifiOff className="w-3 h-3" /> Đang chờ kết nối · {roomCode}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Về VinaOffice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Slide Progress & Timer Card */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
              Trang {state.currentIndex + 1} / {state.totalSlides}
            </span>
            <button
              type="button"
              onClick={() => sendControl('timer_toggle')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono font-bold text-emerald-300"
            >
              {state.timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{mins}:{secs}</span>
            </button>
          </div>
          <div className="text-base font-bold text-white leading-snug">
            {state.currentTitle || `Trang trình chiếu số ${state.currentIndex + 1}`}
          </div>
          {state.nextTitle && (
            <div className="text-xs text-slate-400 truncate">
              Tiếp theo: <span className="text-slate-200 font-medium">{state.nextTitle}</span>
            </div>
          )}
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-300"
              style={{ width: `${Math.round(((state.currentIndex + 1) / state.totalSlides) * 100)}%` }}
            />
          </div>
        </div>

        {/* Speaker Notes Card */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-1.5 max-h-44 overflow-y-auto">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Ghi chú diễn giả (Speaker Notes)
          </div>
          <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
            {state.notes || 'Chưa có ghi chú cho trang này.'}
          </p>
        </div>
      </div>

      {/* Big Thumb-Friendly Controls */}
      <div className="max-w-md w-full mx-auto space-y-3 pt-4">
        <div className="text-center text-[11px] text-slate-400">{lastFeedback}</div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => sendControl('prev')}
            className="h-24 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 transition-transform flex flex-col items-center justify-center gap-1 border border-slate-700"
          >
            <ChevronLeft className="w-8 h-8 text-slate-200" />
            <span className="text-xs font-bold text-slate-300">Trang trước</span>
          </button>
          <button
            type="button"
            onClick={() => sendControl('next')}
            className="h-24 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-95 transition-transform flex flex-col items-center justify-center gap-1 shadow-lg shadow-orange-500/25"
          >
            <ChevronRight className="w-9 h-9 text-white" />
            <span className="text-sm font-extrabold text-white">Tiếp theo</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => sendControl('first')}
            className="py-3 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 flex flex-col items-center gap-1 text-[11px] font-semibold text-slate-300"
          >
            <SkipBack className="w-4 h-4" />
            <span>Trang đầu</span>
          </button>
          <button
            type="button"
            onClick={() => sendControl('laser_ping')}
            className="py-3 rounded-xl bg-rose-950/70 border border-rose-700/60 hover:bg-rose-900/70 flex flex-col items-center gap-1 text-[11px] font-bold text-rose-300"
          >
            <Crosshair className="w-4 h-4" />
            <span>Laser 🔴</span>
          </button>
          <button
            type="button"
            onClick={() => sendControl('sync_request')}
            className="py-3 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 flex flex-col items-center gap-1 text-[11px] font-semibold text-slate-300"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Đồng bộ</span>
          </button>
          <button
            type="button"
            onClick={() => sendControl('last')}
            className="py-3 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 flex flex-col items-center gap-1 text-[11px] font-semibold text-slate-300"
          >
            <SkipForward className="w-4 h-4" />
            <span>Trang cuối</span>
          </button>
        </div>
      </div>
    </div>
  );
};
