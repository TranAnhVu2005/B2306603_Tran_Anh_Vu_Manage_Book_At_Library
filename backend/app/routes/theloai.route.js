/**
 * @file backend/app/routes/theloai.route.js
 * @description Bộ định tuyến API Danh mục Thể loại sách (Book Genre Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/theloai` trong `backend/app.js`.
 * - Kết nối trực tiếp tới `TheLoaiController` (`app/controllers/theloai.controller.js`).
 * - Cung cấp danh sách các thể loại sách chuẩn (tham chiếu bởi trường `MaTheLoai` trong collection `sach`)
 *   cho cả giao diện tra cứu của Độc giả (`frontend_user`) và biểu mẫu quản lý kho sách của Nhân viên (`frontend_manage`).
 */

const express = require("express");
const controller = require("../controllers/theloai.controller");

const router = express.Router();

/**
 * GET /api/theloai
 * - Mục đích: Lấy danh sách toàn bộ thể loại sách trong thư viện.
 * - Phân quyền: Công khai (không yêu cầu đăng nhập).
 * - Kết quả trả về: HTTP 200 OK kèm mảng các đối tượng thể loại (`MaTheLoai`, `TenTheLoai`, `MoTa`).
 */
router.get("/", controller.findAll);

module.exports = router;
