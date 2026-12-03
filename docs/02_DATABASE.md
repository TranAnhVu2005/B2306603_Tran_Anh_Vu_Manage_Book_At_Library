# 02. SƠ ĐỒ CƠ SỞ DỮ LIỆU CDM

## 2.1. Tổng quan

Hệ thống dùng MongoDB Native Driver với cơ sở dữ liệu `quanlymuonsach`. Theo code hiện tại, có **11 collection**: **6 collection nghiệp vụ** (`docgia`, `nhanvien`, `nhaxuatban`, `sach`, `theloai`, `theodoimuonsach`) và **5 collection hỗ trợ** (`yeucaunhanvien`, `nhatkykiemtoan`, `thongbao`, `phienbithuhoi`, `giaodichboithuong`).

Quy ước đặt tên: các tên collection và trường do ứng dụng quản lý dùng tiếng Việt không dấu theo camel case, ngoại trừ `_id`, `CreatedAt` và `UpdatedAt`; các giá trị vai trò/trạng thái hoặc tên giao thức do hệ thống ngoài quy định (ví dụ `ADMIN`, `STAFF`, `PAID`, `PayOS`) được giữ nguyên để tương thích. Trường mã giao dịch PayOS được lưu bằng tên tiếng Việt trong MongoDB, còn payload gửi/nhận với PayOS giữ nguyên hợp đồng của cổng thanh toán. Trong các bảng mô tả dưới đây, `_id` là khóa chính nội bộ MongoDB. Các mã nghiệp vụ duy nhất như `MaDocGia`, `MaSach`, `MaNXB`, `MaTheLoai`, `MSNV` là khóa định danh thay thế/khóa duy nhất, không phải khóa chính MongoDB. Cột tham chiếu ghi các liên kết logic do backend quản lý; MongoDB không tự cưỡng chế foreign key như hệ quản trị quan hệ. Tất cả thuộc tính ngày/thời gian trong MongoDB được lưu bằng BSON `Date`; các mốc ngày nghiệp vụ (ngày sinh, ngày đăng ký, ngày mượn, hạn nhận/trả, ngày trả) được chuẩn hóa về 00:00:00 UTC để giữ nguyên ngày lịch. Khi trả JSON, BSON `Date` được serialize thành chuỗi ISO 8601 UTC, ví dụ `2026-10-27T00:00:00.000Z`; giá trị `null` biểu thị mốc chưa phát sinh/không có dữ liệu.

## 2.2. Danh sách collection

| STT | Tên bảng (Collection) | Phân loại | Diễn giải |
|---:|---|---|---|
| 1 | `docgia` | Nghiệp vụ | Hồ sơ, tài khoản, trạng thái thẻ và số lần vi phạm của độc giả. |
| 2 | `nhanvien` | Nghiệp vụ | Hồ sơ và tài khoản nhân viên thư viện (`STAFF`) và quản trị viên (`ADMIN`). |
| 3 | `nhaxuatban` | Nghiệp vụ | Danh mục nhà xuất bản được sách tham chiếu bằng `MaNXB`. |
| 4 | `sach` | Nghiệp vụ | Danh mục đầu sách, thông tin xuất bản, thể loại và tồn kho. |
| 5 | `theloai` | Nghiệp vụ | Danh mục thể loại được sách tham chiếu bằng `MaTheLoai`. |
| 6 | `theodoimuonsach` | Nghiệp vụ | Phiếu mượn và vòng đời đăng ký, duyệt, nhận, trả, gia hạn hoặc báo mất sách. |
| 7 | `yeucaunhanvien` | Hỗ trợ quy trình | Hồ sơ đăng ký làm nhân viên trước khi Admin duyệt và tạo tài khoản. |
| 8 | `nhatkykiemtoan` | Hỗ trợ vận hành | Nhật ký append-only về sự kiện nghiệp vụ và thao tác quản trị. |
| 9 | `thongbao` | Hỗ trợ vận hành | Thông báo nghiệp vụ gửi đến độc giả/nhân viên và trạng thái đã đọc. |
| 10 | `phienbithuhoi` | Hỗ trợ bảo mật | Hash của JWT bị thu hồi, dùng để vô hiệu hóa phiên đăng nhập. |
| 11 | `giaodichboithuong` | Hỗ trợ thanh toán | Giao dịch chuyển khoản đền bù mất sách trực tuyến qua PayOS và trạng thái chờ quản trị viên duyệt. |

## 2.3. Mô tả các lớp dữ liệu nghiệp vụ

### 2.3.1. Độc giả (`docgia`)

Lưu thông tin cá nhân, thông tin đăng nhập và tình trạng thẻ thư viện của độc giả.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ do MongoDB tạo cho document. |
| `MaDocGia` | String | Không; duy nhất | Không | Mã nghiệp vụ độc giả, ví dụ `DG-000001`; được phiếu mượn dùng để tham chiếu. |
| `HoLot` | String | Không | Không | Họ và tên đệm của độc giả. |
| `Ten` | String | Không | Không | Tên độc giả. |
| `NgaySinh` | Date hoặc null | Không | Không | Ngày sinh; lưu BSON Date tại 00:00 UTC, có thể null nếu chưa cung cấp. |
| `Phai` | Number | Không | Không | Giới tính: `1` Nam, `0` Nữ, `2` Khác. |
| `DiaChi` | String | Không | Không | Địa chỉ độc giả. |
| `DienThoai` | String | Không; duy nhất nếu có | Không | Số điện thoại đăng nhập/liên hệ chuẩn Việt Nam 10 chữ số (`/^0[35789][0-9]{8}$/`); bắt buộc với tài khoản đăng ký bằng điện thoại, có thể chưa có với tài khoản Google-only. Không dùng `MaDocGia` làm thông tin đăng nhập. |
| `MatKhau` | String | Không | Không | Mật khẩu được băm bằng Bcrypt; không trả về API (khi đăng ký mới yêu cầu 8–128 ký tự, gồm chữ cái, chữ số và ít nhất 1 ký tự đặc biệt). Có thể chưa có với tài khoản Google-only. |
| `VaiTro` | String | Không | Không | Vai trò của hồ sơ độc giả; giá trị chuẩn là `USER`. |
| `SoLanViPham` | Number | Không | Không | Bộ đếm vi phạm hiện tại; được đặt lại khi Admin gỡ khỏi danh sách đen. |
| `TrangThaiThe` | String | Không | Không | Trạng thái `HoatDong`, `Khoa` hoặc `DanhSachDen`. |
| `AnhDaiDien` | String | Không | Không | URL HTTPS Cloudinary của ảnh đại diện mới; giữ được URL ảnh Google và đường dẫn ảnh cũ khi còn sử dụng. |
| `MaAnhCloudinary` | String | Không | Không | Định danh nội bộ Cloudinary để thay/xóa ảnh cũ; không trả qua API. |
| `MaTaiKhoanGoogle` | String | Không; duy nhất nếu có | Không | Định danh tài khoản Google đã xác minh và liên kết với độc giả; không lưu ID Token. Có thể không tồn tại với tài khoản đăng ký bằng số điện thoại. |
| `ThuDienTu` | String | Không | Không | ThuDienTu được Google xác minh, dùng liên kết tài khoản khi đăng nhập lần đầu; không phải thông tin đăng nhập mật khẩu. Có thể không tồn tại với tài khoản chỉ đăng ký bằng điện thoại. |
| `PhienBanToken` | Number | Không | Không | Phiên bản JWT hiện tại; tăng khi xóa mềm để thu hồi các phiên đăng nhập cũ. |
| `CreatedAt` | Date | Không | Không | Thời điểm tạo hồ sơ, nếu được ghi nhận. |
| `UpdatedAt` | Date | Không | Không | Thời điểm cập nhật hồ sơ, nếu được ghi nhận. |
| `DaXoa` | Boolean | Không | Không | Cờ xóa mềm; khi `true`, tài khoản bị ẩn khỏi danh sách mặc định và không thể đăng nhập/sử dụng JWT. |
| `ThoiGianXoa` | Date | Không | Không | Thời điểm xóa mềm, nếu đã xóa. |
| `MaNguoiXoa` | String | Không | Không | Mã Admin thực hiện xóa mềm, nếu đã xóa. |

### 2.3.2. Nhân viên (`nhanvien`)

Lưu tài khoản nhân viên thư viện và quản trị viên.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ do MongoDB tạo. |
| `MSNV` | String | Không; duy nhất | Không | Mã nghiệp vụ nhân viên, ví dụ `NV-0001`; dùng trong hồ sơ và tham chiếu phiếu mượn. |
| `HoTenNV` | String | Không | Không | Họ tên nhân viên. |
| `MatKhau` | String | Không | Không | Mật khẩu đăng nhập đã băm bằng Bcrypt; không trả về API (khi tạo mới yêu cầu 8–128 ký tự, gồm chữ cái, chữ số và ít nhất 1 ký tự đặc biệt). |
| `ChucVu` | String | Không | Không | Chức vụ `STAFF` hoặc `ADMIN`. |
| `SoDienThoai` | String | Không; duy nhất | Không | Số điện thoại đăng nhập của nhân viên chuẩn Việt Nam 10 chữ số (`/^0[35789][0-9]{8}$/`). |
| `DiaChi` | String | Không | Không | Địa chỉ liên hệ. |
| `AnhDaiDien` | String | Không | Không | URL HTTPS Cloudinary của ảnh đại diện mới; giữ được URL ảnh cũ khi còn sử dụng. |
| `MaAnhCloudinary` | String | Không | Không | Định danh nội bộ Cloudinary để thay/xóa ảnh cũ; không trả qua API. |
| `TrangThaiThe` | String | Không | Không | Trạng thái tài khoản nhân viên: `HoatDong` hoặc `Khoa`. Đây không phải trạng thái thẻ độc giả. |
| `PhienBanToken` | Number | Không | Không | Phiên bản phiên xác thực; được dùng để làm mất hiệu lực JWT cũ. |
| `MaYeuCauDangKy` | String | Không | Tham chiếu logic `yeucaunhanvien._id` (dạng chuỗi), nếu có | Mã hồ sơ đăng ký đã sinh tài khoản; hỗ trợ liên kết và xử lý duyệt idempotent. |
| `CreatedAt` | Date | Không | Không | Thời điểm tạo hồ sơ, nếu được ghi nhận. |
| `UpdatedAt` | Date | Không | Không | Thời điểm cập nhật hồ sơ, nếu được ghi nhận. |
| `DaXoa` | Boolean | Không | Không | Cờ xóa mềm; khi `true`, tài khoản bị ẩn khỏi danh sách mặc định và không thể đăng nhập/sử dụng JWT. |
| `ThoiGianXoa` | Date | Không | Không | Thời điểm xóa mềm, nếu đã xóa. |
| `MaNguoiXoa` | String | Không | Không | Mã Admin thực hiện xóa mềm, nếu đã xóa. |

### 2.3.3. Nhà xuất bản (`nhaxuatban`)

Lưu danh mục nhà xuất bản liên kết với các đầu sách.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ do MongoDB tạo. |
| `MaNXB` | String | Không; duy nhất | Không | Mã nghiệp vụ nhà xuất bản, ví dụ `NXB-0001`. |
| `TenNXB` | String | Không | Không | Tên nhà xuất bản. |
| `DiaChi` | String | Không | Không | Địa chỉ trụ sở nhà xuất bản. |
| `CreatedAt` | Date | Không | Không | Thời điểm tạo dữ liệu, nếu được ghi nhận. |
| `UpdatedAt` | Date | Không | Không | Thời điểm cập nhật dữ liệu, nếu được ghi nhận. |

### 2.3.4. Sách (`sach`)

Lưu thông tin đầu sách, dữ liệu xuất bản, thể loại và tồn kho. Trường xóa mềm là metadata vận hành, không phải thuộc tính CDM cốt lõi.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ do MongoDB tạo. |
| `MaSach` | String | Không; duy nhất | Không | Mã đầu sách, ví dụ `SACH-000001`. |
| `TenSach` | String | Không | Không | Tên sách. |
| `DonGia` | Number | Không | Không | Đơn giá sách; dùng tính giá trị bồi thường khi báo mất. |
| `SoQuyen` | Number | Không | Không | Số lượng sách hiện có trong kho. |
| `NamXuatBan` | Number hoặc String | Không | Không | Năm xuất bản; dữ liệu chưa xác định có thể lưu “Không rõ”. |
| `MaNXB` | String | Không | Tham chiếu `nhaxuatban.MaNXB` | Mã nhà xuất bản của sách. |
| `MaTheLoai` | String | Không | Tham chiếu `theloai.MaTheLoai` | Mã thể loại chính của sách. |
| `TacGia` | String | Không | Không | Tác giả hoặc cơ quan biên soạn. |
| `HinhAnh` | String | Không | Không | URL HTTPS Cloudinary của ảnh bìa mới; vẫn có thể là đường dẫn ảnh cũ trong giai đoạn chuyển đổi. |
| `MaAnhCloudinary` | String | Không | Không | Định danh nội bộ Cloudinary để thay/xóa ảnh bìa cũ; không trả qua API. |
| `MoTa` | String | Không | Không | Tóm tắt nội dung sách. |
| `NguonGoc` | String | Không | Không | Thông tin nguồn gốc, nếu có. |
| `CreatedAt` | Date | Không | Không | Thời điểm tạo sách, nếu được ghi nhận. |
| `UpdatedAt` | Date | Không | Không | Thời điểm cập nhật sách, nếu được ghi nhận. |
| `DaXoa` | Boolean | Không | Không | Cờ xóa mềm; bản ghi thiếu trường này được xem là đang hoạt động. |
| `ThoiGianXoa` | Date | Không | Không | Thời điểm xóa mềm, nếu đã xóa. |
| `MaNguoiXoa` | String | Không | Không | Mã người thực hiện xóa mềm, nếu đã xóa. |

### 2.3.5. Thể loại (`theloai`)

Lưu danh mục thể loại dùng chung để phân loại và lọc sách.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ do MongoDB tạo. |
| `MaTheLoai` | String | Không; unique index | Không | Mã thể loại, ví dụ `TL-0001`; backend tạo unique index cho trường này. |
| `TenTheLoai` | String | Không | Không | Tên thể loại hiển thị. |
| `MoTa` | String | Không | Không | Mô tả thể loại. |
| `CreatedAt` | Date | Không | Không | Thời điểm tạo; các thể loại mặc định được seed idempotent. |

### 2.3.6. Theo dõi mượn sách (`theodoimuonsach`)

Lưu phiếu mượn và các mốc trong vòng đời xử lý phiếu. Các trường ngày nghiệp vụ được lưu bằng BSON Date tại 00:00 UTC; mốc chưa phát sinh là `null`.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ của phiếu. |
| `MaDocGia` | String | Không | Tham chiếu `docgia.MaDocGia` | Độc giả sở hữu phiếu mượn. |
| `MaSach` | String | Không | Tham chiếu `sach.MaSach` | Đầu sách trong phiếu. |
| `NgayDangKy` | Date | Không | Không | Ngày độc giả gửi yêu cầu mượn; BSON Date tại 00:00 UTC. |
| `NgayDuyet` | Date hoặc null | Không | Không | Ngày nhân viên duyệt và giữ sách; null trước khi duyệt. |
| `HanNhan` | Date hoặc null | Không | Không | Ngày cuối độc giả được nhận sách sau khi duyệt; null trước khi duyệt. |
| `MSNV` | String hoặc null | Không | Tham chiếu logic `nhanvien.MSNV` | Nhân viên xử lý/duyệt/bàn giao phiếu, nếu có. |
| `NgayHenTra` | Date hoặc null | Không | Không | Hạn trả tính từ ngày bàn giao; có thể được gia hạn; null trước khi bàn giao. |
| `SoLanGiaHan` | Number | Không | Không | Số lần gia hạn; giá trị khởi tạo `0`, tối đa `1` theo nghiệp vụ hiện tại. |
| `NgayGiaHan` | Date hoặc null | Không | Không | Ngày gia hạn, nếu phiếu đã được gia hạn. |
| `NgayTra` | Date hoặc null | Không | Không | Ngày trả thực tế hoặc ngày ghi nhận mất sách. |
| `TrangThai` | String | Không | Không | `ChoDuyet`, `ChoNhan`, `DangMuon`, `DaTra`, `MatSach`, `TuChoi`, `DaHuy` hoặc `QuaHanNhan`. |
| `GiaTriBoiThuong` | Number | Không | Không | Tiền bồi thường ghi nhận khi mất sách; mặc định `0`. |
| `GhiChu` | String | Không | Không | Ghi chú tình trạng sách hoặc lý do xử lý/từ chối. |
| `CreatedAt` | Date | Không | Không | Thời điểm tạo phiếu, nếu được ghi nhận. |
| `UpdatedAt` | Date | Không | Không | Thời điểm cập nhật phiếu, nếu được ghi nhận. |

## 2.4. Mô tả các collection hỗ trợ vận hành

### 2.4.1. Hồ sơ đăng ký nhân viên (`yeucaunhanvien`)

Lưu hồ sơ ứng tuyển trước khi tài khoản được tạo trong `nhanvien`.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ của hồ sơ. |
| `HoTenNV` | String | Không | Không | Họ tên người đăng ký. |
| `SoDienThoai` | String | Không | Không | Số điện thoại đăng ký chuẩn Việt Nam 10 chữ số (`/^0[35789][0-9]{8}$/`). |
| `DiaChi` | String | Không | Không | Địa chỉ người đăng ký. |
| `MatKhau` | String | Không | Không | Mật khẩu đã băm (khi nộp hồ sơ yêu cầu 8–128 ký tự, gồm chữ cái, chữ số và ít nhất 1 ký tự đặc biệt); không trả về API và được gỡ sau khi duyệt. |
| `TrangThai` | String | Không | Không | `ChoDuyet`, `DangDuyet`, `DaDuyet` hoặc `TuChoi`. |
| `ThoiGianGui` | Date | Không | Không | Thời điểm gửi hồ sơ. |
| `ThoiGianXuLy` | Date hoặc null | Không | Không | Thời điểm xử lý hồ sơ. |
| `NguoiDuyet` | String hoặc null | Không | Tham chiếu logic `nhanvien.MSNV` | Mã số Admin đã nhận xử lý/duyệt/từ chối hồ sơ; đây là mã của người duyệt. |
| `MSNV` | String hoặc null | Không | Tham chiếu logic `nhanvien.MSNV` | Mã số nhân viên mới được cấp cho ứng viên sau khi hồ sơ được duyệt; khác ý nghĩa với `NguoiDuyet`. |
| `LyDoTuChoi` | String hoặc null | Không | Không | Lý do từ chối hồ sơ. |

### 2.4.2. Nhật ký kiểm toán (`nhatkykiemtoan`)

Lưu nối tiếp các sự kiện; tập trường thực tế có thể thay đổi theo loại sự kiện.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ của bản ghi log. |
| `HanhDong` | String | Không | Không | Mã hành động như `SACH_TAO`, `PHIEU_GIA_HAN`, khóa/mở khóa tài khoản. |
| `LoaiDoiTuong` | String | Không | Không | Loại đối tượng như sách, phiếu mượn, nhân viên hoặc độc giả. |
| `MaDoiTuong` | String | Không | Không | Mã định danh đối tượng liên quan. |
| `MaSach` | String | Không | Tham chiếu logic `sach.MaSach` | Mã sách liên quan, nếu có. |
| `TenSach` | String | Không | Không | Snapshot tên sách để giữ lịch sử hiển thị. |
| `MaDocGia` | String | Không | Tham chiếu logic `docgia.MaDocGia` | Mã độc giả liên quan, nếu có. |
| `TenDocGia` | String | Không | Không | Snapshot tên độc giả. |
| `MSNV` | String | Không | Tham chiếu logic `nhanvien.MSNV` | Mã nhân viên liên quan hoặc chịu trách nhiệm. |
| `TenNhanVien` | String | Không | Không | Snapshot tên nhân viên. |
| `LoaiTacNhan` | String | Không | Không | Loại tác nhân: `docgia`, `nhanvien` hoặc `hethong`. |
| `MaTacNhan` | String | Không | Tham chiếu logic đến mã hồ sơ tác nhân | Mã của người/hệ thống thực hiện. |
| `TenTacNhan` | String | Không | Không | Tên snapshot của tác nhân. |
| `ChiTiet` | Object | Không | Không | Chi tiết trạng thái hoặc dữ liệu thay đổi, nếu có. |
| `ThoiGian` | Date | Không | Không | Thời điểm sự kiện. |

### 2.4.3. Thông báo (`thongbao`)

Lưu thông báo nghiệp vụ theo từng độc giả hoặc nhân viên nhận.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ thông báo. |
| `MaNguoiNhan` | String | Không | Tham chiếu logic đến `docgia.MaDocGia` hoặc `nhanvien.MSNV` | Mã nghiệp vụ của người nhận; cùng với `LoaiNguoiNhan` xác định đúng collection. |
| `LoaiNguoiNhan` | String | Không | Không | Phân biệt mã người nhận thuộc collection `docgia` hay `nhanvien`. |
| `LoaiThongBao` | String | Không | Không | Mã loại thông báo. |
| `TieuDe` | String | Không | Không | Tiêu đề thông báo. |
| `NoiDung` | String | Không | Không | Nội dung thông báo. |
| `MaThamChieu` | String | Không | Tham chiếu logic, tùy loại thông báo | Mã phiếu/sách/đối tượng liên quan, nếu có. |
| `DaDoc` | Boolean | Không | Không | Trạng thái đã đọc; mặc định `false`. |
| `ThoiGian` | Date | Không | Không | Thời điểm tạo thông báo. |

### 2.4.4. Thu hồi JWT (`phienbithuhoi`)

Lưu dấu vết token bị thu hồi, không lưu JWT gốc.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ do MongoDB tạo. |
| `MaBamToken` | String | Không; dùng làm khóa tra cứu | Không | Hash SHA-256 của JWT đã thu hồi. |
| `ThoiGianHetHan` | Date | Không | Không | Hạn token; TTL index tự dọn document sau thời điểm này. |

### 2.4.5. Giao dịch đền bù mất sách (`giaodichboithuong`)

Lưu thông tin mã thanh toán PayOS khi độc giả báo mất sách trực tuyến và trạng thái xét duyệt của Quản trị viên / Thủ thư.

| Thuộc tính | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả |
|---|---|---|---|---|
| `_id` | ObjectId | Có | Không | Định danh nội bộ của giao dịch đền bù. |
| `MaPhieuMuon` | String | Không | Tham chiếu logic `theodoimuonsach._id` (chuỗi) | Phiếu mượn bị mất sách tương ứng. |
| `MaDocGia` | String | Không | Tham chiếu logic `docgia.MaDocGia` | Mã độc giả thực hiện đền bù. |
| `TenDocGia` | String | Không | Không | Snapshot họ tên độc giả. |
| `MaSach` | String | Không | Tham chiếu logic `sach.MaSach` | Mã sách bị mất. |
| `TenSach` | String | Không | Không | Snapshot tên sách. |
| `MaDonThanhToan` | Number | Không; unique index | Không | Mã đơn hàng số nguyên dương gửi lên PayOS. |
| `SoTien` | Number | Không | Không | Số tiền bồi thường (VNĐ, tương ứng `GiaTriBoiThuong` = `Sach.DonGia`). |
| `NoiDungChuyenKhoan` | String | Không | Không | Nội dung chuyển khoản PayOS (tối đa 25 ký tự). |
| `MaLienKetThanhToan` | String hoặc null | Không | Không | Mã liên kết thanh toán do PayOS cấp. |
| `UrlThanhToan` | String hoặc null | Không | Không | Đường dẫn trang thanh toán PayOS. |
| `DuLieuMaQR` | String hoặc null | Không | Không | Chuỗi EMVCo VietQR do PayOS trả về. |
| `UrlAnhMaVietQR` | String hoặc null | Không | Không | URL ảnh mã VietQR hiển thị trong modal đền bù. |
| `MaNganHang` | String hoặc null | Không | Không | Mã BIN ngân hàng thụ hưởng từ PayOS. |
| `SoTaiKhoan` | String hoặc null | Không | Không | Số tài khoản thụ hưởng từ PayOS. |
| `TenChuTaiKhoan` | String hoặc null | Không | Không | Tên chủ tài khoản thụ hưởng từ PayOS. |
| `TrangThaiCongThanhToan` | String | Không | Không | Trạng thái trên cổng PayOS: `PENDING`, `PAID`, `CANCELLED`, `EXPIRED`. |
| `TrangThaiDuyet` | String | Không | Không | Trạng thái nghiệp vụ: `ChoChuyenKhoan`, `ChoDuyet`, `DaDuyet`, `TuChoi`. |
| `XacMinhTuDong` | Boolean | Không | Không | `true` nếu PayOS API/Webhook đã xác nhận `PAID`. |
| `GhiChuDocGia` | String | Không | Không | Lý do báo mất / ghi chú chuyển khoản của độc giả. |
| `NguoiDuyet` | String hoặc null | Không | Tham chiếu logic `nhanvien.MSNV` | Mã số nhân viên / quản trị viên duyệt hoặc từ chối. |
| `LyDoTuChoi` | String hoặc null | Không | Không | Lý do từ chối giao dịch đền bù, nếu có. |
| `ThoiGianTao` | Date | Không | Không | Thời điểm khởi tạo mã thanh toán. |
| `ThoiGianThanhToan` | Date hoặc null | Không | Không | Thời điểm thanh toán / xác nhận chuyển khoản. |
| `ThoiGianDuyet` | Date hoặc null | Không | Không | Thời điểm quản trị viên duyệt hoặc từ chối. |

## 2.5. Quan hệ tham chiếu giữa các lớp

| Collection chứa tham chiếu | Thuộc tính tham chiếu | Collection được tham chiếu | Thuộc tính đích | Ý nghĩa |
|---|---|---|---|---|
| `theodoimuonsach` | `MaDocGia` | `docgia` | `MaDocGia` | Mỗi phiếu thuộc một độc giả; một độc giả có thể có nhiều phiếu. |
| `theodoimuonsach` | `MaSach` | `sach` | `MaSach` | Mỗi phiếu gắn với một đầu sách; một đầu sách có thể nằm trong nhiều phiếu theo thời gian. |
| `theodoimuonsach` | `MSNV` | `nhanvien` | `MSNV` | Nhân viên xử lý phiếu, nếu đã được ghi nhận. |
| `sach` | `MaNXB` | `nhaxuatban` | `MaNXB` | Nhà xuất bản của sách. |
| `sach` | `MaTheLoai` | `theloai` | `MaTheLoai` | Thể loại chính của sách. |
| `nhanvien` | `MaYeuCauDangKy` | `yeucaunhanvien` | `_id` (chuỗi) | Hồ sơ đăng ký đã sinh tài khoản nhân viên, nếu có. |
| `yeucaunhanvien` | `NguoiDuyet` | `nhanvien` | `MSNV` | Mã Admin xử lý/duyệt/từ chối hồ sơ; được lưu riêng với mã nhân viên được tạo. |
| `yeucaunhanvien` | `MSNV` | `nhanvien` | `MSNV` | Tài khoản nhân viên được tạo khi hồ sơ được duyệt. |
| `thongbao` | `MaNguoiNhan` + `LoaiNguoiNhan` | `docgia` hoặc `nhanvien` | `MaDocGia` hoặc `MSNV` | Xác định hồ sơ nhận thông báo bằng mã nghiệp vụ; loại người nhận phân biệt hai không gian mã. |

Các quan hệ trên là tham chiếu logic do backend kiểm tra. `_id` vẫn là khóa chính của từng document; mã nghiệp vụ là mã duy nhất và được dùng để liên kết các collection nghiệp vụ.


### 2.6. Quy trình chuẩn hóa tên schema MongoDB

Migration `backend/scripts/migrate-vietnamese-schema.js` đổi các trường cũ sang schema mới và đổi collection `jwt_revocations` thành `phienbithuhoi`. Lệnh mặc định chỉ xem trước, không ghi dữ liệu: `npm run migrate:db-vietnamese`. Chỉ chạy `npm run migrate:db-vietnamese -- --apply` sau khi xem kết quả xem trước và xác nhận đúng database. Migration kiểm tra xung đột tên collection/trường trước lần ghi đầu tiên, giữ nguyên `_id`, giá trị và ngày giờ; đồng thời cập nhật các index bị ảnh hưởng. Sau migration, triển khai backend/frontend cùng phiên bản để các truy vấn/API dùng tên schema mới.
