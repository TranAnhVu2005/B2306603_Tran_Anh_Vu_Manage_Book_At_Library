/**
 * @file backend/app/routes/theodoimuonsach.route.js
 * @description Bộ định tuyến API Nghiệp vụ Mượn - Trả sách, Gia hạn và Báo mất sách (Book Circulation Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/theodoimuonsach` trong `backend/app.js`.
 * - Kết nối yêu cầu HTTP tới `TheoDoiMuonSachController` (`app/controllers/theodoimuonsach.controller.js`).
 * - Thể hiện đầy đủ vòng đời của một phiếu mượn sách cùng sự phân tách vai trò (RBAC) rõ rệt:
 *   + Độc giả (`authorizeReader`): Đăng ký mượn (`POST /`), tự hủy phiếu khi đang chờ duyệt (`PUT /:id/huy`),
 *     xin gia hạn thêm 7 ngày (`PUT /:id/gia-han`), hoặc chủ động khai báo làm mất sách (`PUT /:id/bao-mat-doc-gia`).
 *   + Thủ thư & Admin (`authorizeStaff("STAFF", "ADMIN")`): Duyệt phiếu giữ sách (`PUT /:id/duyet`),
 *     bàn giao sách thực tế cho độc giả (`PUT /:id/giao-sach`), từ chối yêu cầu (`PUT /:id/tu-choi`),
 *     xác nhận trả sách (`PUT /:id/tra-sach`) và lập biên bản mất sách tại quầy (`PUT /:id/bao-mat`).
 *   + Quản trị viên (`authorizeAdmin`): Xóa phiếu mượn hợp lệ (`DELETE /:id`).
 */

const express = require("express");
const controller = require("../controllers/theodoimuonsach.controller");
const { authenticate, authorizeReader, authorizeStaff, authorizeAdmin } = require("../middleware/auth.middleware");
const { allowFields } = require("../middleware/security.middleware");

const router = express.Router();

/**
 * Các thao tác trên tập hợp Phiếu theo dõi mượn sách (`/api/theodoimuonsach`):
 * - GET `/`: Lấy danh sách phiếu mượn (Độc giả chỉ nhận được lịch sử của chính mình; Nhân viên/Admin xem và lọc được toàn bộ).
 * - POST `/`: Độc giả gửi yêu cầu đăng ký mượn sách mới (giới hạn tối đa 3 cuốn đang mượn/chờ duyệt; chỉ nhận `MaDocGia`, `MaSach`, `GhiChu`).
 */
router.route("/")
    .get(authenticate, controller.findAll)
    .post(authenticate, authorizeReader, allowFields("MaDocGia", "MaSach", "GhiChu"), controller.dangKyMuon);

/**
 * Các thao tác trên một Phiếu mượn cụ thể theo `:id`:
 * - GET `/:id`: Xem chi tiết một phiếu mượn (kiểm tra quyền sở hữu nếu là Độc giả).
 * - DELETE `/:id`: Xóa bản ghi phiếu mượn (Chỉ dành cho Quản trị viên `ADMIN`).
 */
router.route("/:id")
    .get(authenticate, controller.findOne)
    .delete(authenticate, authorizeAdmin, controller.delete);
    

/**
 * PUT /api/theodoimuonsach/:id/duyet
 * - Mục đích: Thủ thư/Admin duyệt yêu cầu mượn (`ChoDuyet` -> `DaDuyet`), giữ chỗ sách và đặt hạn đến quầy nhận sách.
 * - Phân quyền: Nhân viên (`STAFF`, `ADMIN`).
 */
router.route("/:id/duyet")
    .put(authenticate, authorizeStaff("STAFF", "ADMIN"), controller.duyetMuon);

/**
 * PUT /api/theodoimuonsach/:id/giao-sach
 * - Mục đích: Thủ thư/Admin xác nhận độc giả đã đến quầy nhận sách vật lý (`DaDuyet` -> `DangMuon`), bắt đầu tính thời hạn mượn 14 ngày.
 * - Phân quyền: Nhân viên (`STAFF`, `ADMIN`).
 */
router.route("/:id/giao-sach")
    .put(authenticate, authorizeStaff("STAFF", "ADMIN"), controller.giaoSach);

/**
 * PUT /api/theodoimuonsach/:id/tu-choi
 * - Mục đích: Thủ thư/Admin từ chối phiếu đăng ký mượn (`ChoDuyet` -> `TuChoi`) kèm lý do tùy chọn (`lyDo`).
 * - Phân quyền: Nhân viên (`STAFF`, `ADMIN`).
 */
router.route("/:id/tu-choi")
    .put(authenticate, authorizeStaff("STAFF", "ADMIN"), allowFields("lyDo"), controller.tuChoiMuon);

/**
 * PUT /api/theodoimuonsach/:id/huy
 * - Mục đích: Độc giả tự hủy phiếu đăng ký mượn của mình khi phiếu vẫn đang ở trạng thái chờ duyệt (`ChoDuyet`).
 * - Phân quyền: Chỉ Độc giả (`authorizeReader`).
 */
router.route("/:id/huy")
    .put(authenticate, authorizeReader, controller.huyDangKy);

/**
 * PUT /api/theodoimuonsach/:id/gia-han
 * - Mục đích: Độc giả xin gia hạn thời gian mượn sách thêm 7 ngày đối với phiếu đang mượn (`DangMuon`) chưa quá hạn.
 * - Phân quyền: Chỉ Độc giả (`authorizeReader`), không nhận trường body nào (`allowFields()`).
 */
router.route("/:id/gia-han")
    .put(authenticate, authorizeReader, allowFields(), controller.giaHan);

/**
 * PUT /api/theodoimuonsach/:id/tra-sach
 * - Mục đích: Thủ thư/Admin xác nhận độc giả đã mang sách trả lại thư viện (`DangMuon` / `QuaHan` -> `DaTra`),
 *   cộng hoàn trả `SoQuyen` vào kho sách; nếu trả trễ hạn sẽ ghi nhận vi phạm và tự động chuyển thẻ sang `DanhSachDen` nếu chạm mốc 3 lần.
 * - Phân quyền: Nhân viên (`STAFF`, `ADMIN`).
 */
router.route("/:id/tra-sach")
    .put(authenticate, authorizeStaff("STAFF", "ADMIN"), controller.xacNhanTra);

/**
 * PUT /api/theodoimuonsach/:id/bao-mat
 * - Mục đích: Thủ thư/Admin ghi nhận biên bản độc giả làm mất sách tại quầy (`MatSach`), tăng số lần vi phạm và mở luồng đền bù.
 * - Phân quyền: Nhân viên (`STAFF`, `ADMIN`).
 */
router.route("/:id/bao-mat")
    .put(authenticate, authorizeStaff("STAFF", "ADMIN"), allowFields("ghiChu"), controller.baoMat);

/**
 * PUT /api/theodoimuonsach/:id/bao-mat-doc-gia
 * - Mục đích: Độc giả chủ động khai báo làm mất sách trực tuyến trên cổng `frontend_user` để tiến hành thanh toán đền bù qua PayOS.
 * - Phân quyền: Chỉ Độc giả (`authorizeReader`).
 */
router.route("/:id/bao-mat-doc-gia")
    .put(authenticate, authorizeReader, allowFields("ghiChu"), controller.baoMatDocGia);

module.exports = router;
