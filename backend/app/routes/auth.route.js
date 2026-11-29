/**
 * @file backend/app/routes/auth.route.js
 * @description Bộ định tuyến API Xác thực và Quản lý phiên đăng nhập (Authentication Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/auth` trong `backend/app.js`.
 * - Kết nối yêu cầu HTTP từ hai cổng Frontend (`frontend_user` và `frontend_manage`) tới `AuthController`
 *   (`app/controllers/auth.controller.js`).
 * - Tích hợp chặt chẽ các hàng rào bảo mật:
 *   + `allowFields(...)`: Chỉ cho phép đúng các trường đăng nhập/đăng ký cần thiết, chống Mass Assignment.
 *   + `authRateLimit(...)`: Giới hạn số lần thử đăng nhập/đăng ký trên mỗi IP để chống Brute-force.
 *   + `authenticate`: Bảo vệ các endpoint yêu cầu phiên đăng nhập hợp lệ (`/me`, `/logout`).
 */

const express = require("express");
const controller = require("../controllers/auth.controller");
const { authenticate } = require("../middleware/auth.middleware");
const { authRateLimit, allowFields } = require("../middleware/security.middleware");

const router = express.Router();

/**
 * POST /api/auth/login
 * - Mục đích: Đăng nhập bằng số điện thoại và mật khẩu (hỗ trợ cả Nhân viên/Admin và Độc giả).
 * - Đầu vào (`req.body`): `{ phone, password }`.
 * - Bảo mật: Chỉ nhận 2 trường `phone`, `password` (`allowFields`) và giới hạn tối đa 10 lần thử / 15 phút (`authRateLimit`).
 * - Kết quả trả về: HTTP 200 OK kèm `{ message, token, data }`.
 */
// Đăng nhập chung (Độc giả / Nhân viên / Admin) → trả JWT
router.post("/login", allowFields("phone", "password"), authRateLimit({ max: 10 }), controller.login);

/**
 * POST /api/auth/staff-login
 * - Mục đích: Đăng nhập dành riêng cho cổng Quản lý (`frontend_manage` - Thủ thư `STAFF` và Quản trị viên `ADMIN`).
 * - Đầu vào (`req.body`): `{ phone, password }`.
 * - Bảo mật: Chặn đăng nhập bằng tài khoản độc giả tại cổng nhân viên; giới hạn tần suất 10 lần / 15 phút.
 * - Kết quả trả về: HTTP 200 OK kèm `{ message, token, data }` của nhân viên.
 */
router.post("/staff-login", allowFields("phone", "password"), authRateLimit({ max: 10 }), controller.staffLogin);

/**
 * POST /api/auth/google
 * - Mục đích: Đăng nhập hoặc tự động tạo thẻ Độc giả thông qua Google Identity Services (Google Sign-In).
 * - Đầu vào (`req.body`): `{ idToken }` (Google ID Token do Google cấp cho client).
 * - Bảo mật: Chỉ xác thực và cấp JWT `USER` cho Độc giả; nhân viên bắt buộc đăng nhập bằng số điện thoại/mật khẩu.
 * - Kết quả trả về: HTTP 200 OK kèm `{ message, token, data }` của độc giả.
 */
// Google Identity Services chỉ xác thực hồ sơ độc giả; nhân viên vẫn đăng nhập bằng số điện thoại.
router.post("/google", allowFields("idToken"), authRateLimit({ max: 10 }), controller.loginWithGoogle);

/**
 * POST /api/auth/register
 * - Mục đích: Độc giả tự đăng ký thẻ bạn đọc trực tuyến mới trên cổng `frontend_user`.
 * - Đầu vào (`req.body`): `{ HoLot, Ten, NgaySinh, Phai, DiaChi, DienThoai, MatKhau }`.
 * - Bảo mật: Giới hạn đúng 7 trường thông tin cá nhân (`allowFields`) và chống spam tạo tài khoản (`authRateLimit({ max: 5 })`).
 * - Kết quả trả về: HTTP 201 Created kèm hồ sơ độc giả vừa tạo (không bao gồm mật khẩu).
 */
// Đăng ký thẻ độc giả mới trực tuyến
router.post("/register", allowFields("HoLot", "Ten", "NgaySinh", "Phai", "DiaChi", "DienThoai", "MatKhau"), authRateLimit({ max: 5 }), controller.registerDocGia);

/**
 * GET /api/auth/me
 * - Mục đích: Lấy hồ sơ chi tiết mới nhất của người dùng (Độc giả hoặc Nhân viên) dựa trên JWT đang đăng nhập.
 * - Đầu vào: Header `Authorization: Bearer <token>` (đã được middleware `authenticate` giải mã vào `req.user`).
 * - Kết quả trả về: HTTP 200 OK kèm `{ data: userData }`.
 */
// Lấy thông tin người dùng hiện tại (yêu cầu JWT hợp lệ)
router.get("/me", authenticate, controller.getMe);

/**
 * POST /api/auth/logout
 * - Mục đích: Đăng xuất và thu hồi hiệu lực của JWT hiện tại ngay lập tức.
 * - Đầu vào: `req.authToken` và `req.user.exp` từ middleware `authenticate`.
 * - Bảo mật: Ghi mã băm SHA-256 của token vào bảng thu hồi `jwt_revocations` để không thể tái sử dụng token cũ.
 * - Kết quả trả về: HTTP 200 OK kèm `{ message: "Đăng xuất thành công." }`.
 */
router.post("/logout", authenticate, controller.logout);

module.exports = router;
