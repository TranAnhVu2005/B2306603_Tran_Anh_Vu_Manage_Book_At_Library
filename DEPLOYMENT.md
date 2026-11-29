# Local và production deployment

## Sơ đồ môi trường

| Thành phần | Chạy local | Chạy trên Internet |
| --- | --- | --- |
| Cổng độc giả | Vite `localhost:3001` | Vercel project có Root Directory `frontend_user` |
| Cổng STAFF/ADMIN | Vite `localhost:3002` | Vercel project có Root Directory `frontend_manage` |
| Backend API | Express `localhost:3000` | Web Service trên Render |
| MongoDB | MongoDB Atlas, database `quanlymuonsach` | MongoDB Atlas, database `quanlymuonsach` |

Hai cổng frontend độc lập gọi chung API. Frontend không kết nối trực tiếp MongoDB. `MONGODB_URI` chỉ được đọc bởi backend; tuyệt đối không đặt URI Atlas hay credential MongoDB vào biến `VITE_*`.

## Local development

1. Tạo `backend/.env` từ `backend/.env.example`; cả backend local và Render đều chỉ dùng cluster Atlas đã cấu hình:

   ```dotenv
   NODE_ENV=development
   PORT=3000
   MONGODB_URI=mongodb+srv://<database-user>:<encoded-password>@quanlymuonsach.csiixui.mongodb.net/
   MONGODB_DB_NAME=quanlymuonsach
   CORS_ALLOWED_ORIGINS=http://localhost:3001,http://localhost:3002
   ```

   Điền các secret local cần thiết như `JWT_SECRET`, Google Client ID và Cloudinary credentials. Sao chép các biến Cloudinary từ `backend/.env.example`, dùng API Secret đã xoay vòng. `backend/.env` đã nằm trong `.gitignore`.
2. Tạo `frontend_user/.env.local` từ `.env.example`: để `VITE_API_URL=http://localhost:3000`, `VITE_MANAGE_APP_URL=http://localhost:3002`; điền `VITE_GOOGLE_CLIENT_ID` nếu cần đăng nhập Google.
3. Tạo `frontend_manage/.env.local` từ `.env.example`: để `VITE_API_URL=http://localhost:3000` và `VITE_USER_APP_URL=http://localhost:3001`.
4. Chạy backend trong `backend/` bằng `npm run dev`; chạy từng frontend bằng `npm run dev` trong thư mục tương ứng.

Backend bắt buộc nhận `MONGODB_URI`, xác thực scheme/hostname đúng Atlas cluster đã cấu hình, và luôn chọn database `quanlymuonsach` bất kể URI có database path hay không. Không có fallback sang MongoDB local. Local và production vì vậy dùng chung dữ liệu; không chạy seed, migration có ghi dữ liệu hoặc test fixture trên database này nếu chưa chủ đích.

### Chuẩn hóa schema MongoDB

Schema hiện hành dùng tên collection/trường tiếng Việt không dấu theo camel case; các ngoại lệ là `_id`, `CreatedAt`, `UpdatedAt` và tên thuộc tính bắt buộc của dịch vụ ngoài. Ví dụ: collection thu hồi phiên là `phienbithuhoi`, xóa mềm dùng `DaXoa`/`ThoiGianXoa`/`MaNguoiXoa`, và nhà xuất bản dùng `TenNXB`. Chi tiết đầy đủ nằm trong [docs/02_DATABASE.md](docs/02_DATABASE.md).

Khi nâng cấp một database còn schema cũ, chạy `npm run migrate:db-vietnamese` trong `backend/` trước để xem trước thay đổi. Chỉ sau khi xác nhận đúng cluster/database và kết quả dự kiến mới chạy `npm run migrate:db-vietnamese -- --apply`; sao lưu database trước khi áp dụng. Sau đó triển khai backend và cả hai frontend cùng phiên bản để API và client cùng sử dụng tên trường mới. Không chạy lệnh `--apply` nếu chưa xác minh `MONGODB_URI`; migration mặc định không ghi dữ liệu.

## Render: backend và MongoDB Atlas

1. Tạo Web Service từ repository với Root Directory `backend`, Build Command `npm install`, Start Command `npm start`, Health Check Path `/api/health`.
2. Trong Render Environment đặt:

   | Biến | Giá trị |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | Connection string `mongodb+srv://...` lấy từ Atlas; chỉ đặt trong Render, không commit |
   | `MONGODB_DB_NAME` | `quanlymuonsach` (tùy chọn; giá trị khác sẽ bị từ chối) |
   | `JWT_SECRET` | Secret ngẫu nhiên đủ mạnh, riêng cho production |
   | `JWT_EXPIRES_IN` | `7d` hoặc chính sách phiên đã chọn |
   | `CORS_ALLOWED_ORIGINS` | Hai origin Vercel đầy đủ, phân cách bằng dấu phẩy, không có path hoặc dấu `/` cuối |
   | `GOOGLE_CLIENT_ID` | Google OAuth Client ID dùng cho đăng nhập độc giả |
   | `CLOUDINARY_CLOUD_NAME` | `ovs0odtq` |
   | `CLOUDINARY_API_KEY` | API Key trong Cloudinary Console |
   | `CLOUDINARY_API_SECRET` | API Secret mới sau khi xoay vòng; chỉ lưu tại Render, không commit |
   | `CLOUDINARY_UPLOAD_PRESET` | `manage_book_at_library` (upload preset Signed) |

   Render tự cấp `PORT`; không cần cố định cổng production. Server bind `0.0.0.0` và đọc `PORT`. Mọi môi trường chỉ nhận URI `mongodb+srv` thuộc cluster `quanlymuonsach.csiixui.mongodb.net` và luôn chọn database `quanlymuonsach`; thiếu URI hoặc sai cluster thì backend dừng do cấu hình không hợp lệ.
2. Trong Atlas tạo database user riêng cho ứng dụng và đưa địa chỉ egress của Render vào Network Access. Chỉ mở `0.0.0.0/0` khi chấp nhận rủi ro và không có phương án giới hạn IP/network phù hợp; không dùng quyền database admin cho ứng dụng.
4. Sau deploy, mở `https://<render-service>/api/health`. Kết quả phải là JSON `status: OK`. Log backend chỉ in tên database, không in URI/credential.

## Vercel: hai frontend độc lập

Tạo hai Vercel project cùng nối repository:

| Project | Root Directory | Build Command | Output Directory |
| --- | --- | --- | --- |
| Cổng độc giả | `frontend_user` | `npm run build` | `dist` |
| Cổng quản lý | `frontend_manage` | `npm run build` | `dist` |

Đặt các biến sau trong **Project Settings → Environment Variables** của từng Vercel project. Chọn Production; chỉ chọn Preview nếu Render CORS cũng cho phép origin preview cụ thể.

| Biến | Cổng độc giả | Cổng quản lý |
| --- | --- | --- |
| `VITE_API_URL` | Origin HTTPS Render, ví dụ `https://<render-service>.onrender.com` | Cùng origin HTTPS Render |
| `VITE_MANAGE_APP_URL` | Domain HTTPS production của project quản lý | — |
| `VITE_USER_APP_URL` | — | Domain HTTPS production của project độc giả |
| `VITE_GOOGLE_CLIENT_ID` | Google Client ID | — |

`VITE_API_URL` phải là origin backend, không thêm `/api`, path, query hoặc credential. Vite kiểm tra điều này khi build production để tránh bản deploy gọi nhầm API. Các biến `VITE_*` được đóng gói vào JavaScript phía trình duyệt, vì vậy chỉ đặt giá trị công khai; tuyệt đối không đặt `MONGODB_URI`, `JWT_SECRET`, Google Client Secret hoặc credential khác.

Sau khi Vercel cấp domain ổn định, cập nhật `CORS_ALLOWED_ORIGINS` trên Render bằng đúng hai origin đó, ví dụ `https://<user-domain>,https://<manage-domain>`, rồi redeploy backend. Nếu dùng domain tùy chỉnh, thêm origin chính thức đó thay cho domain mặc định. Không cho phép origin tùy ý hoặc dùng wildcard CORS.

Trong Google Cloud Console, thêm domain cổng độc giả vào Authorized JavaScript origins cho OAuth Client ID. Cấu hình cùng Client ID tại Vercel (`VITE_GOOGLE_CLIENT_ID`) và Render (`GOOGLE_CLIENT_ID`), sau đó redeploy cả frontend độc giả và backend.

## Kiểm tra sau deploy

- Mở `/api/health` trên Render và xác nhận service kết nối MongoDB Atlas qua log thành công; log không chứa URI.
- Mở catalog trên hai domain Vercel; xác nhận request `/api/...` đi tới Render, ảnh bìa và avatar `/uploads/...` tải được.
- Tải ảnh bìa, avatar độc giả và avatar nhân viên lên qua API; xác nhận MongoDB lưu URL HTTPS Cloudinary và ảnh được phân phối từ Cloudinary. Metadata định danh Cloudinary lưu nội bộ bằng `MaAnhCloudinary`; response không được lộ metadata này, API Key hay API Secret. Ảnh `/uploads/...` cũ vẫn được backend phục vụ trong giai đoạn chuyển đổi.
- Thử đăng nhập Google ở cổng độc giả, đăng nhập STAFF/ADMIN ở cổng quản lý và kiểm tra CORS trong DevTools.
- Kiểm tra tải trực tiếp một route con sau khi refresh; Vercel rewrite trả SPA `index.html`.
- Chỉ chạy seed hoặc migration có ghi dữ liệu khi đã xác nhận rõ biến `MONGODB_URI` đang trỏ đúng môi trường; không chạy test fixture lên Atlas production.

## Nếu deploy không chạy

- Vercel báo thiếu `VITE_API_URL`: thêm biến vào đúng project và đúng environment, sau đó tạo deployment mới.
- Browser báo CORS: so sánh chính xác Origin trên request với `CORS_ALLOWED_ORIGINS` của Render (scheme, hostname, port; không có path).
- Render không kết nối được Atlas: kiểm tra database user, URI/encoding mật khẩu, database name, trạng thái cluster và Atlas Network Access.
- Upload ảnh báo chưa cấu hình: thêm đủ `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_PRESET` vào Render và redeploy; không thêm chúng vào Vercel. Chỉ dùng API Secret mới sau khi thu hồi secret đã bị lộ.
- API gọi nhầm database: backend luôn chọn `quanlymuonsach`; mọi môi trường chỉ chấp nhận URI Atlas của cluster đã cấu hình, không nhận URI local hoặc cluster khác.
