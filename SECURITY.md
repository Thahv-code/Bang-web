# Bảo mật Firebase — BANG! Online

Cập nhật: 22/12/2026

## 1. Kết luận nhanh

- API key vẫn còn trong repo ở 2 vị trí:
  - `index.html` (bản build single-file)
  - `src/online/firebase.js`
- Key cũng còn trong lịch sử Git (các commit `a457c3d`, `fc970ad`).
- Key hiện **vẫn hoạt động** và **chưa bị giới hạn HTTP referrer**: kiểm tra từ Node với không Referer, Referer đúng và Referer lạ đều được Firestore chấp nhận (trả `404` cho document không tồn tại, không phải `403`).
- Firestore/RTDB rules hiện cho phép truy cập không cần đăng nhập (theo test ngày 19/12, REST + API key đọc/ghi/xóa được room).
- **Firebase Web API key không phải secret.** Nó luôn nằm trong bundle trình duyệt và ai mở web cũng đọc được. Xóa khỏi source/build không làm nó bí mật; **tạo key mới cũng vẫn bị lộ trong bundle**, xoay key chỉ có tác dụng vô hiệu hóa key cũ chứ không “ẩn” được key mới. Biện pháp đúng là:
  1. Giới hạn key (HTTP referrer + API).
  2. Bật App Check và enforce.
  3. Siết Security Rules.
  4. Xoay key mới và thu hồi key cũ (sau khi đã làm 1–3).

## 2. Việc cần làm ngay (ưu tiên 1)

### 2.1. Giới hạn API key trên Google Cloud

Mở: <https://console.cloud.google.com/apis/credentials?project=bang-boardgame1>

Chọn key đang dùng (GitHub báo là “Google API Key #1”) → **Edit**:

- **Application restrictions** → **HTTP referrers (web sites)**:
  - `https://thahv-code.github.io/*`
  - `https://bang-boardgame1.web.app/*` (nếu dùng Firebase Hosting)
  - `http://localhost:5173/*`
  - `http://127.0.0.1:5173/*`
- **API restrictions** → **Restrict key**, chọn:
  - Cloud Firestore API
  - Firebase Realtime Database API
  - Firebase Installations API
  - Token Service API
  - Identity Toolkit API (nếu sau này bật Firebase Auth)
  - Firebase App Check API

Bấm **Save**, đợi khoảng 5 phút rồi tải lại app để kiểm tra.

> Lưu ý: HTTP referrer chỉ chặn trình duyệt ở domain lạ; client không phải trình duyệt vẫn có thể giả header `Referer`. Vì vậy bắt buộc phải làm thêm App Check ở mục 2.3.

### 2.2. Xoay key và thu hồi key cũ (làm sau bước 2.1, 2.3, 2.4)

> Tạo key mới **không** làm key biến mất khỏi trình duyệt. Chỉ nên xoay key sau khi đã giới hạn key, bật App Check và publish rules; khi đó key cũ bị thu hồi sẽ hết nguy hiểm dù vẫn còn trong lịch sử Git.

1. Tạo key mới với cùng giới hạn như trên.
2. Cập nhật key mới vào `src/online/firebase.js` (hoặc GitHub Actions secret — xem mục 2.5).
3. Chạy `npm run build`, test tạo/join phòng, chat, bắt đầu trận.
4. Deploy bản mới.
5. Quay lại Google Cloud → **Delete** key cũ.
6. Trên GitHub Security → Secret scanning → mở alert → **Close as revoked**.

Không cần rewrite lịch sử Git; sau khi key cũ bị thu hồi, giá trị trong lịch sử không còn dùng được.

### 2.3. Bật App Check

1. Firebase Console → **App Check** → chọn Web app.
2. Đăng ký provider **reCAPTCHA v3**.
3. Thêm domain:
   - `thahv-code.github.io`
   - `localhost`
4. Lấy **site key** (site key này được phép công khai).
5. Thêm khởi tạo App Check vào app (mình có thể làm khi bạn gửi site key), build và deploy.
6. Theo dõi **App Check → Metrics** 1–2 ngày.
7. Khi thấy request hợp lệ chiếm gần 100%, bật **Enforce** cho:
   - Cloud Firestore
   - Realtime Database

> Phải deploy bản có App Check **trước** khi bật Enforce, nếu không app sẽ bị chặn.

### 2.4. Deploy Security Rules

Repo đã có sẵn 2 file rules:

- `firestore.rules`
- `database.rules.json`

Cách nhanh: copy nội dung vào Firebase Console.

- Firestore → **Rules** → dán `firestore.rules` → **Publish**
- Realtime Database → **Rules** → dán object `rules` trong `database.rules.json` → **Publish**

Hoặc dùng Firebase CLI:

```bash
npm install -g firebase-tools
firebase login
firebase use bang-boardgame1
firebase deploy --only firestore:rules,database
```

Rules trong repo là bản **stopgap**:
- Chặn xóa document phòng.
- Giới hạn số member/chat/action item.
- Validate shape của presence.
- **Chưa** phân biệt được host/guest vì app chưa có Firebase Auth. Muốn chặn giả mạo hoàn toàn cần thêm Anonymous Auth + rules theo `request.auth.uid` (bước tiếp theo).

### 2.5. Đưa key ra khỏi repo (khuyến nghị để tắt cảnh báo GitHub)

Cách bền vững:

1. Chuyển build/deploy sang GitHub Actions.
2. Lưu key trong **Repository secret** `VITE_FIREBASE_API_KEY`.
3. Đổi GitHub Pages → **Source: GitHub Actions**.
4. Build trong CI rồi upload artifact; không commit `index.html` chứa key nữa.

Việc này cần bạn thao tác 2 chỗ trên GitHub (thêm secret + đổi Pages source). Sau đó mình có thể thêm workflow và sửa `firebase.js` đọc từ `import.meta.env`.

> Dù key không còn trong repo, bản web deploy vẫn chứa key trong JS — đó là bản chất của Firebase Web SDK. Vì vậy mục 2.1 và 2.3 vẫn là bắt buộc.

## 3. Theo dõi và chặn lạm dụng

- Google Cloud → **Billing → Budgets & alerts**: đặt budget nhỏ (ví dụ 5 USD), cảnh báo 50/90/100%.
- Firebase Console → **Usage and billing**:
  - Firestore reads/writes/delete
  - Realtime Database downloads/storage
- Cloud Logging: lọc các request bất thường tới `firestore.googleapis.com` hoặc RTDB.
- Nếu thấy usage tăng bất thường: thu hồi key hiện tại, tạo key mới, kiểm tra rules và App Check.

## 4. Checklist

- [ ] Đã giới hạn API key theo HTTP referrer.
- [ ] Đã giới hạn API key theo đúng API cần dùng.
- [ ] Đã tạo key mới, deploy bản mới, xóa key cũ.
- [ ] Đã bật App Check và enforce cho Firestore + RTDB.
- [ ] Đã publish `firestore.rules`.
- [ ] Đã publish `database.rules.json`.
- [ ] Đã đặt budget alert.
- [ ] Đã đóng alert GitHub as revoked.
- [ ] (Tùy chọn) Đã chuyển key sang GitHub Actions secret.

## 5. Kiểm tra nhanh sau khi làm

```bash
# Không còn key trong source/build đang track
git grep -n "AIzaSy"

# Test app
npm test
npm run build
```

Sau đó mở app thật, tạo phòng, join bằng tab thứ hai, chat, thêm bot, bắt đầu trận và kiểm tra Console không có lỗi `permission-denied` / `PERMISSION_DENIED`.
