/**
 * @file backend/app/routes/nhaxuatban.route.js
 * @description Bộ định tuyến API Quản lý danh mục Nhà xuất bản (Publisher Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/nhaxuatban` trong `backend/app.js`.
 * - Kết nối yêu cầu HTTP tới `NhaXuatBanController` (`app/controllers/nhaxuatban.controller.js`).
 * - Phân quyền RBAC:
 *   + Các thao tác tra cứu (`GET /`, `GET /:id`) được mở công khai để cả Độc giả, Khách vãng lai và Nhân viên
 *     đều có thể lọc/xem thông tin nhà xuất bản của sách.
 *   + Các thao tác thay đổi dữ liệu (`POST /`, `PUT /:id`, `DELETE /:id`) bắt buộc phải đăng nhập bằng
 *     tài khoản nhân viên (`STAFF` hoặc `ADMIN`) và chỉ chấp nhận 2 trường `TenNXB`, `DiaChi`.
 */

const express = require("express");
const controller = require("../controllers/nhaxuatban.controller");
const { authenticate, authorizeStaff } = require("../middleware/auth.middleware");
const { allowFields } = require("../middleware/security.middleware");

const router = express.Router();

/**
 * Các thao tác trên danh sách Nhà xuất bản (`/api/nhaxuatban`):
 * - GET `/`: Lấy danh sách tất cả nhà xuất bản (hỗ trợ tìm kiếm theo tên).
 * - POST `/`: Thêm nhà xuất bản mới (Yêu cầu quyền `STAFF` hoặc `ADMIN`; mã `MANXB` tự động sinh ở tầng Service).
 */
router.route("/")
    .get(controller.findAll)
    .post(authenticate, authorizeStaff("STAFF", "ADMIN"), allowFields("TenNXB", "DiaChi"), controller.create);

/**
 * Các thao tác trên một Nhà xuất bản cụ thể theo `:id` (`_id` hoặc `MANXB`):
 * - GET `/:id`: Xem chi tiết một nhà xuất bản.
 * - PUT `/:id`: Cập nhật tên và địa chỉ nhà xuất bản (Yêu cầu quyền `STAFF` hoặc `ADMIN`).
 * - DELETE `/:id`: Xóa nhà xuất bản nếu chưa có đầu sách nào đang tham chiếu tới (Yêu cầu quyền `STAFF` hoặc `ADMIN`).
 */
router.route("/:id")
    .get(controller.findOne)
    .put(authenticate, authorizeStaff("STAFF", "ADMIN"), allowFields("TenNXB", "DiaChi"), controller.update)
    .delete(authenticate, authorizeStaff("STAFF", "ADMIN"), controller.delete);

module.exports = router;
