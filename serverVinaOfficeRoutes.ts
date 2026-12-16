import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';


const MODEL = 'gemini-4-hydrogen';

class MissingApiKeyError extends Error {
  constructor() {
    super(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra hoặc chọn API key trong mục Settings > Secrets rồi thử lại.'
    );
    this.name = 'MissingApiKeyError';
  }
}

function getGeminiClient(): GoogleGenAI {
  const rawKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  const apiKey = rawKey === 'MY_GEMINI_API_KEY' ? '' : rawKey;
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsClient: GoogleGenAI | null = null;
let cachedTtsKey = '';
function getTtsGeminiClient(): GoogleGenAI {
  const rawKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  const apiKey = rawKey === 'MY_GEMINI_API_KEY' ? '' : rawKey;
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  if (!cachedTtsClient || cachedTtsKey !== apiKey) {
    cachedTtsKey = apiKey;
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsClient;
}

function getHttpStatus(error: unknown): number {
  if (error instanceof MissingApiKeyError) return 503;
  const numericStatus = (error as { status?: unknown })?.status;
  if (typeof numericStatus === 'number' && numericStatus >= 400 && numericStatus < 600) {
    return numericStatus;
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('404') || msg.includes('NOT_FOUND')) return 404;
  if (msg.includes('400') || msg.includes('API_KEY_INVALID')) return 400;
  return 500;
}

function sendAiError(res: express.Response, label: string, error: unknown, fallbackMessage: string) {
  const status = getHttpStatus(error);
  if (error instanceof MissingApiKeyError) {
    console.warn(`${label}: GEMINI_API_KEY not configured in Settings > Secrets.`);
    return res.status(503).json({ error: error.message, code: 'MISSING_API_KEY' });
  }
  const msg = error instanceof Error ? error.message : fallbackMessage;
  if (status === 403 && (/free tier/i.test(msg) || /billing/i.test(msg))) {
    console.warn(`${label}: Project requires billing-enabled Gemini API key.`);
    return res.status(403).json({
      code: 'BILLING_REQUIRED',
      error:
        'Dự án của API key hiện tại không hỗ trợ gói miễn phí Gemini API (403). Vui lòng bật thanh toán (billing) hoặc chọn một API key đã bật thanh toán trong Settings > Secrets của AI Studio.',
    });
  }
  if (status === 403 || msg.includes('API_KEY_INVALID')) {
    console.warn(`${label}: Invalid or unauthorized Gemini API key (${status}).`);
    return res.status(status).json({
      code: 'API_KEY_INVALID',
      error: 'API key Gemini không hợp lệ hoặc bị từ chối quyền. Vui lòng kiểm tra hoặc chọn lại khóa trong Settings > Secrets.',
    });
  }
  if (status === 429) {
    console.warn(`${label}: Gemini API rate/quota limit reached (429).`);
    return res.status(429).json({
      code: 'RATE_LIMITED',
      error: 'Đã chạm giới hạn lượt gọi Gemini AI (429). Vui lòng thử lại sau ít phút hoặc chọn API key có bật thanh toán trong Settings > Secrets.',
    });
  }
  console.error(`${label}:`, error);
  return res.status(status).json({ error: msg || fallbackMessage });
}

// WebSocket Real-Time Collaboration Rooms (Presence, Live Cursors, Live Team Chat, Delta Broadcast)
interface CollaboratorPresence {
  clientId: string;
  userId: string;
  name: string;
  avatar?: string;
  color: string;
  docId: string;
  locationLabel?: string;
  lastSeen: number;
}

interface CollabClient {
  ws: WebSocket;
  presence: CollaboratorPresence | null;
}


export function attachVinaOfficeCollabWs(server: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
      if (pathname === '/ws/collab') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  const rooms = new Map<string, Set<CollabClient>>();
  const userSockets = new Map<string, Set<WebSocket>>();

  interface LiveSlidePollSession {
    roomId: string;
    question: string;
    options: { id: string; label: string; votes: number }[];
    voterIds: Record<string, string>;
    open: boolean;
    questions: { id: string; author: string; text: string; upvotes: number; createdAt: number }[];
  }
  const slidePollSessions = new Map<string, LiveSlidePollSession>();

  const registerUserSocket = (userId: string, ws: WebSocket) => {
    if (!userId) return;
    if (!userSockets.has(userId)) userSockets.set(userId, new Set());
    userSockets.get(userId)!.add(ws);
  };

  const unregisterUserSocket = (userId: string | undefined, ws: WebSocket) => {
    if (!userId) return;
    const set = userSockets.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) userSockets.delete(userId);
  };

  const sendToUser = (targetUserId: string, payload: unknown, exclude?: WebSocket): boolean => {
    const sockets = userSockets.get(targetUserId);
    if (!sockets || sockets.size === 0) return false;
    const raw = JSON.stringify(payload);
    let delivered = false;
    for (const s of sockets) {
      if (s !== exclude && s.readyState === WebSocket.OPEN) {
        s.send(raw);
        delivered = true;
      }
    }
    return delivered;
  };

  const broadcastRoom = (docId: string, payload: unknown, exclude?: WebSocket) => {
    const clients = rooms.get(docId);
    if (!clients) return;
    const raw = JSON.stringify(payload);
    for (const c of clients) {
      if (c.ws !== exclude && c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(raw);
      }
    }
  };

  const getRoomUsers = (docId: string): CollaboratorPresence[] => {
    const clients = rooms.get(docId);
    if (!clients) return [];
    const list: CollaboratorPresence[] = [];
    for (const c of clients) {
      if (c.presence) list.push(c.presence);
    }
    return list;
  };

  wss.on('connection', (ws) => {
    const client: CollabClient = { ws, presence: null };

    ws.on('message', (data: unknown) => {
      try {
        const msg = JSON.parse(String(data));
        if (msg.type === 'room:join' && typeof msg.docId === 'string') {
          if (client.presence && client.presence.docId !== msg.docId) {
            const oldRoom = rooms.get(client.presence.docId);
            oldRoom?.delete(client);
            broadcastRoom(client.presence.docId, {
              type: 'presence:update',
              users: getRoomUsers(client.presence.docId),
            });
          }
          const docId = msg.docId.slice(0, 128);
          if (!rooms.has(docId)) rooms.set(docId, new Set());
          rooms.get(docId)!.add(client);
          client.presence = {
            clientId: String(msg.clientId || '').slice(0, 64),
            userId: String(msg.userId || 'guest').slice(0, 64),
            name: String(msg.name || 'Thành viên').slice(0, 80),
            avatar: typeof msg.avatar === 'string' ? msg.avatar.slice(0, 500) : '',
            color: String(msg.color || '#2563EB').slice(0, 20),
            docId,
            locationLabel: String(msg.locationLabel || '').slice(0, 60),
            lastSeen: Date.now(),
          };
          registerUserSocket(client.presence.userId, ws);
          broadcastRoom(docId, {
            type: 'presence:update',
            users: getRoomUsers(docId),
          });
          if (slidePollSessions.has(docId)) {
            ws.send(JSON.stringify({ type: 'slide:poll_state', session: slidePollSessions.get(docId) }));
          }
        } else if (msg.type === 'cursor:move' && client.presence) {
          client.presence.locationLabel = String(msg.locationLabel || '').slice(0, 60);
          client.presence.lastSeen = Date.now();
          broadcastRoom(
            client.presence.docId,
            {
              type: 'presence:update',
              users: getRoomUsers(client.presence.docId),
            },
            ws
          );
        } else if (msg.type === 'doc:sync' && client.presence) {
          broadcastRoom(
            client.presence.docId,
            {
              type: 'doc:sync',
              docId: client.presence.docId,
              senderId: client.presence.clientId,
              senderName: client.presence.name,
              patch: msg.patch,
              timestamp: Date.now(),
            },
            ws
          );
        } else if (msg.type === 'chat:message' && client.presence) {
          const text = String(msg.text || '').trim().slice(0, 1000);
          if (!text) return;
          broadcastRoom(client.presence.docId, {
            type: 'chat:message',
            id: String(msg.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
            senderId: client.presence.userId,
            senderName: client.presence.name,
            senderColor: client.presence.color,
            text,
            timestamp: Date.now(),
          });
        } else if (msg.type === 'slide:control' && client.presence) {
          const action = String(msg.action || '').slice(0, 32);
          if (!['next', 'prev', 'first', 'last', 'goto', 'laser_ping', 'timer_toggle', 'sync_request'].includes(action)) {
            return;
          }
          broadcastRoom(
            client.presence.docId,
            {
              type: 'slide:control',
              action,
              slideIndex: typeof msg.slideIndex === 'number' ? msg.slideIndex : undefined,
              senderId: client.presence.clientId,
              senderName: client.presence.name,
              timestamp: Date.now(),
            },
            ws
          );
        } else if (msg.type === 'slide:state' && client.presence) {
          broadcastRoom(
            client.presence.docId,
            {
              type: 'slide:state',
              docTitle: String(msg.docTitle || 'VinaSlide').slice(0, 140),
              currentIndex: typeof msg.currentIndex === 'number' ? msg.currentIndex : 0,
              totalSlides: typeof msg.totalSlides === 'number' ? msg.totalSlides : 1,
              currentTitle: String(msg.currentTitle || '').slice(0, 160),
              nextTitle: String(msg.nextTitle || '').slice(0, 160),
              notes: String(msg.notes || '').slice(0, 1200),
              elapsedSec: typeof msg.elapsedSec === 'number' ? msg.elapsedSec : 0,
              timerRunning: Boolean(msg.timerRunning),
              timestamp: Date.now(),
            },
            ws
          );
        } else if (
          typeof msg.type === 'string' &&
          msg.type.startsWith('call:') &&
          client.presence
        ) {
          const allowedCallEvents = new Set([
            'call:invite',
            'call:accept',
            'call:reject',
            'call:offer',
            'call:answer',
            'call:ice',
            'call:hangup',
            'call:share_doc',
          ]);
          if (!allowedCallEvents.has(msg.type)) return;
          const targetUserId = typeof msg.targetUserId === 'string' ? msg.targetUserId.slice(0, 80) : '';
          const relayPayload = {
            ...msg,
            fromUserId: client.presence.userId,
            fromName: client.presence.name,
            fromAvatar: client.presence.avatar || '',
            timestamp: Date.now(),
          };
          if (targetUserId) {
            const delivered = sendToUser(targetUserId, relayPayload, ws);
            if (!delivered && msg.type === 'call:invite') {
              ws.send(
                JSON.stringify({
                  type: 'call:peer_offline',
                  callId: msg.callId,
                  targetUserId,
                })
              );
            }
          } else {
            broadcastRoom(client.presence.docId, relayPayload, ws);
          }
        } else if (msg.type === 'chat:typing' && client.presence) {
          const roomId = String(msg.roomId || '').slice(0, 128);
          const payload = {
            type: 'chat:typing',
            roomId,
            userId: client.presence.userId,
            userName: client.presence.name,
            isTyping: Boolean(msg.isTyping),
            timestamp: Date.now(),
          };
          if (typeof msg.targetUserId === 'string' && msg.targetUserId) {
            sendToUser(msg.targetUserId.slice(0, 80), payload, ws);
          } else {
            broadcastRoom(client.presence.docId, payload, ws);
          }
        } else if (msg.type === 'chat:read' && client.presence) {
          const roomId = String(msg.roomId || '').slice(0, 128);
          const payload = {
            type: 'chat:read',
            roomId,
            userId: client.presence.userId,
            userName: client.presence.name,
            readAt: Date.now(),
          };
          if (typeof msg.targetUserId === 'string' && msg.targetUserId) {
            sendToUser(msg.targetUserId.slice(0, 80), payload, ws);
          } else {
            broadcastRoom(client.presence.docId, payload, ws);
          }
        } else if (msg.type === 'slide:poll_create' && client.presence) {
          const roomId = client.presence.docId;
          const question = String(msg.question || '').trim().slice(0, 240);
          const rawOpts = Array.isArray(msg.options) ? msg.options.slice(0, 6) : [];
          if (!question || rawOpts.length < 2) return;
          const prev = slidePollSessions.get(roomId);
          const session: LiveSlidePollSession = {
            roomId,
            question,
            options: rawOpts.map((opt: unknown, idx: number) => ({
              id: `opt_${idx + 1}`,
              label: String(opt || `Lựa chọn ${idx + 1}`).trim().slice(0, 100),
              votes: 0,
            })),
            voterIds: {},
            open: true,
            questions: prev?.questions || [],
          };
          slidePollSessions.set(roomId, session);
          broadcastRoom(roomId, { type: 'slide:poll_state', session });
        } else if (msg.type === 'slide:poll_vote' && client.presence) {
          const roomId = client.presence.docId;
          const session = slidePollSessions.get(roomId);
          if (!session || !session.open) return;
          const optId = String(msg.optionId || '');
          const voterKey = client.presence.clientId || client.presence.userId;
          const prevChoice = session.voterIds[voterKey];
          if (prevChoice === optId) return;
          if (prevChoice) {
            const oldOpt = session.options.find((o) => o.id === prevChoice);
            if (oldOpt && oldOpt.votes > 0) oldOpt.votes -= 1;
          }
          const targetOpt = session.options.find((o) => o.id === optId);
          if (!targetOpt) return;
          targetOpt.votes += 1;
          session.voterIds[voterKey] = optId;
          broadcastRoom(roomId, { type: 'slide:poll_state', session });
        } else if (msg.type === 'slide:poll_close' && client.presence) {
          const roomId = client.presence.docId;
          const session = slidePollSessions.get(roomId);
          if (!session) return;
          session.open = Boolean(msg.open);
          broadcastRoom(roomId, { type: 'slide:poll_state', session });
        } else if (msg.type === 'slide:qa_submit' && client.presence) {
          const roomId = client.presence.docId;
          const text = String(msg.text || '').trim().slice(0, 320);
          if (!text) return;
          const existing = slidePollSessions.get(roomId) || {
            roomId,
            question: '',
            options: [],
            voterIds: {},
            open: false,
            questions: [],
          };
          const qItem = {
            id: `qa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            author: String(msg.author || client.presence.name || 'Khán giả').slice(0, 60),
            text,
            upvotes: 1,
            createdAt: Date.now(),
          };
          existing.questions = [qItem, ...existing.questions].slice(0, 50);
          slidePollSessions.set(roomId, existing);
          broadcastRoom(roomId, { type: 'slide:poll_state', session: existing });
        } else if (msg.type === 'slide:qa_upvote' && client.presence) {
          const roomId = client.presence.docId;
          const session = slidePollSessions.get(roomId);
          if (!session) return;
          const target = session.questions.find((q) => q.id === String(msg.questionId || ''));
          if (!target) return;
          target.upvotes += 1;
          session.questions.sort((a, b) => b.upvotes - a.upvotes);
          broadcastRoom(roomId, { type: 'slide:poll_state', session });
        } else if (msg.type === 'slide:poll_sync' && client.presence) {
          const session = slidePollSessions.get(client.presence.docId);
          if (session) {
            ws.send(JSON.stringify({ type: 'slide:poll_state', session }));
          }
        }
      } catch {
        // Ignore malformed websocket frames
      }
    });

    ws.on('close', () => {
      if (client.presence) {
        unregisterUserSocket(client.presence.userId, ws);
        const docId = client.presence.docId;
        const room = rooms.get(docId);
        room?.delete(client);
        if (room && room.size === 0) {
          rooms.delete(docId);
        } else {
          broadcastRoom(docId, {
            type: 'presence:update',
            users: getRoomUsers(docId),
          });
        }
      }
    });
  });

}

export function registerVinaOfficeRoutes(
  app: express.Express,
  deps: {
    uploadsDir: string;
    requireMemberSession?: (req: express.Request, res: express.Response) => unknown;
  }
): void {
  // Direct Social Video & Audio Upload Storage (supports HTTP Range streaming for desktop & mobile)
  const socialMediaDir = path.join(os.tmpdir(), 'vinaoffice-social-media');
  try {
    fs.mkdirSync(socialMediaDir, { recursive: true });
  } catch {
    // ignore if already exists
  }

  const ALLOWED_MEDIA_EXT: Record<string, string> = {
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'video/ogg': 'ogg',
    'audio/webm': 'weba',
    'audio/mp4': 'm4a',
    'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg',
  };

  const EXT_TO_MIME: Record<string, string> = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    ogg: 'video/ogg',
    weba: 'audio/webm',
    m4a: 'audio/mp4',
    mp3: 'audio/mpeg',
  };

  app.post('/api/social/upload-media', (req, res) => {
    try {
      const { dataUrl, fileName } = req.body ?? {};
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
        return res.status(400).json({ error: 'Dữ liệu media không hợp lệ.' });
      }
      const match = /^data:([a-zA-Z0-9/+.-]+)(?:;[^,]*)?;base64,(.+)$/.exec(dataUrl);
      if (!match) {
        return res.status(400).json({ error: 'Định dạng media base64 không hợp lệ.' });
      }
      const mimeType = match[1].toLowerCase();
      const base64Payload = match[2];
      const ext = ALLOWED_MEDIA_EXT[mimeType];
      if (!ext) {
        return res.status(400).json({ error: `Định dạng ${mimeType} chưa được hỗ trợ. Hãy chọn MP4, WebM, MOV hoặc Audio.` });
      }
      const buffer = Buffer.from(base64Payload, 'base64');
      const MAX_BYTES = 28 * 1024 * 1024;
      if (buffer.length > MAX_BYTES) {
        return res.status(413).json({ error: 'Tệp media vượt quá giới hạn 28MB. Vui lòng chọn clip ngắn hơn.' });
      }
      const id = `vb_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
      const safeFile = `${id}.${ext}`;
      const fullPath = path.join(socialMediaDir, safeFile);
      fs.writeFileSync(fullPath, buffer);
      return res.json({
        url: `/api/social/media/${safeFile}`,
        size: buffer.length,
        mimeType,
        originalName: typeof fileName === 'string' ? fileName.slice(0, 120) : safeFile,
      });
    } catch (err) {
      console.error('Social media upload error:', err);
      return res.status(500).json({ error: 'Không thể lưu tệp video/audio lên máy chủ.' });
    }
  });

  app.get('/api/social/media/:filename', (req, res) => {
    try {
      const filename = String(req.params.filename || '');
      if (!/^[a-zA-Z0-9_-]+\.(mp4|webm|mov|ogg|weba|m4a|mp3)$/.test(filename)) {
        return res.status(400).end();
      }
      const resolvedSocialDir = path.resolve(socialMediaDir);
      const fullPath = path.resolve(resolvedSocialDir, filename);
      if (!fullPath.startsWith(resolvedSocialDir + path.sep)) {
        return res.status(403).end();
      }
      if (!fs.existsSync(fullPath)) {
        return res.status(404).end();
      }
      const stat = fs.statSync(fullPath);
      const ext = filename.split('.').pop() || 'mp4';
      const contentType = EXT_TO_MIME[ext] || 'application/octet-stream';
      const range = req.headers.range;
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
        if (Number.isNaN(start) || start >= stat.size || end >= stat.size) {
          res.status(416).setHeader('Content-Range', `bytes */${stat.size}`);
          return res.end();
        }
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Content-Length': chunkSize,
          'Content-Type': contentType,
        });
        fs.createReadStream(fullPath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': stat.size,
          'Content-Type': contentType,
        });
        fs.createReadStream(fullPath).pipe(res);
      }
    } catch {
      return res.status(500).end();
    }
  });

  // /api/health is served by NEXO ERP main server

  // 1. Word AI Assistant Endpoint
  app.post('/api/ai/word', async (req, res) => {
    try {
      const { action, prompt, content, language = 'vi', tone = 'professional' } = req.body ?? {};
      const ai = getGeminiClient();

      const langInstruction =
        language === 'en'
          ? 'Write naturally in clear, polished English.'
          : language === 'bilingual'
          ? 'Write cleanly in both Vietnamese and English side-by-side or section-by-section.'
          : 'Viết bằng tiếng Việt chuẩn mực, tự nhiên, chuyên nghiệp, phù hợp văn phong doanh nghiệp Việt Nam.';

      const actionGuides: Record<string, string> = {
        draft: `Soạn thảo tài liệu hoàn chỉnh theo yêu cầu của người dùng. Trả về mã HTML sạch dùng các thẻ <h1>, <h2>, <h3>, <p>, <ul>, <li>, <table>, <strong>, <em> (KHÔNG bao gồm <html>, <body> hay markdown code fence \`\`\`).`,
        rewrite: `Viết lại đoạn văn bản dưới đây theo phong cách "${tone}". Giữ nguyên ý chính, cải thiện độ mạch lạc và chuyên nghiệp. Trả về HTML sạch.`,
        summarize: `Tóm tắt ngắn gọn văn bản dưới đây thành các ý chính (executive summary + bullet points). Trả về HTML sạch.`,
        expand: `Mở rộng chi tiết văn bản dưới đây với lập luận, ví dụ thực tiễn và cấu trúc rõ ràng. Trả về HTML sạch.`,
        translate_en: `Translate the following content accurately into professional business English, preserving HTML structure cleanly.`,
        translate_vi: `Dịch nội dung sau sang tiếng Việt doanh nghiệp chuẩn xác, tự nhiên, giữ nguyên cấu trúc HTML.`,
        proofread: `Kiểm tra chính tả, ngữ pháp, dấu câu và đề xuất phiên bản chỉnh sửa tối ưu cho văn bản sau. Trả về HTML sạch gồm phiên bản đã sửa và danh sách ngắn các lỗi đã khắc phục.`,
      };

      const guide = actionGuides[String(action)] || actionGuides.draft;
      const safeContent = String(content || '').slice(0, 18000);
      const safePrompt = String(prompt || '').slice(0, 3000);

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Yêu cầu / Prompt: ${safePrompt}\n\nNội dung hiện tại (HTML/Text):\n${safeContent}`,
        config: {
          systemInstruction: `Bạn là trợ lý soạn thảo văn bản cao cấp của VinaOffice AI. ${langInstruction} ${guide} Tuyệt đối không bọc kết quả trong markdown code block (\`\`\`html). Chỉ xuất HTML nội dung sạch để chèn trực tiếp vào trình soạn thảo.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const cleanedHtml = (response.text || '')
        .replace(/^```html\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      res.json({ html: cleanedHtml });
    } catch (error) {
      sendAiError(res, 'AI Word Error', error, 'AI Word request failed');
    }
  });

  // 2. Excel AI Data Analysis & Smart Table Generation Endpoint
  app.post('/api/ai/excel', async (req, res) => {
    try {
      const { mode = 'analyze', prompt, sheetName, tablePreview, language = 'vi' } = req.body ?? {};
      const ai = getGeminiClient();
      const langText =
        language === 'en'
          ? 'Respond in crisp business English.'
          : 'Trả lời bằng tiếng Việt doanh nghiệp ngắn gọn, sắc bén, dùng đơn vị tiền tệ/số liệu rõ ràng.';

      if (mode === 'generate') {
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Tạo bảng dữ liệu Excel mẫu cho yêu cầu: ${String(prompt || 'Báo cáo doanh thu theo quý').slice(0, 2000)}`,
          config: {
            systemInstruction: `Bạn là chuyên gia phân tích tài chính & bảng tính VinaOffice AI. ${langText} Tạo bảng tính gồm 6 đến 10 hàng và 5 đến 7 cột. Hàng đầu tiên là tiêu đề cột. Hàng cuối cùng phải có công thức Excel thật (như =SUM(B2:B7), =AVERAGE(C2:C7)). Các ô số phải là số thuần (ví dụ "125000000" không có chữ) hoặc công thức bắt đầu bằng "=".`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sheetTitle: { type: Type.STRING },
                summary: { type: Type.STRING },
                rows: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
              },
              required: ['sheetTitle', 'summary', 'rows'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const parsed = JSON.parse((response.text || '{}').trim());
        return res.json(parsed);
      }

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Sheet: ${String(sheetName || 'Sheet1')}\nCâu hỏi của người dùng: ${String(prompt || 'Phân tích tổng quan dữ liệu, tìm xu hướng, bất thường và gợi ý công thức tối ưu.').slice(0, 2000)}\n\nDữ liệu bảng (tọa độ ô -> giá trị):\n${String(tablePreview || '').slice(0, 16000)}`,
        config: {
          systemInstruction: `Bạn là chuyên gia phân tích dữ liệu BI của VinaOffice AI. ${langText} Hãy phân tích dữ liệu bảng tính được cung cấp, rút ra chỉ số chính, nhận định xu hướng, phát hiện bất thường và gợi ý các công thức Excel thực tế có thể áp dụng ngay (chỉ dùng các hàm chuẩn: SUM, AVERAGE, MIN, MAX, COUNT, IF, ROUND, SUMIF, COUNTIF).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              insights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              anomalies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedFormulas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    targetCell: { type: Type.STRING },
                    formula: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['label', 'targetCell', 'formula', 'explanation'],
                },
              },
            },
            required: ['executiveSummary', 'insights', 'anomalies', 'suggestedFormulas'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Excel Error', error, 'AI Excel analysis failed');
    }
  });

  // 3. PowerPoint Smart Slide Designer Endpoint
  app.post('/api/ai/slides', async (req, res) => {
    try {
      const { prompt, slideCount = 5, language = 'vi', theme = 'navy' } = req.body ?? {};
      const count = Math.min(8, Math.max(3, Number(slideCount) || 5));
      const ai = getGeminiClient();

      const langText =
        language === 'en'
          ? 'Write all slide titles, bullet points, metrics, and speaker notes in crisp executive English.'
          : language === 'bilingual'
          ? 'Write concise Vietnamese titles with English subtitles and bilingual executive takeaways.'
          : 'Viết toàn bộ tiêu đề slide, nội dung gạch đầu dòng, chỉ số KPI và ghi chú diễn giả bằng tiếng Việt chuyên nghiệp, súc tích.';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Thiết kế bộ slide thuyết trình gồm đúng ${count} slide về chủ đề: "${String(prompt || 'Chiến lược chuyển đổi số doanh nghiệp').slice(0, 2000)}". Phong cách chủ đề: ${theme}.`,
        config: {
          systemInstruction: `Bạn là giám đốc thiết kế bài thuyết trình của VinaOffice AI. ${langText} Tạo đúng ${count} slide có bố cục đa dạng: slide đầu tiên là "title", các slide tiếp theo kết hợp hài hòa giữa "bullets", "two-column", "kpi", "quote". Mỗi gạch đầu dòng ngắn gọn dưới 18 từ để trình chiếu đẹp mắt.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deckTitle: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    layout: {
                      type: Type.STRING,
                      enum: ['title', 'bullets', 'two-column', 'kpi', 'quote'],
                    },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    bullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    rightColumnTitle: { type: Type.STRING },
                    rightColumnBullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    kpiValue: { type: Type.STRING },
                    kpiLabel: { type: Type.STRING },
                    speakerNotes: { type: Type.STRING },
                  },
                  required: ['layout', 'title', 'bullets', 'speakerNotes'],
                },
              },
            },
            required: ['deckTitle', 'slides'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Slides Error', error, 'AI Slide designer failed');
    }
  });

  // 4. 24/7 Vietnam Enterprise Support Assistant Endpoint
  app.post('/api/ai/support', async (req, res) => {
    try {
      const { message, history = [], language = 'vi' } = req.body ?? {};
      const ai = getGeminiClient();

      const safeHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Người dùng' : 'Hỗ trợ'}: ${String(h.text || '').slice(0, 500)}`)
            .join('\n')
        : '';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `${safeHistory ? `Lịch sử hội thoại:\n${safeHistory}\n\n` : ''}Câu hỏi mới: ${String(message || '').slice(0, 2000)}`,
        config: {
          systemInstruction: `Bạn là chuyên viên hỗ trợ kỹ thuật 24/7 của VinaOffice AI tại Việt Nam. Trả lời bằng ${language === 'en' ? 'English' : 'tiếng Việt'} ngắn gọn, chính xác, hữu ích về cách dùng Word, công thức Excel (SUM, AVERAGE, IF, VLOOKUP, SUMIF...), thiết kế PowerPoint, chế độ ngoại tuyến (PWA), chia sẻ làm việc nhóm thời gian thực, bảo mật doanh nghiệp (tuân thủ Nghị định 13/2023/NĐ-CP, phân quyền RBAC) và các gói cước Việt Nam (Học sinh & Sinh viên 0đ, Cơ bản 19.000đ/tháng, Chuyên nghiệp Pro 49.000đ/tháng, Doanh nghiệp 129.000đ/tháng).`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ reply: (response.text || '').trim() });
    } catch (error) {
      sendAiError(res, 'AI Support Error', error, 'Support assistant failed');
    }
  });

  // 5. AI Receipt / Printed Table OCR -> Structured Excel Sheet Endpoint
  app.post('/api/ai/excel-ocr', async (req, res) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg', language = 'vi', hint = '' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Missing image data' });
      }
      const ai = getGeminiClient();
      const cleanedBase64 = imageBase64.replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '').trim();
      const langPrompt =
        language === 'en'
          ? 'Extract all tabular data, line items, quantities, unit prices, and totals cleanly in English.'
          : 'Trích xuất chính xác toàn bộ dữ liệu hóa đơn / bảng giấy (tên mặt hàng, số lượng, đơn giá, thành tiền, thuế VAT...) sang bảng Excel tiếng Việt sạch đẹp.';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType),
                data: cleanedBase64,
              },
            },
            {
              text: `${langPrompt} ${hint ? `Ghi chú thêm: ${String(hint).slice(0, 400)}` : ''} Hàng đầu tiên phải là tiêu đề cột. Các cột số tiền/số lượng để dưới dạng số thuần (không dấu phẩy hay chữ đ, ví dụ "150000"). Thêm hàng cuối "Tổng cộng" với công thức Excel thật như =SUM(D2:D8).`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sheetTitle: { type: Type.STRING },
              summary: { type: Type.STRING },
              rows: {
                type: Type.ARRAY,
                items: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
            },
            required: ['sheetTitle', 'summary', 'rows'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Excel OCR Error', error, 'AI Receipt OCR failed');
    }
  });

  // Helper: normalize base64 & detect true audio container MIME from magic bytes
  const decodeAndNormalizeAudioPayload = (rawBase64Input: string, declaredMime = 'audio/wav') => {
    const trimmedAudio = rawBase64Input.trim();
    const commaIdx = trimmedAudio.indexOf(',');
    const cleanedBase64 = (
      trimmedAudio.startsWith('data:') && commaIdx !== -1
        ? trimmedAudio.slice(commaIdx + 1)
        : trimmedAudio.replace(/^data:[^,]*;base64,/i, '')
    )
      .replace(/\s+/g, '')
      .trim();
    if (!cleanedBase64) return null;
    const buf = Buffer.from(cleanedBase64, 'base64');
    if (buf.length < 100) return null;

    // Sniff magic bytes to guarantee exact container MIME for Gemini
    let detectedMime = '';
    if (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WAVE'
    ) {
      detectedMime = 'audio/wav';
    } else if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS') {
      detectedMime = 'audio/ogg';
    } else if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'fLaC') {
      detectedMime = 'audio/flac';
    } else if (
      buf.length >= 3 &&
      (buf.subarray(0, 3).toString('ascii') === 'ID3' ||
        (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0))
    ) {
      detectedMime = 'audio/mpeg';
    } else if (
      buf.length >= 4 &&
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3
    ) {
      detectedMime = 'audio/webm';
    } else if (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
      detectedMime = 'audio/mp4';
    }

    const rawMime = String(declaredMime || 'audio/wav').split(';')[0].trim().toLowerCase();
    let safeMime = detectedMime || 'audio/wav';
    if (!detectedMime) {
      if (rawMime === 'video/mp4' || rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a' || rawMime === 'audio/mp4') {
        safeMime = 'audio/mp4';
      } else if (rawMime === 'audio/mp3' || rawMime === 'audio/mpeg') {
        safeMime = 'audio/mpeg';
      } else if (rawMime === 'audio/wav' || rawMime === 'audio/x-wav' || rawMime === 'audio/wave') {
        safeMime = 'audio/wav';
      } else if (rawMime.startsWith('audio/')) {
        safeMime = rawMime;
      }
    }
    return { cleanedBase64, safeMime, byteLength: buf.length };
  };

  // 6. AI Voice Dictation Transcription Endpoint (gemini-3.5-transcribe + fallback)
  app.post('/api/ai/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/wav', language = 'auto' } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'Thiếu dữ liệu âm thanh để chép lời.' });
      }
      const decoded = decodeAndNormalizeAudioPayload(audioBase64, String(mimeType || 'audio/wav'));
      if (!decoded) {
        return res.status(400).json({ error: 'Đoạn ghi âm quá ngắn hoặc không có dữ liệu âm thanh hợp lệ.' });
      }

      const prompt =
        language === 'en'
          ? 'Transcribe this speech accurately into clean, properly punctuated English text suitable for a document. Return ONLY the transcribed text with no commentary. If there is only silence or background noise with no speech, return an empty string.'
          : language === 'vi'
          ? 'Chép lại chính xác đoạn giọng nói tiếng Việt này thành văn bản chuẩn dấu câu, viết hoa đầu câu, phù hợp chèn thẳng vào tài liệu. Chỉ trả về đúng văn bản đã nghe được, không thêm giải thích. Nếu chỉ có tạp âm hoặc im lặng không có lời nói, trả về chuỗi rỗng.'
          : 'Auto-detect the spoken language (Vietnamese, English, or bilingual) and transcribe this speech accurately with proper punctuation and capitalization for a document. Return ONLY the transcribed text with no commentary. If there is no speech, return an empty string.';

      const audioContents = {
        parts: [
          {
            inlineData: {
              mimeType: decoded.safeMime,
              data: decoded.cleanedBase64,
            },
          },
          { text: prompt },
        ],
      };

      let textOut = '';
      try {
        const ai = getGeminiClient();
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: audioContents,
        });
        textOut = (response.text || '').trim();
      } catch (primaryErr) {
        const primaryStatus = getHttpStatus(primaryErr);
        const isMissingKey = primaryErr instanceof MissingApiKeyError;
        if (!isMissingKey && primaryStatus !== 429) {
          try {
            const betaAi = getTtsGeminiClient();
            const betaResp = await betaAi.models.generateContent({
              model: 'gemini-3.5-transcribe',
              contents: audioContents,
            });
            textOut = (betaResp.text || '').trim();
          } catch {
            const ai = getGeminiClient();
            const fallbackResp = await ai.models.generateContent({
              model: MODEL,
              contents: audioContents,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            });
            textOut = (fallbackResp.text || '').trim();
          }
        } else {
          throw primaryErr;
        }
      }

      res.json({ text: textOut });
    } catch (error) {
      sendAiError(res, 'AI Transcribe Error', error, 'Voice transcription failed');
    }
  });

  // 7. AI Legal Contract Redline & Risk Audit Endpoint
  app.post('/api/ai/word-redline', async (req, res) => {
    try {
      const { content = '', language = 'vi' } = req.body ?? {};
      const plain = String(content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!plain || plain.length < 15) {
        return res.status(400).json({ error: 'Văn bản quá ngắn để phân tích rủi ro pháp lý.' });
      }
      const ai = getGeminiClient();
      const langPrompt =
        language === 'en'
          ? 'Respond in crisp business/legal English.'
          : 'Trả lời bằng tiếng Việt pháp lý chuẩn mực (tham chiếu Bộ luật Dân sự 2015, Luật Thương mại, Bộ luật Lao động, Nghị định 30/2020/NĐ-CP khi phù hợp).';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Hãy rà soát rủi ro pháp lý, điều khoản bất lợi, thiếu sót (ngày hiệu lực, mức phạt vi phạm, thanh toán, bảo mật, chấm dứt hợp đồng...) và đề xuất câu chữ sửa trực tiếp cho văn bản sau:\n\n${plain.slice(0, 18000)}`,
        config: {
          systemInstruction: `Bạn là Luật sư doanh nghiệp cấp cao của VinaOffice AI. ${langPrompt} Hãy đánh giá điểm an toàn pháp lý (0-100), tóm tắt ngắn gọn và liệt kê 3 đến 6 điểm rủi ro cụ thể kèm câu trích dẫn gốc (originalQuote) và câu đề xuất chỉnh sửa thay thế (suggestedRewrite).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              safetyScore: { type: Type.INTEGER },
              summary: { type: Type.STRING },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                    originalQuote: { type: Type.STRING },
                    riskExplanation: { type: Type.STRING },
                    suggestedRewrite: { type: Type.STRING },
                  },
                  required: ['title', 'severity', 'originalQuote', 'riskExplanation', 'suggestedRewrite'],
                },
              },
            },
            required: ['safetyScore', 'summary', 'findings'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Legal Redline Error', error, 'Legal redline review failed');
    }
  });

  // 8. AI 1-Click Word Document -> PowerPoint Slide Deck Endpoint
  app.post('/api/ai/word-to-slides', async (req, res) => {
    try {
      const { title = 'Bài thuyết trình', content = '', slideCount = 6, language = 'vi', theme = 'navy' } = req.body ?? {};
      const plain = String(content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!plain || plain.length < 20) {
        return res.status(400).json({ error: 'Nội dung Word quá ngắn để chuyển sang Slide PowerPoint.' });
      }
      const count = Math.min(8, Math.max(4, Number(slideCount) || 6));
      const ai = getGeminiClient();
      const langText =
        language === 'en'
          ? 'Summarize and structure all slides in sharp executive English.'
          : 'Tóm tắt và cấu trúc toàn bộ bài thuyết trình bằng tiếng Việt súc tích, chuyên nghiệp, giữ nguyên số liệu chính từ văn bản Word.';

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Tiêu đề văn bản gốc: "${String(title).slice(0, 200)}"\nSố slide cần tạo: ${count}\nPhong cách: ${theme}\n\nNội dung tài liệu Word:\n${plain.slice(0, 18000)}`,
        config: {
          systemInstruction: `Bạn là Giám đốc thiết kế thuyết trình của VinaOffice AI. ${langText} Hãy chuyển hóa tài liệu Word trên thành đúng ${count} slide PowerPoint hấp dẫn: slide 1 là "title", các slide sau phối hợp đa dạng "bullets", "two-column", "kpi", "quote". Mỗi bullet dưới 18 từ, kèm speakerNotes chi tiết để người thuyết trình đọc.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deckTitle: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    layout: { type: Type.STRING, enum: ['title', 'bullets', 'two-column', 'kpi', 'quote'] },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                    rightColumnTitle: { type: Type.STRING },
                    rightColumnBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                    kpiValue: { type: Type.STRING },
                    kpiLabel: { type: Type.STRING },
                    speakerNotes: { type: Type.STRING },
                  },
                  required: ['layout', 'title', 'bullets', 'speakerNotes'],
                },
              },
            },
            required: ['deckTitle', 'slides'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Word-to-Slides Error', error, 'Word to Slides conversion failed');
    }
  });

  // 9. AI Excel Formula Copilot & Natural Language Query Endpoint
  app.post('/api/ai/excel-copilot', async (req, res) => {
    try {
      const { question = '', activeCell = 'B10', sheetName = 'Sheet1', tablePreview = '', namedRanges = {}, language = 'vi' } = req.body ?? {};
      if (!String(question).trim()) {
        return res.status(400).json({ error: 'Vui lòng nhập câu hỏi hoặc yêu cầu viết công thức.' });
      }
      const ai = getGeminiClient();
      const langText =
        language === 'en'
          ? 'Answer concisely in English.'
          : 'Trả lời ngắn gọn, dễ hiểu bằng tiếng Việt.';

      const namedSummary = Object.entries(namedRanges || {})
        .map(([k, v]) => `${k}=${v}`)
        .join(', ');

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Sheet: ${sheetName} | Ô đang chọn: ${activeCell}\n${namedSummary ? `Vùng đặt tên (Named Ranges): ${namedSummary}\n` : ''}Yêu cầu người dùng: ${String(question).slice(0, 1500)}\n\nDữ liệu bảng (tọa độ ô -> giá trị):\n${String(tablePreview).slice(0, 16000)}`,
        config: {
          systemInstruction: `Bạn là AI Formula Copilot của VinaOffice Excel. ${langText} Hãy trả lời trực tiếp câu hỏi phân tích dữ liệu (answer) VÀ tạo 1 công thức Excel chính xác bắt đầu bằng dấu "=" (formula) có thể chèn ngay vào ô. Chỉ dùng các hàm được hỗ trợ: SUM, AVERAGE, MEDIAN, MIN, MAX, COUNT, COUNTA, IF, IFERROR, SUMIF, COUNTIF, AVERAGEIF, SUMIFS, COUNTIFS, AVERAGEIFS, VLOOKUP, XLOOKUP, INDEX, MATCH, RANK, ROUND, PMT, FV, PV, NPV, IRR, DOCSO, THUETNCN, CONVERT, VND2USD, USD2VND, TEXTJOIN, UNIQUE, FILTER, EOMONTH, DATEDIF, CONCAT, LEFT, RIGHT, MID, UPPER, LOWER.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              formula: { type: Type.STRING },
              recommendedCell: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ['answer', 'formula', 'recommendedCell', 'explanation'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      sendAiError(res, 'AI Excel Copilot Error', error, 'Excel Formula Copilot failed');
    }
  });

  // 10. Word 365 AI Copilot Suite (NĐ 30/2020 Formatter, Executive Summary Box, Contract Inline Comment Audit)
  app.post('/api/ai/word-copilot', async (req, res) => {
    try {
      const { mode = 'executive_summary', title = '', content = '', language = 'vi' } = req.body ?? {};
      const plain = String(content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!plain || plain.length < 15) {
        return res.status(400).json({ error: 'Nội dung văn bản quá ngắn để AI xử lý.' });
      }
      const ai = getGeminiClient();

      if (mode === 'nd30') {
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Tiêu đề: ${String(title).slice(0, 200)}\n\nNội dung gốc cần chuẩn hóa theo Nghị định 30/2020/NĐ-CP:\n${plain.slice(0, 18000)}`,
          config: {
            systemInstruction: `Bạn là Chuyên gia Văn thư - Lưu trữ của VinaOffice AI. Hãy định dạng lại toàn bộ văn bản sau thành HTML sạch, đúng thể thức Nghị định 30/2020/NĐ-CP của Chính phủ Việt Nam gồm: bảng 2 cột không viền trên cùng (bên trái: TÊN CƠ QUAN CHỦ QUẢN / TÊN ĐƠN VỊ + Số ký hiệu; bên phải: CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM / Độc lập - Tự do - Hạnh phúc / Địa danh, ngày... tháng... năm...), Tên loại văn bản in hoa đậm căn giữa, Trích yếu nội dung, các Căn cứ in nghiêng, nội dung các Điều/Mục rõ ràng, và bảng 2 cột không viền cuối trang (Nơi nhận bên trái, Chức vụ & Ký tên bên phải). Trả về JSON { "html": "...", "notes": ["..."] }.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                html: { type: Type.STRING },
                notes: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['html', 'notes'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return res.json(JSON.parse((response.text || '{}').trim()));
      }

      if (mode === 'contract_comments') {
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Văn bản hợp đồng / pháp lý cần gắn bình luận cảnh báo bên lề:\n${plain.slice(0, 18000)}`,
          config: {
            systemInstruction: `Bạn là Luật sư rà soát hợp đồng của VinaOffice AI. Hãy đọc văn bản và phát hiện 3 đến 6 điểm rủi ro pháp lý, điều khoản thiếu sót (ngày hiệu lực, điều khoản phạt vi phạm, chấm dứt, bảo mật, thanh toán, mâu thuẫn số liệu). Mỗi phát hiện phải có: quote (trích đúng 1 cụm từ 3–12 từ CÓ THẬT trong văn bản gốc để gắn highlight), severity ("Cao" | "Trung bình" | "Thấp"), comment (giải thích rủi ro ngắn gọn + đề xuất câu sửa chuẩn pháp lý bằng ${language === 'en' ? 'English' : 'tiếng Việt'}).`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overview: { type: Type.STRING },
                annotations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      quote: { type: Type.STRING },
                      severity: { type: Type.STRING },
                      comment: { type: Type.STRING },
                    },
                    required: ['quote', 'severity', 'comment'],
                  },
                },
              },
              required: ['overview', 'annotations'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return res.json(JSON.parse((response.text || '{}').trim()));
      }

      // Default: executive_summary
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Tiêu đề: ${String(title).slice(0, 200)}\n\nNội dung tài liệu cần tóm tắt điều hành:\n${plain.slice(0, 18000)}`,
        config: {
          systemInstruction: `Bạn là Trợ lý Ban Giám đốc (Executive Copilot). Hãy tóm tắt tài liệu thành 1 tiêu đề hộp tóm tắt, 1 câu kết luận cốt lõi (headline), và đúng 5 gạch đầu dòng súc tích (bullets) nêu rõ số liệu, quyết định và hành động cần làm bằng ${language === 'en' ? 'English' : 'tiếng Việt'}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              boxTitle: { type: Type.STRING },
              headline: { type: Type.STRING },
              bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['boxTitle', 'headline', 'bullets'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      return res.json(JSON.parse((response.text || '{}').trim()));
    } catch (error) {
      sendAiError(res, 'AI Word Copilot Error', error, 'Word 365 AI Copilot failed');
    }
  });

  // 10. Microsoft Word Proofing Suite (Spelling & Grammar, Thesaurus, Quick Translate)
  app.post('/api/ai/word-proofing', async (req, res) => {
    try {
      const { mode = 'proofing', text = '', targetLang = 'en', language = 'vi' } = req.body ?? {};
      const ai = getGeminiClient();
      const plain = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!plain) {
        return res.status(400).json({ error: 'Vui lòng nhập hoặc chọn đoạn văn bản trước khi kiểm tra.' });
      }

      if (mode === 'thesaurus') {
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Từ hoặc cụm từ cần tra Từ điển đồng nghĩa (Thesaurus): "${plain.slice(0, 120)}"`,
          config: {
            systemInstruction: `Bạn là Từ điển Đồng nghĩa chuẩn học thuật & văn phòng (Việt - Anh). Hãy trả về: word (từ gốc), synonyms (6–10 từ đồng nghĩa phổ biến), formalAlternatives (4–6 cách diễn đạt trang trọng dùng trong công văn / hợp đồng), antonyms (3–5 từ trái nghĩa), và example (1 câu ví dụ chuẩn văn phòng). Phản hồi bằng ngôn ngữ của từ đầu vào (${language === 'en' ? 'English' : 'Tiếng Việt'}).`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
                formalAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
                antonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
                example: { type: Type.STRING },
              },
              required: ['word', 'synonyms', 'formalAlternatives', 'antonyms', 'example'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return res.json(JSON.parse((response.text || '{}').trim()));
      }

      if (mode === 'translate') {
        const langMap: Record<string, string> = {
          vi: 'Tiếng Việt tự nhiên, chuẩn hành chính văn phòng',
          en: 'Natural, professional business English',
          ja: 'Polite business Japanese (Keigo)',
          ko: 'Polite business Korean',
          zh: 'Professional Simplified Chinese',
          fr: 'Professional business French',
        };
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Dịch chính xác đoạn văn sau sang ${langMap[targetLang] || targetLang}:\n\n${plain.slice(0, 12000)}`,
          config: {
            systemInstruction: 'Bạn là biên dịch viên chuyên nghiệp trong Microsoft Word. Chỉ trả về đúng bản dịch hoàn chỉnh, giữ đúng ngữ cảnh và định dạng câu, không thêm lời bình.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return res.json({ translatedText: (response.text || '').trim() });
      }

      // Default: Spelling & Grammar Proofing
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Kiểm tra lỗi chính tả, dấu câu, ngữ pháp và cách diễn đạt văn phòng của đoạn văn bản sau:\n\n${plain.slice(0, 14000)}`,
        config: {
          systemInstruction: `Bạn là bộ kiểm tra Chính tả & Ngữ pháp (Editor / Spelling & Grammar) chuẩn Microsoft Word cho tiếng Việt và tiếng Anh. Hãy tìm các lỗi chính tả (typo, sai dấu hỏi/ngã, sai phụ âm đầu), lỗi lặp từ, lỗi ngữ pháp hoặc câu rườm rà. Mỗi lỗi phải có: wrong (trích đúng cụm từ bị sai CÓ THẬT trong văn bản gốc), suggestion (cụm từ sửa đúng), reason (giải thích ngắn gọn 1 câu), category ("Chính tả" | "Ngữ pháp" | "Văn phong"). Nếu văn bản đã rất sạch, trả về mảng issues rỗng và lời khen trong summary.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              score: { type: Type.NUMBER },
              issues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    wrong: { type: Type.STRING },
                    suggestion: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    category: { type: Type.STRING },
                  },
                  required: ['wrong', 'suggestion', 'reason', 'category'],
                },
              },
            },
            required: ['summary', 'score', 'issues'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      return res.json(JSON.parse((response.text || '{}').trim()));
    } catch (error) {
      sendAiError(res, 'AI Word Proofing Error', error, 'Word Proofing failed');
    }
  });

  // 11. AI OCR Image / Scanned PDF -> Clean Editable Word HTML Endpoint
  app.post('/api/ai/ocr-extract', async (req, res) => {
    try {
      const { base64Data = '', mimeType = 'image/png', mode = 'preserve_layout', language = 'vi' } = req.body ?? {};
      const cleaned = String(base64Data).replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '').trim();
      if (!cleaned) {
        return res.status(400).json({ error: 'Vui lòng chọn tệp ảnh hoặc PDF scan để trích xuất.' });
      }
      const ai = getGeminiClient();
      const modeHint =
        mode === 'table_only'
          ? 'Trích xuất toàn bộ bảng biểu trong ảnh/PDF thành thẻ <table> HTML chuẩn xác từng hàng/cột.'
          : mode === 'plain_text'
          ? 'Trích xuất văn bản thuần sạch đẹp, mỗi đoạn bọc trong thẻ <p>.'
          : 'Trích xuất chính xác toàn bộ nội dung văn bản, giữ nguyên tiêu đề (<h1>/<h2>), đoạn văn (<p>), danh sách (<ul>/<ol>) và bảng biểu (<table>) bằng HTML sạch để chèn thẳng vào Microsoft Word.';

      const prompt =
        language === 'en'
          ? `Perform high-accuracy OCR on this uploaded document/image. ${modeHint} Return ONLY valid inner HTML (no <html>, <body>, or markdown code fences).`
          : `Hãy thực hiện nhận dạng chữ quang học (OCR) chính xác tuyệt đối cho tệp ảnh/PDF đính kèm (giữ chuẩn dấu tiếng Việt, số liệu, ngày tháng, bảng biểu). ${modeHint} Chỉ trả về đúng đoạn HTML sạch bên trong (không bọc markdown \`\`\`html, không có thẻ <html> hay <body>).`;

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType),
                data: cleaned,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const raw = (response.text || '')
        .trim()
        .replace(/^```html?\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      res.json({ html: raw || '<p></p>' });
    } catch (error) {
      sendAiError(res, 'AI OCR Extract Error', error, 'OCR extraction failed');
    }
  });

  // 12. Multi-Language Natural Text-to-Speech (Gemini Studio TTS + Dual Guaranteed Cloud MP3 Fallback)
  let geminiTtsCooldownUntil = 0;

  const detectServerSpeechLang = (rawText: string): string => {
    const text = String(rawText || '').trim();
    if (!text) return 'vi-VN';
    if ((text.match(/[\u3040-\u309F\u30A0-\u30FF]/g) || []).length >= 2) return 'ja-JP';
    if ((text.match(/[\uAC00-\uD7AF\u1100-\u11FF]/g) || []).length >= 2) return 'ko-KR';
    if ((text.match(/[\u0E00-\u0E7F]/g) || []).length >= 2) return 'th-TH';
    if ((text.match(/[\u0400-\u04FF]/g) || []).length >= 3) return 'ru-RU';
    if ((text.match(/[\u4E00-\u9FFF]/g) || []).length >= 2) return 'zh-CN';

    const viExclusive = (
      text.match(
        /[ăâđêôơưĂÂĐÊÔƠƯạảãằắẳẵặầấẩẫậẹẻẽềếểễệỉĩịọỏõồốổỗộờớởỡợụủũừứửữựỳỷỹỵẠẢÃẰẮẲẴẶẦẤẨẪẬẸẺẼỀẾỂỄỆỈĨỊỌỎÕỒỐỔỖỘỜỚỞỠỢỤỦŨỪỨỬỮỰỲỶỸỴ]/g
      ) || []
    ).length;
    const viAnyAccent = (text.match(/[àáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵÀÁẢÃẠÈÉẺẼẸÌÍỈĨỊÒÓỎÕỌÙÚỦŨỤỲÝỶỸỴ]/g) || []).length;
    const words = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    const enCommon = new Set([
      'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'will', 'your', 'you', 'are', 'was',
      'were', 'been', 'being', 'about', 'into', 'which', 'their', 'there', 'they', 'them', 'what', 'when',
      'where', 'while', 'would', 'could', 'should', 'please', 'hello', 'welcome', 'thank', 'thanks', 'report',
      'document', 'summary', 'project', 'company', 'business', 'market', 'data', 'revenue', 'growth', 'team',
      'office', 'system', 'cloud', 'smart', 'auto', 'voice', 'audio', 'english', 'vietnamese', 'language',
      'meeting', 'contract', 'invoice', 'excel', 'word', 'slides', 'email', 'plan', 'price', 'free', 'pro',
      'how', 'can', 'our', 'not', 'but', 'all', 'more', 'also', 'than', 'then', 'only', 'over', 'such', 'each',
    ]);
    const viCommon = new Set([
      'không', 'của', 'trong', 'được', 'với', 'những', 'người', 'này', 'việc', 'cho', 'các', 'một', 'tại',
      'theo', 'khi', 'như', 'về', 'để', 'có', 'là', 'và', 'đã', 'sẽ', 'đang', 'nếu', 'nhưng', 'hoặc',
      'báo', 'cáo', 'tài', 'liệu', 'hợp', 'đồng', 'kính', 'gửi', 'cộng', 'hòa', 'việt', 'nam', 'công', 'ty',
      'doanh', 'nghiệp', 'học', 'sinh', 'viên', 'chào', 'bạn', 'anh', 'chị', 'xin', 'cảm', 'ơn', 'phần', 'mềm',
    ]);

    let viScore = viExclusive * 3.2 + viAnyAccent * 0.8;
    let enScore = 0;
    for (const w of words) {
      if (viCommon.has(w)) viScore += 2.6;
      if (enCommon.has(w)) enScore += 2.6;
      if (/^[a-z]+(tion|ment|ing|ness|ity|ive|ous|able|ible|ful|less|ship|ware|ed|ly)$/i.test(w) && w.length >= 5) {
        enScore += 1.6;
      }
    }

    if (viExclusive === 0 && viAnyAccent === 0) {
      if (enScore >= 2.2 || (enScore >= 1.2 && viScore === 0 && words.length >= 2)) return 'en-US';
    }
    if (enScore > viScore * 1.25 && enScore >= 3.2) return 'en-US';
    if (viScore > 0 || viExclusive > 0 || viAnyAccent > 0) return 'vi-VN';
    return enScore >= 2 ? 'en-US' : 'vi-VN';
  };

  const mapLangToCloudTts = (langCode: string, textForAuto?: string): { tl: string; bcp47: string } => {
    const raw = String(langCode || 'auto').trim();
    const resolved = !raw || raw.toLowerCase() === 'auto' ? detectServerSpeechLang(textForAuto || '') : raw;
    const lc = resolved.toLowerCase().replace('_', '-');
    if (lc.startsWith('vi')) return { tl: 'vi', bcp47: 'vi-VN' };
    if (lc.startsWith('en')) return { tl: 'en', bcp47: 'en-US' };
    if (lc.startsWith('ja')) return { tl: 'ja', bcp47: 'ja-JP' };
    if (lc.startsWith('ko')) return { tl: 'ko', bcp47: 'ko-KR' };
    if (lc.startsWith('zh')) return { tl: 'zh-CN', bcp47: 'zh-CN' };
    if (lc.startsWith('fr')) return { tl: 'fr', bcp47: 'fr-FR' };
    if (lc.startsWith('de')) return { tl: 'de', bcp47: 'de-DE' };
    if (lc.startsWith('es')) return { tl: 'es', bcp47: 'es-ES' };
    if (lc.startsWith('th')) return { tl: 'th', bcp47: 'th-TH' };
    if (lc.startsWith('ru')) return { tl: 'ru', bcp47: 'ru-RU' };
    return { tl: 'vi', bcp47: 'vi-VN' };
  };

  const splitForCloudTts = (input: string, maxLen = 170): string[] => {
    const clean = input.replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const parts: string[] = [];
    let remaining = clean;
    while (remaining.length > maxLen) {
      let cut = remaining.lastIndexOf('. ', maxLen);
      if (cut < 40) cut = remaining.lastIndexOf('? ', maxLen);
      if (cut < 40) cut = remaining.lastIndexOf('! ', maxLen);
      if (cut < 40) cut = remaining.lastIndexOf(', ', maxLen);
      if (cut < 40) cut = remaining.lastIndexOf(' ', maxLen);
      if (cut < 20) cut = maxLen;
      parts.push(remaining.slice(0, cut + 1).trim());
      remaining = remaining.slice(cut + 1).trim();
    }
    if (remaining) parts.push(remaining);
    return parts;
  };

  const fetchSingleCloudTtsSegment = async (seg: string, tl: string): Promise<Buffer | null> => {
    const endpoints = [
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(seg)}`,
      `https://translate.google.com.vn/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(seg)}`,
      `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(seg)}`,
    ];
    for (const url of endpoints) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const resp = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Referer: 'https://translate.google.com/',
            Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.5',
          },
        });
        clearTimeout(timeout);
        if (!resp.ok) continue;
        const ctype = (resp.headers.get('content-type') || '').toLowerCase();
        if (ctype && !ctype.includes('audio') && !ctype.includes('octet-stream')) {
          continue;
        }
        const arrBuf = await resp.arrayBuffer();
        if (arrBuf.byteLength > 200) {
          return Buffer.from(arrBuf);
        }
      } catch {
        clearTimeout(timeout);
        // try next mirror
      }
    }
    return null;
  };

  const fetchNativeCloudTtsMp3Buffer = async (text: string, tl: string): Promise<Buffer | null> => {
    try {
      const segments = splitForCloudTts(text, 170);
      const buffers: Buffer[] = [];
      for (const seg of segments) {
        const buf = await fetchSingleCloudTtsSegment(seg, tl);
        if (!buf) return null;
        buffers.push(buf);
      }
      if (buffers.length === 0) return null;
      return Buffer.concat(buffers);
    } catch {
      return null;
    }
  };

  const synthesizeSpeechBuffer = async (
    cleanedText: string,
    langCode: string,
    voiceName: string,
    styleHint: string
  ): Promise<{ buffer: Buffer; mimeType: string; engine: 'gemini_studio' | 'cloud_native'; resolvedLang: string } | null> => {
    const { tl, bcp47 } = mapLangToCloudTts(langCode, cleanedText);
    const isVietnamese = bcp47.startsWith('vi');
    const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
    const wantsSpecificStudioVoice = allowedVoices.has(voiceName);

    // Attempt 1: Gemini 3.8 Studio Neural TTS honoring ALL 5 chosen Studio voices (Kore, Zephyr, Puck, Charon, Fenrir)
    if (wantsSpecificStudioVoice && Date.now() > geminiTtsCooldownUntil) {
      try {
        const ttsAi = getTtsGeminiClient();
        const styleExtra = styleHint.trim();
        const style = isVietnamese
          ? `Speak strictly in natural native Vietnamese (Tiếng Việt) with accurate Vietnamese tones and diacritics.${styleExtra ? ` Style: ${styleExtra}` : ''}`
          : styleExtra || `Read clearly and naturally in native ${bcp47} pronunciation.`;

        const response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanedText,
                  speechMetadata: {
                    style,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio && base64Audio.length > 200) {
          return {
            buffer: Buffer.from(base64Audio, 'base64'),
            mimeType: 'audio/wav',
            engine: 'gemini_studio',
            resolvedLang: bcp47,
          };
        }
      } catch (studioErr) {
        const status = getHttpStatus(studioErr);
        // Only apply cooldown on auth/missing-key failures; never silently lock out voices after a transient error
        if (studioErr instanceof MissingApiKeyError || status === 403 || status === 503) {
          geminiTtsCooldownUntil = Date.now() + 2 * 60_000;
        }
      }
    }

    // Attempt 2: Guaranteed Native Cloud MP3 TTS fallback
    const fallbackBuf = await fetchNativeCloudTtsMp3Buffer(cleanedText, tl);
    if (fallbackBuf) {
      return {
        buffer: fallbackBuf,
        mimeType: 'audio/mpeg',
        engine: 'cloud_native',
        resolvedLang: bcp47,
      };
    }
    return null;
  };

  // Direct binary audio stream endpoint with verified audio/mpeg headers & detected language metadata
  app.get('/api/vinaoffice/ai/tts-stream', async (req, res) => {
    try {
      const cleanedText = String(req.query.text || '').trim().slice(0, 600);
      const langCode = String(req.query.lang || 'auto').trim();
      const voiceName = String(req.query.voice || 'Kore').trim();
      const styleHint = String(req.query.style || '').trim();
      if (!cleanedText) {
        return res.status(400).send('Missing text');
      }
      const result = await synthesizeSpeechBuffer(cleanedText, langCode, voiceName, styleHint);
      if (!result) {
        return res.status(502).send('TTS unavailable');
      }
      res.setHeader('Content-Type', result.mimeType);
      res.setHeader('Content-Length', String(result.buffer.length));
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=600');
      res.setHeader('X-TTS-Engine', result.engine);
      res.setHeader('X-TTS-Lang', result.resolvedLang);
      return res.status(200).send(result.buffer);
    } catch (error) {
      console.error('AI TTS Stream Error:', error);
      return res.status(500).send('TTS stream failed');
    }
  });

  app.post('/api/vinaoffice/ai/tts', async (req, res) => {
    try {
      const { text = '', langCode = 'auto', styleHint = '', voiceName = 'Kore' } = req.body ?? {};
      const cleanedText = String(text).trim().slice(0, 1000);
      if (!cleanedText) {
        return res.status(400).json({ error: 'Nội dung cần đọc đang trống.' });
      }
      const result = await synthesizeSpeechBuffer(
        cleanedText,
        String(langCode),
        String(voiceName),
        String(styleHint || '')
      );
      if (!result) {
        return res.status(502).json({ error: 'Không thể tạo âm thanh đọc lúc này.' });
      }
      return res.json({
        audioBase64: result.buffer.toString('base64'),
        mimeType: result.mimeType,
        engine: result.engine,
        lang: result.resolvedLang,
      });
    } catch (error) {
      sendAiError(res, 'AI TTS Error', error, 'Text-to-speech generation failed');
    }
  });

  // 13. AI Meeting Minutes & Action Items Extractor (Audio or Transcript -> Word + Excel)
  app.post('/api/ai/meeting-minutes', async (req, res) => {
    try {
      const { audioBase64, mimeType = 'audio/webm', transcript = '', language = 'vi' } = req.body ?? {};
      let workingTranscript = String(transcript || '').trim();

      if (!workingTranscript && audioBase64 && typeof audioBase64 === 'string') {
        const decoded = decodeAndNormalizeAudioPayload(audioBase64, String(mimeType || 'audio/wav'));
        if (!decoded) {
          return res.status(400).json({ error: 'Đoạn ghi âm cuộc họp trống hoặc chưa hợp lệ.' });
        }
        const trPrompt =
          language === 'en'
            ? 'Transcribe this meeting audio accurately with speaker separation when possible.'
            : 'Chép lại chính xác toàn bộ nội dung cuộc họp này bằng tiếng Việt chuẩn dấu câu, tách đoạn theo ý chính.';
        const meetingAudioContents = {
          parts: [
            { inlineData: { mimeType: decoded.safeMime, data: decoded.cleanedBase64 } },
            { text: trPrompt },
          ],
        };
        try {
          const ai = getGeminiClient();
          const trResp = await ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: meetingAudioContents,
          });
          workingTranscript = (trResp.text || '').trim();
        } catch (err) {
          const st = getHttpStatus(err);
          if (!(err instanceof MissingApiKeyError) && st !== 429) {
            const ai = getGeminiClient();
            const fbResp = await ai.models.generateContent({
              model: MODEL,
              contents: meetingAudioContents,
              config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
            });
            workingTranscript = (fbResp.text || '').trim();
          } else {
            throw err;
          }
        }
      }

      if (!workingTranscript) {
        return res.status(400).json({ error: 'Vui lòng ghi âm hoặc nhập nội dung cuộc họp.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `${
          language === 'en'
            ? 'Analyze this meeting transcript and return structured meeting minutes in English.'
            : 'Phân tích nội dung cuộc họp dưới đây và tạo biên bản họp chuyên nghiệp bằng tiếng Việt kèm danh sách đầu việc (Action Items) có hạn chót rõ ràng (định dạng DD/MM/YYYY nếu có).'
        }\n\nNội dung cuộc họp:\n${workingTranscript.slice(0, 12000)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              decisions: { type: Type.ARRAY, items: { type: Type.STRING } },
              actionItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    task: { type: Type.STRING },
                    owner: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    priority: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        transcript: workingTranscript,
        title: parsed.title || 'Biên bản họp tự động',
        summary: parsed.summary || '',
        decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
        actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
      });
    } catch (error) {
      sendAiError(res, 'AI Meeting Minutes Error', error, 'Không thể tổng hợp biên bản họp lúc này.');
    }
  });

  // 14. AI Batch Invoice OCR (Multiple Receipts/Invoices -> Accounting Ledger Rows)
  app.post('/api/ai/batch-invoice-ocr', async (req, res) => {
    try {
      const { images = [] } = req.body ?? {};
      if (!Array.isArray(images) || images.length === 0) {
        return res.status(400).json({ error: 'Chưa chọn ảnh hóa đơn nào để quét.' });
      }
      const ai = getGeminiClient();
      const batch = images.slice(0, 10);
      const items: {
        fileName: string;
        date: string;
        invoiceNo: string;
        vendor: string;
        taxId: string;
        subtotal: number;
        vat: number;
        total: number;
        category: string;
      }[] = [];

      for (const img of batch) {
        const cleaned = String(img.base64 || '').replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '').trim();
        if (!cleaned) continue;
        const mimeType = String(img.mimeType || 'image/jpeg').split(';')[0].trim();
        const resp = await ai.models.generateContent({
          model: MODEL,
          contents: {
            parts: [
              { inlineData: { mimeType, data: cleaned } },
              {
                text: 'Trích xuất thông tin hóa đơn/chứng từ Việt Nam này ra JSON chuẩn kế toán: ngày (DD/MM/YYYY), số hóa đơn, tên nhà cung cấp, mã số thuế, tiền trước thuế (số nguyên VNĐ), tiền VAT (số nguyên VNĐ), tổng thanh toán (số nguyên VNĐ), và phân loại chi phí.',
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                date: { type: Type.STRING },
                invoiceNo: { type: Type.STRING },
                vendor: { type: Type.STRING },
                taxId: { type: Type.STRING },
                subtotal: { type: Type.NUMBER },
                vat: { type: Type.NUMBER },
                total: { type: Type.NUMBER },
                category: { type: Type.STRING },
              },
            },
          },
        });
        const row = JSON.parse((resp.text || '{}').trim());
        const total = Number(row.total) || Number(row.subtotal || 0) + Number(row.vat || 0);
        items.push({
          fileName: String(img.name || 'HoaDon.jpg'),
          date: String(row.date || ''),
          invoiceNo: String(row.invoiceNo || ''),
          vendor: String(row.vendor || 'Nhà cung cấp'),
          taxId: String(row.taxId || ''),
          subtotal: Number(row.subtotal) || total,
          vat: Number(row.vat) || 0,
          total,
          category: String(row.category || 'Chi phí vận hành'),
        });
      }

      return res.json({ items });
    } catch (error) {
      sendAiError(res, 'AI Batch Invoice OCR Error', error, 'Quét hóa đơn hàng loạt thất bại.');
    }
  });

  // 15. AI Cross-App Excel -> Executive Word Analysis Narrative
  app.post('/api/ai/excel-to-doc', async (req, res) => {
    try {
      const { docTitle = 'Bảng tính', sheetName = 'Sheet1', headers = [], rows = [], language = 'vi' } = req.body ?? {};
      const ai = getGeminiClient();
      const preview = [
        Array.isArray(headers) ? headers.join(' | ') : '',
        ...(Array.isArray(rows) ? rows.slice(0, 20).map((r: string[]) => (Array.isArray(r) ? r.join(' | ') : '')) : []),
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `${
          language === 'en'
            ? 'Write a concise executive analysis HTML snippet (<h2>, <ul>, <li>, <p>, <strong> only, no markdown fences) analyzing this spreadsheet data and giving 3 actionable recommendations.'
            : 'Viết đoạn phân tích điều hành súc tích bằng tiếng Việt dạng HTML sạch (chỉ dùng <h2>, <ul>, <li>, <p>, <strong>, không bọc markdown) đánh giá bảng số liệu dưới đây và nêu 3 khuyến nghị hành động cụ thể.'
        }\n\nTài liệu: ${docTitle} (Sheet: ${sheetName})\n${preview.slice(0, 6000)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const html = (response.text || '')
        .trim()
        .replace(/^```html?\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      return res.json({ analysisHtml: html });
    } catch (error) {
      sendAiError(res, 'AI Excel-to-Doc Error', error, 'Không thể phân tích dữ liệu bảng tính lúc này.');
    }
  });

  // 16. AI CCCD / Business Registration Certificate (GPKD) OCR Auto-Fill Extractor
  app.post('/api/ai/id-extract', async (req, res) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg', docKind = 'auto', language = 'vi' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Vui lòng tải lên ảnh CCCD hoặc Giấy phép kinh doanh.' });
      }
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType || 'image/jpeg'),
                data: cleanBase64,
              },
            },
            {
              text: `Trích xuất chính xác thông tin từ ảnh giấy tờ Việt Nam này (loại yêu cầu: ${docKind}; ngôn ngữ tóm tắt: ${language}).
Nếu là CCCD/CMND: điền docKind="cccd", fullName (Họ tên chữ hoa/chuẩn), idNumber (Số CCCD 12 số), dateOfBirthOrIssue (Ngày sinh dd/mm/yyyy), issuePlace (Quê quán / Nơi cấp), address (Nơi thường trú).
Nếu là Giấy chứng nhận đăng ký doanh nghiệp (GPKD): điền docKind="gpkd", companyName (Tên công ty tiếng Việt đầy đủ), taxId (Mã số doanh nghiệp / MST), dateOfBirthOrIssue (Ngày cấp lần đầu hoặc thay đổi), address (Địa chỉ trụ sở chính), representative (Họ tên người đại diện theo pháp luật), position (Chức danh: Giám đốc / Tổng Giám đốc), charterCapital (Vốn điều lệ), businessLines (Ngành nghề chính ngắn gọn).
Không bịa dữ liệu không thấy trong ảnh; trường nào không có trả về chuỗi rỗng "".`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              docKind: { type: Type.STRING },
              fullName: { type: Type.STRING },
              idNumber: { type: Type.STRING },
              dateOfBirthOrIssue: { type: Type.STRING },
              issuePlace: { type: Type.STRING },
              address: { type: Type.STRING },
              companyName: { type: Type.STRING },
              taxId: { type: Type.STRING },
              representative: { type: Type.STRING },
              position: { type: Type.STRING },
              charterCapital: { type: Type.STRING },
              businessLines: { type: Type.STRING },
              summary: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        extracted: {
          docKind: parsed.docKind === 'gpkd' ? 'gpkd' : 'cccd',
          fullName: String(parsed.fullName || ''),
          idNumber: String(parsed.idNumber || ''),
          dateOfBirthOrIssue: String(parsed.dateOfBirthOrIssue || ''),
          issuePlace: String(parsed.issuePlace || ''),
          address: String(parsed.address || ''),
          companyName: String(parsed.companyName || ''),
          taxId: String(parsed.taxId || ''),
          representative: String(parsed.representative || ''),
          position: String(parsed.position || ''),
          charterCapital: String(parsed.charterCapital || ''),
          businessLines: String(parsed.businessLines || ''),
          summary: String(parsed.summary || ''),
        },
      });
    } catch (error) {
      sendAiError(res, 'AI ID/GPKD Extract Error', error, 'Không thể trích xuất thông tin từ ảnh giấy tờ.');
    }
  });

  // 17. AI 1-Click Executive Email & Work Reply Composer
  app.post('/api/ai/email-draft', async (req, res) => {
    try {
      const {
        title = '',
        content = '',
        tone = 'executive',
        recipient = '',
        extraInstruction = '',
        language = 'vi',
      } = req.body ?? {};
      const trimmedContent = String(content || '').trim();
      if (!trimmedContent && !String(title || '').trim()) {
        return res.status(400).json({ error: 'Vui lòng chọn tài liệu hoặc nhập nội dung cần viết email.' });
      }
      const ai = getGeminiClient();

      const toneGuide: Record<string, string> = {
        executive: 'Trang trọng, súc tích, rõ số liệu và đề xuất phê duyệt khi gửi Ban Giám đốc / Lãnh đạo.',
        partner: 'Chuyên nghiệp, lịch thiệp, ngắn gọn, tập trung vào lợi ích và bước tiếp theo khi gửi khách hàng / đối tác.',
        bilingual: 'Song ngữ Việt - Anh chuyên nghiệp (phần tiếng Việt trước, ngăn cách rõ ràng, phần tiếng Anh chuẩn thương mại bên dưới).',
        followup: 'Lịch sự, rõ ràng mốc thời gian và hành động cần phản hồi để nhắc việc nội bộ hoặc đối tác.',
      };

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Bạn là trợ lý thư ký điều hành cấp cao tại Việt Nam. Hãy soạn một email công việc hoàn chỉnh dựa trên tài liệu/ghi chú dưới đây.
Ngôn ngữ ưu tiên: ${tone === 'bilingual' ? 'Song ngữ Việt - Anh' : language === 'en' ? 'English' : 'Tiếng Việt'}.
Văn phong: ${toneGuide[String(tone)] || toneGuide.executive}
Người nhận: ${String(recipient || 'Quý Anh/Chị / Ban Giám đốc')}
Yêu cầu bổ sung: ${String(extraInstruction || 'Không có')}
Tiêu đề tài liệu nguồn: ${String(title || 'Tài liệu công việc')}
Nội dung nguồn:
${trimmedContent.slice(0, 7500)}

Trả về JSON đúng schema gồm:
- subject: Tiêu đề email rõ ràng, chuyên nghiệp.
- body: Nội dung email hoàn chỉnh (có lời chào, tóm tắt ý chính, đề xuất/hành động, lời cảm ơn và chữ ký mẫu).
- keyPoints: Mảng 3-5 gạch đầu dòng điểm mấu chốt cần lưu ý.
- suggestedDeadline: Mốc thời gian phản hồi gợi ý (nếu có trong nội dung hoặc đề xuất hợp lý).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              body: { type: Type.STRING },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedDeadline: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        draft: {
          subject: String(parsed.subject || `[VinaOffice] ${title || 'Cập nhật công việc'}`),
          body: String(parsed.body || ''),
          keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String) : [],
          suggestedDeadline: String(parsed.suggestedDeadline || ''),
        },
      });
    } catch (error) {
      sendAiError(res, 'AI Email Draft Error', error, 'Không thể soạn email tự động lúc này.');
    }
  });

  // 18. AI VAT Invoice PDF/Image Scanner for VinaSheet Tax Ledger
  app.post('/api/ai/vat-invoice-scan', async (req, res) => {
    try {
      const { fileBase64, mimeType = 'application/pdf', fileName = 'invoice.pdf', language = 'vi' } = req.body ?? {};
      if (!fileBase64 || typeof fileBase64 !== 'string') {
        return res.status(400).json({ error: 'Vui lòng tải lên file hóa đơn PDF hoặc ảnh chụp hóa đơn GTGT.' });
      }
      const cleanBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType || 'application/pdf'),
                data: cleanBase64,
              },
            },
            {
              text: `Bạn là kế toán thuế chuyên nghiệp tại Việt Nam. Hãy trích xuất chính xác thông tin từ Hóa đơn Giá trị gia tăng (GTGT / VAT) này (tên file: ${fileName}, ngôn ngữ ghi chú: ${language}).
Trả về JSON đúng schema:
- invoiceSymbol: Ký hiệu hóa đơn (VD: 1C26TAA, 1K25TYY)
- invoiceNumber: Số hóa đơn (VD: 00001234)
- issueDate: Ngày lập hóa đơn định dạng DD/MM/YYYY
- sellerName: Tên đơn vị bán hàng đầy đủ
- sellerTaxCode: Mã số thuế bên bán (chỉ chữ số và dấu gạch ngang nếu có)
- buyerName: Tên đơn vị mua hàng
- buyerTaxCode: Mã số thuế bên mua
- description: Tóm tắt ngắn gọn hàng hóa / dịch vụ chính trên hóa đơn
- subtotal: Cộng tiền hàng chưa thuế (số nguyên VNĐ, không dấu phẩy)
- vatRate: Thuế suất GTGT dạng số (VD: 8, 10, 5, 0)
- vatAmount: Tiền thuế GTGT (số nguyên VNĐ)
- totalAmount: Tổng cộng tiền thanh toán (số nguyên VNĐ)
- notes: Ghi chú bất thường nếu có (VD: mờ số, không chịu thuế, chiết khấu thương mại).
Không bịa số liệu; trường số không có trả về 0, trường chữ không có trả về "".`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              invoiceSymbol: { type: Type.STRING },
              invoiceNumber: { type: Type.STRING },
              issueDate: { type: Type.STRING },
              sellerName: { type: Type.STRING },
              sellerTaxCode: { type: Type.STRING },
              buyerName: { type: Type.STRING },
              buyerTaxCode: { type: Type.STRING },
              description: { type: Type.STRING },
              subtotal: { type: Type.NUMBER },
              vatRate: { type: Type.NUMBER },
              vatAmount: { type: Type.NUMBER },
              totalAmount: { type: Type.NUMBER },
              notes: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        invoice: {
          fileName: String(fileName || 'invoice'),
          invoiceSymbol: String(parsed.invoiceSymbol || ''),
          invoiceNumber: String(parsed.invoiceNumber || ''),
          issueDate: String(parsed.issueDate || ''),
          sellerName: String(parsed.sellerName || ''),
          sellerTaxCode: String(parsed.sellerTaxCode || ''),
          buyerName: String(parsed.buyerName || ''),
          buyerTaxCode: String(parsed.buyerTaxCode || ''),
          description: String(parsed.description || ''),
          subtotal: Number(parsed.subtotal) || 0,
          vatRate: Number(parsed.vatRate) || 0,
          vatAmount: Number(parsed.vatAmount) || 0,
          totalAmount: Number(parsed.totalAmount) || 0,
          notes: String(parsed.notes || ''),
        },
      });
    } catch (error) {
      sendAiError(res, 'AI VAT Invoice Scan Error', error, 'Không thể trích xuất dữ liệu từ hóa đơn GTGT.');
    }
  });

  // 19. AI Vietnamese Legal Contract Risk Auditor
  app.post('/api/ai/legal-contract-audit', async (req, res) => {
    try {
      const {
        title = '',
        content = '',
        contractType = 'service',
        partyRole = 'buyer',
        language = 'vi',
      } = req.body ?? {};
      const trimmed = String(content || '').trim();
      if (!trimmed) {
        return res.status(400).json({ error: 'Vui lòng chọn tài liệu hoặc dán nội dung hợp đồng cần thẩm định.' });
      }
      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Bạn là Luật sư tư vấn hợp đồng doanh nghiệp cấp cao tại Việt Nam, am hiểu sâu Bộ luật Dân sự 2015, Luật Thương mại 2005, Bộ luật Lao động 2019 và Luật Doanh nghiệp 2020.
Hãy rà soát rủi ro pháp lý cho hợp đồng dưới đây:
- Tiêu đề: ${String(title || 'Hợp đồng')}
- Loại hợp đồng: ${String(contractType)}
- Vai trò bên cần bảo vệ quyền lợi: ${String(partyRole)}
- Ngôn ngữ phản hồi: ${language === 'en' ? 'English (with Vietnamese legal citations)' : 'Tiếng Việt'}

Nội dung hợp đồng:
${trimmed.slice(0, 12000)}

Hãy phân tích kỹ các rủi ro thực tế như: mức phạt vi phạm vượt trần 8% theo Điều 301 Luật Thương mại 2005, thiếu điều khoản bất khả kháng, bất cân xứng nghĩa vụ thanh toán/nghiệm thu, thẩm quyền người ký/đại diện pháp luật, thiếu giới hạn bồi thường thiệt hại, thiếu điều khoản bảo mật/sở hữu trí tuệ, đơn phương chấm dứt hợp đồng không rõ thời hạn báo trước.
Trả về JSON đúng schema gồm:
- overallRiskLevel: "high" | "medium" | "low"
- executiveSummary: Tóm tắt đánh giá tổng quan 2-4 câu sắc bén.
- missingClauses: Danh sách 3-6 điều khoản quan trọng đang bị thiếu.
- findings: Mảng 3-8 điểm rủi ro cụ thể, mỗi điểm có: clauseTitle, severity ("high"|"medium"|"low"), legalBasis (căn cứ điều luật VN cụ thể), excerpt (trích nguyên văn đoạn rủi ro trong hợp đồng hoặc mô tả vị trí), issue (phân tích rủi ro thực tế), safeRewrite (câu chữ đề xuất sửa đổi đầy đủ, có thể chèn thẳng vào hợp đồng).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallRiskLevel: { type: Type.STRING },
              executiveSummary: { type: Type.STRING },
              missingClauses: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    clauseTitle: { type: Type.STRING },
                    severity: { type: Type.STRING },
                    legalBasis: { type: Type.STRING },
                    excerpt: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    safeRewrite: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        audit: {
          overallRiskLevel:
            parsed.overallRiskLevel === 'high' || parsed.overallRiskLevel === 'low'
              ? parsed.overallRiskLevel
              : 'medium',
          executiveSummary: String(parsed.executiveSummary || ''),
          missingClauses: Array.isArray(parsed.missingClauses) ? parsed.missingClauses.map(String) : [],
          findings: Array.isArray(parsed.findings)
            ? parsed.findings.map((f: Record<string, unknown>) => ({
                clauseTitle: String(f.clauseTitle || ''),
                severity: f.severity === 'high' || f.severity === 'low' ? f.severity : 'medium',
                legalBasis: String(f.legalBasis || ''),
                excerpt: String(f.excerpt || ''),
                issue: String(f.issue || ''),
                safeRewrite: String(f.safeRewrite || ''),
              }))
            : [],
        },
      });
    } catch (error) {
      sendAiError(res, 'AI Legal Contract Audit Error', error, 'Không thể thẩm định rủi ro hợp đồng lúc này.');
    }
  });

  // 20. AI VinaDoc / VinaSheet to VinaSlide Deck Converter
  app.post('/api/ai/doc-to-slides', async (req, res) => {
    try {
      const {
        title = '',
        content = '',
        sourceType = 'word',
        slideCount = 6,
        audience = 'Ban Giám đốc',
        language = 'vi',
      } = req.body ?? {};
      const trimmed = String(content || '').trim();
      if (!trimmed && !String(title || '').trim()) {
        return res.status(400).json({ error: 'Vui lòng chọn tài liệu VinaDoc/VinaSheet hoặc nhập nội dung nguồn.' });
      }
      const targetCount = Math.min(10, Math.max(4, Number(slideCount) || 6));
      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Bạn là chuyên gia thiết kế bài thuyết trình doanh nghiệp cấp cao (phong cách McKinsey / BCG gọn gàng, giàu số liệu).
Hãy chuyển đổi tài liệu nguồn (${sourceType}) dưới đây thành đúng ${targetCount} slide thuyết trình chuyên nghiệp cho đối tượng: ${String(audience)}.
Ngôn ngữ: ${language === 'en' ? 'English' : 'Tiếng Việt'}.
Tiêu đề nguồn: ${String(title || 'Báo cáo tổng hợp')}
Nội dung nguồn:
${trimmed.slice(0, 10000)}

Quy tắc thiết kế:
- Slide 1 luôn có layout="title" (tiêu đề chính + subtitle gọn súc tích).
- Phải có ít nhất 1 slide layout="kpi" trích 3 chỉ số định lượng nổi bật từ tài liệu (mỗi KPI có label, value, delta).
- Phải có ít nhất 1 slide layout="two-column" so sánh hoặc phân nhóm (leftHeading, leftBullets, rightHeading, rightBullets).
- Các slide khác dùng layout="bullets" (3-5 ý ngắn dưới 18 từ/ý) hoặc layout="quote" (thông điệp kết luận hành động).
- Mỗi slide bắt buộc có speakerNotes (2-3 câu lời dẫn tự nhiên cho người thuyết trình).
Trả về JSON đúng schema.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deckTitle: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    layout: { type: Type.STRING },
                    bullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    kpis: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          value: { type: Type.STRING },
                          delta: { type: Type.STRING },
                        },
                      },
                    },
                    leftHeading: { type: Type.STRING },
                    leftBullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    rightHeading: { type: Type.STRING },
                    rightBullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    speakerNotes: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        deckTitle: String(parsed.deckTitle || title || 'Bài thuyết trình VinaSlide'),
        slides: Array.isArray(parsed.slides) ? parsed.slides : [],
      });
    } catch (error) {
      sendAiError(res, 'AI Doc-to-Slides Error', error, 'Không thể tạo bộ slide thuyết trình lúc này.');
    }
  });

  // 21. AI Student Study Assistant: Lecture PDF/Text Summarizer + Flashcards + Quiz
  app.post('/api/ai/study-assistant', async (req, res) => {
    try {
      const {
        title = '',
        content = '',
        fileBase64 = '',
        mimeType = 'application/pdf',
        cardCount = 8,
        language = 'vi',
      } = req.body ?? {};
      const trimmed = String(content || '').trim();
      if (!trimmed && !fileBase64) {
        return res.status(400).json({ error: 'Vui lòng tải lên bài giảng PDF/ảnh hoặc dán nội dung môn học.' });
      }
      const ai = getGeminiClient();
      const targetCards = Math.min(14, Math.max(4, Number(cardCount) || 8));

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
      if (fileBase64 && typeof fileBase64 === 'string') {
        const cleanBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
        parts.push({
          inlineData: {
            mimeType: String(mimeType || 'application/pdf'),
            data: cleanBase64,
          },
        });
      }
      parts.push({
        text: `Bạn là trợ giảng đại học xuất sắc giúp học sinh & sinh viên ôn thi hiệu quả.
Hãy đọc kỹ tài liệu/bài giảng dưới đây (${String(title || 'Bài giảng')}) và tạo bộ tài liệu ôn tập bằng ${language === 'en' ? 'English' : 'Tiếng Việt'}:
${trimmed ? `Nội dung đính kèm:\n${trimmed.slice(0, 11000)}` : 'Phân tích trực tiếp nội dung từ tệp bài giảng đính kèm.'}

Trả về JSON đúng schema gồm:
- topicTitle: Tên chủ đề môn học ngắn gọn
- executiveSummary: Đoạn tóm tắt tổng quan 3-4 câu dễ hiểu
- keyTakeaways: Mảng 5-7 ý cốt lõi cần nhớ khi đi thi
- flashcards: Đúng ${targetCards} thẻ ôn tập (front: câu hỏi / khái niệm ngắn gọn; back: giải thích súc tích, dễ thuộc kèm ví dụ nếu có; tag: tên mục kiến thức)
- quiz: 4 câu hỏi trắc nghiệm ôn thi (question, options: mảng đúng 4 đáp án A/B/C/D, correctIndex: số 0..3, explanation: giải thích vì sao đúng).`,
      });

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topicTitle: { type: Type.STRING },
              executiveSummary: { type: Type.STRING },
              keyTakeaways: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    tag: { type: Type.STRING },
                  },
                },
              },
              quiz: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        studyPack: {
          topicTitle: String(parsed.topicTitle || title || 'Bộ ôn tập AI'),
          executiveSummary: String(parsed.executiveSummary || ''),
          keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways.map(String) : [],
          flashcards: Array.isArray(parsed.flashcards)
            ? parsed.flashcards.map((c: Record<string, unknown>, idx: number) => ({
                id: `fc_${Date.now()}_${idx}`,
                front: String(c.front || ''),
                back: String(c.back || ''),
                tag: String(c.tag || 'Kiến thức'),
              }))
            : [],
          quiz: Array.isArray(parsed.quiz)
            ? parsed.quiz.map((q: Record<string, unknown>, idx: number) => ({
                id: `qz_${Date.now()}_${idx}`,
                question: String(q.question || ''),
                options: Array.isArray(q.options) ? q.options.map(String).slice(0, 4) : [],
                correctIndex: Math.min(3, Math.max(0, Number(q.correctIndex) || 0)),
                explanation: String(q.explanation || ''),
              }))
            : [],
        },
      });
    } catch (error) {
      sendAiError(res, 'AI Study Assistant Error', error, 'Không thể tóm tắt bài giảng và tạo flashcard lúc này.');
    }
  });

  // 22. AI Voice-to-Form: Turn 1 spoken/typed natural sentence into a structured VN office document
  app.post('/api/ai/voice-to-form', async (req, res) => {
    try {
      const { transcript = '', formType = 'auto', language = 'vi' } = req.body ?? {};
      const cleaned = String(transcript || '').trim();
      if (!cleaned) {
        return res.status(400).json({ error: 'Vui lòng nói hoặc nhập yêu cầu cần tạo biểu mẫu.' });
      }
      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Bạn là thư ký hành chính chuyên nghiệp tại Việt Nam. Hãy phân tích câu yêu cầu tự nhiên sau thành dữ liệu biểu mẫu chuẩn để sinh văn bản Nghị định 30/2020/NĐ-CP:
Loại mẫu ưu tiên: ${String(formType)} ("auto" | "advance" | "payment" | "leave" | "proposal" | "dispatch")
Ngôn ngữ: ${language === 'en' ? 'English' : 'Tiếng Việt'}
Câu yêu cầu gốc:
"${cleaned.slice(0, 3000)}"

Trả về JSON đúng schema:
- formType: chọn 1 trong: "advance" (Giấy đề nghị tạm ứng), "payment" (Giấy đề nghị thanh toán), "leave" (Đơn xin nghỉ phép), "proposal" (Tờ trình đề xuất), "dispatch" (Công văn thông báo).
- docTitle: Tên văn bản súc tích (VD: "Giấy đề nghị tạm ứng công tác Đà Nẵng").
- requesterName: Họ tên người đề nghị (nếu không nói rõ trả về "").
- department: Phòng ban / bộ phận (VD: "Phòng Kinh doanh").
- recipient: Kính gửi ai (VD: "Ban Giám đốc & Phòng Kế toán").
- amountVnd: Số tiền VNĐ dạng số nguyên (VD: "15 triệu" -> 15000000, "4 triệu 8" -> 4800000; nếu không có tiền trả về 0).
- dateRangeOrDeadline: Thời gian / hạn hoàn ứng / ngày nghỉ (VD: "Hoàn ứng trước 30/05/2026" hoặc "Từ 18/05 đến 20/05/2026").
- purpose: Nội dung / lý do chi tiết đã viết lại mạch lạc, chuẩn hành chính.
- items: Mảng các hạng mục chi tiết (nếu có, mỗi mục có description và amount dạng số).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              formType: { type: Type.STRING },
              docTitle: { type: Type.STRING },
              requesterName: { type: Type.STRING },
              department: { type: Type.STRING },
              recipient: { type: Type.STRING },
              amountVnd: { type: Type.NUMBER },
              dateRangeOrDeadline: { type: Type.STRING },
              purpose: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    description: { type: Type.STRING },
                    amount: { type: Type.NUMBER },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        form: {
          formType: String(parsed.formType || 'proposal'),
          docTitle: String(parsed.docTitle || 'Văn bản Hành chính Mới'),
          requesterName: String(parsed.requesterName || ''),
          department: String(parsed.department || 'Phòng Hành chính - Tổng hợp'),
          recipient: String(parsed.recipient || 'Ban Giám đốc'),
          amountVnd: Number(parsed.amountVnd) || 0,
          dateRangeOrDeadline: String(parsed.dateRangeOrDeadline || ''),
          purpose: String(parsed.purpose || cleaned),
          items: Array.isArray(parsed.items)
            ? parsed.items.map((it: Record<string, unknown>) => ({
                description: String(it.description || ''),
                amount: Number(it.amount) || 0,
              }))
            : [],
        },
      });
    } catch (error) {
      sendAiError(res, 'AI Voice-to-Form Error', error, 'Không thể bóc tách dữ liệu biểu mẫu lúc này.');
    }
  });

  // 23. AI Bilingual 2-Column Legal Contract / Document Translator (Ultra-Fast)
  app.post('/api/ai/bilingual-contract', async (req, res) => {
    try {
      const {
        title = '',
        content = '',
        sourceLang = 'vi',
        targetLang = 'en',
        fastMode = false,
      } = req.body ?? {};
      const cleaned = String(content || '').trim();
      if (!cleaned) {
        return res.status(400).json({ error: 'Vui lòng chọn tài liệu hoặc dán nội dung hợp đồng cần dịch song ngữ.' });
      }

      const lines = cleaned
        .slice(0, 12000)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      let secCount = 0;
      const parsedRows = lines.map((line, i) => {
        const m = line.match(/^(Điều\s+\d+|Article\s+\d+|Section\s+\d+|Mục\s+\d+|Chương\s+[IVX\d]+|\d+\.\d*\.?)/i);
        const clauseNo =
          i === 0 && !m && line.length < 140
            ? 'Tiêu đề / Title'
            : m
            ? m[1].replace(/\.$/, '')
            : `Mục ${++secCount}`;
        return { clauseNo, text: line };
      });
      const leftTitle = String(title || 'HỢP ĐỒNG').toUpperCase();

      const langLabels: Record<string, string> = {
        vi: 'Vietnamese (Legal)',
        en: 'Commercial & Legal English',
        ja: 'Business Legal Japanese',
        ko: 'Business Legal Korean',
        zh: 'Business Legal Simplified Chinese',
      };

      if (!fastMode) {
        try {
          const ai = getGeminiClient();
          const numberedInput = parsedRows.map((r, i) => `[${i}] ${r.text}`).join('\n');
          const aiPromise = ai.models.generateContent({
            model: MODEL,
            contents: `Translate the title and EVERY numbered clause below from ${
              langLabels[String(sourceLang)] || 'Vietnamese'
            } to ${langLabels[String(targetLang)] || 'English'}.
Preserve numbers, amounts, tax IDs, dates, and legal terminology accurately.
Do NOT repeat the source text. Return ONLY JSON with:
- rightTitle: translated title
- translations: array of EXACTLY ${parsedRows.length} translated strings in order [0..${parsedRows.length - 1}].

Title: ${String(title || 'Hợp đồng')}
Clauses:
${numberedInput}`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  rightTitle: { type: Type.STRING },
                  translations: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
              },
            },
          });

          const response = await Promise.race([
            aiPromise,
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('AI timeout')), 7500)),
          ]);

          const rawJson = (response.text || '{}').trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
          const parsed = JSON.parse(rawJson || '{}');
          const translations: string[] = Array.isArray(parsed.translations) ? parsed.translations.map(String) : [];
          if (translations.length > 0) {
            return res.json({
              engine: MODEL,
              bilingual: {
                leftTitle,
                rightTitle: String(parsed.rightTitle || `${leftTitle} (${String(targetLang).toUpperCase()})`).toUpperCase(),
                clauses: parsedRows.map((row, idx) => ({
                  clauseNo: row.clauseNo,
                  leftText: row.text,
                  rightText: (translations[idx] || '').trim() || row.text,
                })),
              },
            });
          }
        } catch (aiErr) {
          console.warn('[Bilingual Contract] Switching to ultra-fast batched cloud translator:', aiErr);
        }
      }

      // Ultra-fast 1-request batched parallel fallback (~0.5s total)
      const mapCode = (code: string) => (code === 'zh' ? 'zh-CN' : code);
      const translateSingle = async (txt: string): Promise<string> => {
        const s = txt.trim();
        if (!s || sourceLang === targetLang) return s;
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
          mapCode(String(sourceLang))
        )}&tl=${encodeURIComponent(mapCode(String(targetLang)))}&dt=t&q=${encodeURIComponent(s)}`;
        const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const d = (await r.json()) as unknown[];
        if (!Array.isArray(d) || !Array.isArray(d[0])) return s;
        return (d[0] as unknown[])
          .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
          .join('')
          .trim();
      };

      const allInputs = [String(title || 'Hợp đồng'), ...parsedRows.map((r) => r.text)];
      const SEP = '\n[[[SEG]]]\n';
      const batches: { indices: number[]; joined: string }[] = [];
      let curIdx: number[] = [];
      let curParts: string[] = [];
      let curLen = 0;
      for (let i = 0; i < allInputs.length; i += 1) {
        const t = allInputs[i].slice(0, 2800);
        if (curParts.length > 0 && curLen + t.length + SEP.length > 3200) {
          batches.push({ indices: curIdx, joined: curParts.join(SEP) });
          curIdx = [];
          curParts = [];
          curLen = 0;
        }
        curIdx.push(i);
        curParts.push(t);
        curLen += t.length + SEP.length;
      }
      if (curParts.length > 0) batches.push({ indices: curIdx, joined: curParts.join(SEP) });

      const translatedAll = new Array<string>(allInputs.length).fill('');
      await Promise.all(
        batches.map(async (b) => {
          try {
            const out = await translateSingle(b.joined);
            const parts = out.split(/\s*\[\[\[\s*SEG\s*\]\]\]\s*/i);
            if (parts.length === b.indices.length) {
              b.indices.forEach((origI, j) => {
                translatedAll[origI] = (parts[j] || '').trim() || allInputs[origI];
              });
              return;
            }
          } catch {
            // fallback parallel per item
          }
          await Promise.all(
            b.indices.map(async (origI) => {
              try {
                translatedAll[origI] = await translateSingle(allInputs[origI].slice(0, 2800));
              } catch {
                translatedAll[origI] = allInputs[origI];
              }
            })
          );
        })
      );

      const rightTitle = (translatedAll[0] || `${leftTitle} (${String(targetLang).toUpperCase()})`).toUpperCase();
      const clauses = parsedRows.map((row, idx) => ({
        clauseNo: row.clauseNo,
        leftText: row.text,
        rightText: translatedAll[idx + 1] || row.text,
      }));

      return res.json({
        engine: 'cloud_translate_fast',
        bilingual: { leftTitle, rightTitle, clauses },
      });
    } catch (error) {
      sendAiError(res, 'AI Bilingual Contract Error', error, 'Không thể dịch song ngữ 2 cột lúc này.');
    }
  });

  // 8. Chat-to-Action & Brief Extractor (Zalo / Slack / Email thread -> Decisions + Action Table + Open Questions)
  app.post('/api/ai/chat-to-action', async (req, res) => {
    try {
      const { text = '', contextTitle = '', lang = 'vi' } = req.body || {};
      const cleaned = String(text || '').trim();
      if (!cleaned) {
        return res.status(400).json({ error: 'Vui lòng dán đoạn hội thoại Zalo / Email cần tóm tắt chốt việc.' });
      }
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Bạn là trợ lý thư ký văn phòng Việt Nam chuyên phân tích chuỗi tin nhắn Zalo/Email/Slack dài.
Hãy đọc kỹ đoạn hội thoại sau và trích xuất chính xác, ngắn gọn, không bịa đặt thông tin:
- Tiêu đề ngữ cảnh (nếu có): ${String(contextTitle || '').slice(0, 160)}
- Ngôn ngữ đầu ra: ${lang === 'en' ? 'English' : 'Tiếng Việt'}
- Nội dung hội thoại:
${cleaned.slice(0, 14000)}

Trả về JSON theo đúng schema:
- summaryTitle: tiêu đề ngắn gọn của biên bản chốt việc
- decisions: mảng các quyết định / phương án đã chốt
- actionItems: mảng đầu việc gồm task (nội dung việc), owner (người phụ trách hoặc "Chưa chỉ định"), deadline (hạn chót hoặc "Chưa chốt"), priority ("Cao" | "Trung bình" | "Thấp")
- openQuestions: mảng các câu hỏi / vướng mắc còn bỏ ngỏ cần xác nhận thêm`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summaryTitle: { type: Type.STRING },
              decisions: { type: Type.ARRAY, items: { type: Type.STRING } },
              actionItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    task: { type: Type.STRING },
                    owner: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    priority: { type: Type.STRING },
                  },
                },
              },
              openQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        brief: {
          summaryTitle: String(parsed.summaryTitle || contextTitle || 'Biên bản Chốt việc từ Hội thoại'),
          decisions: Array.isArray(parsed.decisions) ? parsed.decisions.map(String).filter(Boolean) : [],
          actionItems: Array.isArray(parsed.actionItems)
            ? parsed.actionItems.map((item: Record<string, unknown>) => ({
                task: String(item.task || ''),
                owner: String(item.owner || 'Chưa chỉ định'),
                deadline: String(item.deadline || 'Chưa chốt'),
                priority: String(item.priority || 'Trung bình'),
              })).filter((x: { task: string }) => x.task)
            : [],
          openQuestions: Array.isArray(parsed.openQuestions) ? parsed.openQuestions.map(String).filter(Boolean) : [],
        },
      });
    } catch (error) {
      sendAiError(res, 'AI Chat-to-Action Error', error, 'Không thể tóm tắt hội thoại lúc này.');
    }
  });

  // 9. Weekly Logbook & 1-1 Check-in -> Executive Monthly Report Synthesizer
  app.post('/api/ai/weekly-to-monthly', async (req, res) => {
    try {
      const { monthLabel = '', author = '', department = '', entries = [], lang = 'vi' } = req.body || {};
      if (!Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ error: 'Vui lòng nhập ít nhất 1 báo cáo tuần để tổng hợp báo cáo tháng.' });
      }
      const serialized = entries
        .slice(0, 8)
        .map(
          (e: Record<string, unknown>, idx: number) =>
            `--- ${String(e.weekLabel || `Tuần ${idx + 1}`)} ---\nĐã hoàn thành: ${String(e.done || '')}\nVướng mắc / Rủi ro: ${String(e.blockers || '')}\nKế hoạch tiếp theo: ${String(e.nextPlan || '')}\nGhi chú 1-1: ${String(e.oneOnOne || '')}`
        )
        .join('\n\n');

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Bạn là trợ lý điều hành chuyên tổng hợp các báo cáo công việc tuần & ghi chú họp 1-1 thành Báo cáo Tổng kết Tháng sắc sảo trình Ban Giám đốc.
- Kỳ báo cáo: ${String(monthLabel || 'Tháng hiện tại')}
- Nhân sự: ${String(author || 'Nhân sự')} — Phòng ban: ${String(department || 'Chuyên môn')}
- Ngôn ngữ đầu ra: ${lang === 'en' ? 'English' : 'Tiếng Việt'}
- Dữ liệu các tuần:
${serialized.slice(0, 14000)}

Trả về JSON theo đúng schema:
- executiveSummary: 2-3 câu tóm lược bức tranh kết quả nổi bật nhất trong tháng
- keyAchievements: mảng 4-7 thành tựu / kết quả chính đã hoàn thành (gộp trùng, ưu tiên kết quả định lượng)
- challengesAndRisks: mảng các vướng mắc, tồn đọng và đề xuất tháo gỡ
- nextMonthPriorities: mảng 3-6 mục tiêu trọng tâm cho tháng tới`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              keyAchievements: { type: Type.ARRAY, items: { type: Type.STRING } },
              challengesAndRisks: { type: Type.ARRAY, items: { type: Type.STRING } },
              nextMonthPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        summary: {
          executiveSummary: String(parsed.executiveSummary || ''),
          keyAchievements: Array.isArray(parsed.keyAchievements) ? parsed.keyAchievements.map(String).filter(Boolean) : [],
          challengesAndRisks: Array.isArray(parsed.challengesAndRisks) ? parsed.challengesAndRisks.map(String).filter(Boolean) : [],
          nextMonthPriorities: Array.isArray(parsed.nextMonthPriorities) ? parsed.nextMonthPriorities.map(String).filter(Boolean) : [],
        },
      });
    } catch (error) {
      sendAiError(res, 'AI Weekly-to-Monthly Error', error, 'Không thể tổng hợp báo cáo tháng bằng AI lúc này.');
    }
  });

  // 10. VinaKnowledge — Grounded Corpus Q&A with Exact Citations
  app.post('/api/ai/knowledge', async (req, res) => {
    try {
      const { question = '', chunks = [], lang = 'vi' } = req.body || {};
      const cleanQuestion = String(question || '').trim();
      const safeChunks = Array.isArray(chunks) ? chunks.slice(0, 24) : [];
      if (!cleanQuestion) {
        return res.status(400).json({ error: lang === 'en' ? 'Please enter a question.' : 'Vui lòng nhập câu hỏi cần tra cứu.' });
      }
      if (safeChunks.length === 0) {
        return res.status(400).json({ error: lang === 'en' ? 'No document content found to search.' : 'Chưa có nội dung tài liệu nào trong kho để tra cứu.' });
      }

      const serializedCorpus = safeChunks
        .map(
          (c: Record<string, unknown>, idx: number) =>
            `[REF_${idx + 1}] docId="${String(c.docId || '')}" | title="${String(c.docTitle || '')}" | type="${String(c.docType || '')}" | location="${String(c.locationLabel || '')}"\n${String(c.snippet || '').slice(0, 1400)}`
        )
        .join('\n\n---\n\n');

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Bạn là trợ lý VinaKnowledge chuyên tra cứu toàn bộ kho tài liệu nội bộ của doanh nghiệp.
Chỉ sử dụng thông tin có trong các đoạn tài liệu [REF_1..N] bên dưới để trả lời câu hỏi, KHÔNG bịa đặt dữ kiện ngoài tài liệu.
Ngôn ngữ trả lời: ${lang === 'en' ? 'English' : 'Tiếng Việt'}.

CÂU HỎI: ${cleanQuestion}

KHO TÀI LIỆU:
${serializedCorpus}

Trả về JSON chuẩn gồm:
- answer: Câu trả lời rõ ràng, có cấu trúc gạch đầu dòng ngắn gọn và dẫn chiếu số liệu/tên điều khoản nếu có.
- citations: Mảng các trích dẫn thực sự dùng để trả lời, gồm docId, docTitle, locationLabel, excerpt (đoạn trích ngắn nguyên văn <= 220 ký tự), relevanceNote (1 câu ngắn giải thích liên quan).
- followUps: 2-3 câu hỏi gợi ý tiếp theo phù hợp ngữ cảnh.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              citations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    docId: { type: Type.STRING },
                    docTitle: { type: Type.STRING },
                    locationLabel: { type: Type.STRING },
                    excerpt: { type: Type.STRING },
                    relevanceNote: { type: Type.STRING },
                  },
                },
              },
              followUps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        answer: String(parsed.answer || ''),
        citations: Array.isArray(parsed.citations) ? parsed.citations : [],
        followUps: Array.isArray(parsed.followUps) ? parsed.followUps.map(String).filter(Boolean) : [],
      });
    } catch (error) {
      sendAiError(res, 'VinaKnowledge AI Error', error, 'Không thể truy vấn kho tài liệu bằng AI lúc này.');
    }
  });

  // 11. Mobile-to-Desktop QR Document Capture & Structured OCR
  app.post('/api/ai/phone-scan', async (req, res) => {
    try {
      const { imageBase64 = '', mimeType = 'image/jpeg', scanType = 'invoice', lang = 'vi' } = req.body || {};
      const rawBase64 = String(imageBase64 || '').trim();
      if (!rawBase64) {
        return res.status(400).json({ error: lang === 'en' ? 'Missing image payload.' : 'Thiếu dữ liệu ảnh cần quét.' });
      }
      const cleanBase64 = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;

      const modeHint: Record<string, string> = {
        invoice: 'Hóa đơn GTGT / Biên lai bán lẻ (Số hóa đơn, Ngày, Nhà cung cấp, Mã số thuế, Tiền trước thuế, Thuế VAT, Tổng thanh toán, Diễn giải).',
        id_card: 'CCCD / CMND / Giấy phép kinh doanh (Họ tên hoặc Tên công ty, Số CCCD/MST, Ngày sinh/Ngày cấp, Địa chỉ thường trú/Trụ sở, Cơ quan cấp).',
        whiteboard: 'Bảng viết tay / Ghi chú cuộc họp (Tiêu đề, Các ý chính, Đầu việc cần làm & Người phụ trách, Hạn chót).',
        business_card: 'Danh thiếp đối tác (Họ và tên, Chức danh, Công ty, Số điện thoại, Email, Địa chỉ, Website).',
      };

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: {
          parts: [
            { inlineData: { mimeType: String(mimeType || 'image/jpeg'), data: cleanBase64 } },
            {
              text: `Bạn là hệ thống OCR & bóc tách cấu trúc văn phòng VinaOffice.
Loại tài liệu cần đọc: ${modeHint[String(scanType)] || modeHint.invoice}
Ngôn ngữ nhãn trường: ${lang === 'en' ? 'English' : 'Tiếng Việt'}.
Hãy đọc chính xác toàn bộ nội dung trong ảnh và trả về JSON theo schema:
- title: Tiêu đề ngắn gọn cho tài liệu vừa quét
- summary: 1-2 câu mô tả tóm tắt
- fields: Mảng các cặp { label, value } bóc tách chuẩn xác (chỉ ghi những gì có trong ảnh, không bịa)
- fullText: Toàn bộ văn bản sạch đã sắp xếp thành các đoạn rõ ràng để chèn thẳng vào VinaDoc.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              fields: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                },
              },
              fullText: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      return res.json({
        title: String(parsed.title || 'Tài liệu quét từ điện thoại'),
        summary: String(parsed.summary || ''),
        fields: Array.isArray(parsed.fields) ? parsed.fields : [],
        fullText: String(parsed.fullText || ''),
      });
    } catch (error) {
      sendAiError(res, 'Phone OCR Scan Error', error, 'Không thể bóc tách dữ liệu ảnh bằng AI lúc này.');
    }
  });

  // 1. Live Vietnam Enterprise Tax ID Lookup (MST -> Legal Name, Address, Status)
  app.get('/api/vn/tax-lookup', async (req, res) => {
    const rawMst = String(req.query.mst || '').trim().replace(/\s+/g, '');
    if (!/^\d{10}(-\d{3})?$/.test(rawMst)) {
      return res.status(400).json({
        ok: false,
        error: 'Mã số thuế không hợp lệ. Vui lòng nhập 10 chữ số (hoặc 10-3 cho chi nhánh, VD: 0100109106).',
      });
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const upstream = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(rawMst)}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      if (!upstream.ok) {
        return res.status(502).json({
          ok: false,
          error: `Cổng tra cứu doanh nghiệp đang tạm bận (HTTP ${upstream.status}). Vui lòng thử lại sau ít giây.`,
        });
      }

      const payload = (await upstream.json()) as {
        code?: string;
        desc?: string;
        data?: {
          id?: string;
          name?: string;
          internationalName?: string;
          shortName?: string;
          address?: string;
          status?: string;
        } | null;
      };

      if (payload.code !== '00' || !payload.data || !payload.data.name) {
        return res.status(404).json({
          ok: false,
          error: payload.desc || `Không tìm thấy doanh nghiệp mang mã số thuế ${rawMst} trên cổng dữ liệu quốc gia.`,
        });
      }

      return res.json({
        ok: true,
        taxCode: payload.data.id || rawMst,
        name: payload.data.name,
        internationalName: payload.data.internationalName || '',
        shortName: payload.data.shortName || '',
        address: payload.data.address || '',
        status: payload.data.status || 'Đang hoạt động (đã được cấp GCN ĐKT)',
        source: 'Cổng Dữ liệu Doanh nghiệp Quốc gia (VietQR Registry)',
        checkedAt: new Date().toISOString(),
      });
    } catch (error) {
      const isAbort = error instanceof Error && error.name === 'AbortError';
      return res.status(504).json({
        ok: false,
        error: isAbort
          ? 'Kết nối tới cổng tra cứu MST bị quá thời gian. Vui lòng kiểm tra mạng và thử lại.'
          : 'Không thể kết nối cổng tra cứu MST lúc này. Vui lòng thử lại sau.',
      });
    }
  });

  // 2. AI Speaker Diarization Meeting Assistant (Audio WAV or Transcript -> Speakers, Timeline, Decisions, Actions, Email)
  app.post('/api/ai/meeting-diarize', async (req, res) => {
    try {
      const {
        audioBase64,
        mimeType = 'audio/wav',
        transcriptText = '',
        meetingTitle = 'Cuộc họp Điều hành',
        attendees = '',
        language = 'vi',
      } = req.body || {};

      const ai = getGeminiClient();
      const isEn = language === 'en';
      let workingTranscript = String(transcriptText || '').trim();

      if (audioBase64 && String(audioBase64).trim().length > 80) {
        const normalized = decodeAndNormalizeAudioPayload(String(audioBase64), String(mimeType || 'audio/wav'));
        if (!normalized) {
          return res.status(400).json({
            error: isEn
              ? 'Recorded audio is too short or invalid. Please try recording again.'
              : 'Đoạn ghi âm quá ngắn hoặc không có dữ liệu âm thanh hợp lệ.',
          });
        }
        const diarizeAudioPrompt = isEn
          ? `Transcribe this meeting audio with speaker diarization. Label each speaker turn as "[MM:SS] Speaker 1:", "[MM:SS] Speaker 2:", etc. Known participants (if mentioned): ${attendees || 'not specified'}. Preserve every decision, figure, and deadline accurately.`
          : `Hãy bóc băng đoạn ghi âm cuộc họp này và PHÂN TÁCH NGƯỜI NÓI rõ ràng. Định dạng mỗi lượt phát biểu theo mẫu "[MM:SS] Người nói 1 (vai trò nếu đoán được): nội dung...". Danh sách người tham dự gợi ý: ${attendees || 'chưa chỉ định'}. Giữ nguyên số liệu, mốc thời hạn (DD/MM/YYYY) và quyết định chốt.`;

        const trRes = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: normalized.safeMime,
                  data: normalized.cleanedBase64,
                },
              },
              { text: diarizeAudioPrompt },
            ],
          },
        });
        workingTranscript = (trRes.text || '').trim();
      }

      if (!workingTranscript || workingTranscript.length < 10) {
        return res.status(400).json({
          error: isEn
            ? 'Please record/upload meeting audio or paste meeting notes before analyzing.'
            : 'Vui lòng ghi âm, tải tệp âm thanh hoặc dán nội dung cuộc họp trước khi phân tách người nói.',
        });
      }

      const analysisPrompt = isEn
        ? `Analyze the following meeting transcript for "${meetingTitle}" (Participants: ${attendees || 'Team'}). Identify distinct speakers, estimate speaking percentage for each speaker (summing to 100), produce chronological speaker segments, list confirmed decisions, extract concrete action items with owner/deadline/priority, and draft a crisp follow-up email.\n\nTranscript:\n${workingTranscript.slice(0, 22000)}`
        : `Phân tích nội dung cuộc họp "${meetingTitle}" (Thành phần tham dự: ${attendees || 'Nhóm dự án'}). Hãy phân tách rõ từng Người nói (gắn tên hoặc vai trò phù hợp như Chủ tọa/Giám đốc, Kế toán, Kỹ thuật...), ước lượng tỷ lệ % thời lượng phát biểu (tổng = 100), trích xuất dòng thời gian phát biểu, các quyết định đã chốt, bảng giao việc cụ thể (đầu việc, người phụ trách, hạn chót định dạng DD/MM/YYYY, mức ưu tiên), và soạn sẵn 1 email gửi biên bản chuyên nghiệp.\n\nNội dung cuộc họp:\n${workingTranscript.slice(0, 22000)}`;

      const structured = await ai.models.generateContent({
        model: MODEL,
        contents: analysisPrompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              speakers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    role: { type: Type.STRING },
                    speakingPct: { type: Type.NUMBER },
                  },
                },
              },
              segments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timestamp: { type: Type.STRING },
                    speaker: { type: Type.STRING },
                    role: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                },
              },
              decisions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              actionItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    task: { type: Type.STRING },
                    owner: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    priority: { type: Type.STRING },
                  },
                },
              },
              emailSubject: { type: Type.STRING },
              emailBody: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((structured.text || '{}').trim());
      return res.json({
        transcript: workingTranscript,
        summary: String(parsed.summary || ''),
        speakers: Array.isArray(parsed.speakers) ? parsed.speakers : [],
        segments: Array.isArray(parsed.segments) ? parsed.segments : [],
        decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
        actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
        emailSubject: String(parsed.emailSubject || `Biên bản họp: ${meetingTitle}`),
        emailBody: String(parsed.emailBody || ''),
      });
    } catch (error) {
      sendAiError(res, 'Meeting Diarization Error', error, 'Không thể bóc băng phân tách người nói lúc này.');
    }
  });

  // 3. Realtime Vietcombank (VCB) Official Exchange Rates Proxy (with 3-min cache + mid-market fallback)
  let vcbCache: { ts: number; payload: Record<string, unknown> } | null = null;
  const parseVcbNumber = (raw: string | undefined): number | null => {
    if (!raw) return null;
    const cleaned = raw.replace(/,/g, '').trim();
    if (!cleaned || cleaned === '-') return null;
    const num = Number(cleaned);
    return Number.isFinite(num) && num > 0 ? num : null;
  };

  app.get('/api/vn/vcb-rates', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    if (!forceRefresh && vcbCache && Date.now() - vcbCache.ts < 3 * 60 * 1000) {
      return res.json({ ...vcbCache.payload, cached: true });
    }

    const fetchWithTimeout = async (url: string, ms = 8500) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ms);
      try {
        return await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; VinaOfficeAI/1.0)',
            Accept: 'application/xml, text/xml, application/json, */*',
          },
        });
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      const vcbResp = await fetchWithTimeout(
        'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx?b=10',
        8500
      );
      if (vcbResp.ok) {
        const xml = await vcbResp.text();
        const dtMatch = xml.match(/<DateTime>([^<]+)<\/DateTime>/i);
        const updatedAt = dtMatch ? dtMatch[1].trim() : new Date().toLocaleString('vi-VN');
        const tagRegex = /<Exrate\s+([^>]+?)\/>/gi;
        const rates: {
          code: string;
          name: string;
          buy: number | null;
          transfer: number | null;
          sell: number | null;
        }[] = [];

        let m: RegExpExecArray | null;
        while ((m = tagRegex.exec(xml)) !== null) {
          const attrs = m[1];
          const getAttr = (k: string) => {
            const am = attrs.match(new RegExp(`${k}="([^"]*)"`, 'i'));
            return am ? am[1].trim() : '';
          };
          const code = getAttr('CurrencyCode').toUpperCase();
          const name = getAttr('CurrencyName').replace(/\s+/g, ' ').trim();
          const buy = parseVcbNumber(getAttr('Buy'));
          const transfer = parseVcbNumber(getAttr('Transfer'));
          const sell = parseVcbNumber(getAttr('Sell'));
          if (code && (buy || transfer || sell)) {
            rates.push({ code, name, buy, transfer, sell });
          }
        }

        if (rates.length >= 5) {
          const payload = {
            ok: true,
            source: 'Vietcombank (Ngân hàng TMCP Ngoại thương Việt Nam)',
            sourceType: 'vcb_official',
            updatedAt,
            fetchedAtIso: new Date().toISOString(),
            rates,
          };
          vcbCache = { ts: Date.now(), payload };
          return res.json(payload);
        }
      }
    } catch {
      // Fall through to live open-market fallback below
    }

    // Fallback: Live open.er-api.com market feed converted to VND if VCB XML is blocked/unreachable
    try {
      const erResp = await fetchWithTimeout('https://open.er-api.com/v6/latest/VND', 7000);
      if (erResp.ok) {
        const erJson = (await erResp.json()) as {
          time_last_update_utc?: string;
          rates?: Record<string, number>;
        };
        const rawRates = erJson.rates || {};
        const tracked: [string, string][] = [
          ['USD', 'US DOLLAR'],
          ['EUR', 'EURO'],
          ['GBP', 'POUND STERLING'],
          ['JPY', 'YEN'],
          ['AUD', 'AUSTRALIAN DOLLAR'],
          ['SGD', 'SINGAPORE DOLLAR'],
          ['THB', 'THAILAND BAHT'],
          ['KRW', 'SOUTH KOREAN WON'],
          ['CNY', 'YUAN RENMINBI'],
          ['CAD', 'CANADIAN DOLLAR'],
          ['CHF', 'SWISS FRANC'],
          ['HKD', 'HONGKONG DOLLAR'],
          ['MYR', 'MALAYSIAN RINGGIT'],
          ['TWD', 'TAIWAN DOLLAR'],
          ['INR', 'INDIAN RUPEE'],
          ['RUB', 'RUSSIAN RUBLE'],
          ['SEK', 'SWEDISH KRONA'],
          ['NOK', 'NORWEGIAN KRONE'],
          ['DKK', 'DANISH KRONE'],
          ['SAR', 'SAUDI RIAL'],
        ];
        const rates = tracked
          .filter(([code]) => typeof rawRates[code] === 'number' && rawRates[code] > 0)
          .map(([code, name]) => {
            const midVnd = 1 / rawRates[code];
            return {
              code,
              name,
              buy: Number((midVnd * 0.992).toFixed(2)),
              transfer: Number((midVnd * 0.996).toFixed(2)),
              sell: Number((midVnd * 1.008).toFixed(2)),
            };
          });
        if (rates.length > 0) {
          const payload = {
            ok: true,
            source: 'Tỷ giá Tham chiếu Liên ngân hàng (VCB XML tạm gián đoạn)',
            sourceType: 'market_fallback',
            updatedAt: erJson.time_last_update_utc || new Date().toLocaleString('vi-VN'),
            fetchedAtIso: new Date().toISOString(),
            rates,
          };
          vcbCache = { ts: Date.now(), payload };
          return res.json(payload);
        }
      }
    } catch {
      // handled below
    }

    return res.status(503).json({
      ok: false,
      error: 'Không thể tải tỷ giá Vietcombank lúc này. Vui lòng thử bấm Làm mới sau vài giây.',
    });
  });

  // 4. Realtime Weather & 7-Day Forecast Proxy (Open-Meteo — Free, Accurate WMO Data)
  app.get('/api/utils/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({ ok: false, error: 'Tọa độ địa lý không hợp lệ.' });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure` +
        `&hourly=temperature_2m,precipitation_probability,weather_code` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset` +
        `&timezone=auto&forecast_days=7`;
      const resp = await fetch(url, { signal: controller.signal });
      if (!resp.ok) {
        return res.status(502).json({ ok: false, error: 'Không thể lấy dữ liệu thời tiết từ máy chủ khí tượng.' });
      }
      const data = await resp.json();
      return res.json({ ok: true, data });
    } catch {
      return res.status(504).json({ ok: false, error: 'Kết nối dữ liệu thời tiết bị quá thời gian.' });
    } finally {
      clearTimeout(timer);
    }
  });

  // 5. Global & Vietnam City Geocoding Search (Open-Meteo Geocoding)
  app.get('/api/utils/geocode', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return res.json({ ok: true, results: [] });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=vi&format=json`;
      const resp = await fetch(url, { signal: controller.signal });
      if (!resp.ok) {
        return res.json({ ok: true, results: [] });
      }
      const json = (await resp.json()) as {
        results?: {
          id?: number;
          name: string;
          country?: string;
          country_code?: string;
          admin1?: string;
          latitude: number;
          longitude: number;
          timezone?: string;
        }[];
      };
      const results = (json.results || []).map((r) => ({
        id: String(r.id || `${r.latitude}_${r.longitude}`),
        name: r.name,
        region: [r.admin1, r.country].filter(Boolean).join(', '),
        countryCode: r.country_code || '',
        lat: r.latitude,
        lon: r.longitude,
        timezone: r.timezone || 'Asia/Ho_Chi_Minh',
      }));
      return res.json({ ok: true, results });
    } catch {
      return res.json({ ok: true, results: [] });
    } finally {
      clearTimeout(timer);
    }
  });

  // =========================================================================
  // APEX SUITE AI ENDPOINTS (VinaDoc · VinaSheet · VinaSlide · Bilingual)
  // =========================================================================

  // 1. Instant Bilingual Mirroring (Việt <-> Anh / Nhật / Hàn / Trung)
  app.post('/api/ai/apex/translate', async (req, res) => {
    try {
      const { mode, targetLang, payload } = req.body as {
        mode?: 'doc' | 'sheet' | 'slide';
        targetLang?: string;
        payload?: unknown;
      };
      if (!mode || !targetLang || !payload) {
        return res.status(400).json({ error: 'Thiếu dữ liệu cần dịch (mode, targetLang, payload).' });
      }
      const langNames: Record<string, string> = {
        en: 'English (Professional Business)',
        vi: 'Vietnamese (Tiếng Việt chuẩn hành chính & doanh nghiệp)',
        ja: 'Japanese (Polite Business Japanese / Keigo)',
        ko: 'Korean (Formal Business Korean)',
        zh: 'Simplified Chinese (Formal Business Chinese)',
      };
      const targetName = langNames[targetLang] || targetLang;
      const ai = getGeminiClient();

      if (mode === 'doc') {
        const html = String(payload).slice(0, 32000);
        const interaction = await ai.interactions.create({
          model: MODEL,
          store: false,
          system_instruction: `You are a professional legal & business document translator. Translate the HTML content into ${targetName}. STRICT RULES: Keep ALL HTML tags, attributes, table structure, numbers, dates, and currency amounts completely intact. Translate ONLY human-readable text nodes. Return valid HTML only without markdown code fences.`,
          input: html,
        });
        const translatedHtml = (interaction.output_text || '')
          .replace(/^```html\s*/i, '')
          .replace(/```$/i, '')
          .trim();
        return res.json({ ok: true, translatedHtml });
      }

      if (mode === 'sheet') {
        const entries = Array.isArray(payload) ? payload.slice(0, 180) : [];
        const interaction = await ai.interactions.create({
          model: MODEL,
          store: false,
          system_instruction: `Translate spreadsheet text labels into ${targetName}. Never modify cell coordinates. Keep short, crisp spreadsheet header style.`,
          input: JSON.stringify(entries),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      cell: { type: 'string' },
                      text: { type: 'string' },
                    },
                    required: ['cell', 'text'],
                  },
                },
              },
              required: ['items'],
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text || '{"items":[]}');
        return res.json({ ok: true, items: Array.isArray(parsed.items) ? parsed.items : [] });
      }

      // mode === 'slide'
      const slideItems = Array.isArray(payload) ? payload.slice(0, 220) : [];
      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction: `Translate presentation slide texts into ${targetName}. Preserve every id exactly. Keep wording concise and executive-ready so it fits cleanly inside slide boxes.`,
        input: JSON.stringify(slideItems),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    text: { type: 'string' },
                  },
                  required: ['id', 'text'],
                },
              },
            },
            required: ['items'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{"items":[]}');
      return res.json({ ok: true, items: Array.isArray(parsed.items) ? parsed.items : [] });
    } catch (error) {
      return sendAiError(res, 'POST /api/ai/apex/translate', error, 'Lỗi dịch song ngữ.');
    }
  });

  // 2. VinaDoc Executive Clause Q&A
  app.post('/api/ai/apex/doc-qa', async (req, res) => {
    try {
      const { docText, question, lang } = req.body as {
        docText?: string;
        question?: string;
        lang?: string;
      };
      if (!docText || !question) {
        return res.status(400).json({ error: 'Thiếu nội dung văn bản hoặc câu hỏi.' });
      }
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction:
          lang === 'en'
            ? 'You are a senior Vietnamese & international legal/business analyst. Answer the question strictly based on the provided document. Always quote the exact short excerpt (10-25 words) from the document that supports your answer, and highlight any risk or missing clause.'
            : 'Bạn là chuyên gia pháp chế & quản trị văn bản cấp cao tại Việt Nam. Hãy trả lời câu hỏi dựa chặt chẽ trên nội dung tài liệu được cung cấp, trích dẫn nguyên văn 1 đoạn ngắn (10-25 từ) có trong tài liệu làm căn cứ, và cảnh báo nếu điều khoản bị thiếu hoặc rủi ro.',
        input: `DOCUMENT:\n${String(docText).slice(0, 26000)}\n\nQUESTION: ${String(question).slice(0, 600)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: { type: 'string' },
              quotedExcerpt: { type: 'string' },
              riskLevel: { type: 'string', enum: ['low', 'medium', 'high'] },
              recommendation: { type: 'string' },
            },
            required: ['answer', 'quotedExcerpt', 'riskLevel', 'recommendation'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{}');
      return res.json({ ok: true, ...parsed });
    } catch (error) {
      return sendAiError(res, 'POST /api/ai/apex/doc-qa', error, 'Lỗi hỏi đáp trên văn bản.');
    }
  });

  // 3. VinaSheet Vietnamese Natural Language to Excel Formula (NL2Formula)
  app.post('/api/ai/apex/nl2formula', async (req, res) => {
    try {
      const { query, sheetSummary, selectedCell, lang } = req.body as {
        query?: string;
        sheetSummary?: string;
        selectedCell?: string;
        lang?: string;
      };
      if (!query) {
        return res.status(400).json({ error: 'Vui lòng nhập yêu cầu tính toán bằng tiếng Việt.' });
      }
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction: `You are an expert VinaSheet / Excel formula architect. Convert the user's natural language request into a clean Excel formula starting with "=". Supported functions include SUM, AVERAGE, COUNT, COUNTA, COUNTIF, COUNTIFS, SUMIF, SUMIFS, IF, IFS, IFERROR, MIN, MAX, MEDIAN, ROUND, VLOOKUP, XLOOKUP, INDEX, MATCH, CONCAT, LEFT, RIGHT, LEN, PMT, NPV, IRR, THUETNCN, DOCSO. Respond in ${lang === 'en' ? 'English' : 'Vietnamese'}.`,
        input: `ACTIVE CELL: ${selectedCell || 'A1'}\nSHEET CONTEXT (headers & sample rows):\n${String(sheetSummary || '').slice(0, 12000)}\n\nUSER REQUEST: ${String(query).slice(0, 600)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              formula: { type: 'string' },
              explanation: { type: 'string' },
              parts: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    token: { type: 'string' },
                    meaning: { type: 'string' },
                  },
                  required: ['token', 'meaning'],
                },
              },
              tip: { type: 'string' },
            },
            required: ['formula', 'explanation', 'parts', 'tip'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{}');
      return res.json({ ok: true, ...parsed });
    } catch (error) {
      return sendAiError(res, 'POST /api/ai/apex/nl2formula', error, 'Lỗi tạo công thức AI.');
    }
  });

  // 4. VinaSlide Apex (Tough Q&A Simulator & Adaptive 3-Minute Pitch)
  app.post('/api/ai/apex/slide-apex', async (req, res) => {
    try {
      const { mode, persona, deckSummary, lang } = req.body as {
        mode?: 'tough_qa' | 'adaptive_pitch';
        persona?: string;
        deckSummary?: string;
        lang?: string;
      };
      if (!mode || !deckSummary) {
        return res.status(400).json({ error: 'Thiếu dữ liệu bộ slide.' });
      }
      const ai = getGeminiClient();

      if (mode === 'tough_qa') {
        const interaction = await ai.interactions.create({
          model: MODEL,
          store: false,
          system_instruction: `You are acting as a demanding ${persona || 'Executive Board & VC Investor'}. Review the slide deck and generate 8 tough, realistic Q&A challenge questions that presenters often get caught off-guard by. For each question, specify which slide number it references, difficulty ('hard' or 'critical'), a sharp winning 2-sentence answer script, and one proof point to mention. Write in ${lang === 'en' ? 'English' : 'Vietnamese'}.`,
          input: String(deckSummary).slice(0, 20000),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                questions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      question: { type: 'string' },
                      slideRef: { type: 'integer' },
                      difficulty: { type: 'string', enum: ['hard', 'critical'] },
                      suggestedAnswer: { type: 'string' },
                      proofPoint: { type: 'string' },
                    },
                    required: ['question', 'slideRef', 'difficulty', 'suggestedAnswer', 'proofPoint'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text || '{"questions":[]}');
        return res.json({ ok: true, questions: Array.isArray(parsed.questions) ? parsed.questions : [] });
      }

      // mode === 'adaptive_pitch' -> condense into crisp 6-slide 3-minute executive pitch
      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction: `Distill this full presentation into a razor-sharp 6-slide 3-Minute Executive Pitch (30 seconds per slide): 1) Title & Hook, 2) Core Problem/Context, 3) Strategic Solution, 4) Key Metrics/KPIs, 5) Execution Roadmap, 6) Decision & Call to Action. Write in ${lang === 'en' ? 'English' : 'Vietnamese'}.`,
        input: String(deckSummary).slice(0, 20000),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              slides: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    subtitle: { type: 'string' },
                    bullets: { type: 'array', items: { type: 'string' } },
                    kpiValue: { type: 'string' },
                    kpiLabel: { type: 'string' },
                    speakerNotes: { type: 'string' },
                  },
                  required: ['title', 'subtitle', 'bullets', 'speakerNotes'],
                },
              },
            },
            required: ['slides'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{"slides":[]}');
      return res.json({ ok: true, slides: Array.isArray(parsed.slides) ? parsed.slides : [] });
    } catch (error) {
      return sendAiError(res, 'POST /api/ai/apex/slide-apex', error, 'Lỗi xử lý VinaSlide Apex AI.');
    }
  });


  // =========================================================================
  // VINAOFFICE <-> NEXO ERP SYNCHRONIZATION STORAGE & AUDIT TRAIL
  // =========================================================================
  const syncFilePath = path.join(deps.uploadsDir, "vinaoffice-erp-sync.json");

  interface VinaErpSyncStore {
    documents: Record<string, unknown>[];
    logs: Array<{
      id: string;
      direction: "pull_from_erp" | "push_to_erp";
      target: string;
      docId?: string;
      docTitle: string;
      summary: string;
      actor: string;
      timestamp: string;
    }>;
    updatedAt: string;
  }

  const readSyncStore = (): VinaErpSyncStore => {
    try {
      if (fs.existsSync(syncFilePath)) {
        const parsed = JSON.parse(fs.readFileSync(syncFilePath, "utf8")) as Partial<VinaErpSyncStore>;
        return {
          documents: Array.isArray(parsed.documents) ? parsed.documents : [],
          logs: Array.isArray(parsed.logs) ? parsed.logs : [],
          updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
        };
      }
    } catch {
      // fallback empty store
    }
    return { documents: [], logs: [], updatedAt: new Date().toISOString() };
  };

  const writeSyncStore = (store: VinaErpSyncStore) => {
    try {
      fs.mkdirSync(path.dirname(syncFilePath), { recursive: true });
      fs.writeFileSync(syncFilePath, JSON.stringify({ ...store, updatedAt: new Date().toISOString() }, null, 2), "utf8");
    } catch (err) {
      console.error("Failed to write vinaoffice-erp-sync.json:", err);
    }
  };

  const isValidSyncDocId = (id: unknown): id is string =>
    typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);

  app.get("/api/vinaoffice/erp-sync/state", (req, res) => {
    if (deps.requireMemberSession && !deps.requireMemberSession(req, res)) return;
    const store = readSyncStore();
    return res.json({
      ok: true,
      documents: store.documents,
      logs: store.logs.slice(0, 60),
      updatedAt: store.updatedAt,
    });
  });

  app.post("/api/vinaoffice/erp-sync/documents", (req, res) => {
    if (deps.requireMemberSession && !deps.requireMemberSession(req, res)) return;
    try {
      const docItem = req.body?.document;
      if (!docItem || typeof docItem !== "object" || !isValidSyncDocId(docItem.id)) {
        return res.status(400).json({ error: "Thiếu dữ liệu tài liệu VinaOffice hợp lệ." });
      }
      const store = readSyncStore();
      const idx = store.documents.findIndex((d) => String(d.id || "") === docItem.id);
      const stamped = {
        ...docItem,
        erpSyncedAt: new Date().toISOString(),
      };
      if (idx >= 0) {
        store.documents[idx] = stamped;
      } else {
        store.documents.unshift(stamped);
      }
      if (store.documents.length > 150) {
        store.documents = store.documents.slice(0, 150);
      }
      writeSyncStore(store);
      return res.json({ ok: true, document: stamped, totalDocuments: store.documents.length });
    } catch (err) {
      console.error("POST /api/vinaoffice/erp-sync/documents error:", err);
      return res.status(500).json({ error: "Không thể đồng bộ tài liệu VinaOffice lên máy chủ ERP." });
    }
  });

  app.delete("/api/vinaoffice/erp-sync/documents/:id", (req, res) => {
    if (deps.requireMemberSession && !deps.requireMemberSession(req, res)) return;
    try {
      const id = String(req.params.id || "");
      if (!isValidSyncDocId(id)) {
        return res.status(400).json({ error: "Mã tài liệu không hợp lệ." });
      }
      const store = readSyncStore();
      store.documents = store.documents.filter((d) => String(d.id || "") !== id);
      writeSyncStore(store);
      return res.json({ ok: true, id });
    } catch {
      return res.status(500).json({ error: "Không thể xóa tài liệu đồng bộ." });
    }
  });

  app.post("/api/vinaoffice/erp-sync/logs", (req, res) => {
    if (deps.requireMemberSession && !deps.requireMemberSession(req, res)) return;
    try {
      const { direction, target, docId, docTitle, summary, actor } = req.body ?? {};
      const store = readSyncStore();
      const entry = {
        id: `vosync_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
        direction: direction === "pull_from_erp" ? "pull_from_erp" : "push_to_erp",
        target: String(target || "erp_docs").slice(0, 64),
        docId: isValidSyncDocId(docId) ? docId : undefined,
        docTitle: String(docTitle || "Tài liệu VinaOffice").slice(0, 180),
        summary: String(summary || "Đồng bộ dữ liệu ERP").slice(0, 320),
        actor: String(actor || "Thành viên NEXO").slice(0, 100),
        timestamp: new Date().toISOString(),
      } as const;
      store.logs.unshift(entry);
      if (store.logs.length > 100) {
        store.logs = store.logs.slice(0, 100);
      }
      writeSyncStore(store);
      return res.json({ ok: true, log: entry });
    } catch {
      return res.status(500).json({ error: "Không thể ghi nhật ký đồng bộ ERP." });
    }
  });

}
