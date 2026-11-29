/**
 * @file backend/app/routes/docgia.route.js
 * @description Bộ định tuyến API Quản lý hồ sơ Độc giả, Khóa thẻ và Danh sách đen (Reader Management Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/docgia` trong `backend/app.js`.
 * - Kết nối yêu cầu HTTP tới `DocGiaController` (`app/controllers/docgia.controller.js`).
 * - Phối hợp nhiều lớp Middleware bảo mật:
 *   + Xác thực và phân quyền RBAC (`authenticate`, `authorizeStaff`, `authorizeAdmin`).
 *   + Xử lý tải ảnh đại diện lên bộ nhớ và kiểm tra chữ ký byte thực tế (`upload.single("AnhDaiDien")`, `validateImageUpload`).
 *   + Giới hạn danh sách trường được phép chỉnh sửa (`allowFields`), ngăn chặn độc giả tự ý đổi `MaDocGia`, `VaiTro`,
 *     `TrangThaiThe` hoặc `SoLanViPham`.
 */

const express = require("express");
const controller = require("../controllers/docgia.controller");
const { authenticate, authorizeStaff, authorizeAdmin } = require("../middleware/auth.middleware");
const createUploader = require("../middleware/upload.middleware");
const { validateImageUpload } = require("../middleware/upload.middleware");
const { allowFields } = require("../middleware/security.middleware");


const router = express.Router();

// Khởi tạo bộ xử lý upload ảnh trên bộ nhớ RAM (giới hạn 5MB)
const upload = createUploader();

/**
 * Các thao tác trên tập hợp Độc giả (`/api/docgia`):
 * - GET `/`: Lấy danh sách độc giả (Yêu cầu nhân viên `STAFF` hoặc `ADMIN`).
 * - POST `/`: Quản trị viên (`ADMIN`) tạo mới hồ sơ độc giả kèm ảnh đại diện tùy chọn.
 */
router.route("/")
    .get(authenticate, authorizeStaff("STAFF", "ADMIN"), controller.findAll)
    .post(authenticate, authorizeAdmin, upload.single("AnhDaiDien"), validateImageUpload, allowFields("HoLot", "Ten", "NgaySinh", "Phai", "DiaChi", "DienThoai", "MatKhau"), controller.create);

/**
 * Các thao tác trên một hồ sơ Độc giả cụ thể theo `:id` (`_id` hoặc `MaDocGia`):
 * - GET `/:id`: Xem chi tiết hồ sơ (Độc giả chỉ xem được chính mình; Nhân viên/Admin xem được để phục vụ nghiệp vụ).
 * - PUT `/:id`: Cập nhật hồ sơ cá nhân (Chỉ chủ tài khoản loại `reader` mới được sửa đúng hồ sơ của mình,
 *   và chỉ được phép sửa 6 trường: `HoLot`, `Ten`, `NgaySinh`, `Phai`, `DiaChi`, `DienThoai` cùng file `AnhDaiDien`).
 * - DELETE `/:id`: Xóa mềm (`soft delete`) hồ sơ độc giả — chỉ dành cho `ADMIN`.
 */
router.route("/:id")
    .get(authenticate, controller.findOne)
    .put(authenticate, upload.single("AnhDaiDien"), validateImageUpload, allowFields("HoLot", "Ten", "NgaySinh", "Phai", "DiaChi", "DienThoai"), controller.update)
    .delete(authenticate, authorizeAdmin, controller.delete);

/**
 * PUT /api/docgia/:id/restore
 * - Mục đích: Khôi phục hồ sơ độc giả đã bị xóa mềm (`deleted: true` -> `deleted: false`).
 * - Phân quyền: Chỉ Quản trị viên (`authorizeAdmin`).
 */
router.put("/:id/restore", authenticate, authorizeAdmin, controller.restore);

/**
 * PUT /api/docgia/:id/unblock
 * - Mục đích: Mở khóa thẻ độc giả đang bị khóa khẩn cấp (`Khoa`).
 * - Nghiệp vụ: Giữ nguyên `SoLanViPham`; nếu độc giả đã có từ 3 lần vi phạm trở lên thì thẻ chuyển về `DanhSachDen`, ngược lại về `HoatDong`.
 * - Phân quyền: Chỉ Quản trị viên (`authorizeAdmin`).
 */
router.route("/:id/unblock")
    .put(authenticate, authorizeAdmin, controller.unblock);

/**
 * PUT /api/docgia/:id/lock
 * - Mục đích: Khóa thẻ khẩn cấp (`TrangThaiThe = "Khoa"`) đối với độc giả, giữ nguyên bộ đếm `SoLanViPham`.
 * - Phân quyền: Chỉ Quản trị viên (`authorizeAdmin`).
 */
router.route("/:id/lock")
    .put(authenticate, authorizeAdmin, controller.lock);

/**
 * PUT /api/docgia/:id/reinstate
 * - Mục đích: Xét duyệt gỡ độc giả khỏi `DanhSachDen`, đặt lại `SoLanViPham = 0` cho chu kỳ mới và ghi nhật ký kiểm toán.
 * - Phân quyền: Chỉ Quản trị viên (`authorizeAdmin`).
 */
router.route("/:id/reinstate")
    .put(authenticate, authorizeAdmin, controller.reinstate);

module.exports = router;
