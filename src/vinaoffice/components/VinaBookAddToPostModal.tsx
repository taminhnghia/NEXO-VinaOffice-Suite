import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  PhoneCall,
  Radio,
  Smile,
  Sparkles,
  Square,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import type { VinaBookTaggedPerson } from './VinaBookRichHelpers';

export interface VinaBookPostExtrasDraft {
  feeling: string;
  checkin: string;
  taggedUsers: VinaBookTaggedPerson[];
  gifUrl: string;
  ctaMessage: boolean;
  ctaWhatsApp: string;
  ctaCall: boolean;
  ctaCallPhone: string;
}

export interface AddToPostMember {
  uid: string;
  name: string;
  avatar?: string;
}

interface VinaBookAddToPostModalProps {
  draft: VinaBookPostExtrasDraft;
  members: AddToPostMember[];
  onChangeDraft: (next: VinaBookPostExtrasDraft) => void;
  onTriggerImageUpload: () => void;
  onTriggerVideoUpload: () => void;
  onLiveVideoRecorded: (videoUrl: string, caption: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

type SubPanel =
  | 'menu'
  | 'tag'
  | 'live_video'
  | 'checkin'
  | 'feeling'
  | 'gif'
  | 'whatsapp'
  | 'call';

const FEELING_OPTIONS = [
  '😊 đang cảm thấy hạnh phúc',
  '🚀 đang cảm thấy hứng khởi',
  '💼 đang làm việc hiệu quả',
  '🎉 đang ăn mừng thành công',
  '☕ đang thưởng thức cà phê',
  '💡 đang có ý tưởng mới',
  '📚 đang học tập & nghiên cứu',
  '🙏 đang cảm thấy biết ơn',
  '🎯 đang tập trung cao độ',
  '✈️ đang đi công tác',
  '🏆 vừa đạt mục tiêu mới',
  '❤️ đang cảm thấy tuyệt vời',
];

const CHECKIN_SUGGESTIONS = [
  'TP. Hồ Chí Minh',
  'Hà Nội',
  'Đà Nẵng',
  'Cần Thơ',
  'Hải Phòng',
  'Nha Trang',
  'Văn phòng VinaOffice',
  'Quán cà phê làm việc',
];

const QUICK_GIFS: Array<{ id: string; label: string; url: string }> = [
  {
    id: 'celebrate',
    label: 'Chúc mừng',
    url: 'https://media.giphy.com/media/g9582DNuQppxC/giphy.gif',
  },
  {
    id: 'thumbsup',
    label: 'Tuyệt vời',
    url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif',
  },
  {
    id: 'work',
    label: 'Tăng tốc làm việc',
    url: 'https://media.giphy.com/media/LmNwrBhejkK9EFP504/giphy.gif',
  },
  {
    id: 'applause',
    label: 'Vỗ tay',
    url: 'https://media.giphy.com/media/l4q8cJzGdR9J8w3hS/giphy.gif',
  },
  {
    id: 'coffee',
    label: 'Cà phê sáng',
    url: 'https://media.giphy.com/media/3oriO04qxVReM5rJEA/giphy.gif',
  },
  {
    id: 'rocket',
    label: 'Bứt phá',
    url: 'https://media.giphy.com/media/tXLpxypfSXvUc/giphy.gif',
  },
];

export const VinaBookAddToPostModal: React.FC<VinaBookAddToPostModalProps> = ({
  draft,
  members,
  onChangeDraft,
  onTriggerImageUpload,
  onTriggerVideoUpload,
  onLiveVideoRecorded,
  onNotify,
  onClose,
}) => {
  const [panel, setPanel] = useState<SubPanel>('menu');
  const [customTagName, setCustomTagName] = useState('');
  const [checkinInput, setCheckinInput] = useState(draft.checkin);
  const [gifInput, setGifInput] = useState(draft.gifUrl);
  const [waPhoneInput, setWaPhoneInput] = useState(draft.ctaWhatsApp);
  const [callPhoneInput, setCallPhoneInput] = useState(draft.ctaCallPhone);

  // Live Video direct webcam recorder
  const [liveRecording, setLiveRecording] = useState(false);
  const [liveUploading, setLiveUploading] = useState(false);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveRecorderRef = useRef<MediaRecorder | null>(null);
  const liveChunksRef = useRef<BlobPart[]>([]);
  const liveStartedAtRef = useRef<number>(0);

  useEffect(() => {
    if (!liveRecording) return;
    const id = window.setInterval(() => {
      setLiveSeconds(Math.max(1, Math.floor((Date.now() - liveStartedAtRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [liveRecording]);

  useEffect(() => {
    return () => {
      liveStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startLiveVideo = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify('Trình duyệt không hỗ trợ quay video trực tiếp từ camera.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      liveStreamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType });
      liveChunksRef.current = [];
      liveStartedAtRef.current = Date.now();
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) liveChunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        liveStreamRef.current = null;
        setLiveRecording(false);
        const blob = new Blob(liveChunksRef.current, { type: 'video/webm' });
        if (blob.size < 1000) return;
        setLiveUploading(true);
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Không thể đọc video vừa quay.'));
            reader.readAsDataURL(blob);
          });
          const resp = await memberAuthFetch('/api/social/upload-media', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataUrl, mimeType: 'video/webm', filename: `live-${Date.now()}.webm` }),
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data?.url) throw new Error(data?.error || 'Tải video trực tiếp thất bại.');
          onLiveVideoRecorded(String(data.url), 'Video quay trực tiếp');
          onClose();
        } catch (err) {
          onNotify(err instanceof Error ? err.message : 'Không thể lưu video trực tiếp.');
        } finally {
          setLiveUploading(false);
        }
      };
      liveRecorderRef.current = rec;
      rec.start();
      setLiveRecording(true);
      setLiveSeconds(0);
    } catch {
      onNotify('Vui lòng cấp quyền Camera và Micro để quay video trực tiếp.');
    }
  };

  const stopLiveVideo = () => {
    if (liveRecorderRef.current && liveRecorderRef.current.state !== 'inactive') {
      liveRecorderRef.current.stop();
    }
  };

  const toggleTaggedMember = (m: AddToPostMember) => {
    const exists = draft.taggedUsers.some((t) => t.uid === m.uid);
    const next = exists
      ? draft.taggedUsers.filter((t) => t.uid !== m.uid)
      : [...draft.taggedUsers, { uid: m.uid, name: m.name }];
    onChangeDraft({ ...draft, taggedUsers: next });
  };

  const addCustomTag = () => {
    const name = customTagName.trim();
    if (!name) return;
    const customId = `tag_${name.toLowerCase().replace(/\s+/g, '_')}`;
    if (!draft.taggedUsers.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
      onChangeDraft({
        ...draft,
        taggedUsers: [...draft.taggedUsers, { uid: customId, name }],
      });
    }
    setCustomTagName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !liveRecording) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => (panel === 'menu' ? onClose() : setPanel('menu'))}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center"
            title={panel === 'menu' ? 'Đóng' : 'Quay lại'}
          >
            {panel === 'menu' ? <X className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          </button>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {panel === 'menu'
              ? 'Thêm vào bài viết của bạn'
              : panel === 'tag'
              ? 'Gắn thẻ người khác'
              : panel === 'live_video'
              ? 'Quay video trực tiếp'
              : panel === 'checkin'
              ? 'Check in địa điểm'
              : panel === 'feeling'
              ? 'Cảm xúc / Hoạt động'
              : panel === 'gif'
              ? 'Chọn ảnh GIF'
              : panel === 'whatsapp'
              ? 'Nhận tin nhắn WhatsApp / Zalo'
              : 'Nhận cuộc gọi trực tiếp'}
          </h3>
          <div className="w-8" />
        </div>

        {/* Body */}
        <div className="p-4 max-h-[75vh] overflow-y-auto">
          {panel === 'menu' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTriggerImageUpload();
                }}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
              >
                <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Ảnh / Video</div>
                  <div className="text-[11px] text-slate-500">Tải ảnh từ máy</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPanel('tag')}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center shrink-0">
                    <UserPlus className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">Gắn thẻ người khác</span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {draft.taggedUsers.length > 0 ? `Đã gắn ${draft.taggedUsers.length} người` : 'Gắn thẻ bạn bè'}
                    </span>
                  </span>
                </span>
                {draft.taggedUsers.length > 0 && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setPanel('live_video')}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
              >
                <span className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5" />
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Video trực tiếp</div>
                  <div className="text-[11px] text-slate-500">Quay Camera hoặc tải MP4</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPanel('checkin')}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">Check in</span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {draft.checkin || 'Gắn địa điểm'}
                    </span>
                  </span>
                </span>
                {draft.checkin && <Check className="w-4 h-4 text-orange-600 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setPanel('feeling')}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center shrink-0">
                    <Smile className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">Cảm xúc / Hoạt động</span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {draft.feeling || 'Bạn đang thấy thế nào?'}
                    </span>
                  </span>
                </span>
                {draft.feeling && <Check className="w-4 h-4 text-amber-600 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setPanel('gif')}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">Ảnh GIF</span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {draft.gifUrl ? 'Đã gắn GIF' : 'Thêm ảnh động'}
                    </span>
                  </span>
                </span>
                {draft.gifUrl && <Check className="w-4 h-4 text-teal-600 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextVal = !draft.ctaMessage;
                  onChangeDraft({ ...draft, ctaMessage: nextVal });
                  onNotify(
                    nextVal
                      ? 'Đã bật nút "Nhận tin nhắn VinaChat" cho bài viết!'
                      : 'Đã tắt nút nhận tin nhắn VinaChat.'
                  );
                }}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left transition-colors ${
                  draft.ctaMessage
                    ? 'bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 flex items-center justify-center shrink-0">
                    <MessageCircle className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">Nhận tin nhắn</span>
                    <span className="block text-[11px] text-slate-500">Nút nhắn VinaChat</span>
                  </span>
                </span>
                {draft.ctaMessage && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setPanel('whatsapp')}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
                    <MessageCircle className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">
                      Nhận tin nhắn WhatsApp / Zalo
                    </span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {draft.ctaWhatsApp || 'Gắn SĐT liên hệ'}
                    </span>
                  </span>
                </span>
                {draft.ctaWhatsApp && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setPanel('call')}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors sm:col-span-2"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center shrink-0">
                    <PhoneCall className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">Nhận cuộc gọi</span>
                    <span className="block text-[11px] text-slate-500">
                      {draft.ctaCall
                        ? `Đang bật${draft.ctaCallPhone ? ` · ${draft.ctaCallPhone}` : ' · Gọi VinaCall 1 chạm'}`
                        : 'Cho phép người xem bấm gọi trực tiếp ngay từ bài viết'}
                    </span>
                  </span>
                </span>
                {draft.ctaCall && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
              </button>
            </div>
          )}

          {panel === 'tag' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={customTagName}
                  onChange={(e) => setCustomTagName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomTag();
                    }
                  }}
                  placeholder="Nhập tên đồng nghiệp / bạn bè để gắn thẻ..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={addCustomTag}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Thêm
                </button>
              </div>
              {members.length > 0 && (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {members.map((m) => {
                    const checked = draft.taggedUsers.some((t) => t.uid === m.uid);
                    return (
                      <button
                        key={m.uid}
                        type="button"
                        onClick={() => toggleTaggedMember(m)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-colors ${
                          checked
                            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {m.avatar ? (
                            <img src={m.avatar} alt={m.name} className="w-7 h-7 rounded-full object-cover" />
                          ) : (
                            <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center">
                              {m.name.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{m.name}</span>
                        </span>
                        {checked && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                onClick={() => setPanel('menu')}
                className="w-full py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
              >
                Xong ({draft.taggedUsers.length} người được gắn thẻ)
              </button>
            </div>
          )}

          {panel === 'live_video' && (
            <div className="space-y-3">
              <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-800">
                <video ref={videoPreviewRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                {!liveRecording && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs gap-1.5 bg-slate-950/60">
                    <Radio className="w-7 h-7 text-rose-500" />
                    <span>Quay trực tiếp từ Camera &amp; Micro rồi đăng ngay lên VinaBook</span>
                  </div>
                )}
                {liveRecording && (
                  <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11px] font-bold tabular-nums">
                    <span>REC · {liveSeconds}s</span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!liveRecording ? (
                  <button
                    type="button"
                    disabled={liveUploading}
                    onClick={() => void startLiveVideo()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold"
                  >
                    <Radio className="w-4 h-4" />
                    <span>{liveUploading ? 'Đang tải video lên...' : 'Bắt đầu quay Video trực tiếp'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopLiveVideo}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                  >
                    <Square className="w-4 h-4 text-rose-500 fill-current" />
                    <span>Dừng &amp; Đính kèm vào bài viết</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTriggerVideoUpload();
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Chọn video có sẵn
                </button>
              </div>
            </div>
          )}

          {panel === 'checkin' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={checkinInput}
                  onChange={(e) => setCheckinInput(e.target.value)}
                  placeholder="Nhập địa điểm, quán cà phê, thành phố..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    onChangeDraft({ ...draft, checkin: checkinInput.trim() });
                    setPanel('menu');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
                >
                  Lưu
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CHECKIN_SUGGESTIONS.map((place) => (
                  <button
                    key={place}
                    type="button"
                    onClick={() => {
                      setCheckinInput(place);
                      onChangeDraft({ ...draft, checkin: place });
                      setPanel('menu');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <MapPin className="w-3 h-3 text-orange-500" />
                    <span>{place}</span>
                  </button>
                ))}
              </div>
              {draft.checkin && (
                <button
                  type="button"
                  onClick={() => {
                    setCheckinInput('');
                    onChangeDraft({ ...draft, checkin: '' });
                    setPanel('menu');
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Gỡ địa điểm Check in
                </button>
              )}
            </div>
          )}

          {panel === 'feeling' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {FEELING_OPTIONS.map((f) => {
                  const active = draft.feeling === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        onChangeDraft({ ...draft, feeling: active ? '' : f });
                        setPanel('menu');
                      }}
                      className={`px-3 py-2 rounded-xl text-left text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-800 dark:text-amber-200'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {f}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {panel === 'gif' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={gifInput}
                  onChange={(e) => setGifInput(e.target.value)}
                  placeholder="Dán đường dẫn ảnh GIF (.gif) hoặc chọn nhanh bên dưới..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    onChangeDraft({ ...draft, gifUrl: gifInput.trim() });
                    setPanel('menu');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
                >
                  Gắn GIF
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {QUICK_GIFS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setGifInput(g.url);
                      onChangeDraft({ ...draft, gifUrl: g.url });
                      setPanel('menu');
                    }}
                    className="group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-teal-500 text-left"
                  >
                    <img src={g.url} alt={g.label} className="w-full h-24 object-cover bg-slate-100 dark:bg-slate-800" />
                    <div className="px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {g.label}
                    </div>
                  </button>
                ))}
              </div>
              {draft.gifUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setGifInput('');
                    onChangeDraft({ ...draft, gifUrl: '' });
                    setPanel('menu');
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Gỡ ảnh GIF
                </button>
              )}
            </div>
          )}

          {panel === 'whatsapp' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Nhập số điện thoại để hiển thị nút <strong>Nhắn WhatsApp / Zalo</strong> trực tiếp ngay dưới bài viết của bạn.
              </p>
              <input
                value={waPhoneInput}
                onChange={(e) => setWaPhoneInput(e.target.value)}
                placeholder="VD: 0912345678 hoặc +84912345678"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onChangeDraft({ ...draft, ctaWhatsApp: waPhoneInput.trim() });
                    setPanel('menu');
                  }}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Lưu nút WhatsApp / Zalo
                </button>
                {draft.ctaWhatsApp && (
                  <button
                    type="button"
                    onClick={() => {
                      setWaPhoneInput('');
                      onChangeDraft({ ...draft, ctaWhatsApp: '' });
                      setPanel('menu');
                    }}
                    className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold"
                  >
                    Tắt
                  </button>
                )}
              </div>
            </div>
          )}

          {panel === 'call' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Bật nút <strong>Gọi ngay</strong> dưới bài viết (hỗ trợ gọi thoại trực tiếp VinaCall 1 chạm hoặc gọi qua số điện thoại).
              </p>
              <input
                value={callPhoneInput}
                onChange={(e) => setCallPhoneInput(e.target.value)}
                placeholder="Số điện thoại (tùy chọn — để trống sẽ gọi VinaCall trực tiếp)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onChangeDraft({ ...draft, ctaCall: true, ctaCallPhone: callPhoneInput.trim() });
                    setPanel('menu');
                  }}
                  className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  Bật nút Nhận cuộc gọi
                </button>
                {draft.ctaCall && (
                  <button
                    type="button"
                    onClick={() => {
                      setCallPhoneInput('');
                      onChangeDraft({ ...draft, ctaCall: false, ctaCallPhone: '' });
                      setPanel('menu');
                    }}
                    className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold"
                  >
                    Tắt
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
