/**
 * =========================================================================================
 * CONTROLLER: ĐỀN BÙ MẤT SÁCH QUA PAYOS / TRỰC TIẾP TẠI QUẦY (payos.controller.js)
 * =========================================================================================
 * Vai trò: Route (payos.route.js, mount tại /api/payment/payos) -> [Controller] -> PayosService
 *          -> MongoDB "giaodichboithuong", "theodoimuonsach" + API PayOS bên ngoài.
 *
 * Luồng nghiệp vụ tổng quát (2 phương thức đền bù):
 *   1) Độc giả báo mất sách và chọn phương thức:
 *        - "PayOS": hệ thống tạo link thanh toán + mã VietQR, độc giả chuyển khoản online.
 *        - "TrucTiep": độc giả đến quầy nộp tiền mặt, không cần tạo link thanh toán.
 *   2) Khi PayOS xác nhận đã thanh toán (webhook) hoặc độc giả bấm "Tôi đã chuyển khoản",
 *      giao dịch chuyển sang trạng thái "ChoDuyet".
 *   3) Thủ thư / Quản trị viên kiểm tra và bấm Duyệt (DaDuyet) hoặc Từ chối (TuChoi).
 *
 * Phân quyền (gắn ở route):
 *   - createPayment, confirmTransfer, syncOrder: chỉ độc giả (reader) sở hữu phiếu mượn.
 *   - getByBorrowId, findAll: độc giả (chỉ xem của mình) hoặc nhân viên.
 *   - approve, reject: chỉ STAFF / ADMIN.
 *   - webhook: công khai cho máy chủ PayOS gọi, nhưng được bảo vệ bằng chữ ký HMAC-SHA256.
 * =========================================================================================
 */
const PayosService = require("../services/payos.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

/**
 * POST /api/payment/payos/create — Độc giả báo mất sách và khởi tạo giao dịch đền bù.
 * Đầu vào req.body:
 *   - borrowId   : _id của phiếu mượn (bắt buộc, kiểu chuỗi).
 *   - ghiChu     : lý do làm mất sách.
 *   - forceNew   : true nếu muốn tạo giao dịch mới (ví dụ đổi phương thức hoặc bị từ chối trước đó).
 *   - phuongThuc : "PayOS" (mặc định) hoặc "TrucTiep".
 * Mã độc giả lấy từ JWT (req.user.username) — KHÔNG tin mã do client gửi lên.
 * Kết quả: 201 + thông tin giao dịch (QR, link checkout nếu là PayOS).
 */
exports.createPayment = async (req, res, next) => {
    try {
        const { borrowId, ghiChu, forceNew, phuongThuc } = req.body || {};
        // Kiểm tra kiểu dữ liệu để chặn giá trị object/array (phòng NoSQL injection).
        if (!borrowId || typeof borrowId !== "string") {
            return next(new ApiError(400, "Vui lòng cung cấp mã phiếu mượn (borrowId) hợp lệ."));
        }
        // Chuẩn hóa phương thức: mọi giá trị khác "TrucTiep" đều quy về "PayOS".
        const normalizedMethod = phuongThuc === "TrucTiep" ? "TrucTiep" : "PayOS";
        const service = new PayosService(MongoDB.client);
        const result = await service.reportLostAndCreatePayment(borrowId, req.user.username, {
            ghiChu,
            forceNew: forceNew === true || forceNew === "true",
            phuongThuc: normalizedMethod,
        });
        // Thông báo khác nhau tùy phương thức để hướng dẫn độc giả bước tiếp theo.
        const message =
            normalizedMethod === "TrucTiep"
                ? "Đã ghi nhận đăng ký đền bù trực tiếp tại quầy. Vui lòng đến thư viện thanh toán để thủ thư/quản trị viên duyệt hoàn tất."
                : "Đã khởi tạo mã thanh toán đền bù PayOS. Vui lòng quét mã QR hoặc mở cổng thanh toán để chuyển khoản.";
        return res.status(201).json({
            message,
            data: result,
        });
    } catch (error) {
        // Service gắn statusCode cụ thể (403 không phải chủ phiếu, 409 sai trạng thái...).
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * GET /api/payment/payos/borrow/:borrowId — Lấy giao dịch đền bù mới nhất của một phiếu mượn.
 * Service tự đồng bộ trạng thái với PayOS (nếu đang chờ thanh toán) trước khi trả về,
 * và chặn độc giả xem giao dịch của người khác (403).
 */
exports.getByBorrowId = async (req, res, next) => {
    try {
        const service = new PayosService(MongoDB.client);
        const result = await service.getLatestByBorrowId(req.params.borrowId, req.user);
        return res.json({ data: result });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * POST /api/payment/payos/borrow/:borrowId/confirm — Độc giả bấm "Tôi đã chuyển khoản".
 * Chuyển giao dịch sang "ChoDuyet", ghi nhật ký kiểm toán và thông báo cho toàn bộ nhân viên.
 */
exports.confirmTransfer = async (req, res, next) => {
    try {
        const service = new PayosService(MongoDB.client);
        const result = await service.confirmTransferByReader(
            req.params.borrowId,
            req.user.username,
            req.body || {}
        );
        return res.json({
            message: "Đã ghi nhận xác nhận chuyển khoản đền bù. Yêu cầu đang chờ quản trị viên xét duyệt.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * POST /api/payment/payos/sync/:orderCode — Đồng bộ theo mã đơn khi PayOS redirect về
 * trang /profile?payos=paid&orderCode=... sau khi độc giả thanh toán xong.
 * Giúp cập nhật trạng thái ngay cả khi webhook chưa kịp tới.
 */
exports.syncOrder = async (req, res, next) => {
    try {
        const service = new PayosService(MongoDB.client);
        const result = await service.syncOrderByOrderCode(req.params.orderCode, req.user.username);
        return res.json({
            message: "Đã đồng bộ trạng thái thanh toán PayOS và gửi yêu cầu chờ quản trị viên duyệt.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * POST /api/payment/payos/webhook — Endpoint để máy chủ PayOS gọi khi có giao dịch thành công.
 * URL cấu hình trên PayOS: https://<backend>/api/payment/payos/webhook
 * Không dùng JWT; thay vào đó service xác minh chữ ký HMAC-SHA256 bằng PAYOS_CHECKSUM_KEY.
 * Chữ ký sai -> 400, tránh kẻ xấu giả mạo thông báo "đã thanh toán".
 */
exports.webhook = async (req, res, next) => {
    try {
        const service = new PayosService(MongoDB.client);
        const result = await service.handleWebhook(req.body);
        return res.json({ success: true, data: result });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * GET /api/payment/payos/transactions — Danh sách giao dịch đền bù.
 * - Độc giả: service ép bộ lọc theo chính mã độc giả trong JWT.
 * - Nhân viên: có thể lọc theo trangThaiDuyet, maDocGia, maPhieuMuon.
 * - latestPerBorrow=true: chỉ lấy giao dịch mới nhất của mỗi phiếu mượn.
 */
exports.findAll = async (req, res, next) => {
    try {
        const service = new PayosService(MongoDB.client);
        const data = await service.findAll(req.query || {}, req.user);
        return res.json({ data });
    } catch (error) {
        return next(new ApiError(error.statusCode || 500, error.message || "Lỗi khi tải danh sách giao dịch đền bù."));
    }
};

/**
 * PUT /api/payment/payos/transactions/:id/approve — Nhân viên duyệt khoản đền bù.
 * Áp dụng cho cả hai phương thức (PayOS / TrucTiep). Người duyệt lấy từ JWT.
 */
exports.approve = async (req, res, next) => {
    try {
        const service = new PayosService(MongoDB.client);
        const result = await service.approveTransaction(req.params.id, req.user);
        return res.json({
            message: "Đã duyệt xác nhận đền bù mất sách qua PayOS thành công.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/payment/payos/transactions/:id/reject — Nhân viên từ chối khoản đền bù.
 * Bắt buộc có lý do (lyDo, tối đa 500 ký tự). Độc giả sẽ nhận thông báo và có thể chọn lại phương thức.
 */
exports.reject = async (req, res, next) => {
    try {
        const service = new PayosService(MongoDB.client);
        const { lyDo } = req.body || {};
        const result = await service.rejectTransaction(req.params.id, req.user, lyDo);
        return res.json({
            message: "Đã từ chối yêu cầu xác nhận đền bù mất sách.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};
