/**
 * Firebase Firestore connection for BANG! Online (project: bang-boardgame1).
 * The config is safe to ship in a client app: access control lives in Firestore Rules.
 */
import { initializeApp, getApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';

export const firebaseConfig = {
  apiKey: 'AIzaSyAvxcJ1DlttU1Ii3Eo0p_LByqnTb07PXb4',
  authDomain: 'bang-boardgame1.firebaseapp.com',
  projectId: 'bang-boardgame1',
  storageBucket: 'bang-boardgame1.firebasestorage.app',
  messagingSenderId: '966866159294',
  appId: '1:966866159294:web:f4abc24e2199f4035840ef',
  measurementId: 'G-87EC163LX9',
  databaseURL: 'https://bang-boardgame1-default-rtdb.asia-southeast1.firebasedatabase.app',
};

let db = null;
let realtimeDb = null;
let initError = null;

try {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  db = getFirestore(app);
  realtimeDb = getDatabase(app);
} catch (err) {
  initError = err;
  console.error('Firebase init error:', err);
}

export { db, realtimeDb, initError };

export function requireDb() {
  if (!db) {
    throw initError || new Error('Firebase chưa được khởi tạo thành công.');
  }
  return db;
}

/**
 * Translate common Realtime Database failures (presence) into actionable
 * Vietnamese guidance without mentioning Firestore collections.
 */
export function formatRealtimeError(err, actionLabel = 'cập nhật trạng thái kết nối') {
  const code = err?.code || 'unknown';
  const detail = err?.message || String(err || '');
  if (code === 'PERMISSION_DENIED' || /permission|denied/i.test(detail)) {
    return {
      text: `Không thể ${actionLabel} vì Realtime Database từ chối quyền (permission-denied). Hãy mở Firebase Console → Realtime Database → Rules và cho phép nhánh "presence".`,
      showRules: false,
    };
  }
  return {
    text: `Không thể ${actionLabel} trên Realtime Database. Hãy chắc chắn Realtime Database đã được bật (vùng asia-southeast1) và Rules cho phép nhánh "presence" (xem README). Chi tiết: ${detail}`,
    showRules: false,
  };
}

/**
 * Translate common Firestore failures into actionable Vietnamese guidance.
 */
export function formatFirestoreError(err, actionLabel = 'kết nối dữ liệu') {
  const code = err?.code || 'unknown';
  const detail = err?.message || String(err);

  if (code === 'permission-denied') {
    return {
      text: `Không thể ${actionLabel} vì Firestore từ chối quyền truy cập (permission-denied). Hãy mở Firebase Console → Firestore Database → Rules và cho phép đọc/ghi cho collection "rooms".`,
      showRules: true,
    };
  }
  if (code === 'unavailable' || /offline|network|failed to fetch/i.test(detail)) {
    return {
      text: `Không thể ${actionLabel} do mất kết nối mạng hoặc Firestore Database chưa được khởi tạo trong dự án bang-boardgame1 (Mã lỗi: ${code}).`,
      showRules: false,
    };
  }
  return {
    text: `Không thể ${actionLabel}. Chi tiết lỗi từ Firebase [${code}]: ${detail}`,
    showRules: code.includes('permission'),
  };
}
