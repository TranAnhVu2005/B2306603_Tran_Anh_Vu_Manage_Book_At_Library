/**
 * @file backend/app/routes/nhanvien.route.js
 * @description Bộ định tuyến API Quản lý hồ sơ Nhân viên / Thủ thư và Quản trị viên (Staff Management Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/nhanvien` trong `backend/app.js`.
 * - Kết nối yêu cầu HTTP từ cổng `frontend_manage` tới `NhanVienController` (`app/controllers/nhanvien.controller.js`).
 * - Đảm bảo phân quyền nghiêm ngặt:
 *   + Chỉ `ADMIN` mới được xem danh sách toàn bộ nhân viên, tạo mới, xóa mềm, khôi phục và khóa/mở khóa tài khoản thủ thư.
 *   + Nhân viên (`STAFF` hoặc `ADMIN`) chỉ được cập nhật hồ sơ cá nhân của chính mình với 3 trường whitelist
 *     (`HoTenNV`, `SoDienThoai`, `DiaChi`) và ảnh đại diện (`AnhDaiDien`), tuyệt đối không được tự sửa `MSNV` hay `ChucVu`.
 */

const express = require("express");
const controller = require("../controllers/nhanvien.controller");
const { authenticate, authorizeAdmin, authorizeStaff } = require("../middleware/auth.middleware");
const createUploader = require("../middleware/upload.middleware");
const { validateImageUpload } = require("../middleware/upload.middleware");
const { allowFields } = require("../middleware/security.middleware");


const router = express.Router();

// Khởi tạo middleware upload ảnh đại diện trên bộ nhớ RAM
const upload = createUploader();

/**
 * Các thao tác trên tập hợp Nhân viên (`/api/nhanvien`):
 * - GET `/`: Lấy danh sách toàn bộ nhân viên (Chỉ dành cho `ADMIN`).
 * - POST `/`: Tạo tài khoản nhân viên mới kèm ảnh đại diện tùy chọn (Chỉ dành cho `ADMIN`).
 */
router.route("/")
    .get(authenticate, authorizeAdmin, controller.findAll)
    .post(authenticate, authorizeAdmin, upload.single("AnhDaiDien"), validateImageUpload, allowFields("HoTenNV", "ChucVu", "MatKhau", "SoDienThoai", "DiaChi"), controller.create);

/**
 * Các thao tác trên một hồ sơ Nhân viên cụ thể theo `:id` (`_id` hoặc `MSNV`):
 * - GET `/:id`: Xem thông tin chi tiết một nhân viên (Dành cho `STAFF` và `ADMIN`).
 * - PUT `/:id`: Cập nhật hồ sơ nhân viên (Controller kiểm tra chỉ cho phép tự sửa đúng tài khoản của chính mình;
 *   `allowFields` khóa chặt chỉ nhận `HoTenNV`, `SoDienThoai`, `DiaChi`).
 * - DELETE `/:id`: Xóa mềm (`soft delete`) tài khoản nhân viên (Chỉ dành cho `ADMIN`).
 */
router.route("/:id")
    .get(authenticate, authorizeStaff("STAFF", "ADMIN"), controller.findOne)
    .put(authenticate, authorizeStaff("STAFF", "ADMIN"), upload.single("AnhDaiDien"), validateImageUpload, allowFields("HoTenNV", "SoDienThoai", "DiaChi"), controller.update)
    .delete(authenticate, authorizeAdmin, controller.delete);

/**
 * PUT /api/nhanvien/:id/restore
 * - Mục đích: Khôi phục tài khoản nhân viên đã xóa mềm.
 * - Phân quyền: Chỉ Quản trị viên (`authorizeAdmin`).
 */
router.put("/:id/restore", authenticate, authorizeAdmin, controller.restore);

/**
 * PUT /api/nhanvien/:id/lock
 * - Mục đích: Khóa tài khoản thủ thư (`TrangThaiThe = "Khoa"`) kèm lý do bắt buộc (`LyDo`) và thu hồi phiên đăng nhập ngay lập tức.
 * - Phân quyền: Chỉ Quản trị viên (`authorizeAdmin`).
 */
router.route("/:id/lock")
    .put(authenticate, authorizeAdmin, allowFields("LyDo"), controller.lockAccount);

/**
 * PUT /api/nhanvien/:id/unlock
 * - Mục đích: Mở khóa tài khoản thủ thư (`TrangThaiThe = "HoatDong"`) kèm lý do (`LyDo`).
 * - Phân quyền: Chỉ Quản trị viên (`authorizeAdmin`).
 */
router.route("/:id/unlock")
    .put(authenticate, authorizeAdmin, allowFields("LyDo"), controller.unlockAccount);

module.exports = router;
