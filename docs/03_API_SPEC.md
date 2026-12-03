# 03. ĐẶC TẢ RESTFUL API (API SPECIFICATION)

* **Base URL**: `http://localhost:3000/api`
* **Format**: JSON (`Content-Type: application/json`)
* **Kiến trúc**: Phân lớp chuẩn mực (Routes -> Controllers -> Services -> MongoDB Native Driver).
* **Vai trò chuẩn**: JWT và phân quyền backend dùng `USER`, `STAFF`, `ADMIN`. Hồ sơ độc giả lưu `VaiTro: USER`; hồ sơ nhân viên lưu `ChucVu: STAFF | ADMIN`. `MANAGER`/`THUTHU` chỉ là giá trị legacy được migration khi khởi động, không còn được cấp cho phiên mới.
* **Ngày/giờ**: Các trường ngày nhập từ form nhận `YYYY-MM-DD` và được backend lưu thành BSON `Date` tại 00:00 UTC. Các trường ngày/thời gian trong JSON response được serialize theo ISO 8601 UTC (ví dụ `2026-10-27T00:00:00.000Z`); frontend chỉ lấy phần ngày lịch khi hiển thị ngày nghiệp vụ và so sánh theo múi giờ thư viện `Asia/Ho_Chi_Minh`. Mốc chưa có giá trị trả `null`.

## Origin và kết nối hai frontend

- Backend API phát triển tại `http://localhost:3000/api`.
- `frontend_user/` chạy mặc định tại `http://localhost:3001`; `frontend_manage/` chạy mặc định tại `http://localhost:3002`. Mỗi Vite server proxy `/api` về backend `3000`.
- Production dùng hai domain/origin riêng được lấy từ cấu hình môi trường; không hardcode host vào service. CORS backend allowlist chỉ các origin đã cấu hình. Nếu cần credentials, chỉ bật cho origin cụ thể và triển khai chính sách CSRF tương ứng.
- JWT Bearer/localStorage là độc lập trên mỗi origin. Điều hướng giữa cổng User và Manage phải mở app/domain tương ứng; không thiết kế API dựa trên việc một app đọc storage của app kia.
- Domain không phải ranh giới phân quyền: mọi endpoint đặc quyền vẫn phải xác thực JWT và áp dụng RBAC/kiểm tra quyền sở hữu ở server.

## Yêu cầu bảo mật áp dụng cho mọi endpoint

- **RBAC theo chức năng**: Mỗi endpoint ghi rõ quyền `public`, `USER`, `STAFF` hoặc `ADMIN`; backend xác thực JWT và kiểm tra vai trò/quyền sở hữu ngay tại route/controller. Không xem Vue Router guard là biện pháp phân quyền. Endpoint thao tác dữ liệu phải dùng whitelist trường và kiểm tra trạng thái hiện tại trước khi cập nhật.
- **Xác thực input và NoSQL injection**: Chỉ nhận JSON với schema, kiểu và giới hạn kích thước rõ ràng; không gán trực tiếp `req.body` vào MongoDB query/update, không nhận toán tử MongoDB do client gửi, không tạo query bằng nối chuỗi. Dùng MongoDB Native Driver có cấu trúc. SQL injection không áp dụng trực tiếp vì dự án không dùng SQL; cần giữ quy tắc tương đương nếu bổ sung SQL sau này.
- **XSS**: Trả dữ liệu theo JSON, không phản chiếu HTML không tin cậy; dữ liệu UI phải được render/encode theo ngữ cảnh, HTML rich text (nếu có) phải sanitize allowlist. Cấu hình CSP và security headers ở backend.
- **CSRF/XSRF**: Với JWT truyền trong `Authorization` header và không dùng cookie xác thực, trình duyệt không tự gắn token nên CSRF cổ điển được giảm thiểu; bảo vệ XSS vẫn bắt buộc. Nếu dùng cookie, bật `HttpOnly`, `Secure`, `SameSite`, CSRF token cho request thay đổi trạng thái và kiểm tra `Origin`/`Referer`.
- **Broken authentication/session**: Bcrypt; thông tin đăng nhập sai nhận lỗi chung để tránh dò tài khoản, trạng thái bị khóa chỉ được thông báo sau khi mật khẩu đúng; rate limit đăng nhập/đăng ký (bộ đếm hiện giữ trong bộ nhớ tiến trình); JWT dùng secret từ env, thuật toán allowlist, hạn dùng và xác minh claim. STAFF/ADMIN đăng nhập bằng số điện thoại; độc giả có thể dùng số điện thoại hoặc Google Identity Services. Backend xác minh chữ ký, issuer, audience, hạn dùng và email Google đã xác minh; endpoint Google chỉ cấp JWT `USER`, không nhận mã độc giả/MSNV hoặc tài khoản nhân viên. Hiện có thu hồi token khi logout và tăng phiên bản JWT khi khóa/xóa mềm tài khoản. Không log thông tin xác thực; HTTPS bắt buộc ở triển khai.
- **XXE**: API hiện không có nhu cầu nhận XML. Từ chối XML nếu không được hỗ trợ; nếu bổ sung parser XML phải tắt DTD, external entities, XInclude và truy cập file/network bên ngoài, giới hạn kích thước/độ sâu.
- **SSRF**: Backend không tải URL do client cung cấp. Ảnh được gửi dưới dạng tệp multipart và backend gọi cố định Cloudinary HTTPS API; không chuyển tiếp URL/credential tùy ý của client. Nếu bổ sung outbound request khác (bao gồm MoMo tương lai), phải allowlist host/protocol, kiểm tra IP sau DNS resolution, chặn loopback/private/link-local/metadata, giới hạn redirect/timeout/response size.
- **CORS, headers, lỗi và vận hành**: CORS allowlist theo môi trường, body size limit, HTTPS, security headers/CSP, lỗi production không lộ stack/secret, secrets trong biến môi trường; audit các thao tác nhạy cảm mà không ghi token/mật khẩu.
- **Upload**: MIME/đuôi file không đủ để xác minh; kiểm tra chữ ký file và allowlist định dạng, random filename, giới hạn dung lượng, không thực thi file upload và không chấp nhận SVG/HTML chưa sanitize.
- **Cloudinary**: Backend ký request upload/delete bằng `CLOUDINARY_API_KEY` và `CLOUDINARY_API_SECRET`; secrets chỉ nằm ở local backend `.env`/Render. Frontend xác minh chữ ký nội dung JPEG/PNG/WebP, giải mã thử ảnh, chuẩn hóa MIME rồi gửi multipart tới API. Backend tiếp tục xác minh chữ ký file và giới hạn 5 MiB trước khi upload; API lưu URL HTTPS và `public_id` nội bộ, nhưng response chỉ trả URL ảnh. Không cấu hình credential trong Vercel hay biến `VITE_*`.

Các yêu cầu trên là mục tiêu triển khai, không mô tả rằng hệ thống đã đáp ứng. Mọi thay đổi cần cập nhật API/testing docs và kiểm thử cả trường hợp được phép lẫn bị từ chối.

## Quy Ước Dữ Liệu Response

- Dữ liệu của 5 collection chỉ trả các trường được định nghĩa trong sơ đồ CDM của báo cáo; không thêm alias, tên trường tự đặt hoặc metadata ngoài sơ đồ.
- Không trả trường `MatKhau` trong response vì đây là dữ liệu xác thực nhạy cảm.
- Các lớp bao giao thức như `message`, `data`, `token` và response do MoMo quy định không phải trường collection, nên giữ nguyên.
- Response phiếu mượn chỉ gồm trường của collection `theodoimuonsach`, không nhúng thông tin sách, độc giả hoặc nhân viên.
- Metadata `DaXoa`, `ThoiGianXoa`, `MaNguoiXoa` không có trong response tài nguyên hoạt động. Chỉ Admin dùng `includeDeleted=true` ở danh sách sách, độc giả hoặc nhân viên để xem bản ghi đã xóa mềm; metadata chỉ xuất hiện trên các bản ghi đã xóa trong danh sách Admin. Nhật ký dùng schema tiếng Việt riêng của `nhatkykiemtoan`.

---

## 1. Phân Hệ Xác Thực & Tài Khoản (`/api/auth`)

### 📌 `POST /api/auth/login` (Đăng nhập hệ thống)
* **Mô tả**: Độc giả đăng nhập bằng số điện thoại đã đăng ký và mật khẩu; STAFF/ADMIN cũng đăng nhập bằng số điện thoại tại cổng nhân viên. Độc giả còn có thể dùng Google tại endpoint riêng bên dưới. `MaDocGia` và `MSNV` chỉ là mã hồ sơ/nghiệp vụ, không được dùng để đăng nhập. Số điện thoại được kiểm tra không trùng giữa độc giả, nhân viên và hồ sơ đăng ký nhân viên. Nếu tài khoản có trạng thái `Khoa`, thông tin xác thực hợp lệ nhận HTTP 403 với thông báo tài khoản bị khóa và không được cấp JWT; thông tin sai vẫn nhận lỗi chung HTTP 401. Quy tắc này áp dụng cho độc giả và STAFF/ADMIN.
* **Request Body**:
  ```json
  {
    "phone": "0912345678",
    "password": "hashed_password_or_plain"
  }
  ```

### 📌 `POST /api/auth/google` (Đăng nhập độc giả bằng Google)
* **Quyền truy cập**: Public, có rate limit; chỉ dùng đăng nhập độc giả.
* **Request Body**: `{ "idToken": "<Google Identity Services ID Token>" }`; endpoint chỉ chấp nhận trường `idToken`.
* **Xử lý**: Backend xác minh ID Token bằng `GOOGLE_CLIENT_ID`, gồm chữ ký, issuer, audience, hạn dùng và email đã xác minh. Hồ sơ được tìm bằng `MaTaiKhoanGoogle`; hồ sơ độc giả cũ chỉ được liên kết theo email đã xác minh nếu email khớp duy nhất và chưa liên kết với Google ID khác. Nếu chưa có hồ sơ phù hợp, tạo hồ sơ `USER` mới; không tạo số điện thoại hoặc mật khẩu giả. Hồ sơ đã xóa mềm không được đăng nhập. Nếu độc giả có `TrangThaiThe = "Khoa"`, trả HTTP 403 và không cấp JWT.
* **Response (200 OK)**: `{ message, token, data }`; JWT có `type: reader`, `role: USER`; `data` không có `MatKhau`, `MaTaiKhoanGoogle`, ID Token hay secret.
* **Lỗi**: HTTP 400 với ID Token thiếu/sai kiểu hoặc trường không cho phép; HTTP 401 với token không hợp lệ; HTTP 403 với hồ sơ đã xóa mềm hoặc tài khoản độc giả đang `Khoa`; HTTP 409 khi email/định danh xung đột; HTTP 503 khi chưa cấu hình Client ID.

### 📌 `POST /api/auth/staff-login` (Đăng nhập cổng nhân viên)
* **Quyền truy cập**: Public, rate limit.
* **Mô tả**: Chỉ xác thực hồ sơ `nhanvien` theo trường `phone`; không nhận phiên độc giả. Hồ sơ ứng tuyển đang chờ/từ chối chỉ nhận thông báo trạng thái nếu số điện thoại và mật khẩu khớp; tài khoản nhân viên đã khóa nhận HTTP 403 chỉ khi thông tin xác thực khớp. Thông tin sai vẫn nhận lỗi chung HTTP 401; không trường hợp nào trong số này được cấp JWT.
* **Response (200 OK)**:
  ```json
  {
    "message": "Đăng nhập thành công với vai trò Thủ thư.",
    "token": "<JWT>",
    "data": {
      "_id": "670...",
      "MSNV": "NV-0001",
      "HoTenNV": "Nguyễn Văn A",
      "ChucVu": "STAFF",
      "SoDienThoai": "0912345678",
      "DiaChi": "Ninh Kiều, Cần Thơ"
    }
  }
  ```

### 📌 `POST /api/auth/register` (Đăng ký tài khoản độc giả trực tuyến)
* **Request Body**:
  ```json
  {
    "HoLot": "Trần Minh",
    "Ten": "Triết",
    "NgaySinh": "2003-09-15",
    "Phai": "Nam", // Hoặc 1 (Nam), 0 (Nữ)
    "DiaChi": "Ninh Kiều, Cần Thơ",
    "DienThoai": "0912345678",
    "MatKhau": "Reader@123"
  }
  ```
* **Ràng buộc đầu vào**: `DienThoai` phải là số điện thoại Việt Nam gồm 10 chữ số (`/^0[35789][0-9]{8}$/`); `MatKhau` dài 8–128 ký tự, có ít nhất 1 chữ cái, 1 chữ số và 1 ký tự đặc biệt.
* **Response (201 Created)**: Tạo thẻ thành công, mã tự sinh dạng `DG-000001`, mật khẩu được băm Bcrypt. `NgaySinh` khi trả trong response có dạng ISO 8601 UTC, ví dụ `2003-09-15T00:00:00.000Z`.

### 📌 `POST /api/yeu-cau-nhan-vien` (Gửi hồ sơ đăng ký nhân viên)
* **Quyền truy cập**: Public, có rate limit; chỉ nhận `HoTenNV`, `SoDienThoai`, `DiaChi`, `MatKhau` scalar. Mật khẩu dài 8–128 ký tự, gồm ít nhất 1 chữ cái, 1 chữ số và 1 ký tự đặc biệt, được băm Bcrypt trước khi lưu.
* **Xử lý**: Tạo hồ sơ `yeucaunhanvien` trạng thái `ChoDuyet`; không tạo hồ sơ độc giả/nhân viên, không cấp JWT. `SoDienThoai` phải đúng định dạng Việt Nam 10 chữ số (`/^0[35789][0-9]{8}$/`), chưa tồn tại trong `docgia`, `nhanvien` và chưa có hồ sơ đang chờ.
* **Response (201 Created)**: `{ message, data }`; dữ liệu chỉ gồm id, họ tên, số điện thoại, địa chỉ, trạng thái và thời gian gửi; không có mật khẩu.

### API duyệt hồ sơ nhân viên
* `POST /api/yeu-cau-nhan-vien/status`: [Công khai, có giới hạn tốc độ] Nhận `SoDienThoai`, `MatKhau` đã đăng ký; xác thực ứng viên rồi trả trạng thái, thời điểm gửi/xử lý, lý do từ chối (nếu có), và `MSNV` nếu đã duyệt. Không trả mật khẩu/hash và không cấp JWT. Thông tin không hợp lệ trả lỗi chung HTTP 401.
* `GET /api/yeu-cau-nhan-vien`: [ADMIN] Liệt kê hồ sơ chờ duyệt; không trả hash mật khẩu.
* `PUT /api/yeu-cau-nhan-vien/:id/approve`: [ADMIN] Duyệt một hồ sơ đang chờ, tạo tài khoản `nhanvien` chức vụ `STAFF`, đánh dấu `DaDuyet`, xóa hash khỏi hồ sơ và thông báo cho nhân viên mới. Hồ sơ lưu `NguoiDuyet` là `MSNV` của Admin thực hiện và `MSNV` là mã nhân viên mới được cấp; cả hai tham chiếu logic đến `nhanvien.MSNV` nhưng có ý nghĩa khác nhau.
* `PUT /api/yeu-cau-nhan-vien/:id/reject`: [ADMIN] Nhận `{ "LyDoTuChoi": "..." }`, lưu trạng thái `TuChoi`, lý do và `NguoiDuyet` là `MSNV` của Admin; `MSNV` của ứng viên không được cấp. Ứng viên đăng nhập bằng đúng số điện thoại/mật khẩu đã đăng ký sẽ thấy trạng thái/lý do nhưng không nhận JWT.
* Cả duyệt và từ chối ghi sự kiện append-only vào `nhatkykiemtoan`; API này không cho sửa/xóa hồ sơ đã xét duyệt.

Đăng nhập Google chỉ dành cho độc giả qua `POST /api/auth/google`; STAFF/ADMIN vẫn dùng số điện thoại và mật khẩu tại cổng quản lý. Tài khoản Google-only có thể chưa có `DienThoai`/`MatKhau`; độc giả có thể bổ sung số điện thoại qua cập nhật hồ sơ trước khi cần liên hệ thư viện.

### 📌 `GET /api/auth/me` (Thông tin người dùng hiện tại)
* **Response (200 OK)**: `{ "data": { ... } }`; dữ liệu `data` chỉ gồm các trường của collection tương ứng trong sơ đồ CDM. Hồ sơ nhân viên chỉ có `ChucVu`, không thêm trường `VaiTro`.

### Cập nhật hồ sơ nhân viên (`PUT /api/nhanvien/:id`)
* **Quyền truy cập**: Nhân viên hoặc quản trị viên đã đăng nhập; chỉ được cập nhật hồ sơ có `_id` hoặc `MSNV` khớp với danh tính trong JWT.
* **Trường được phép sửa**: `HoTenNV`, `SoDienThoai`, `DiaChi`; ảnh `AnhDaiDien` được gửi bằng multipart file và backend chuyển lên Cloudinary. `SoDienThoai` nếu cập nhật phải đúng định dạng Việt Nam 10 chữ số (`/^0[35789][0-9]{8}$/`) và không trùng tài khoản khác. Không cho phép sửa `MSNV`, `ChucVu` hoặc `MatKhau`.
* **Response**: `{ "message": "...", "data": { ... } }`; `data` chỉ gồm các trường nhân viên trong CDM, có URL ảnh nhưng không chứa `MatKhau` hoặc `MaAnhCloudinary`.

### Danh sách nhân viên (`GET /api/nhanvien`)
* **Quyền truy cập**: Chỉ `ADMIN` (JWT nhân viên có chức vụ ADMIN); STAFF/USER bị từ chối.
* **Mô tả**: Trả danh sách hồ sơ từ collection `nhanvien`, hỗ trợ `?search=...` theo mã nhân viên, họ tên hoặc số điện thoại và `?chucVu=...` để lọc chức vụ.
* **Response**: Mảng hồ sơ chỉ gồm `_id`, `MSNV`, `HoTenNV`, `ChucVu`, `SoDienThoai`, `DiaChi`, `AnhDaiDien`, `TrangThaiThe`; tuyệt đối không có `MatKhau` hoặc `PhienBanToken`. Đây là danh sách nhân sự riêng, không phải danh sách hồ sơ độc giả.

### Tạo tài khoản nhân viên (`POST /api/nhanvien`)
* **Quyền truy cập**: Chỉ ADMIN.
* **Trường bắt buộc**: `HoTenNV`, `SoDienThoai`, `MatKhau`; số điện thoại phải đúng định dạng Việt Nam 10 chữ số (`/^0[35789][0-9]{8}$/`) và chưa được dùng bởi tài khoản/hồ sơ khác; mật khẩu dài 8–128 ký tự, gồm ít nhất 1 chữ cái, 1 chữ số và 1 ký tự đặc biệt. Hệ thống tự sinh `MSNV`.
* **Đăng nhập**: Tài khoản nhân viên dùng `SoDienThoai`; đăng nhập bằng `MSNV` bị từ chối. Tài khoản đã xóa mềm không đăng nhập được; Admin có thể khôi phục qua API bên dưới.
* `PUT /api/nhanvien/:id/lock`: [ADMIN] Nhận `{ "LyDo": "..." }`; chỉ khóa thủ thư đang hoạt động. Admin tự khóa hoặc tác động lên tài khoản Admin khác bị từ chối 403. Tăng `PhienBanToken`, ghi nhật ký kiểm toán và thông báo thủ thư.
* `PUT /api/nhanvien/:id/unlock`: [ADMIN] Nhận `{ "LyDo": "..." }`; chỉ mở khóa thủ thư đang bị khóa. Giữ nguyên phiên bản token đã tăng, ghi nhật ký và thông báo.
* Khi `TrangThaiThe = "Khoa"`, số điện thoại và mật khẩu đúng nhận HTTP 403 với thông báo tài khoản đang bị khóa; mật khẩu sai hoặc tài khoản không tồn tại vẫn nhận HTTP 401 chung. Không cấp JWT trong cả hai trường hợp bị từ chối. Middleware kiểm tra trạng thái và phiên bản JWT trên mọi request đã xác thực; token cũ vẫn bị thu hồi sau khi mở khóa, nên không thể bỏ qua bằng Postman.

---

## 2. Quản Lý Sách (`/api/sach`)

* `GET /api/sach`: Lấy danh sách sách đang hoạt động (mặc định ẩn `DaXoa=true`; hỗ trợ `?search=...&maNxb=...&maTheLoai=TL-0002&availableOnly=true`).
* `GET /api/sach/:id`: Chi tiết sách đang hoạt động theo ObjectId hoặc `MaSach`; sách đã xóa mềm trả 404.
* `GET /api/sach?includeDeleted=true`: [Admin] Lấy danh sách sách đã xóa mềm; response kèm `DaXoa`, `ThoiGianXoa`, `MaNguoiXoa` để quản trị/phục hồi.
* `POST /api/sach`: [STAFF/ADMIN] Thêm sách mới (`TenSach`, `DonGia`, `SoQuyen`, `NamXuatBan`, `MaNXB`, `MaTheLoai`, `TacGia`, `MoTa`); ảnh bìa `HinhAnh` được gửi bằng multipart file. Backend xác minh JPEG/PNG/WebP tối đa 5 MiB rồi tải ảnh lên Cloudinary. `MaTheLoai` bắt buộc và phải tồn tại trong danh mục. Tự động sinh `MaSach: SACH-000001`.
* `PUT /api/sach/:id`: [STAFF/ADMIN] Cập nhật thông tin sách/điều chỉnh tồn kho; nếu thay ảnh, gửi multipart file `HinhAnh`. Response chỉ trả URL ảnh, không trả `MaAnhCloudinary`.
* `GET /api/theloai`: Danh mục thể loại công khai (`_id`, `MaTheLoai`, `TenTheLoai`, `MoTa`); danh mục mặc định được khởi tạo idempotent.
* `DELETE /api/sach/:id`: [STAFF/ADMIN] Xóa mềm; chặn nếu sách đang có phiếu `DangMuon`, `ChoDuyet` hoặc `ChoNhan`; document được giữ lại và actor được ghi log.
* `PUT /api/sach/:id/restore`: [Admin] Khôi phục sách đã xóa mềm về danh mục hoạt động; log người thực hiện.

---

## 3. Quản Lý Nhà Xuất Bản (`/api/nhaxuatban`)

* `GET /api/nhaxuatban`: Danh sách NXB trong hệ thống.
* `GET /api/nhaxuatban/:id`: Chi tiết NXB theo ObjectId hoặc `MaNXB`.
* `POST /api/nhaxuatban`: [Manager/Admin] Thêm NXB mới (`TenNXB`, `DiaChi`). Tự động sinh `MaNXB: NXB-0001`.
* `PUT /api/nhaxuatban/:id`: [Manager/Admin] Cập nhật thông tin NXB; body chỉ nhận `TenNXB`, `DiaChi` (không gửi `_id`/`MaNXB`, mã được giữ nguyên).
* `DELETE /api/nhaxuatban/:id`: [Manager/Admin] Xóa NXB (Chặn xóa nếu còn sách trong kho tham chiếu).

---

## 4. Quản Lý Độc Giả (`/api/docgia`)

* `GET /api/docgia`: [Manager/Admin] Danh sách độc giả (Hỗ trợ lọc: `?trangThai=DanhSachDen`, `?search=...`). Vai trò độc giả không được dùng để cấp quyền nhân viên.

## Hộp thư thông báo (`/api/thongbao`)

- `GET /api/thongbao?limit=10`: [USER/STAFF/ADMIN đã đăng nhập] Lấy tối đa 50 thông báo mới nhất và tổng số chưa đọc. Backend lấy mã `MaDocGia`/`MSNV` và loại người nhận từ JWT; mỗi phiên chỉ đọc hộp thư của chính tài khoản hiện tại.
- `PUT /api/thongbao/:id/read`: [Người nhận đã đăng nhập] Đánh dấu một thông báo của chính mình là đã đọc; trả 404 nếu id không tồn tại hoặc thuộc người khác.
- `PUT /api/thongbao/read-all`: [Người nhận đã đăng nhập] Đánh dấu tất cả thông báo của tài khoản hiện tại đã đọc.
- API không nhận nội dung/người nhận từ client và không cung cấp xóa thông báo. Backend tạo thông báo cho thay đổi trạng thái thẻ độc giả, duyệt/từ chối/trả/báo mất phiếu mượn, lúc Admin tạo nhân viên và khi hồ sơ ứng tuyển được duyệt.
- Response GET: `{ "data": [{ "_id", "LoaiNguoiNhan", "MaNguoiNhan", "LoaiThongBao", "TieuDe", "NoiDung", "MaThamChieu", "DaDoc", "ThoiGian" }], "unreadCount": 2 }`. `MaNguoiNhan` là `MaDocGia` khi `LoaiNguoiNhan=docgia` hoặc `MSNV` khi `LoaiNguoiNhan=nhanvien`; không dùng ObjectId hồ sơ làm tham chiếu người nhận. Đây là schema riêng của collection hỗ trợ.
* `GET /api/docgia/:id`: Xem hồ sơ độc giả theo `_id`, `MaDocGia` hoặc `DienThoai`; hồ sơ đã xóa mềm trả 404.
* `GET /api/docgia?includeDeleted=true`: [ADMIN] Xem cả hồ sơ đã xóa mềm; metadata `DaXoa`, `ThoiGianXoa`, `MaNguoiXoa` chỉ trả trên hồ sơ đã xóa.
* `POST /api/docgia`: Tạo hồ sơ độc giả mới.
* `PUT /api/docgia/:id`: [Độc giả đã đăng nhập] Cập nhật hồ sơ của chính mình; xác thực JWT và chỉ cho phép sửa `HoLot`, `Ten`, `NgaySinh`, `Phai`, `DiaChi`, `DienThoai`; ảnh đại diện được gửi dưới dạng multipart file `AnhDaiDien` và được chuyển backend sang Cloudinary. Tài khoản Google chưa có `DienThoai` được phép bỏ qua trường này khi cập nhật hồ sơ/ảnh; số điện thoại được bổ sung hoặc gửi lên phải đúng định dạng Việt Nam 10 chữ số (`/^0[35789][0-9]{8}$/`) và chưa được tài khoản khác sử dụng. Nếu hồ sơ đã có số điện thoại thì không được xóa số đó. Không cho phép sửa mã độc giả, mật khẩu, vai trò, trạng thái thẻ hoặc số lần vi phạm. Response chỉ có URL ảnh, không có `MaAnhCloudinary`.
* `PUT /api/docgia/:id/lock`: [Super Admin] Khóa khẩn cấp thẻ đang hoạt động (`HoatDong` → `Khoa`), không thay đổi `SoLanViPham`.
* `PUT /api/docgia/:id/unblock`: [Super Admin] Chỉ mở khóa thẻ trạng thái `Khoa`; giữ nguyên `SoLanViPham`. Nếu đã đạt 3 lần vi phạm, trạng thái sau mở khóa là `DanhSachDen`.
* `PUT /api/docgia/:id/reinstate`: [Super Admin] Xét gỡ khỏi Danh sách đen bằng thao tác riêng (`DanhSachDen` → `HoatDong`) và đặt `SoLanViPham = 0` cho chu kỳ tiếp theo; ghi sự kiện `DOCGIA_GO_DANH_SACH_DEN` với giá trị trước/sau vào `nhatkykiemtoan`. Không dùng thay cho mở khóa khẩn cấp.
* `DELETE /api/docgia/:id`: [ADMIN] Xóa mềm độc giả; chặn nếu còn phiếu mượn `ChoDuyet`, `ChoNhan` hoặc `DangMuon`; tăng `PhienBanToken`, ghi audit và giữ lịch sử mượn. Document không bị xóa khỏi MongoDB.
* `PUT /api/docgia/:id/restore`: [ADMIN] Khôi phục hồ sơ; giữ nguyên trạng thái thẻ và số lần vi phạm. JWT cũ không được kích hoạt lại.

### Quản lý tài khoản nhân viên (`/api/nhanvien`)
* `GET /api/nhanvien?includeDeleted=true`: [ADMIN] Xem danh sách gồm tài khoản đã xóa mềm; metadata xóa chỉ trả trên bản ghi đã xóa.
* `DELETE /api/nhanvien/:id`: [ADMIN] Xóa mềm tài khoản `STAFF`; không cho xóa `ADMIN`, không cho tự xóa, chặn khi còn phụ trách phiếu `ChoNhan`/`DangMuon`; tăng `PhienBanToken`, ghi audit và giữ lịch sử liên quan.
* `PUT /api/nhanvien/:id/restore`: [ADMIN] Khôi phục tài khoản `STAFF`; giữ nguyên trạng thái khóa; yêu cầu đăng nhập lại.

---

## 5. Quản Lý Mượn - Trả & Xử Lý Sự Cố (`/api/theodoimuonsach`)

### 📌 `GET /api/theodoimuonsach`
* **Mô tả**: Lấy danh sách phiếu mượn với các trường được định nghĩa trong collection `theodoimuonsach`; không trả object lồng ghép từ các collection khác.
* **Query Params**: `?maDocGia=DG-000001&trangThai=DangMuon`

### 📌 `POST /api/theodoimuonsach` (Độc giả đăng ký mượn)
* **Request Body**: `{ "MaDocGia": "DG-000001", "MaSach": "SACH-000001", "GhiChu": "..." }`
* **Xử lý**:
  - Chặn nếu thẻ độc giả ở trạng thái `DanhSachDen` hoặc `Khoa` (HTTP 403).
  - Chặn nếu độc giả đã có 3 phiếu đang lưu thông (`ChoDuyet`, `ChoNhan`, `DangMuon`) (HTTP 400).
  - Chặn nếu sách đã hết trong kho `SoQuyen <= 0` (HTTP 400).
  - Tạo phiếu với `TrangThai: "ChoDuyet"`.

### 📌 `PUT /api/theodoimuonsach/:id/huy` (Độc giả hủy yêu cầu trước khi nhận)
* **Quyền truy cập**: Độc giả (`USER`) đã đăng nhập; chỉ được hủy phiếu của chính mình.
* **Điều kiện**: Phiếu thuộc chính độc giả và ở trạng thái `ChoDuyet` hoặc `ChoNhan`; không thể hủy sau bàn giao. Hủy thành công chuyển `DaHuy`.
* **Tồn kho**: Hủy `ChoDuyet` không đổi kho; hủy `ChoNhan` hoàn lại một cuốn đã giữ. Phiếu không còn tính vào hạn mức 3 cuốn.
* **Cạnh tranh**: Dùng cập nhật trạng thái có điều kiện; nếu hủy, duyệt, bàn giao hoặc hết hạn chạy đồng thời, chỉ một chuyển trạng thái có hiệu lực và không hoàn kho lặp.

### 📌 `PUT /api/theodoimuonsach/:id/duyet` (Thủ thư phê duyệt và giữ sách)
* **Quyền truy cập**: Bắt buộc JWT của nhân viên (`STAFF`) hoặc quản trị viên (`ADMIN`). `MSNV` được lấy từ token, không nhận danh tính nhân viên từ request body.
* **Xử lý**:
  - Kiểm tra kho `SoQuyen > 0`, giữ một cuốn bằng cách giảm tồn kho 1.
  - Cập nhật `TrangThai: "ChoNhan"`, `NgayDuyet`, `HanNhan = NgayDuyet + 3 ngày`, `MSNV`; `NgayMuon` và `NgayHenTra` vẫn null.
  - Gửi thông báo hạn nhận. Phiếu có thể hủy trước khi bàn giao; cạnh tranh thất bại trả HTTP 409 và hoàn kho nếu bước giữ đã xảy ra.

### 📌 `PUT /api/theodoimuonsach/:id/giao-sach` (Thủ thư xác nhận bàn giao)
* **Quyền truy cập**: `STAFF` hoặc `ADMIN`; không nhận MSNV từ body, lấy từ JWT.
* **Điều kiện**: Phiếu phải ở `ChoNhan` và chưa qua hết ngày `HanNhan`; hết hạn trả HTTP 409.
* **Xử lý**: Chuyển `DangMuon`, đặt `NgayMuon` bằng ngày bàn giao thực tế và `NgayHenTra = NgayMuon + 14 ngày`; ngày này mới bắt đầu tính thời hạn. Ghi audit `PHIEU_BAN_GIAO_SACH` và gửi thông báo cho độc giả.
* **Hết hạn nhận**: Backend tự chuyển `ChoNhan` quá hạn sang `QuaHanNhan`, hoàn kho, ghi audit `PHIEU_QUA_HAN_NHAN` và thông báo độc giả; xử lý lúc khởi động, định kỳ mỗi phút và trước khi đọc/đăng ký.

### 📌 `PUT /api/theodoimuonsach/:id/gia-han` (Độc giả gia hạn mượn)
* **Quyền truy cập**: Độc giả (`USER`) đã đăng nhập; chỉ được gia hạn phiếu của chính mình. Request không nhận trường body.
* **Điều kiện**: Phiếu ở `DangMuon`, `NgayHenTra` sau ngày hiện tại và `SoLanGiaHan` chưa đạt 1; không gia hạn phiếu đã trả/mất hoặc đã đến hạn.
* **Xử lý**: Cộng đúng 7 ngày vào hạn trả hiện tại; đặt `SoLanGiaHan = 1`, `NgayGiaHan` bằng ngày thao tác. Dùng cập nhật có điều kiện để chặn gia hạn đua/lặp; lỗi điều kiện hoặc cạnh tranh trả HTTP 409, sai chủ phiếu trả HTTP 403.
* **Theo dõi**: Ghi audit `PHIEU_GIA_HAN` với hạn cũ/mới và gửi thông báo. Không đổi trạng thái phiếu hoặc tồn kho.

### 📌 `PUT /api/theodoimuonsach/:id/tu-choi` (Từ chối yêu cầu)
* **Request Body**: `{ "lyDo": "Không đủ điều kiện" }`
* **Xử lý**: Cập nhật `TrangThai: "TuChoi"`, `GhiChu: lyDo`.

### 📌 `PUT /api/theodoimuonsach/:id/tra-sach` (Xác nhận hoàn trả sách)
* **Xử lý**:
  - Tăng kho: `SoQuyen = SoQuyen + 1`.
  - Cập nhật: `TrangThai: "DaTra"`, `NgayTra = hiện tại`.
  - Nếu `NgayTra > NgayHenTra`: Tự động tăng `SoLanViPham` của độc giả. Nếu đạt 3 lần, tự động chuyển sang `DanhSachDen`.

### 📌 `PUT /api/theodoimuonsach/:id/bao-mat` (Thủ thư xử lý mất sách)
* **Quyền truy cập**: `STAFF` hoặc `ADMIN`.
* **Request Body**: `{ "ghiChu": "Làm mất sách vật lý" }`
* **Xử lý**:
  - Chuyển `TrangThai: "MatSach"`.
  - Gán tiền bồi thường: `GiaTriBoiThuong = Sach.DonGia`.
  - **Không cộng hoàn trả kho** `SoQuyen`.
  - Tăng `SoLanViPham` của độc giả lên 1. Nếu đạt 3 lần, đưa thẻ vào `DanhSachDen`.

### 📌 `PUT /api/theodoimuonsach/:id/bao-mat-doc-gia` (Độc giả tự báo mất sách trực tuyến)
* **Quyền truy cập**: Độc giả (`USER`) đã đăng nhập; chỉ áp dụng cho phiếu của chính mình đang ở `DangMuon`.
* **Request Body**: `{ "ghiChu": "Làm mất sách cá nhân, xin đền bù qua PayOS" }`
* **Xử lý**:
  - Chuyển `TrangThai: "MatSach"`, `NgayTra = hiện tại`, gán `GiaTriBoiThuong = Sach.DonGia`, không hoàn kho `SoQuyen`.
  - Tăng `SoLanViPham` thêm 1 (nếu đạt 3 lần chuyển `DanhSachDen`), ghi `nhatkykiemtoan` (`PHIEU_BAO_MAT_SACH`) với tác nhân `docgia` và gửi thông báo.

---

## 6. Nhật Ký Kiểm Toán (`/api/nhatkykiemtoan`)

* `GET /api/nhatkykiemtoan`: [Admin] Endpoint chỉ đọc; hỗ trợ lọc `HanhDong`, `LoaiDoiTuong`, `MaSach`, `MaDocGia`, `MSNV`, `from`, `to`, `limit`, `skip`; tối đa 300 bản ghi/trang.
* Response: `{ "items": [ ... ], "total": 123, "limit": 50, "skip": 0 }`. Mỗi item dùng `HanhDong`, `LoaiDoiTuong`, `MaDoiTuong`, thông tin tác nhân, snapshot sách/độc giả/nhân viên, `ChiTiet` và `ThoiGian`.
* Sự kiện ghi: thêm/sửa/xóa mềm/khôi phục sách; độc giả gửi yêu cầu mượn; nhân viên duyệt/giao, từ chối, xác nhận trả, ghi nhận mất; độc giả báo mất/tạo mã đền bù PayOS/xác nhận chuyển khoản; quản trị viên/thủ thư duyệt hoặc từ chối đền bù; Admin xóa phiếu lưu trữ.
* Nhật ký append-only, không có API cập nhật/xóa; không ghi token/mật khẩu. Chỉ ADMIN được đọc; USER/STAFF bị từ chối.

---

## 7. Thanh Toán Đền Bù Mất Sách Qua PayOS (`/api/payment/payos`)

Tích hợp cổng thanh toán **PayOS Merchant API v2** (`https://api-merchant.payos.vn/v2/payment-requests`), ký số HMAC-SHA256 bằng `PAYOS_CHECKSUM_KEY` tại backend. Tuyệt đối không lộ `PAYOS_API_KEY` hoặc `PAYOS_CHECKSUM_KEY` ra frontend.

* `POST /api/payment/payos/create`: [USER] Nhận `{ "borrowId": "...", "ghiChu": "...", "forceNew": false }`. Chỉ chủ phiếu được thực hiện. Nếu phiếu đang `DangMuon`, tự động báo mất (`MatSach`, tính `GiaTriBoiThuong = Sach.DonGia`) rồi tạo link thanh toán & mã VietQR trên PayOS, lưu vào `giaodichboithuong` với `TrangThaiDuyet = "ChoChuyenKhoan"`, ghi audit `PHIEU_TAO_MA_PAYOS`.
* `GET /api/payment/payos/borrow/:borrowId`: [USER sở hữu phiếu hoặc STAFF/ADMIN] Lấy giao dịch đền bù mới nhất của phiếu mượn; nếu `TrangThaiCongThanhToan = "PENDING"`, backend tự động đồng bộ trạng thái từ PayOS API.
* `PUT /api/payment/payos/borrow/:borrowId/confirm`: [USER sở hữu phiếu] Độc giả xác nhận đã chuyển khoản đền bù; backend đồng bộ trạng thái PayOS, chuyển `TrangThaiDuyet` sang `"ChoDuyet"`, ghi audit `PHIEU_XAC_NHAN_CK_PAYOS` và gửi thông báo tới Quản trị viên / Thủ thư.
* `POST /api/payment/payos/order/:orderCode/sync`: [USER] Đồng bộ trạng thái khi độc giả quay về từ `returnUrl` của trang thanh toán PayOS (`/profile?payos=paid&orderCode=...`).
* `POST /api/payment/payos/webhook`: [Public Webhook từ PayOS] Xác minh chữ ký HMAC-SHA256 của PayOS; khi `code === "00"`, cập nhật `TrangThaiCongThanhToan = "PAID"`, `XacMinhTuDong = true`, chuyển `TrangThaiDuyet = "ChoDuyet"` và thông báo cho Quản trị viên.
* `GET /api/payment/payos/transactions`: [USER xem của mình / STAFF, ADMIN xem toàn bộ] Hỗ trợ `?latestPerBorrow=true&trangThaiDuyet=ChoDuyet`.
* `PUT /api/payment/payos/transactions/:id/approve`: [STAFF/ADMIN] Duyệt xác nhận hoàn tất đền bù mất sách (`TrangThaiDuyet = "DaDuyet"`), lưu `NguoiDuyet = MSNV`, ghi audit `PHIEU_DUYET_DEN_BU` và thông báo cho độc giả.
* `PUT /api/payment/payos/transactions/:id/reject`: [STAFF/ADMIN] Từ chối yêu cầu đền bù kèm `{ "lyDo": "..." }` (tối đa 500 ký tự), cập nhật `TrangThaiDuyet = "TuChoi"`, ghi audit `PHIEU_TU_CHOI_DEN_BU` và thông báo cho độc giả.

---

## 8. Trợ Lý Thư Viện AI — Gemini Chatbox (`/api/chatbot`)

* `POST /api/chatbot/ask`: [Public + `optionalAuth`] Nhận `{ "message": "...", "history": [{ "role": "user" | "assistant", "text": "..." }] }`.
* **Xử lý**:
  - Truy vấn thời gian thực danh mục sách đang hoạt động (`sach`), danh mục thể loại (`theloai`), nhà xuất bản (`nhaxuatban`) và thông tin phiên hiện tại (hồ sơ độc giả, các phiếu mượn, giao dịch đền bù PayOS nếu là `USER`; hoặc thống kê vận hành nếu là `STAFF`/`ADMIN`).
  - Gọi cố định Gemini API HTTPS (`GEMINI_API_URL` thuộc `generativelanguage.googleapis.com` với `GEMINI_API_KEY`); có cơ chế tri thức nội bộ dự phòng (Local Library Knowledge Engine) khi kết nối ngoài gián đoạn để luôn tư vấn chính xác sách, thể loại, mô tả nội dung và quy định website.
  - Trả về `{ "message": "...", "data": { "reply": "...", "source": "gemini" | "library_knowledge_engine", "suggestedBooks": [...], "timestamp": "..." } }`.


## Quy ước tên trường dữ liệu

Các trường dữ liệu trả về trong `data` tuân thủ tên tiếng Việt của collection, gồm metadata xóa mềm `DaXoa`, `ThoiGianXoa`, `MaNguoiXoa` và trường NXB `TenNXB`. Collection thu hồi JWT là `phienbithuhoi`. Giao dịch bồi thường trả các trường như `MaDonThanhToan`, `UrlThanhToan`, `TrangThaiCongThanhToan`; tên thuộc tính trong request/response gửi trực tiếp với PayOS vẫn theo hợp đồng PayOS. `CreatedAt` và `UpdatedAt` được giữ nguyên theo quy ước dự án.
