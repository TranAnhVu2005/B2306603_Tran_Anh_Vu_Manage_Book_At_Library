/**
 * =========================================================================================
 * CONTROLLER: THEO DÕI MƯỢN SÁCH (theodoimuonsach.controller.js)
 * =========================================================================================
 * Vai trò: Route (theodoimuonsach.route.js) -> [Controller] -> TheoDoiMuonSachService
 *          -> MongoDB "theodoimuonsach", "sach", "docgia".
 *
 * VÒNG ĐỜI MỘT PHIẾU MƯỢN (state machine):
 *
 *   [Độc giả đăng ký] --> ChoDuyet --(thủ thư duyệt, trừ kho, giữ 3 ngày)--> ChoNhan
 *        |                   |                                                  |
 *        |                   +--(thủ thư từ chối)--> TuChoi                    |
 *        |                   +--(độc giả hủy)-----> DaHuy <--(độc giả hủy, hoàn kho)--+
 *        |                                                                      |
 *        |                       (quá 3 ngày chưa nhận, hệ thống tự hoàn kho) --> QuaHanNhan
 *        |                                                                      |
 *        |               (thủ thư bàn giao tại quầy, bắt đầu tính 14 ngày) <-----+
 *        v
 *     DangMuon --(gia hạn 1 lần +7 ngày, trước hạn)--> DangMuon
 *        |--(trả sách, hoàn kho; trễ hạn thì +1 vi phạm)--> DaTra
 *        |--(báo mất, tính bồi thường = DonGia, +1 vi phạm)--> MatSach
 *
 * Phân quyền: độc giả chỉ thao tác trên phiếu của mình (dangKy, huy, giaHan, baoMatDocGia);
 * nhân viên thực hiện duyệt, từ chối, giao sách, trả sách, báo mất, xóa.
 * Danh tính người thao tác LUÔN lấy từ JWT (req.user.username), không tin dữ liệu client.
 * =========================================================================================
 */
const TheoDoiMuonSachService = require("../services/theodoimuonsach.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

/**
 * POST /api/theodoimuonsach — Độc giả đăng ký mượn sách (tạo phiếu trạng thái "ChoDuyet").
 * Nếu client cố gửi MaDocGia của người khác -> 403 Forbidden.
 * Mã độc giả thực tế được ghi đè bằng req.user.username từ JWT.
 * Service kiểm tra: thẻ không bị Khoa/DanhSachDen, tối đa 3 cuốn lưu thông, sách còn tồn kho,
 * và không đăng ký trùng một đầu sách đang mượn.
 */
exports.dangKyMuon = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        if (req.body.MaDocGia && req.body.MaDocGia !== req.user.username) {
            return next(new ApiError(403, "Chỉ có thể đăng ký mượn bằng tài khoản độc giả đang đăng nhập."));
        }
        const result = await service.createDangKy({ ...req.body, MaDocGia: req.user.username });
        return res.status(201).json({
            message: "Đăng ký mượn sách thành công! Đơn đang chờ thủ thư xét duyệt.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/theodoimuonsach/:id/duyet — Thủ thư duyệt yêu cầu mượn.
 * ChoDuyet -> ChoNhan: trừ 1 cuốn trong kho để GIỮ sách cho độc giả trong 3 ngày (HanNhan).
 * Hạn mượn 14 ngày CHƯA bắt đầu ở bước này.
 */
exports.duyetMuon = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);

        // 1. Lấy MSNV trực tiếp từ token của nhân viên đang đăng nhập (thông qua middleware xác thực)
        // (Giả sử middleware authenticate của bạn đã gán thông tin vào req.user)
        const msnv = req.user?.username;

        if (!msnv) {
            return next(new ApiError(401, "Không xác định được danh tính nhân viên thực hiện thao tác này."));
        }

        const result = await service.duyetMuon(req.params.id, msnv);
        return res.json({
            message: "Đã duyệt yêu cầu. Sách được giữ trong 3 ngày; hạn mượn 14 ngày chỉ bắt đầu khi thủ thư xác nhận bàn giao.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/theodoimuonsach/:id/giao-sach — Thủ thư xác nhận độc giả đã đến quầy nhận sách.
 * ChoNhan -> DangMuon: ghi NgayMuon = hôm nay, NgayHenTra = hôm nay + 14 ngày.
 */
exports.giaoSach = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const result = await service.giaoSach(req.params.id, req.user?.username);
        return res.json({ message: "Đã xác nhận bàn giao sách. Hạn trả được tính 14 ngày từ hôm nay.", data: result });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/theodoimuonsach/:id/tu-choi — Thủ thư từ chối yêu cầu mượn (bắt buộc có lyDo).
 * ChoDuyet -> TuChoi. Kho không đổi vì chưa trừ sách ở trạng thái ChoDuyet.
 */
exports.tuChoiMuon = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const { lyDo } = req.body;
        const result = await service.tuChoi(req.params.id, lyDo, req.user?.username);
        return res.json({
            message: "Đã từ chối yêu cầu mượn sách.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/theodoimuonsach/:id/huy — Độc giả tự hủy yêu cầu của mình trước khi nhận sách.
 * Cho phép từ ChoDuyet hoặc ChoNhan -> DaHuy. Nếu đang ChoNhan, cuốn sách đã giữ được hoàn lại kho.
 */
exports.huyDangKy = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const result = await service.huyDangKy(req.params.id, req.user?.username);
        if (!result) return next(new ApiError(404, "Không tìm thấy phiếu mượn."));
        return res.json({
            message: "Đã hủy yêu cầu mượn trước khi nhận sách. Cuốn đã được giữ (nếu có) đã hoàn lại kho.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/theodoimuonsach/:id/gia-han — Độc giả gia hạn phiếu đang mượn.
 * Điều kiện: phiếu DangMuon, chưa gia hạn lần nào, thực hiện TRƯỚC ngày đến hạn.
 * Hạn mới = hạn cũ + 7 ngày.
 */
exports.giaHan = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const result = await service.giaHan(req.params.id, req.user?.username);
        if (!result) return next(new ApiError(404, "Không tìm thấy phiếu mượn."));
        return res.json({ message: "Đã gia hạn thêm 7 ngày. Hạn trả mới đã được cập nhật.", data: result });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/theodoimuonsach/:id/tra-sach — Thủ thư xác nhận độc giả trả sách.
 * DangMuon -> DaTra, cộng lại 1 cuốn vào kho. Nếu trả sau NgayHenTra thì tăng SoLanViPham;
 * đạt 3 lần thẻ chuyển sang DanhSachDen.
 */
exports.xacNhanTra = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const result = await service.xacNhanTra(req.params.id, req.user?.username);
        return res.json({
            message: "Xác nhận trả sách thành công. Đã hoàn trả 1 cuốn về kho.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/theodoimuonsach/:id/bao-mat — Thủ thư lập biên bản mất sách (bắt buộc ghiChu).
 * DangMuon -> MatSach, GiaTriBoiThuong = DonGia của sách, KHÔNG hoàn kho, tăng 1 lần vi phạm.
 */
exports.baoMat = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const { ghiChu } = req.body;
        const result = await service.baoMat(req.params.id, ghiChu, req.user?.username);
        return res.json({
            message: "Đã ghi nhận sự cố mất sách và tính tiền bồi thường.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * PUT /api/theodoimuonsach/:id/bao-mat-doc-gia — Độc giả tự báo mất sách trực tuyến.
 * Tương tự baoMat nhưng do chính chủ phiếu thực hiện; sau đó độc giả chọn đền bù
 * qua PayOS hoặc trả trực tiếp tại quầy (xem payos.controller.js).
 */
exports.baoMatDocGia = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const { ghiChu } = req.body || {};
        const result = await service.baoMatDocGia(req.params.id, ghiChu, req.user?.username);
        if (!result) return next(new ApiError(404, "Không tìm thấy phiếu mượn."));
        return res.json({
            message: "Đã ghi nhận báo mất sách trực tuyến. Bạn có thể chuyển khoản đền bù qua PayOS để chờ quản trị viên duyệt.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * GET /api/theodoimuonsach — Danh sách phiếu mượn.
 * Nếu người gọi là độc giả, ÉP bộ lọc maDocGia = mã của chính họ (không xem được phiếu người khác).
 * Nhân viên có thể lọc theo maDocGia, maSach, trangThai.
 */
exports.findAll = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const filters = { ...req.query };
        if (req.user.type === "reader") filters.maDocGia = req.user.username;
        const results = await service.find(filters);
        return res.json(results);
    } catch (error) {
        return next(new ApiError(500, "Lỗi xảy ra khi lấy danh sách mượn sách."));
    }
};

/**
 * GET /api/theodoimuonsach/:id — Chi tiết một phiếu mượn.
 * Kiểm tra quyền sở hữu: độc giả xem phiếu của người khác -> 403.
 */
exports.findOne = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const result = await service.findById(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy phiếu mượn."));
        }
        if (req.user.type === "reader" && result.MaDocGia !== req.user.username) {
            return next(new ApiError(403, "Bạn không có quyền xem phiếu mượn của độc giả khác."));
        }
        return res.json(result);
    } catch (error) {
        return next(new ApiError(500, `Lỗi khi lấy thông tin phiếu mượn id=${req.params.id}`));
    }
};

/**
 * DELETE /api/theodoimuonsach/:id — Nhân viên xóa phiếu mượn lưu trữ.
 * Thao tác được ghi vào nhật ký kiểm toán kèm snapshot tên sách / độc giả.
 */
exports.delete = async (req, res, next) => {
    try {
        const service = new TheoDoiMuonSachService(MongoDB.client);
        const result = await service.delete(req.params.id, req.user?.username);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy phiếu mượn để xóa."));
        }
        return res.json({ message: "Xóa phiếu mượn lưu trữ thành công." });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};
