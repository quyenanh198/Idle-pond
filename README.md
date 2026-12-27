# Idle Pond

Hồ cá koi thư giãn: React, PixiJS, Vite. Chơi tại https://chat.lazybutts.com/pond/

```bash
npm ci
npm run dev           # chạy trên máy
npm run deploy:cloud  # build với đường dẫn /pond/ rồi deploy lên Cloudflare
```

Deploy cần `CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID` trong môi trường.

## Tài khoản và bản lưu

- `cloud/worker.js` hỏi Chat cookie `lb_session` là của ai, rồi giữ hồ của người đó trong một Durable Object riêng.
- Trang mở sau cùng được quyền lưu. Trang mở trước ngừng lưu và báo cho người chơi.
- Chưa đăng nhập, hoặc chạy ở nơi không có API: hồ lưu trong trình duyệt. Lần đầu đăng nhập, hồ đó chuyển vào tài khoản nếu tài khoản chưa có hồ.

Thử cả phần tài khoản trên máy, dùng `test/chat-stub.js` thay cho Chat (cookie `lb_session=<tên>` là người chơi `<tên>`):

```bash
npm run build:cloud
npx wrangler@4 dev -c cloud/wrangler.jsonc -c test/chat-stub.jsonc
```
