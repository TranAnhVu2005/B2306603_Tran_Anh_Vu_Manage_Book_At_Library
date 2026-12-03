# 04. QUY TẮC NGHIỆP VỤ & LUỒNG HOẠT ĐỘNG (FLOW LOGIC)

Tài liệu này định nghĩa chi tiết các quy tắc ràng buộc logic nghiệp vụ bám sát theo Báo cáo đề tài CT449.

---

## 1. Sơ Đồ Trạng Thái Vòng Đời Phiếu Mượn Sách

```mermaid
stateDiagram-v2
    [*] --> ChoDuyet: Độc giả đăng ký mượn trực tuyến
    ChoDuyet --> TuChoi: Thủ thư từ chối (Không đủ điều kiện)
    ChoDuyet --> ChoNhan: Thủ thư duyệt (Kho SoQuyen - 1, giữ sách 3 ngày)
    ChoNhan --> DangMuon: Thủ thư xác nhận bàn giao (bắt đầu hạn 14 ngày)
    ChoNhan --> QuaHanNhan: Hết 3 ngày không nhận (Kho SoQuyen + 1)
    ChoDuyet --> DaHuy: Độc giả hủy trước khi thủ thư xử lý
    ChoNhan --> DaHuy: Độc giả hủy trước khi nhận sách (Kho SoQuyen + 1)
    DangMuon --> DaTra: Thủ thư xác nhận trả (Kho SoQuyen + 1, Kiểm tra trễ hạn)
    DangMuon --> MatSach: Ghi nhận mất sách (GiaTriBoiThuong = DonGia, Kho giữ nguyên, Tăng vi phạm +1)
    MatSach --> DaThanhToan: Thanh toán bồi hoàn qua MoMo / Quầy
    DaTra --> [*]
    TuChoi --> [*]
    DaHuy --> [*]
    QuaHanNhan --> [*]
    DaThanhToan --> [*]
```

---

## 2. Ràng Buộc Điều Kiện Mượn Sách

### Chuẩn hóa ngày và thời gian

- Trường ngày trong MongoDB dùng BSON `Date`. Ngày nghiệp vụ không mang giờ được lưu tại 00:00 UTC; trường thời điểm phát sinh (ví dụ thời gian gửi hồ sơ, audit, thông báo) lưu instant đầy đủ.
- Form gửi ngày theo `YYYY-MM-DD`; backend kiểm tra ngày hợp lệ rồi chuẩn hóa thành BSON Date. JSON response serialize Date thành ISO 8601 UTC; frontend lấy phần ngày lịch để hiển thị và so sánh theo múi giờ nghiệp vụ của thư viện `Asia/Ho_Chi_Minh`.
- Trường ngày chưa phát sinh dùng `null`, không lưu chuỗi rỗng hoặc chuỗi ngày.

1. **Trạng thái Thẻ Độc giả**:
   - `HoatDong`: Thẻ có thể đăng ký mượn nếu đáp ứng các điều kiện khác.
   - `Khoa`: Khóa khẩn cấp, ví dụ khi độc giả báo mất thẻ; hệ thống từ chối mượn cho đến khi Admin mở khóa.
   - `DanhSachDen`: Chế tài khi đạt từ 3 lần vi phạm; hệ thống từ chối mượn, khác với khóa khẩn cấp.
   - Cả `Khoa` và `DanhSachDen` đều bị từ chối mượn với HTTP 403, nhưng được quản lý bằng các thao tác riêng.
2. **Hạn mức mượn tối đa 3 cuốn**:
   - Mỗi độc giả chỉ được phép có tối đa 3 phiếu đang lưu thông (`ChoDuyet`, `ChoNhan`, `DangMuon`). Phiếu hết hạn nhận được đóng và giải phóng hạn mức.
   - Độc giả được hủy phiếu `ChoDuyet` hoặc `ChoNhan` trước khi nhận sách. Phiếu chuyển thành `DaHuy`, không xóa lịch sử; hủy `ChoDuyet` không đổi kho, hủy `ChoNhan` hoàn lại cuốn đã giữ.
   - Hủy, duyệt, bàn giao và từ chối dùng cập nhật có điều kiện. Chỉ một thao tác cạnh tranh có thể đổi trạng thái thành công; bàn giao không thể hoàn tất sau khi hết hạn nhận.
3. **Kiểm tra tồn kho thời gian thực**:
   - Chỉ cho phép đăng ký mượn khi sách có `SoQuyen > 0`.
   - `ChoDuyet`: Chưa trừ kho. Khi thủ thư duyệt, trừ `SoQuyen` một cuốn để giữ chỗ, chuyển sang `ChoNhan`, ghi `NgayDuyet` và `HanNhan = NgayDuyet + 3 ngày`. Độc giả có thể nhận đến hết ngày `HanNhan`.
   - Nếu qua hết `HanNhan` mà chưa nhận, hệ thống tự chuyển `QuaHanNhan`, cộng trả một cuốn vào kho, ghi audit và gửi thông báo. Tác vụ chạy khi backend khởi động, định kỳ mỗi phút và trước các lần đọc/đăng ký mượn để trạng thái/kho được cập nhật.
   - Tại quầy, thủ thư chỉ chọn **Xác nhận giao sách** sau khi bàn giao vật lý. Khi đó chuyển `ChoNhan` sang `DangMuon`, ghi `NgayMuon` bằng ngày bàn giao và `NgayHenTra = NgayMuon + 14 ngày`; ghi nhận nhân viên bàn giao. Duyệt không bắt đầu thời hạn mượn.
4. **Gia hạn mượn sách**:
   - Chủ phiếu là độc giả đã đăng nhập, phiếu đang `DangMuon`, còn trước ngày `NgayHenTra` và `SoLanGiaHan = 0` mới được gia hạn.
   - Mỗi phiếu chỉ gia hạn tối đa một lần; hạn trả mới bằng hạn hiện tại cộng 7 ngày, không tính lại từ ngày thao tác.
   - Không cho gia hạn vào chính ngày đến hạn hoặc sau hạn. Cập nhật có điều kiện để tránh gia hạn lặp do nhiều request đồng thời.
   - Ghi `SoLanGiaHan = 1`, `NgayGiaHan`, audit `PHIEU_GIA_HAN` và thông báo kết quả cho độc giả. Thao tác này không làm thay đổi tồn kho hay trạng thái phiếu.

---

## 3. Quy Trình Hoàn Trả Sách & Xử Lý Vi Phạm Trễ Hạn

1. **Hoàn trả đúng hạn (`NgayTra <= NgayHenTra`)**:
   - Thủ thư kiểm tra tình trạng sách tại quầy và nhấn **Xác nhận trả**.
   - Cập nhật: `TrangThai = "DaTra"`, `NgayTra = hiện tại`.
   - Hoàn trả lại kho: `SoQuyen = SoQuyen + 1`.
2. **Hoàn trả trễ hạn (`NgayTra > NgayHenTra`)**:
   - Hệ thống tự động phát hiện trễ hạn, ghi chú "Đã trả (Quá hạn mượn quy định)".
   - Tăng số lần vi phạm của độc giả: `SoLanViPham = SoLanViPham + 1`.
   - **Quy tắc đưa vào Danh sách đen tự động**:
     - Nếu lần vi phạm vừa ghi nhận làm `SoLanViPham` đạt từ 3 trở lên: Hệ thống tự động chuyển trạng thái thẻ sang `TrangThaiThe = "DanhSachDen"`, tước quyền mượn sách kể cả khi thẻ trước đó đang `Khoa`.

---

## 4. Quy Trình Báo Mất Sách & Thanh Toán Bồi Thường Trực Tuyến Qua PayOS

1. **Độc giả tự báo mất trên website hoặc thủ thư kiểm kê phát hiện mất**:
   - Độc giả có thể bấm **"Báo mất & Đền bù"** ngay tại tab **Đang mượn** trong `/profile` (`PUT /api/theodoimuonsach/:id/bao-mat-doc-gia` hoặc `POST /api/payment/payos/create`), hoặc thủ thư bấm **Báo mất** tại quầy (`PUT /api/theodoimuonsach/:id/bao-mat`).
   - Phiếu mượn chuyển sang `MatSach`.
   - **Không cộng hoàn trả kho** `SoQuyen` (sách bị mất thật sự).
   - Tự động gán tiền bồi hoàn: `GiaTriBoiThuong = Sach.DonGia`.
   - Tăng số lần vi phạm của độc giả lên 1: `SoLanViPham = SoLanViPham + 1`. Nếu đạt 3 lần, thẻ độc giả bị đưa vào `DanhSachDen`.
2. **Thanh toán bồi hoàn qua PayOS & Chờ Quản trị viên duyệt**:
   - Độc giả khởi tạo phiên thanh toán đền bù qua `POST /api/payment/payos/create`. Backend ký HMAC-SHA256 với `PAYOS_CHECKSUM_KEY` và gọi PayOS Merchant API v2 để tạo mã VietQR cùng đường dẫn `UrlThanhToan`.
   - Bản ghi giao dịch được lưu trong collection hỗ trợ `giaodichboithuong` với `TrangThaiDuyet = "ChoChuyenKhoan"`.
   - Sau khi độc giả quét mã QR chuyển khoản và bấm **"Tôi đã chuyển khoản — Gửi chờ duyệt"** (hoặc hệ thống đồng bộ `PAID` từ PayOS API/Webhook), giao dịch chuyển sang `TrangThaiDuyet = "ChoDuyet"` và gửi thông báo tới Quản trị viên / Thủ thư.
   - Tại cổng quản lý (`/manager/borrows`), Quản trị viên / Thủ thư kiểm tra mã đơn PayOS, trạng thái thanh toán rồi chọn **Duyệt đền bù** (`DaDuyet`) hoặc **Từ chối đền bù** (`TuChoi` kèm lý do). Khi duyệt hoặc từ chối, hệ thống ghi `nhatkykiemtoan` và gửi thông báo tới hộp thư độc giả.

---

## 5. Phân Quyền Quản Trị Hệ Thống (RBAC - Role-Based Access Control)

### Đăng nhập và liên kết tài khoản Google
- Độc giả có thể đăng nhập bằng số điện thoại/mật khẩu hoặc Google Identity Services; STAFF/ADMIN chỉ dùng số điện thoại/mật khẩu.
- Frontend gửi Google ID Token tới `POST /api/auth/google`; backend xác minh token với Client ID cấu hình, email phải được Google xác minh. Không tin email/tên/Google ID do client tự gửi riêng.
- Chỉ tìm/liên kết/tạo hồ sơ trong `docgia` và chỉ cấp JWT `USER`; endpoint không xác thực hay cấp phiên nhân viên. Không tạo số điện thoại giả cho hồ sơ Google-only.
- Khi email Google khớp duy nhất với một hồ sơ độc giả chưa liên kết, gắn `MaTaiKhoanGoogle`; nếu email/Google ID xung đột hoặc hồ sơ đã xóa mềm thì từ chối, không tạo hồ sơ trùng. Hồ sơ Google-only có thể bổ sung số điện thoại sau trong trang cá nhân.
- Tài khoản có trạng thái `Khoa` không được tạo phiên mới bằng bất kỳ phương thức nào: đăng nhập số điện thoại/mật khẩu hoặc Google đều bị từ chối sau khi xác thực danh tính. Với đăng nhập mật khẩu, chỉ thông tin đúng mới nhận thông báo tài khoản bị khóa; thông tin sai vẫn trả lỗi chung để tránh tiết lộ trạng thái. `DanhSachDen` là chế tài mượn sách riêng, không phải trạng thái khóa đăng nhập.

### Ràng buộc định dạng Số điện thoại & Mật khẩu khi đăng ký / cập nhật hồ sơ
- **Số điện thoại**: Bắt buộc đúng định dạng Việt Nam gồm 10 chữ số bắt đầu bằng `03`, `05`, `07`, `08` hoặc `09` (`/^0[35789][0-9]{8}$/`). Áp dụng khi đăng ký tài khoản độc giả, nộp hồ sơ ứng tuyển nhân viên, Admin tạo nhân viên và khi độc giả/nhân viên tự cập nhật hồ sơ cá nhân. Ngoại lệ: tài khoản độc giả Google-only chưa có số điện thoại vẫn được phép cập nhật các trường hồ sơ khác khi để trống `DienThoai`.
- **Mật khẩu**: Khi đăng ký hoặc tạo tài khoản mới (`docgia`, `nhanvien`, `yeucaunhanvien`), bắt buộc độ dài 8–128 ký tự, có ít nhất 1 chữ cái, 1 chữ số và 1 ký tự đặc biệt. Luồng đăng nhập vẫn giữ tương thích cho các tài khoản đã tồn tại từ trước.

Hệ thống thiết lập 3 vai trò người dùng phân cấp rõ ràng:
1. **Độc giả (`USER`)**:
   - Tra cứu, tìm kiếm, lọc sách và nhà xuất bản.
   - Đăng ký mượn sách trực tuyến (tối đa 3 quyển).
   - Hủy yêu cầu mượn của chính mình khi phiếu chưa được thủ thư duyệt.
   - Theo dõi lịch sử mượn trả, hạn trả và tình trạng vi phạm cá nhân.
2. **Thủ thư (`STAFF`)**:
   - Có thể truy cập các chức năng công khai của cổng Độc giả (tra cứu sách/NXB); cổng quản lý có liên kết mở cổng Độc giả.
   - Có toàn bộ chức năng nghiệp vụ thủ thư. Tài khoản nhân viên và tài khoản độc giả là hai hồ sơ/phiên độc lập; các thao tác gắn với thẻ độc giả (đăng ký mượn, hồ sơ, lịch sử cá nhân) chỉ khả dụng khi đăng nhập bằng tài khoản độc giả tương ứng. Chưa có cơ chế liên kết hai hồ sơ.
   - Quản lý kho sách (Thêm, Sửa, Xóa, kiểm kê số lượng).
   - Quản lý danh mục Nhà xuất bản.
   - Xử lý quy trình mượn - trả: Phê duyệt đơn mượn (trừ kho), xác nhận trả (cộng kho), từ chối mượn, báo mất sách.
3. **Quản trị viên tối cao (`ADMIN`)**:
   - Kế thừa toàn bộ chức năng nghiệp vụ của Thủ thư và có thể truy cập các chức năng công khai của cổng Độc giả.
   - Tài khoản quản trị vẫn tách khỏi tài khoản độc giả; thao tác hồ sơ/mượn cá nhân cần đăng nhập phiên độc giả riêng nếu có.
   - Quản lý danh sách toàn bộ tài khoản người dùng và nhân viên.
   - Xét duyệt/từ chối hồ sơ ứng tuyển nhân viên. Chỉ khi được duyệt mới sinh hồ sơ nhân viên `STAFF`; hồ sơ độc giả không được chuyển đổi.
       `yeucaunhanvien.NguoiDuyet` lưu `MSNV` của Admin xử lý; `yeucaunhanvien.MSNV` lưu mã nhân viên mới sau khi duyệt. Đây là hai tham chiếu logic khác nhau cùng trỏ đến `nhanvien.MSNV`; backend xác minh người duyệt từ tài khoản ADMIN trong JWT trước khi ghi.
   - Khóa khẩn cấp thẻ đang hoạt động (`HoatDong` → `Khoa`) và mở khóa (`Khoa` → `HoatDong`); không thay đổi `SoLanViPham`. Nếu đã đạt 3 lần vi phạm, khi mở khóa thẻ chuyển thành `DanhSachDen`.
   - Xét gỡ khỏi Danh sách đen bằng thao tác riêng (`DanhSachDen` → `HoatDong`); đặt `SoLanViPham = 0` để bắt đầu chu kỳ theo dõi mới theo quyết định có chủ đích của Admin. Nhật ký kiểm toán vẫn lưu các sự kiện vi phạm và quyết định xét gỡ trước đó.
   - Sau khi gỡ, JWT độc giả hiện tại vẫn hợp lệ; frontend đồng bộ hồ sơ qua `/api/auth/me` khi nhận thông báo thay đổi trạng thái và kiểm tra trạng thái mới nhất ngay trước khi mở luồng mượn. API mượn luôn đối chiếu MongoDB, không dùng trạng thái cache trong JWT/localStorage làm quyền quyết định.
   - Xóa mềm và khôi phục tài khoản độc giả/STAFF; không xóa cứng hồ sơ nghiệp vụ. Tài khoản ADMIN không thể bị xóa qua API.
   - Được khóa/mở khóa tài khoản thủ thư bằng `nhanvien.TrangThaiThe`; không khóa tài khoản Admin. Backend từ chối yêu cầu tự khóa, kể cả khi Admin gọi API trực tiếp.
   - Khi khóa tài khoản STAFF hoặc thẻ độc giả, tăng `PhienBanToken` để thu hồi JWT đang hoạt động; đăng nhập mới cũng bị từ chối. Mở khóa chỉ cho phép tạo phiên đăng nhập mới, không kích hoạt token cũ trở lại. Ghi lý do kiểm toán và thông báo bên bị khóa.
   - Nếu STAFF/độc giả nhập đúng thông tin xác thực khi bị khóa, trả HTTP 403 cùng thông báo trạng thái để hướng dẫn liên hệ Admin; thông tin sai vẫn trả lỗi chung HTTP 401. Độc giả đang `Khoa` cũng không được đăng nhập Google. `DanhSachDen` vẫn có thể đăng nhập để xem thông tin/thông báo nhưng không được mượn sách.

### Ma trận quyền theo chức năng (thực thi bắt buộc tại Backend)

| Chức năng | Khách | USER | STAFF | ADMIN |
|:---|:---:|:---:|:---:|:---:|
| Tra cứu sách/NXB công khai | ✓ | ✓ | ✓ | ✓ |
| Tìm kiếm sách/NXB trên cổng quản lý | — | — | ✓ | ✓ |
| Đăng ký mượn, xem/cập nhật hồ sơ độc giả của chính mình | — | ✓ | —* | —* |
| Tạo phiếu cho độc giả, đọc danh sách độc giả/phiếu phục vụ nghiệp vụ | — | — | ✓ | ✓ |
| Thêm/sửa/xóa sách và NXB | — | — | ✓ | ✓ |
| Duyệt/từ chối/trả/báo mất phiếu | — | — | ✓ | ✓ |
| Ghi sự kiện kiểm toán sách và mượn-trả | — | — | ✓ | ✓ |
| Đọc/tìm kiếm nhật ký kiểm toán | — | — | — | ✓ |
| Xem/khôi phục sách đã xóa mềm | — | — | — | ✓ |
| Thăng/hạ quyền, khóa/mở khóa, xét gỡ danh sách đen, xóa tài khoản | — | — | — | ✓ |
| Khóa/mở khóa tài khoản thủ thư | — | — | — | ✓ |
| Cập nhật hồ sơ nhân viên của chính mình | — | — | ✓ | ✓ |

Mọi thao tác cần kiểm tra thêm quyền sở hữu hồ sơ/phiếu ở server; vai trò hoặc mã nhân viên gửi từ trình duyệt không được dùng làm nguồn thẩm quyền. Các route guard frontend chỉ hỗ trợ điều hướng.

`—*` áp dụng cho phiên nhân viên: STAFF/ADMIN hiện đăng nhập bằng hồ sơ `nhanvien`, không có `MaDocGia` và không dùng phiên `docgia`. Muốn thực hiện nghiệp vụ cá nhân của độc giả phải đăng nhập tài khoản độc giả riêng trên domain cổng độc giả. Không cấp quyền giả lập hồ sơ độc giả từ quyền nhân viên.

## 6. Nguyên tắc bảo mật ứng dụng

- Dự án dùng MongoDB Native Driver, vì vậy kiểm soát injection tập trung vào NoSQL injection: input theo schema, allowlist trường, truy vấn có cấu trúc, từ chối toán tử `$`/object không mong đợi; SQLi chỉ phát sinh nếu sau này thêm cơ sở dữ liệu SQL.
- Đối với XSS, chỉ render dữ liệu người dùng như text; không render HTML chưa sanitize. Áp dụng CSP/security headers.
- Xác thực hiện dùng JWT Bearer. Không dùng cookie thì CSRF cổ điển được giảm thiểu do token không tự gửi; nếu chuyển token sang cookie phải bổ sung SameSite/Secure/HttpOnly, CSRF token và kiểm tra Origin.
- Bảo vệ đăng nhập bằng bcrypt, lỗi chung, rate limiting, JWT có hạn dùng và khả năng thu hồi khi logout/đổi mật khẩu/khóa tài khoản; không ghi thông tin bí mật vào log.
- API không xử lý XML: không bật parser XML. Nếu có chức năng XML mới, phải tắt DTD/external entities/XInclude và chặn truy cập file/mạng.
- Không fetch URL tùy ý từ client. Tích hợp outbound chỉ dùng host allowlist và chống truy cập loopback/private/link-local/metadata để ngăn SSRF.

## 7. Luồng truy cập hai frontend/domain

- Độc giả truy cập `frontend_user/` (local `http://localhost:3001`, production domain riêng) để tra cứu sách, đăng ký mượn và quản lý hồ sơ cá nhân.
- Thủ thư/Admin truy cập `frontend_manage/` (local `http://localhost:3002`, production domain riêng) để thực hiện nghiệp vụ quản lý. STAFF có toàn bộ chức năng thủ thư; ADMIN có toàn bộ chức năng thủ thư cộng quản trị. Cổng quản lý cung cấp liên kết sang cổng độc giả để dùng chức năng công khai hoặc đăng nhập phiên độc giả riêng.
- Cả hai ứng dụng gọi chung Backend API tại cổng `3000` khi phát triển; CORS production chỉ cho phép hai origin được cấu hình. Khi đăng nhập, frontend điều hướng tới đúng cổng/domain theo vai trò.
- Mỗi domain có browser storage riêng; không phụ thuộc vào chia sẻ localStorage/cookie giữa hai app. Nếu token không tồn tại ở app đích, yêu cầu đăng nhập lại tại app đó. Backend luôn xác thực token và quyền, bất kể request đến từ domain nào.

## 8. Nhật ký kiểm toán và xóa mềm sách

- Mỗi thao tác thành công trên sách được ghi vào `nhatkykiemtoan`: thêm, sửa (các trường trước/sau), xóa mềm và khôi phục. Tác nhân lấy từ JWT; log có mã/tên nhân viên, mã/tên sách và thời điểm.
- Vòng đời phiếu mượn ghi các sự kiện độc giả đăng ký, nhân viên duyệt/giao, từ chối, xác nhận trả, ghi nhận mất và Admin xóa phiếu. Mỗi sự kiện lưu snapshot mã/tên sách, mã/tên độc giả, nhân viên chịu trách nhiệm và trạng thái trước/sau khi phù hợp.
- API log chỉ đọc, chỉ `ADMIN` được truy cập. Log append-only, không cung cấp route sửa/xóa; không lưu mật khẩu, JWT hoặc credential.
- Xóa sách đặt `DaXoa=true` và metadata thời gian/nhân viên, không xóa document khỏi MongoDB. Tra cứu công khai và đăng ký/duyệt mượn loại sách đã xóa; phiếu còn mở ngăn xóa mềm. Admin có thể xem danh sách đã xóa và khôi phục; thao tác khôi phục cũng được ghi log.
# Thông báo nghiệp vụ đến tài khoản

- Khi Admin khóa/mở khóa thẻ, gỡ danh sách đen hoặc đổi quyền độc giả, backend lưu thông báo vào hộp thư của độc giả đích.
- Khi Admin tạo tài khoản nhân viên, hệ thống ghi thông báo vào hộp thư nhân viên mới. Thao tác xóa nhân viên không thể gửi thông báo sau khi tài khoản bị xóa; cần thông báo trực tiếp trước khi thu hồi tài khoản nếu quy trình này được bổ sung.
- Khi Thủ thư/Admin duyệt hoặc từ chối yêu cầu mượn, xác nhận trả hoặc báo mất sách, độc giả nhận thông báo mô tả kết quả và thông tin liên quan. Trả trễ/bị đưa vào Danh sách đen có thông báo riêng.
- Mỗi sách tham chiếu đúng một thể loại chính qua `sach.MaTheLoai` tới `theloai.MaTheLoai`; backend từ chối mã thể loại không tồn tại. Danh mục được seed idempotent và dùng chung cho form nhập sách, trang quản lý kho và bộ lọc catalog.
- Hộp thư được lưu trong `thongbao`, không mất khi tải lại trang/đăng nhập lại. Header hai cổng tải số chưa đọc khi đăng nhập, cập nhật khi mở bảng, focus lại hoặc polling 30 giây. Người dùng chỉ đánh dấu đã đọc thông báo của chính mình.
- Lỗi lưu thông báo không làm đảo ngược nghiệp vụ đã hoàn tất; server ghi lỗi để vận hành theo dõi.
