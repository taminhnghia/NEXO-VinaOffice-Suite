import firebaseConfig from '../../firebase-applet-config.json';
import {
  auth,
  db,
  googleProvider,
  OperationType,
  handleFirestoreError,
  type FirestoreErrorInfo,
} from '../firebase';

export { db, auth, googleProvider, OperationType, handleFirestoreError, type FirestoreErrorInfo };

export function formatFriendlyCloudError(error: unknown, lang: 'vi' | 'en' = 'vi'): string {
  let raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      raw = parsed.error;
    }
  } catch {
    // raw string
  }
  const lower = raw.toLowerCase();
  if (lower.includes('payload_too_large') || lower.includes('exceeds the maximum allowed size')) {
    return lang === 'vi'
      ? 'Tài liệu vượt quá giới hạn 1MB của Firestore (thường do ảnh nhúng quá lớn). Hãy nén ảnh hoặc giảm kích thước ảnh.'
      : 'Document exceeds Firestore 1MB limit (usually due to large embedded images). Please resize/compress images.';
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return lang === 'vi'
      ? 'Chế độ đồng bộ đám mây NEXO ERP đang hoạt động qua máy chủ nội bộ (Firebase rules hiện tại của NEXO không mở bảng VinaOffice).'
      : 'Synced via NEXO ERP server storage (current Firestore rules isolate VinaOffice collections).';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota exceeded')) {
    return lang === 'vi'
      ? 'Hết hạn mức đọc/ghi Firestore miễn phí trong ngày.'
      : 'Daily Firestore free-tier quota exceeded.';
  }
  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
    return lang === 'vi'
      ? 'Không thể kết nối máy chủ. Kiểm tra mạng và thử lưu lại.'
      : 'Unable to reach server. Check your network and retry.';
  }
  return lang === 'vi' ? `Lỗi đồng bộ: ${raw.slice(0, 160)}` : `Sync error: ${raw.slice(0, 160)}`;
}

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
