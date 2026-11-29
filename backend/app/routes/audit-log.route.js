/**
 * @file backend/app/routes/audit-log.route.js
 * @description Bộ định tuyến API Nhật ký kiểm toán hệ thống (Audit Log Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/nhatkykiemtoan` trong `backend/app.js`.
 * - Kết nối trực tiếp với `AuditLogController` (`app/controllers/audit-log.controller.js`).
 * - Nguyên tắc bảo mật: Nhật ký kiểm toán là dữ liệu chỉ ghi nối tiếp (append-only) ở tầng Service;
 *   do đó Route này chỉ mở duy nhất một endpoint đọc (`GET /`) dành riêng cho Quản trị viên tối cao (`ADMIN`),
 *   tuyệt đối không cung cấp bất kỳ API sửa hay xóa nhật ký nào.
 */

const express = require("express");
const controller = require("../controllers/audit-log.controller");
const { authenticate, authorizeAdmin } = require("../middleware/auth.middleware");

const router = express.Router();

/**
 * GET /api/nhatkykiemtoan
 * - Mục đích: Truy vấn danh sách nhật ký kiểm toán hệ thống (tạo/sửa/xóa mềm/khôi phục sách, độc giả, nhân viên, mượn-trả...).
 * - Đầu vào (`req.query`): Các tham số lọc tùy chọn (`HanhDong`, `LoaiDoiTuong`, `MaSach`, `MaDocGia`, `MSNV`, `from`, `to`, `limit`, `skip`).
 * - Bảo mật/Phân quyền: Bắt buộc đăng nhập (`authenticate`) và phải có vai trò Quản trị viên (`authorizeAdmin`).
 * - Kết quả trả về: HTTP 200 OK kèm mảng bản ghi nhật ký kiểm toán theo schema tiếng Việt `nhatkykiemtoan`.
 */
router.get("/", authenticate, authorizeAdmin, controller.findAll);

module.exports = router;
