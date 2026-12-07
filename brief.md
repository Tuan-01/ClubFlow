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

---

## Prompt 3 — Write Failing Auth & Security Tests (`server/test/01-auth.test.js`)

```text
Tạo file `server/test/01-auth.test.js`:

1. Đọc kỹ `AGENTS.md`, `docs/api/01-auth.md`, `server/test/helpers.js`, `server/test/00-smoke.test.js`, `server/src/config/env.js`, `server/src/middleware/auth.js`, và `server/src/routes/auth.routes.js`.
2. Chỉ tạo mới `server/test/01-auth.test.js` (KHÔNG sửa bất kỳ file nào trong `server/src/` hay `server/test/00-smoke.test.js`), sử dụng `node:test`, `node:assert/strict`, `jsonwebtoken`, `node:child_process`, và các helper (`api`, `resetAndSeed`, `closeDb`) từ `server/test/helpers.js` theo đúng pattern của `00-smoke.test.js`.
3. Viết đầy đủ các test case cho module `01-auth` và bảo mật `S1`, `S2`:
   - `POST /api/auth/login`:
     - Đăng nhập đúng tài khoản demo (`studentA`, `exec`) trả `200`, có `token` JWT (decode bằng `jsonwebtoken` xác nhận `exp - iat <= 24 * 3600` giây, `alg: HS256`) và `user` (`id`, `name`, `email`, `role`, `studentId`), không trả `password` hay `password_hash`.
     - Sai mật khẩu và sai email đều trả 401, `error.fields` là `{}` và có **cùng một `error.message`** để không lộ email nào tồn tại.
     - Thiếu hoặc rỗng `email` / `password` trả 400 (`error.code === 'VALIDATION_ERROR'`) với `error.fields.email` / `error.fields.password` tương ứng.
     - Gửi thêm `"role": "executive"` trong body khi đăng nhập bằng `studentA` → server phải bỏ qua `role` từ client, trả về `user.role === 'applicant'` và token mang role `applicant`.
   - `GET /api/auth/me` & `POST /api/auth/logout`:
     - Dùng token hợp lệ từ login: `GET /api/auth/me` trả `200` với `{ user: { id, name, email, role, studentId } }`; `POST /api/auth/logout` trả `200` với `{ ok: true }`.
     - Trả `401` (`error.code === 'UNAUTHORIZED'`) khi: thiếu header `Authorization`, sai định dạng `Bearer`, token ký sai secret, token `alg: "none"`, token đã hết hạn (`exp` quá khứ), hoặc token bị sửa payload.
   - Bảo mật `S1` (Injection trên login):
     - Gửi `' OR '1'='1`, `'; DROP TABLE users; --`, và `{"$ne": null}` vào `email` / `password` của `POST /api/auth/login` → không bao giờ trả `500`, không đăng nhập được (`400`/`401` đúng chuẩn `{ error: { code, message, fields } }`), và ngay sau đó đăng nhập lại bằng `studentA` hợp lệ vẫn trả `200` (xác nhận bảng `users` còn nguyên).
   - Bảo mật `S2` (Startup secret check):
     - Chạy `node src/index.js` bằng `spawnSync` với `JWT_SECRET: ''` (chuỗi rỗng để `dotenv` không nạp lại từ `.env` cục bộ) → tiến trình phải thoát với `status !== 0` và `stderr` có thông báo lỗi về `JWT_SECRET`; đồng thời trong test này xác nhận request login hoạt động bình thường khi có `JWT_SECRET`.
```

---

## Prompt 4 — Implement Authentication Service & Routes (`server/src/services/auth.service.js`, `server/src/routes/auth.routes.js`)

```text
Implement `server/src/services/auth.service.js` và `server/src/routes/auth.routes.js` để pass toàn bộ test trong `server/test/01-auth.test.js`:

1. Đọc lại `AGENTS.md`, `docs/api/01-auth.md`, `server/test/01-auth.test.js`, `server/src/middleware/auth.js`, `server/src/middleware/validate.js`, `server/src/middleware/errorHandler.js`, `server/src/services/auth.service.js`, và `server/src/routes/auth.routes.js`.
2. Nguyên tắc bắt buộc:
   - TUYỆT ĐỐI KHÔNG sửa, thêm, xóa hay làm thay đổi bất kỳ dòng nào trong `server/test/` (`00-smoke.test.js`, `01-auth.test.js`, `helpers.js`).
   - Không cài thêm gói npm mới; chỉ dùng `bcryptjs`, `zod`, `pg`, và các helper sẵn có (`signAuthToken`, `requireAuth`, `validateBody`, `AppError`).
3. Implement `server/src/services/auth.service.js`:
   - Giữ toàn bộ truy vấn SQL dùng parameterized query (`$1, ...`) qua `pool.query`.
   - Chuẩn hóa kết quả user trả ra ngoài gồm đúng 5 trường `{ id, name, email, role, studentId }` (tuyệt đối không trả `password_hash`).
   - Viết hàm xác thực đăng nhập `loginWithCredentials(email, password)`:
     - Tìm user theo email (`email.trim().toLowerCase()`).
     - Kiểm tra mật khẩu bằng `bcryptjs.compare(password, user.password_hash)`.
     - Nếu không tìm thấy user hoặc sai mật khẩu, ném cùng một `AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.')` (đồng nhất thông báo cho cả sai email lẫn sai mật khẩu).
     - Ký JWT bằng `signAuthToken(user)` từ `src/middleware/auth.js` (HS256, `exp <= 24h`) và trả `{ token, user }`.
   - Viết hàm lấy thông tin phiên hiện tại `getCurrentUser(userId)` gọi `findUserById(userId)`; nếu không tìm thấy user trong DB thì ném `AppError(401, 'UNAUTHORIZED', 'Invalid authentication token.')`.
4. Implement `server/src/routes/auth.routes.js`:
   - Dùng `zod` + `validateBody(...)` cho `POST /api/auth/login`:
     - Yêu cầu `email` là string không rỗng (`.trim().min(1, 'Email is required.')`) và `password` là string không rỗng (`.min(1, 'Password is required.')`) — tự động từ chối `{}` / khoảng trắng / object kiểu `{"$ne": null}` bằng `400 VALIDATION_ERROR` kèm `error.fields`.
     - Chỉ lấy `{ email, password }` sau khi validate, bỏ qua hoàn toàn các trường thừa như `role` do client gửi lên.
   - `GET /api/auth/me`: gắn `requireAuth`, gọi `getCurrentUser(req.user.id)`, trả `200` với `{ user }`.
   - `POST /api/auth/logout`: gắn `requireAuth`, trả `200` với `{ ok: true }`.
   - Bắt lỗi async đúng cách (`try/catch` chuyển `next(err)`) để `errorHandler` xử lý thống nhất.
```

---

## Prompt 5 — Write Failing Campaigns & Interview Setup Tests (`server/test/02-campaigns.test.js`)

```text
Tạo file `server/test/02-campaigns.test.js`:

1. Đọc kỹ `AGENTS.md`, `docs/api/02-campaigns.md`, `server/src/db/schema.sql`, `server/src/db/seed.js`, `server/src/config/env.js`, `server/src/routes/campaigns.routes.js`, `server/test/helpers.js`, và `server/test/01-auth.test.js`.
2. Chỉ tạo mới `server/test/02-campaigns.test.js` (KHÔNG sửa `server/src/` hay các file test đã có), dùng `node:test`, `node:assert/strict`, và `api`, `resetAndSeed`, `resetEmpty`, `closeDb`, `loginAs`, `pool` (từ `../src/db/pool.js` nếu cần tạo trạng thái `draft` ban đầu).
3. Lưu ý TDD chống pass nhầm: hiện `campaigns.routes.js` đã gắn `requireAuth` + `requireRole('executive')` và trả `501 NOT_IMPLEMENTED`, nên mọi test kiểm tra `403`, `400`, `404`, `409` phải luôn đi kèm request hợp lệ trả `200` trong cùng test block để đảm bảo test thực sự đỏ khi route chưa implement.
4. Viết đầy đủ các nhóm test sau:
   - `GET /api/campaign/public` & `GET /api/campaign`:
     - Trên DB vừa `resetAndSeed()`: `GET /api/campaign/public` (không cần token) trả `200` với `campaign` (`id`, `name`, `clubName`, `description`, `openingDate`, `closingDate`, `interviewDate`, `instructions`, `status: 'published'`, `applicationsOpen: true`, `publishedAt`, `slotDurationMinutes`, `availableTimeSlots`, `positions`), không lộ `isReadOnly` hay `draftSavedAt`.
     - `GET /api/campaign` với token `exec` trả `200` kèm `isReadOnly: false`, `draftSavedAt`, `positions`; với `studentA` hoặc `int-content` trả `403 FORBIDDEN`, thiếu token trả `401 UNAUTHORIZED`.
     - Khi DB chưa có campaign hoặc campaign ở trạng thái `draft` (test với một campaign `draft`), `GET /api/campaign/public` trả `404 CAMPAIGN_NOT_PUBLISHED` (kèm kiểm tra `GET /api/campaign` trả `200` `status: 'draft'`).
   - `PUT /api/campaign/draft`:
     - `exec` lưu draft (`name`, `description`, `positions` gồm thêm/bớt row) trả `200` với `draftSavedAt` được cập nhật và dữ liệu lưu bền trong DB (gọi lại `GET /api/campaign` thấy đúng thay đổi).
     - Kiểu dữ liệu sai (ví dụ `positions` không phải mảng, `quota` là chuỗi) trả `400 VALIDATION_ERROR` với `error.fields`.
     - Non-executive (`studentA`) nhận `403 FORBIDDEN`.
   - Rule `R1` trên `POST /api/campaign/publish`:
     - Bắt đầu từ trạng thái `draft` (có thể chèn/cập nhật campaign `status = 'draft'` trước khi test): gửi `POST /api/campaign/publish` thiếu trường bắt buộc (ví dụ `description: ''`), `closingDate <= openingDate`, `interviewDate <= closingDate`, hoặc position có `quota: 0` (hoặc `positions: []`) → trả `400 VALIDATION_ERROR` với `error.fields` tương ứng từng trường (`description`, `closingDate`, `interviewDate`, `positions[0].quota`, ...).
     - Kiểm tra lại qua `GET /api/campaign` rằng campaign vẫn giữ nguyên `status: 'draft'` (và `GET /api/campaign/public` vẫn `404`).
     - Sau đó gửi payload hợp lệ lên `POST /api/campaign/publish` → trả `200`, `status: 'published'`, `applicationsOpen: true`, và `GET /api/campaign/public` trả `200`.
   - `applicationsOpen` theo `APP_TODAY`  và `POST /api/campaign/close`:
     - Khi campaign `published` có `openingDate <= '2026-11-18' <= closingDate` → `applicationsOpen: true`; khi publish với khoảng ngày đã hết hạn so với `APP_TODAY` (ví dụ `openingDate: '2026-11-01'`, `closingDate: '2026-11-15'`, `interviewDate: '2026-12-07'`) → `applicationsOpen: false`.
     - `POST /api/campaign/close` khi campaign đang `draft` → `409 CAMPAIGN_NOT_PUBLISHED` (kèm verify trạng thái `draft`).
     - `POST /api/campaign/close` khi campaign đang `published` (và mở) → `200`, `status: 'closed'`, `applicationsOpen: false`; kiểm tra `GET /api/campaign/public` cũng phản ánh `status: 'closed'` và `applicationsOpen: false`.
   - Unknown fields:
     - Gửi thêm các trường lạ / nhạy cảm (như `status: 'confirmed'`, `isReadOnly: true`, `unknownExtra: 'x'`) vào `PUT /api/campaign/draft`, `POST /api/campaign/publish`, và `PUT /api/interview-setup` → server phải từ chối (`400`) hoặc bỏ qua hoàn toàn (nếu `200`, `isReadOnly` vẫn `false` và không có `unknownExtra` trong response/DB).
   - `GET /api/interview-setup` & `PUT /api/interview-setup`:
     - `exec` gọi `GET /api/interview-setup` trả `200` với `{ setup: { campaignId, interviewDate, slotDurationMinutes, isReadOnly, selectedRoomIds, rooms, positions, availableSlots, interviewers } }`; non-executive (`studentA`) nhận `403 FORBIDDEN`.
     - `PUT /api/interview-setup` với `slotDurationMinutes: 25`, `selectedRoomIds: []`, hoặc ID phòng/vị trí/interviewer không tồn tại, hoặc format slot sai → trả `400 VALIDATION_ERROR` với `error.fields`.
     - `PUT /api/interview-setup` hợp lệ (ví dụ đổi `slotDurationMinutes: 30`, cập nhật `selectedRoomIds` và `interviewers`) → trả `200` và lưu bền trong DB (gọi lại `GET /api/interview-setup` thấy đúng cấu hình mới).
```

---

## Prompt 6 — Implement Campaigns & Interview Setup Service & Routes (`server/src/services/campaigns.service.js`, `server/src/routes/campaigns.routes.js`)

```text
Implement `server/src/services/campaigns.service.js` và `server/src/routes/campaigns.routes.js` để pass toàn bộ `server/test/02-campaigns.test.js`:

- Đọc `docs/api/02-campaigns.md`, `server/test/02-campaigns.test.js`, `server/src/db/schema.sql`, `server/src/config/env.js`, `server/src/middleware/validate.js`.
- Tuyệt đối KHÔNG sửa `server/test/`; mọi query dùng parameterized `$1, $2` + `withTransaction` khi ghi nhiều bảng; tất cả endpoint ghi (`draft`, `publish`, `close`, `PUT /interview-setup`) phải kiểm tra `await isScheduleConfirmed()` và trả `409 SCHEDULE_CONFIRMED` nếu đã confirm.
- Implement đủ 7 endpoint:
  1. `GET /api/campaign/public` (404 `CAMPAIGN_NOT_PUBLISHED` nếu chưa có hoặc `draft`; tính `applicationsOpen` theo `env.appToday` và `status`; ẩn `isReadOnly`, `draftSavedAt`).
  2. `GET /api/campaign` (executive, trả đầy đủ kèm `isReadOnly`).
  3. `PUT /api/campaign/draft` (strip/bỏ qua unknown & sensitive fields; sync `positions` bằng upsert + xóa row bị bỏ để tránh vướng khóa ngoại `applications.position_id`).
  4. `POST /api/campaign/publish` (Rule `R1`: validate đủ trường bắt buộc, `closingDate > openingDate`, `interviewDate > closingDate`, `positions.length >= 1`, `quota` nguyên `1..50`; lỗi trả `400 VALIDATION_ERROR` kèm `error.fields`, giữ nguyên `draft`).
  5. `POST /api/campaign/close` (`409 CAMPAIGN_NOT_PUBLISHED` nếu đang `draft`, ngược lại đặt `status = 'closed'`).
  6. `GET /api/interview-setup` & `PUT /api/interview-setup` (validate `slotDurationMinutes` ∈ `{15,20,30}`, `selectedRoomIds` không rỗng & tồn tại trong `rooms`, `interviewers` hợp lệ theo `users`/`positions`/format `HH:MM-HH:MM`; sinh lại `available_slots` khung `09:00`–`12:00` theo `slotDurationMinutes` và lưu DB).
- Sau khi xong, chạy `git diff -- server/test` (phải rỗng) và `npm test` trong `server/` xác nhận pass 100%
```

---

## Prompt 7 — Write Failing Applications, R2 & S5 Tests (`server/test/03-applications.test.js`)

```text
Tạo `server/test/03-applications.test.js`:

- Đọc `docs/api/03-applications.md`, `server/src/utils/upload.js`, `server/src/routes/applications.routes.js`, `server/test/helpers.js`.
- Chỉ tạo `server/test/03-applications.test.js` (KHÔNG sửa `server/src/` hay test cũ). Mỗi nhóm test phải kèm request hợp lệ `200`/`201` để không pass nhầm khi route đang trả `501`.
- Viết đủ 3 nhóm test:
  1. **Read & Export**:
     - `GET /api/applications/mine` (`studentA` → `200` chỉ có `A01, A02`, không có `internalNote`; `exec` → `403`).
     - `GET /api/applications` & `GET /api/applications/export` (`exec` → `200`, `/export` trả `text/csv; charset=utf-8`; `studentA` → `403`).
     - `GET /api/applications/:id` & `/:id/cv` (`exec` thấy `internalNote`, `studentA` không thấy `internalNote`; `/cv` trả `200` `application/pdf` bắt đầu `%PDF-`; `A99` → `404`).
  2. **Rule `R2` (`POST /api/applications`)**:
     - Nộp hợp lệ (`pos-design`, PDF `%PDF-`, <= 300 từ, slot hợp lệ) → `201` (không lộ `internalNote`).
     - Statement > 300 từ, slot không thuộc CLB → `400 VALIDATION_ERROR` (`error.fields`); nộp khi campaign `closed` → `409 CAMPAIGN_CLOSED`; cả 3 case lỗi đều không lưu DB và không tạo file trong `UPLOAD_DIR`.
  3. **Security `S5` (Upload CV)**:
     - PDF `5 MB + 1 byte` → `413`/`400` đúng `{ error }`, không lưu file.
     - File HTML giả tên `cv.pdf` (`Content-Type: application/pdf`) → `400 VALIDATION_ERROR`, không lưu DB/file.
     - PDF hợp lệ đặt tên `../../index.js` → `201`, lưu tên ngẫu nhiên trong `UPLOAD_DIR`, tải lại qua `/:id/cv` trả `200` `application/pdf`.
```

---

## Prompt 8 — Implement Applications Service & Routes (`server/src/services/applications.service.js`, `server/src/routes/applications.routes.js`)

```text
Implement `server/src/services/applications.service.js`, `server/src/routes/applications.routes.js` và kết nối `server/src/utils/upload.js` để pass toàn bộ `server/test/03-applications.test.js`:

- Đọc `docs/api/03-applications.md`, `server/test/03-applications.test.js`, `server/src/utils/upload.js`, `server/src/db/schema.sql`. Tuyệt đối KHÔNG sửa `server/test/`; mọi SQL dùng `$1, $2`, cột sort tra qua `ALLOWED_APPLICATION_SORT_COLUMNS`.
- Implement 6 endpoint (đặt `/mine`, `/export` trước `/:id`; giữ stub 501 cho `/:id/note`, `/:id/decision`):
  1. `GET /api/applications/mine` (applicant): chỉ trả đơn của `req.user.id`, tuyệt đối không có `internalNote`.
  2. `GET /api/applications` & `/export` (executive): lọc/tìm kiếm/sắp xếp/phân trang bằng `$1, $2` + allowlist; trả `{ statistics, pagination, applications }` (có `internalNote`), `/export` trả CSV `Content-Type: text/csv; charset=utf-8`.
  3. `GET /api/applications/:id` & `/:id/cv` (exec | applicant chính chủ | interviewer được gán): sai quyền → `403`, thiếu ID → `404`; ẩn `internalNote` với non-exec; `/cv` dùng `resolveStoredPdfPath` trả `application/pdf`.
  4. `POST /api/applications` (applicant): gắn `cvUploadMiddleware` (RAM) → check campaign `published` & `applicationsOpen` theo `env.appToday` (đóng → `409 CAMPAIGN_CLOSED`) → chuẩn hóa `availabilitySlots` thành mảng, validate đủ trường (`motivationStatement` <= 300 từ, slot thuộc CLB, `validateUploadedPdf`) & chưa trùng vị trí → mới gọi `saveValidatedPdf`, sinh ID `A09`+ và lưu DB (trả `201`, không có `internalNote`). Mọi case lỗi không được ghi DB hay tạo file trong `UPLOAD_DIR`.
- Chạy `git diff -- server/test` (phải rỗng) và `npm test` (pass 100% `00`–`03`)
```

---

## Prompt 9 — Add Failing Tests for R3, R4, and S1 Search/Sort Filtering (`server/test/03-applications.test.js`)

```text
Chỉ BỔ SUNG test mới vào `server/test/03-applications.test.js`:

- Đọc `docs/api/03-applications.md`, `server/test/03-applications.test.js`, `server/src/routes/applications.routes.js`.
- TUYỆT ĐỐI giữ nguyên 100% các test hiện có của Commit 7 trong `server/test/03-applications.test.js` và KHÔNG sửa bất kỳ file nào trong `server/src/`.
- Thêm 3 nhóm test mới vào `server/test/03-applications.test.js`:
  1. **Rule `R3` (Chống trùng vị trí, cho phép khác vị trí)**:
     - `studentA` nộp thêm đơn cho `pos-content` → `409 DUPLICATE_APPLICATION` có nhắc ID `A01` trong `error.fields.positionId`, không tăng DB hay file trong `UPLOAD_DIR`.
     - `studentA` nộp cho vị trí khác (`pos-design`) cùng campaign → `201`, không làm đổi `A01` hay `A02`.
  2. **Rule `R4` (Tách biệt decision & `internalNote` từng đơn)**:
     - `exec` gọi `PATCH /api/applications/A01/decision` (`shortlisted` rồi `rejected`) → `200` cập nhật đúng `A01` và `statistics`, kiểm tra `A02` vẫn giữ nguyên `screeningStatus: 'submitted'`.
     - `exec` gọi `PATCH /api/applications/A01/note` cập nhật `internalNote` mới → `200`, kiểm tra `A01` nhận note mới, `A02` vẫn `internalNote === ''`, và `studentA` gọi `GET /api/applications/mine` lẫn `GET /api/applications/A01` tuyệt đối không lộ text `internalNote` mới (kèm check `studentA` gọi `/note` & `/decision` → `403`, `A99` → `404`, payload lỗi → `400`).
  3. **Security `S1` (Filter/Sort/Search injection trên `GET /api/applications` & `/export`)**:
     - Truyền `' OR '1'='1`, `'; DROP TABLE users; --`, và `{"$ne": null}` (cả dạng chuỗi và query object `[$ne]=null`) vào `search`, `positionId`, `status`, `sortBy`, `sortOrder` của `GET /api/applications` và `GET /api/applications/export` → không bao giờ trả `500`, không rò dữ liệu sai bộ lọc; kiểm tra ngay sau đó query hợp lệ (`status=shortlisted&sortBy=applicantName&sortOrder=asc`) và login vẫn trả `200`.
- Chạy `npm test` trong `server/` (xác nhận các test cũ vẫn pass, các test `R4` mới fail đúng lý do `501 NOT_IMPLEMENTED`)
```

---

## Prompt 10 — Implement R3, R4 (`PATCH /:id/note`, `PATCH /:id/decision`) & Harden S1 Filtering (`server/src/services/applications.service.js`, `server/src/routes/applications.routes.js`)

```text
Implement`R3`, `R4`, `PATCH /:id/note`, `PATCH /:id/decision`, và siết `S1` trong `server/src/services/applications.service.js` và `server/src/routes/applications.routes.js`:

- Đọc `docs/api/03-applications.md`, `server/test/03-applications.test.js`, `server/src/services/campaigns.service.js`, `server/src/services/applications.service.js`, và `server/src/routes/applications.routes.js`.
- Tuyệt đối KHÔNG sửa `server/test/`.
- Thực hiện các phần còn thiếu/cần siết:
  1. **`PATCH /api/applications/:id/note`** (`executive`):
     - Kiểm tra `await isScheduleConfirmed()` (hoặc theo `campaign_id` của đơn) → nếu đã confirm trả `409 SCHEDULE_CONFIRMED`.
     - Validate `internalNote` bắt buộc là `string`, độ dài `0..1000` (thiếu hoặc > 1000 trả `400 VALIDATION_ERROR` với `error.fields.internalNote`).
     - Chỉ cập nhật `internal_note` cho đúng `:id` (không thấy → `404 NOT_FOUND`), trả `200` với `{ application }` (`includeInternalNote: true`).
  2. **`PATCH /api/applications/:id/decision`** (`executive`):
     - Kiểm tra `await isScheduleConfirmed()` → nếu đã confirm trả `409 SCHEDULE_CONFIRMED`.
     - Validate `decision` ∈ `['shortlisted', 'rejected']` (lỗi → `400 VALIDATION_ERROR` với `error.fields.decision`).
     - Chỉ cập nhật `screening_status` cho đúng `:id` (không thấy → `404 NOT_FOUND`), trả `200` với `{ application, statistics }` (`includeInternalNote: true`, dùng `computeApplicationStatistics`).
  3. **`R3` & `S1` (`ALLOWED_APPLICATION_SORT_COLUMNS`)**:
     - Xác nhận `submitApplication` kiểm tra trùng `(campaign_id, applicant_id, position_id)` → `409 DUPLICATE_APPLICATION` kèm ID đơn cũ trong `error.fields.positionId` và không ghi DB/file.
     - Trong `buildFilterQueryParts` (dùng cho `GET /api/applications` và `/export`), nếu bất kỳ query param nào (`search`, `positionId`, `status`, `sortBy`, `sortOrder`, `page`, `pageSize`) không phải kiểu `string` (ví dụ query object `[$ne]=null`) → ném `AppError(400, 'VALIDATION_ERROR', ...)` để không bị bỏ qua bộ lọc; giữ toàn bộ query dùng `$1, $2` và tra `sortBy` qua `ALLOWED_APPLICATION_SORT_COLUMNS`.
- Chạy `git diff -- server/test` (phải rỗng) và `npm test` trong `server/` xác nhận toàn bộ `00`–`03` pass 100%
```

---

## Prompt 11 — Update Phase 2 Contract Docs (`docs/api/04-scheduling.md`, `05-interviews-and-results.md`)

```text
Update `docs/api/04-scheduling.md` and `docs/api/05-interviews-and-results.md` so each file runs standalone on a fresh `npm run seed`:
- Add fresh-seed preparation requests (review A01/A02 shortlisted, A07 rejected, close campaign, and for 05 also generate and confirm the schedule) at the top of each file.
- Record all changes under `## Changes` before writing tests or server implementation.
```

---

## Prompt 12 — TDD Scheduling Module (`R5`, `R6`, `R7`)

```text
Follow strict TDD for `04-scheduling` (never modify existing tests in `server/test/`, never add packages requiring install scripts, all SQL parameterized):
1. Write failing tests in `server/test/04-scheduling.test.js` for `GET /api/schedule`, `POST /api/schedule/generate` (`R5`), `PUT /api/schedule`, and `GET /api/schedule/export`; commit red tests first.
2. Implement `server/src/utils/scheduleEngine.js`, `server/src/services/scheduling.service.js`, and `server/src/routes/scheduling.routes.js` to pass `R5`.
3. Append failing tests to `server/test/04-scheduling.test.js` for `R6` (moving `A01` and `A02` into `09:00-09:20` marks both `conflict` naming each other) and `R7` (`POST /api/schedule/confirm` refusals when open/unreviewed/unassigned/conflicting, and post-confirmation `409` read-only lock); commit red tests first, then implement `updateAssignment` and `confirmSchedule`.
```

---

## Prompt 13 — TDD Interviews, Assessments, Results & Notifications (`R8`) and Security `S4`

```text
Follow strict TDD for `05-interviews-and-results` (`R8`) and Security `S4`:
1. Write failing tests in `server/test/05-interviews.test.js` covering `GET /api/interviews/mine`, `POST /api/interviews/:id/assessment` (assigned interviewer only, once, post-C9), `GET /api/results`, `PATCH /api/results/:applicationId`, `POST /api/results/publish`, `GET /api/notifications`, and `PATCH /api/notifications/:id/read`; commit red tests first, then implement `interviews.service.js` and `interviews.routes.js`.
2. Write comprehensive Security `S4` tests in `server/test/06-security-s4.test.js` covering the full ownership matrix (`studentB` vs `A01`/CV/list, unauthenticated CV `401`, `int-comms` vs `A01`/CV/assessment, `studentA` vs executive operations) and asserting `SEED_A01_INTERNAL_NOTE` never leaks on any accessible `GET` endpoint before C9, after C9, or after assessment submission.
```

---

## Prompt 14 — Complete PA#4 from Step 2.5 Onward (Frontend Integration, Rebuild `client/dist/`, `BACKEND.md`, `AI-LOG.md`, `SELF_ASSESSMENT_REPORT.md`, Clean-Copy Verification)

```text
Hoàn thành phần còn lại của PA4 từ bước 2.5 trở đi, commit thì hướng dẫn từng commit để tôi tự commit
```