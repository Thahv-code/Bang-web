# BANG! Online — Huyền Thoại Cao Bồi Viễn Tây

Game bài BANG! chuẩn 80 lá (22 loại bài, 16 nhân vật, 4–7 người chơi) với giao diện Viễn Tây, âm thanh Web Audio tổng hợp, AI thông minh và phòng chơi trực tuyến qua Firebase Firestore.

## Tính năng

- **Chơi Offline với AI**: 4–7 người, chọn vai trò/nhân vật, chia 2 chọn 1 hoặc ngẫu nhiên, đủ bộ luật gốc (khoảng cách, tầm vũ khí, Barrel, Jail, Dynamite, Duel, Indians!, General Store, kỹ năng 16 nhân vật…).
- **Phòng Online (Firebase)**: tạo phòng mã 4 ký tự, link mời `?room=XXXX`, thêm/bớt AI Bot, trò chuyện, đồng bộ trạng thái thời gian thực, tự vào lại phòng sau khi tải lại trang trong cùng tab.
- **Đồng bộ công bằng**: chủ phòng giữ trạng thái chuẩn; người chơi khác chỉ nhận bản rút gọn đã ẩn bài/vai trò bí mật. Khi hết 20 giây phản hồi, hệ thống tự chọn phương án mặc định an toàn.
- **Giao diện & Âm thanh**: bàn tròn cao bồi, hiệu ứng đạn bay, rung màn hình, thông báo VFX, 11 hiệu ứng âm thanh Web Audio (súng, nạp đạn, ricochet, nổ Dynamite, chuông tử thần…).

## Chạy dự án

```bash
npm install
npm run dev      # mở app.html để phát triển (http://localhost:5173/app.html)
npm test         # chạy kiểm thử engine + AI + pending defaults + mã phòng
npm run build    # đóng gói toàn bộ vào dist/app.html rồi xuất ra index.html ở thư mục gốc
npm run preview  # xem thử bản build tại dist/index.html
```

`index.html` ở thư mục gốc là bản build một file duy nhất (đồng thời được sao sang `dist/index.html` cho `npm run preview`), có thể mở trực tiếp hoặc triển khai GitHub Pages.

## Cấu hình Firebase

Project: `bang-boardgame1` (cấu hình trong `src/online/firebase.js`).

### Firestore

Firestore cần cho phép đọc/ghi collection `rooms` và subcollection `rooms/{code}/actions` (mỗi khách có một inbox `actions/{clientId}`). Nếu gặp lỗi `permission-denied`, ứng dụng sẽ hiển thị gợi ý Rules để dán vào Firebase Console.

### Realtime Database (hiện diện / onDisconnect)

Bật **Realtime Database** cho project `bang-boardgame1`, chọn vùng **asia-southeast1 (Singapore)** để URL khớp:

`https://bang-boardgame1-default-rtdb.asia-southeast1.firebasedatabase.app`

Dán Rules trong `database.rules.json` vào tab Rules của Realtime Database (chỉ mở nhánh `presence` và validate shape):

```json
{
  "rules": {
    "presence": {
      "$roomCode": {
        ".read": true,
        ".write": true,
        "$clientId": {
          ".validate": "!newData.exists() || (newData.child('clientId').val() == $clientId && newData.child('online').isBoolean() && newData.child('lastSeen').isNumber() && (!newData.hasChild('name') || (newData.child('name').isString() && newData.child('name').val().length <= 22)))"
        }
      }
    }
  }
}
```

Realtime Database chỉ lưu trạng thái online (`presence/{roomCode}/{clientId}`), được xóa tự động bởi `onDisconnect` khi đóng tab/mất mạng. Trạng thái kết nối được đồng bộ theo sự kiện (lần đầu kết nối, reconnect, quay lại tab), không còn ghi heartbeat mỗi 5 giây. Trạng thái trận đấu, chat và hàng đợi hành động vẫn nằm trên Firestore; mỗi khách chỉ ghi một document inbox `actions/{clientId}` thay vì tạo + xóa từng action.

### Bảo mật API key và Rules

Firebase Web API key luôn nằm trong bundle trình duyệt nên **không thể ẩn**. Cần giới hạn key theo HTTP referrer/API, bật App Check, publish `firestore.rules` và xoay key định kỳ. Xem hướng dẫn đầy đủ tại [`SECURITY.md`](SECURITY.md).

## Cấu trúc chính

- `src/engine/`: state machine thuần, bộ bài, khoảng cách, AI, view ẩn thông tin, pending defaults.
- `src/online/`: kết nối Firebase, dịch vụ phòng, hook điều phối online (host-authoritative).
- `src/components/`, `src/App.jsx`, `src/index.css`: giao diện, modal, bàn chơi, chat, sảnh chờ.
- `src/audio/soundEffects.js`: âm thanh tổng hợp Web Audio.
- `tests/`: kiểm thử engine, mô phỏng AI và pending defaults.
