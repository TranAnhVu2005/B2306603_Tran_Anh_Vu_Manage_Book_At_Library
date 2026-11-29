/**
 * @file backend/app/routes/sach.route.js
 * @description Bộ định tuyến API Quản lý kho Sách và Tra cứu danh mục sách (Book Catalog & Inventory Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/sach` trong `backend/app.js`.
 * - Kết nối cả hai ứng dụng Frontend (`frontend_user` và `frontend_manage`) tới `SachController`
 *   (`app/controllers/sach.controller.js`).
 * - Luồng bảo mật & phân quyền đặc biệt:
 *   + Tra cứu danh sách sách đang hoạt động (`GET /`) và xem chi tiết sách (`GET /:id`) là công khai.
 *   + Tuy nhiên, nếu query có `includeDeleted=true` (xem các đầu sách đã xóa mềm), route sẽ tự động kích hoạt
 *     chuỗi `authenticate` -> `authorizeAdmin` để chỉ cho phép Quản trị viên tối cao truy cập.
 *   + Thêm mới (`POST /`), cập nhật (`PUT /:id`) và xóa mềm (`DELETE /:id`) yêu cầu quyền nhân viên (`STAFF` hoặc `ADMIN`),
 *     kèm kiểm tra chữ ký ảnh bìa (`validateImageUpload`) và lọc trường (`allowFields`).
 *   + Khôi phục sách đã xóa mềm (`PUT /:id/restore`) chỉ dành riêng cho `ADMIN`.
 */

const express = require("express");
const controller = require("../controllers/sach.controller");
const { authenticate, authorizeStaff, authorizeAdmin } = require("../middleware/auth.middleware");
const { allowFields } = require("../middleware/security.middleware");
const { validateImageUpload } = require("../middleware/upload.middleware");

const router = express.Router();
const createUploader = require("../middleware/upload.middleware");

// Khởi tạo bộ xử lý upload ảnh bìa sách trên RAM
const upload = createUploader();

/**
 * Các thao tác trên tập hợp Sách (`/api/sach`):
 * - GET `/`: Tra cứu danh mục sách (công khai cho sách đang hoạt động; bắt buộc quyền `ADMIN` nếu có `includeDeleted=true`).
 * - POST `/`: Thêm đầu sách mới vào kho kèm ảnh bìa `HinhAnh` (Yêu cầu nhân viên `STAFF` hoặc `ADMIN`).
 */
// Gắn middleware upload.single("HinhAnh") vào route POST (Thêm) và PUT (Sửa)
router.route("/")
    .get((req, res, next) => {
        // Nếu client yêu cầu xem cả sách đã xóa mềm, bắt buộc phải qua bước xác thực JWT và kiểm tra quyền ADMIN
        if (req.query.includeDeleted === "true") {
            return authenticate(req, res, (authError) => {
                if (authError) return next(authError);
                return authorizeAdmin(req, res, next);
            });
        }
        return next();
    }, controller.findAll)
    .post(authenticate, authorizeStaff("STAFF", "ADMIN"), upload.single("HinhAnh"), validateImageUpload, allowFields("TenSach", "DonGia", "SoQuyen", "NamXuatBan", "MaNXB", "MaTheLoai", "TacGia", "HinhAnh", "MoTa"), controller.create);

/**
 * Các thao tác trên một đầu Sách cụ thể theo `:id` (`_id` hoặc `MaSach`):
 * - GET `/:id`: Xem thông tin chi tiết của một cuốn sách (công khai).
 * - PUT `/:id`: Cập nhật thông tin sách, số lượng tồn kho `SoQuyen` hoặc thay ảnh bìa mới (Yêu cầu `STAFF` hoặc `ADMIN`).
 * - DELETE `/:id`: Xóa mềm (`soft delete`) đầu sách khỏi danh mục hiển thị (Yêu cầu `STAFF` hoặc `ADMIN`).
 */
router.route("/:id")
    .get(controller.findOne)
    .put(authenticate, authorizeStaff("STAFF", "ADMIN"), upload.single("HinhAnh"), validateImageUpload, allowFields("TenSach", "DonGia", "SoQuyen", "NamXuatBan", "MaNXB", "MaTheLoai", "TacGia", "HinhAnh", "MoTa"), controller.update)
    .delete(authenticate, authorizeStaff("STAFF", "ADMIN"), controller.delete);

/**
 * PUT /api/sach/:id/restore
 * - Mục đích: Khôi phục đầu sách đã bị xóa mềm trở lại danh mục hoạt động.
 * - Phân quyền: Chỉ Quản trị viên (`authorizeAdmin`).
 */
router.route("/:id/restore")
    .put(authenticate, authorizeAdmin, controller.restore);

module.exports = router;
