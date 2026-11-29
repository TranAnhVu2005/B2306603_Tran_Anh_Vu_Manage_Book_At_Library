/**
 * @file backend/app/routes/yeu-cau-nhan-vien.route.js
 * @description Bộ định tuyến API Đăng ký và Xét duyệt hồ sơ ứng tuyển Nhân viên / Thủ thư (Staff Application Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/yeu-cau-nhan-vien` trong `backend/app.js`.
 * - Kết nối yêu cầu HTTP từ cổng `frontend_manage` tới `YeuCauNhanVienController` (`app/controllers/yeu-cau-nhan-vien.controller.js`).
 * - Hỗ trợ quy trình tuyển dụng nội bộ an toàn:
 *   + Ứng viên chưa có tài khoản có thể gửi đơn đăng ký làm Thủ thư (`POST /`) và tra cứu trạng thái duyệt đơn (`POST /status`)
 *     với sự bảo vệ của `allowFields` và `authRateLimit({ max: 5 })`.
 *   + Chỉ Quản trị viên tối cao (`authorizeAdmin`) mới có quyền xem danh sách đơn ứng tuyển (`GET /`),
 *     phê duyệt để tự động cấp tài khoản `STAFF` (`PUT /:id/approve`) hoặc từ chối kèm lý do (`PUT /:id/reject`).
 */

const express = require("express");
const controller = require("../controllers/yeu-cau-nhan-vien.controller");
const { authenticate, authorizeAdmin } = require("../middleware/auth.middleware");
const { allowFields, authRateLimit } = require("../middleware/security.middleware");

const router = express.Router();

/**
 * POST /api/yeu-cau-nhan-vien
 * - Mục đích: Ứng viên nộp hồ sơ đăng ký tài khoản Thủ thư mới trên cổng quản lý.
 * - Đầu vào (`req.body`): `{ HoTenNV, SoDienThoai, DiaChi, MatKhau }`.
 * - Bảo mật: Lọc đúng 4 trường (`allowFields`) và giới hạn tối đa 5 lần gửi / 15 phút (`authRateLimit`).
 */
router.post("/", allowFields("HoTenNV", "SoDienThoai", "DiaChi", "MatKhau"), authRateLimit({ max: 5 }), controller.submit);

/**
 * POST /api/yeu-cau-nhan-vien/status
 * - Mục đích: Ứng viên kiểm tra tiến độ xét duyệt hồ sơ của mình bằng số điện thoại và mật khẩu đã đăng ký.
 * - Đầu vào (`req.body`): `{ SoDienThoai, MatKhau }`.
 * - Bảo mật: Giới hạn tần suất 5 lần / 15 phút chống dò thông tin ứng viên.
 */
router.post("/status", allowFields("SoDienThoai", "MatKhau"), authRateLimit({ max: 5 }), controller.lookupStatus);

/**
 * GET /api/yeu-cau-nhan-vien
 * - Mục đích: Quản trị viên lấy danh sách toàn bộ yêu cầu đăng ký nhân viên (lọc theo trạng thái chờ duyệt/đã duyệt/từ chối).
 * - Phân quyền: Chỉ Quản trị viên (`authenticate`, `authorizeAdmin`).
 */
router.get("/", authenticate, authorizeAdmin, controller.findAll);

/**
 * PUT /api/yeu-cau-nhan-vien/:id/approve
 * - Mục đích: Quản trị viên phê duyệt yêu cầu `:id`, tự động khởi tạo tài khoản Thủ thư (`STAFF`) chính thức trong collection `nhanvien`.
 * - Phân quyền: Chỉ Quản trị viên (`authenticate`, `authorizeAdmin`).
 */
router.put("/:id/approve", authenticate, authorizeAdmin, allowFields(), controller.approve);

/**
 * PUT /api/yeu-cau-nhan-vien/:id/reject
 * - Mục đích: Quản trị viên từ chối yêu cầu đăng ký nhân viên `:id` kèm lý do (`LyDoTuChoi`).
 * - Phân quyền: Chỉ Quản trị viên (`authenticate`, `authorizeAdmin`).
 */
router.put("/:id/reject", authenticate, authorizeAdmin, allowFields("LyDoTuChoi"), controller.reject);

module.exports = router;
