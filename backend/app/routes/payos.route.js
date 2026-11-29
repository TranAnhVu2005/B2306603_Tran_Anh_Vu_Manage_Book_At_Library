/**
 * @file backend/app/routes/payos.route.js
 * @description Bộ định tuyến API Thanh toán bồi thường mất sách qua cổng PayOS (PayOS Payment Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/payment/payos` trong `backend/app.js`.
 * - Kết nối yêu cầu từ Độc giả (`frontend_user`), Thủ thư/Admin (`frontend_manage`) và Webhook của máy chủ PayOS
 *   tới `PayosController` (`app/controllers/payos.controller.js`).
 * - Phân tách rõ ràng quyền hạn:
 *   + Máy chủ PayOS gọi `/webhook` (không dùng JWT mà xác thực bằng chữ ký số HMAC-SHA256 `checksumKey`).
 *   + Độc giả (`authorizeReader`) khởi tạo giao dịch đền bù, đồng bộ trạng thái đơn và xác nhận đã chuyển khoản.
 *   + Nhân viên/Quản trị viên (`authorizeStaff("STAFF", "ADMIN")`) duyệt hoặc từ chối giao dịch đền bù.
 */

const express = require("express");
const controller = require("../controllers/payos.controller");
const { authenticate, authorizeReader, authorizeStaff } = require("../middleware/auth.middleware");
const { allowFields } = require("../middleware/security.middleware");

const router = express.Router();

/**
 * POST /api/payment/payos/webhook
 * - Mục đích: Điểm tiếp nhận thông báo thanh toán tự động (Webhook callback) từ hệ thống PayOS.
 * - Bảo mật: Không qua `authenticate` JWT; tầng Service sẽ kiểm tra chữ ký HMAC-SHA256 trên payload để chống giả mạo.
 */
// Webhook callback từ máy chủ PayOS (xác thực bằng chữ ký HMAC-SHA256)
router.post("/webhook", controller.webhook);

/**
 * POST /api/payment/payos/create
 * - Mục đích: Độc giả khởi tạo yêu cầu đền bù cho một phiếu mượn đang ở trạng thái mất sách (`MatSach`).
 * - Đầu vào (`req.body`): `{ borrowId, ghiChu, forceNew, phuongThuc }` (hỗ trợ cả chuyển khoản QR PayOS hoặc trả tiền mặt tại quầy).
 * - Phân quyền: Chỉ Độc giả (`authenticate`, `authorizeReader`).
 */
// Độc giả khởi tạo đền bù mất sách (chuyển khoản PayOS hoặc đăng ký trả trực tiếp tại quầy)
router.post(
    "/create",
    authenticate,
    authorizeReader,
    allowFields("borrowId", "ghiChu", "forceNew", "phuongThuc"),
    controller.createPayment
);

/**
 * POST /api/payment/payos/order/:orderCode/sync
 * - Mục đích: Độc giả chủ động đồng bộ trạng thái đơn hàng `:orderCode` từ PayOS ngay sau khi hoàn tất thanh toán và quay lại ứng dụng.
 * - Phân quyền: Chỉ Độc giả (`authenticate`, `authorizeReader`), không nhận thêm trường dữ liệu nào trong body (`allowFields()`).
 */
// Độc giả đồng bộ mã đơn sau khi quay về từ trang thanh toán PayOS
router.post(
    "/order/:orderCode/sync",
    authenticate,
    authorizeReader,
    allowFields(),
    controller.syncOrder
);

/**
 * GET /api/payment/payos/borrow/:borrowId
 * - Mục đích: Tra cứu thông tin giao dịch đền bù mới nhất gắn với mã phiếu mượn `:borrowId`.
 * - Phân quyền: Yêu cầu đăng nhập (`authenticate` — Service kiểm tra độc giả chỉ xem được phiếu của mình, nhân viên xem được tất cả).
 */
// Lấy giao dịch đền bù mới nhất của một phiếu mượn
router.get("/borrow/:borrowId", authenticate, controller.getByBorrowId);

/**
 * PUT /api/payment/payos/borrow/:borrowId/confirm
 * - Mục đích: Độc giả gửi xác nhận đã hoàn tất thanh toán đền bù để chuyển giao dịch sang trạng thái chờ Thủ thư/Admin duyệt.
 * - Đầu vào (`req.body`): `{ ghiChu }` (tùy chọn).
 * - Phân quyền: Chỉ Độc giả (`authenticate`, `authorizeReader`).
 */
// Độc giả xác nhận đã chuyển khoản và gửi chờ quản trị viên duyệt
router.put(
    "/borrow/:borrowId/confirm",
    authenticate,
    authorizeReader,
    allowFields("ghiChu"),
    controller.confirmTransfer
);

/**
 * GET /api/payment/payos/transactions
 * - Mục đích: Lấy danh sách các giao dịch bồi thường mất sách (Độc giả chỉ thấy giao dịch của mình; STAFF/ADMIN thấy toàn bộ hệ thống).
 * - Phân quyền: Yêu cầu đăng nhập (`authenticate`).
 */
// Danh sách giao dịch đền bù (Độc giả xem của mình, STAFF/ADMIN xem toàn bộ)
router.get("/transactions", authenticate, controller.findAll);

/**
 * PUT /api/payment/payos/transactions/:id/approve
 * - Mục đích: Thủ thư hoặc Quản trị viên xác nhận và phê duyệt giao dịch đền bù `:id`, hoàn tất quy trình xử lý mất sách.
 * - Phân quyền: Yêu cầu nhân viên (`authenticate`, `authorizeStaff("STAFF", "ADMIN")`).
 */
// Quản trị viên / Thủ thư duyệt giao dịch đền bù
router.put(
    "/transactions/:id/approve",
    authenticate,
    authorizeStaff("STAFF", "ADMIN"),
    allowFields(),
    controller.approve
);

/**
 * PUT /api/payment/payos/transactions/:id/reject
 * - Mục đích: Thủ thư hoặc Quản trị viên từ chối giao dịch đền bù `:id` kèm lý do (`lyDo`).
 * - Phân quyền: Yêu cầu nhân viên (`authenticate`, `authorizeStaff("STAFF", "ADMIN")`).
 */
// Quản trị viên / Thủ thư từ chối giao dịch đền bù kèm lý do
router.put(
    "/transactions/:id/reject",
    authenticate,
    authorizeStaff("STAFF", "ADMIN"),
    allowFields("lyDo"),
    controller.reject
);

module.exports = router;
