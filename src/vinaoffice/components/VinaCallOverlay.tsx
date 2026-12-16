import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  FileSpreadsheet,
  FileText,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  Phone,
  PhoneCall,
  PhoneOff,
  Presentation,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { OfficeDocument } from '../types';

export interface OutgoingCallRequest {
  id: string;
  targetUid: string;
  targetName: string;
  targetAvatar?: string;
  mode: 'audio' | 'video';
}

interface IncomingCallOffer {
  callId: string;
  fromUserId: string;
  fromName: string;
  fromAvatar?: string;
  mode: 'audio' | 'video';
}

interface SharedCallDoc {
  id: string;
  title: string;
  type: OfficeDocument['type'];
  sharedBy: string;
}

interface VinaCallOverlayProps {
  user: User | null;
  officeDocs: OfficeDocument[];
  outgoingRequest: OutgoingCallRequest | null;
  onClearOutgoing: () => void;
  onOpenDoc?: (docId: string) => void;
  onNotify?: (msg: string) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VinaCallOverlay: React.FC<VinaCallOverlayProps> = ({
  user,
  officeDocs,
  outgoingRequest,
  onClearOutgoing,
  onOpenDoc,
  onNotify,
}) => {
  const [callState, setCallState] = useState<'idle' | 'calling' | 'ringing' | 'connected'>('idle');
  const [callMode, setCallMode] = useState<'audio' | 'video'>('video');
  const [peer, setPeer] = useState<{ uid: string; name: string; avatar?: string } | null>(null);
  const [incoming, setIncoming] = useState<IncomingCallOffer | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [statusNote, setStatusNote] = useState('');
  const [showDocPicker, setShowDocPicker] = useState(false);
  const [pinnedDoc, setPinnedDoc] = useState<SharedCallDoc | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const activeCallIdRef = useRef<string>('');
  const peerRef = useRef<{ uid: string; name: string; avatar?: string } | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    peerRef.current = peer;
  }, [peer]);

  const sendSignal = (payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const cleanupMediaAndPc = () => {
    try {
      pcRef.current?.close();
    } catch {
      // ignore
    }
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    setScreenSharing(false);
    setMicMuted(false);
    setCamOff(false);
    setElapsedSec(0);
    setPinnedDoc(null);
    setShowDocPicker(false);
    activeCallIdRef.current = '';
  };

  const endCall = (notifyPeer = true, message?: string) => {
    if (notifyPeer && peerRef.current && activeCallIdRef.current) {
      sendSignal({
        type: 'call:hangup',
        callId: activeCallIdRef.current,
        targetUserId: peerRef.current.uid,
      });
    }
    cleanupMediaAndPc();
    setCallState('idle');
    setPeer(null);
    setIncoming(null);
    setMinimized(false);
    setStatusNote('');
    if (message) onNotify?.(message);
  };

  const acquireLocalMedia = async (mode: 'audio' | 'video'): Promise<MediaStream | null> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch {
      try {
        // Fallback to audio-only if camera unavailable
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localStreamRef.current = audioOnly;
        setCamOff(true);
        return audioOnly;
      } catch {
        setStatusNote('Không thể truy cập Micro/Camera — đang chạy ở chế độ chỉ nghe/chia sẻ tài liệu.');
        return null;
      }
    }
  };

  const createPeerConnection = (targetUid: string, callId: string) => {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        sendSignal({
          type: 'call:ice',
          callId,
          targetUserId: targetUid,
          candidate: e.candidate,
        });
      }
    };

    pc.ontrack = (e) => {
      const [remoteStream] = e.streams;
      if (!remoteStream) return;
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setCallState('connected');
        setStatusNote('');
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        setStatusNote('Đang khôi phục kết nối cuộc gọi...');
      }
    };

    return pc;
  };

  // Persistent Global WebSocket Listener for Incoming Calls (works across VinaDoc/VinaSheet/VinaSlide/VinaBook!)
  useEffect(() => {
    if (!user) return;
    const clientId = `call_${Math.random().toString(36).slice(2, 9)}`;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let ws: WebSocket | null = null;
    let alive = true;

    const connect = () => {
      if (!alive) return;
      try {
        ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
        wsRef.current = ws;
        ws.onopen = () => {
          ws?.send(
            JSON.stringify({
              type: 'room:join',
              docId: 'vinacall:signal',
              clientId,
              userId: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'Thành viên',
              avatar: user.photoURL || '',
              color: '#2563EB',
              locationLabel: 'VinaCall',
            })
          );
        };
        ws.onmessage = async (evt) => {
          try {
            const msg = JSON.parse(String(evt.data));
            if (msg.type === 'call:invite') {
              if (activeCallIdRef.current) {
                sendSignal({
                  type: 'call:reject',
                  callId: msg.callId,
                  targetUserId: msg.fromUserId,
                  reason: 'busy',
                });
                return;
              }
              setIncoming({
                callId: String(msg.callId),
                fromUserId: String(msg.fromUserId),
                fromName: String(msg.fromName || 'Thành viên VinaBook'),
                fromAvatar: String(msg.fromAvatar || ''),
                mode: msg.mode === 'audio' ? 'audio' : 'video',
              });
              setCallState('ringing');
            } else if (msg.type === 'call:accept' && msg.callId === activeCallIdRef.current) {
              setStatusNote('Đã kết nối · Đang thiết lập luồng âm thanh/hình ảnh...');
              const targetUid = String(msg.fromUserId);
              const pc = createPeerConnection(targetUid, activeCallIdRef.current);
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              sendSignal({
                type: 'call:offer',
                callId: activeCallIdRef.current,
                targetUserId: targetUid,
                sdp: offer,
              });
              setCallState('connected');
            } else if (msg.type === 'call:offer' && msg.callId === activeCallIdRef.current) {
              const targetUid = String(msg.fromUserId);
              const pc = pcRef.current || createPeerConnection(targetUid, activeCallIdRef.current);
              await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              sendSignal({
                type: 'call:answer',
                callId: activeCallIdRef.current,
                targetUserId: targetUid,
                sdp: answer,
              });
              setCallState('connected');
            } else if (msg.type === 'call:answer' && msg.callId === activeCallIdRef.current) {
              if (pcRef.current) {
                await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
                setCallState('connected');
              }
            } else if (msg.type === 'call:ice' && msg.callId === activeCallIdRef.current) {
              if (pcRef.current && msg.candidate) {
                await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
              }
            } else if (msg.type === 'call:reject' && msg.callId === activeCallIdRef.current) {
              endCall(false, msg.reason === 'busy' ? 'Đối phương đang bận cuộc gọi khác.' : 'Đối phương đã từ chối cuộc gọi.');
            } else if (msg.type === 'call:hangup' && msg.callId === activeCallIdRef.current) {
              endCall(false, 'Cuộc gọi đã kết thúc.');
            } else if (msg.type === 'call:peer_offline' && msg.callId === activeCallIdRef.current) {
              setStatusNote('Đối phương hiện chưa trực tuyến — vẫn giữ phòng gọi (bấm chia sẻ màn hình hoặc gác máy).');
            } else if (msg.type === 'call:share_doc' && msg.callId === activeCallIdRef.current) {
              if (msg.doc) {
                setPinnedDoc(msg.doc as SharedCallDoc);
              } else {
                setPinnedDoc(null);
              }
            }
          } catch {
            // ignore malformed signaling frames
          }
        };
      } catch {
        // ignore offline
      }
    };

    connect();
    return () => {
      alive = false;
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [user]);

  // Handle Outgoing Call Request Triggered from VinaChat or Profile Page
  useEffect(() => {
    if (!outgoingRequest || !user) return;
    const run = async () => {
      const callId = outgoingRequest.id;
      activeCallIdRef.current = callId;
      setCallMode(outgoingRequest.mode);
      setPeer({
        uid: outgoingRequest.targetUid,
        name: outgoingRequest.targetName,
        avatar: outgoingRequest.targetAvatar,
      });
      setMinimized(false);
      setCallState('calling');
      setStatusNote(`Đang đổ chuông tới ${outgoingRequest.targetName}...`);
      await acquireLocalMedia(outgoingRequest.mode);
      sendSignal({
        type: 'call:invite',
        callId,
        targetUserId: outgoingRequest.targetUid,
        mode: outgoingRequest.mode,
      });
      onClearOutgoing();
    };
    void run();
  }, [outgoingRequest, user]);

  // Live Call Timer
  useEffect(() => {
    if (callState !== 'connected' && callState !== 'calling') return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  // Re-attach local video stream when toggling between Full & Mini view
  useEffect(() => {
    if (!minimized && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [minimized, callState]);

  const handleAcceptIncoming = async (acceptMode: 'audio' | 'video') => {
    if (!incoming) return;
    activeCallIdRef.current = incoming.callId;
    setCallMode(acceptMode);
    setPeer({
      uid: incoming.fromUserId,
      name: incoming.fromName,
      avatar: incoming.fromAvatar,
    });
    setIncoming(null);
    setMinimized(false);
    setCallState('connected');
    await acquireLocalMedia(acceptMode);
    createPeerConnection(incoming.fromUserId, incoming.callId);
    sendSignal({
      type: 'call:accept',
      callId: incoming.callId,
      targetUserId: incoming.fromUserId,
      mode: acceptMode,
    });
  };

  const handleRejectIncoming = () => {
    if (!incoming) return;
    sendSignal({
      type: 'call:reject',
      callId: incoming.callId,
      targetUserId: incoming.fromUserId,
    });
    setIncoming(null);
    setCallState('idle');
  };

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleCam = () => {
    const next = !camOff;
    setCamOff(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      if (camTrack && pcRef.current) {
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) await sender.replaceTrack(camTrack);
      }
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = displayStream;
      const screenTrack = displayStream.getVideoTracks()[0];
      setScreenSharing(true);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = displayStream;
      }
      if (pcRef.current && screenTrack) {
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(screenTrack);
        } else {
          pcRef.current.addTrack(screenTrack, displayStream);
        }
      }
      screenTrack.onended = () => {
        void toggleScreenShare();
      };
    } catch {
      onNotify?.('Đã hủy chia sẻ màn hình.');
    }
  };

  const handlePinDocInCall = (doc: OfficeDocument) => {
    const shared: SharedCallDoc = {
      id: doc.id,
      title: doc.title,
      type: doc.type,
      sharedBy: user?.displayName || 'Bạn',
    };
    setPinnedDoc(shared);
    setShowDocPicker(false);
    if (peer && activeCallIdRef.current) {
      sendSignal({
        type: 'call:share_doc',
        callId: activeCallIdRef.current,
        targetUserId: peer.uid,
        doc: shared,
      });
    }
    onNotify?.(`Đã ghim tài liệu "${doc.title}" vào cuộc gọi!`);
  };

  if (callState === 'idle' && !incoming) return null;

  return (
    <>
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* 1. INCOMING CALL RING BANNER */}
      {callState === 'ringing' && incoming && (
        <div className="fixed top-4 right-4 z-[200] w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-slate-900 text-white border border-slate-700 shadow-2xl p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-blue-600 overflow-hidden shrink-0 flex items-center justify-center font-bold">
              {incoming.fromAvatar ? (
                <img src={incoming.fromAvatar} alt={incoming.fromName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                incoming.fromName.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{incoming.fromName}</div>
              <div className="text-xs text-emerald-400 flex items-center gap-1.5">
                <PhoneCall className="w-3.5 h-3.5" />
                <span>{incoming.mode === 'video' ? 'Cuộc gọi Video VinaChat...' : 'Cuộc gọi thoại VinaChat...'}</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleRejectIncoming}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>Từ chối</span>
            </button>
            <button
              type="button"
              onClick={() => void handleAcceptIncoming(incoming.mode)}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold"
            >
              {incoming.mode === 'video' ? <Video className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
              <span>Nghe máy</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. MINI FLOATING CALL BAR (Persists while working in VinaDoc / VinaSheet / VinaSlide!) */}
      {(callState === 'calling' || callState === 'connected') && minimized && peer && (
        <div className="fixed bottom-4 right-4 z-[190] flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-slate-900/95 text-white border border-slate-700 shadow-2xl backdrop-blur-md">
          <div className="w-9 h-9 rounded-full bg-blue-600 overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold">
            {peer.avatar ? (
              <img src={peer.avatar} alt={peer.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : (
              peer.name.slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="min-w-0 max-w-[140px]">
            <div className="text-xs font-bold truncate">{peer.name}</div>
            <div className="text-[11px] text-emerald-400 font-mono tabular-nums">
              {callState === 'calling' ? 'Đang gọi...' : formatDuration(elapsedSec)}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleMic}
              className={`p-2 rounded-xl ${micMuted ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}
              title={micMuted ? 'Bật micro' : 'Tắt micro'}
            >
              {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            {callMode === 'video' && (
              <button
                type="button"
                onClick={toggleCam}
                className={`p-2 rounded-xl ${camOff ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'}`}
                title={camOff ? 'Bật camera' : 'Tắt camera'}
              >
                {camOff ? <VideoOff className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMinimized(false)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="Mở rộng màn hình cuộc gọi"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => endCall(true, 'Đã kết thúc cuộc gọi.')}
              className="p-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white"
              title="Kết thúc cuộc gọi"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 3. FULL-SCREEN / MODAL CALL STUDIO */}
      {(callState === 'calling' || callState === 'connected') && !minimized && peer && (
        <div className="fixed inset-0 z-[190] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-4xl rounded-2xl bg-slate-900 border border-slate-800 text-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Top Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-blue-600 overflow-hidden shrink-0 flex items-center justify-center text-sm font-bold">
                  {peer.avatar ? (
                    <img src={peer.avatar} alt={peer.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    peer.name.slice(0, 1).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{peer.name}</div>
                  <div className="text-xs text-slate-400 font-mono tabular-nums">
                    {callMode === 'video' ? 'Video Call' : 'Gọi thoại'} · {formatDuration(elapsedSec)}
                    {screenSharing ? ' · Đang chia sẻ màn hình' : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                  title="Thu nhỏ để vừa gọi vừa soạn VinaDoc / VinaSheet"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Thu nhỏ làm việc</span>
                </button>
              </div>
            </div>

            {/* Video Stage + Optional Pinned VinaOffice Document */}
            <div className="relative flex-1 min-h-[320px] sm:min-h-[420px] bg-slate-950 flex flex-col lg:flex-row">
              <div className="relative flex-1 flex items-center justify-center overflow-hidden">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                {/* Avatar Placeholder while connecting or audio-only */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none gap-3">
                  <div className="w-24 h-24 rounded-full bg-slate-800 ring-4 ring-slate-700/80 overflow-hidden flex items-center justify-center text-3xl font-bold text-blue-400">
                    {peer.avatar ? (
                      <img src={peer.avatar} alt={peer.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      peer.name.slice(0, 1).toUpperCase()
                    )}
                  </div>
                  {statusNote && (
                    <div className="px-3.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700 text-xs text-slate-200 max-w-md text-center">
                      {statusNote}
                    </div>
                  )}
                </div>

                {/* Local Self-View PiP */}
                {(callMode === 'video' || screenSharing) && (
                  <div className="absolute bottom-3 right-3 w-36 sm:w-48 aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-700 shadow-lg">
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className={`w-full h-full object-cover ${camOff && !screenSharing ? 'opacity-0' : ''}`}
                    />
                    {camOff && !screenSharing && (
                      <div className="absolute inset-0 flex items-center justify-center text-[11px] text-slate-400">
                        Camera đang tắt
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Pinned Live Document Sidebar inside Call */}
              {pinnedDoc && (
                <div className="lg:w-72 border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-blue-400">Tài liệu đang ghim</span>
                      <button
                        type="button"
                        onClick={() => setPinnedDoc(null)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800 border border-slate-700 space-y-2">
                      <div className="flex items-center gap-2">
                        {pinnedDoc.type === 'word' && <FileText className="w-5 h-5 text-blue-400 shrink-0" />}
                        {pinnedDoc.type === 'excel' && <FileSpreadsheet className="w-5 h-5 text-emerald-400 shrink-0" />}
                        {pinnedDoc.type === 'ppt' && <Presentation className="w-5 h-5 text-orange-400 shrink-0" />}
                        <div className="text-xs font-bold text-white truncate">{pinnedDoc.title}</div>
                      </div>
                      <div className="text-[11px] text-slate-400">Chia sẻ bởi {pinnedDoc.sharedBy}</div>
                      {onOpenDoc && (
                        <button
                          type="button"
                          onClick={() => {
                            setMinimized(true);
                            onOpenDoc(pinnedDoc.id);
                          }}
                          className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                        >
                          Mở cùng sửa (Thu nhỏ gọi)
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Document Picker Popover */}
            {showDocPicker && (
              <div className="px-5 py-3 bg-slate-800/95 border-t border-slate-700 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                  <span>Chọn tài liệu VinaOffice để ghim vào cuộc gọi</span>
                  <button type="button" onClick={() => setShowDocPicker(false)} className="text-slate-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {officeDocs.slice(0, 8).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => handlePinDocInCall(d)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 border border-slate-700 text-xs font-medium whitespace-nowrap transition-colors"
                    >
                      {d.type === 'word' && <FileText className="w-3.5 h-3.5 text-blue-400" />}
                      {d.type === 'excel' && <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />}
                      {d.type === 'ppt' && <Presentation className="w-3.5 h-3.5 text-orange-400" />}
                      <span className="max-w-[160px] truncate">{d.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Controls Dock */}
            <div className="px-5 py-4 bg-slate-900 border-t border-slate-800 flex items-center justify-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={toggleMic}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  micMuted ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{micMuted ? 'Bật Mic' : 'Tắt Mic'}</span>
              </button>

              <button
                type="button"
                onClick={toggleCam}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  camOff ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                <span>{camOff ? 'Bật Cam' : 'Tắt Cam'}</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleScreenShare()}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  screenSharing ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                <MonitorUp className="w-4 h-4" />
                <span>{screenSharing ? 'Dừng chia sẻ' : 'Chia sẻ màn hình'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDocPicker((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  showDocPicker || pinnedDoc ? 'bg-indigo-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Ghim Tài liệu</span>
              </button>

              <button
                type="button"
                onClick={() => endCall(true, 'Đã kết thúc cuộc gọi.')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Kết thúc</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
