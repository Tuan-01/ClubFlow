# ClubFlow — PA#4 Assistant Brief

Prompts given to the coding assistant in chronological order for Milestone PA#4 (Express Back-End & PostgreSQL Persistence).

---

## Prompt 1 — Update `AGENTS.md` for PA#4

```text
Cập nhật AGENTS.md cho PA4:
- Ghi rõ stack server (Express, pg, bcryptjs, jsonwebtoken, multer, zod, node --test, supertest), cấm các gói cần install script (npm ci --ignore-scripts).
- Bổ sung Server Never List: không commit .env, không cors() mở, không nối chuỗi SQL, không sửa/làm yếu test trong server/test/ để pass.
```

---

## Prompt 2 — Update API Contract (`docs/api/README.md`, `01-auth.md`, `02-campaigns.md`, `03-applications.md`)

```text
cập nhật các file trong PA4/docs/api/ :
1. Đọc kỹ `AGENTS.md`, `server/src/db/seed.js`, `contract-check.mjs` và các file `docs/api/README.md`, `docs/api/01-auth.md`, `docs/api/02-campaigns.md`, `docs/api/03-applications.md`.
2. Cập nhật `docs/api/README.md`:
   - Trong mục `## Authentication`, bổ sung tài khoản demo `studentB` (`studentb@clubflow.test`) — role `applicant` (sở hữu đơn seed `A03`), đồng bộ với `server/src/db/seed.js`.
   - Ghi rõ thay đổi vào mục `## Changes` của `docs/api/README.md`.
3. Kiểm tra và rà soát toàn bộ các ví dụ request/response trong `docs/api/01-auth.md`, `docs/api/02-campaigns.md`, và `docs/api/03-applications.md` đối chiếu với `server/src/db/seed.js` và cách parse của `contract-check.mjs`:
   - Xác minh chuỗi ví dụ có thể chạy tuần tự trên dữ liệu vừa chạy `npm run seed` mới (bao gồm việc tạo đơn mới mang ID `A09` ở `POST /api/applications`, các con số `statistics`/`pagination`, quyền sở hữu, `internalNote` trên `A01`, và chuyển trạng thái chiến dịch sang `closed` ở cuối `03-applications.md`).
   - Kiểm tra mô tả token ở `01-auth.md` (PA#4 dùng JWT thay cho chuỗi mock `token-<userId>`) và các chi tiết cần chỉnh nếu phát hiện lệch với seed hoặc quy tắc PA#4.
   - Cập nhật mục `## Changes` (ghi rõ ngày, nội dung sửa/xác minh và lý do) ở các file `01-auth.md`, `02-campaigns.md`, `03-applications.md` tương ứng.
4. Không sửa bất kỳ file nào ngoài `docs/api/` (và cập nhật prompt này vào `brief.md`). Báo cáo ngắn gọn các điểm đã đối chiếu, nội dung đã cập nhật trong từng file.
```
