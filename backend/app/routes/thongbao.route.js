/**
 * @file backend/app/routes/thongbao.route.js
 * @description Bộ định tuyến API Hệ thống Thông báo người dùng (Notification Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/thongbao` trong `backend/app.js`.
 * - Kết nối yêu cầu HTTP từ cả hai cổng Frontend (`frontend_user` và `frontend_manage`) tới `ThongBaoController`
 *   (`app/controllers/thongbao.controller.js`).
 * - Mọi endpoint đều yêu cầu xác thực JWT (`authenticate`); hệ thống tự động dựa vào `req.user.type` và
 *   `req.user.username` (`MaDocGia` hoặc `MSNV`) để chỉ trả về hoặc đánh dấu đã đọc đúng thông báo của người đó.
 */

const express = require("express");
const controller = require("../controllers/thongbao.controller");
const { authenticate } = require("../middleware/auth.middleware");

const router = express.Router();

/**
 * GET /api/thongbao
 * - Mục đích: Lấy danh sách thông báo của tài khoản đang đăng nhập (duyệt phiếu, giao sách, quá hạn, khóa thẻ, đền bù...).
 * - Bảo mật: Yêu cầu JWT hợp lệ (`authenticate`).
 */
router.get("/", authenticate, controller.findMine);

/**
 * PUT /api/thongbao/read-all
 * - Mục đích: Đánh dấu toàn bộ thông báo chưa đọc của người dùng hiện tại thành đã đọc (`DaDoc: true`).
 * - Bảo mật: Yêu cầu JWT hợp lệ (`authenticate`).
 */
router.put("/read-all", authenticate, controller.markAllRead);

/**
 * PUT /api/thongbao/:id/read
 * - Mục đích: Đánh dấu một thông báo cụ thể theo `:id` của người dùng hiện tại thành đã đọc.
 * - Bảo mật: Yêu cầu JWT hợp lệ (`authenticate`).
 */
router.put("/:id/read", authenticate, controller.markRead);

module.exports = router;
