/**
 * =========================================================================================
 * CONTROLLER: HỒ SƠ ỨNG TUYỂN NHÂN VIÊN (yeu-cau-nhan-vien.controller.js)
 * =========================================================================================
 * Vai trò: Route (yeu-cau-nhan-vien.route.js) -> [Controller] -> YeuCauNhanVienService
 *          -> MongoDB "yeucaunhanvien", "nhanvien".
 *
 * Luồng nghiệp vụ:
 *   1) Ứng viên (chưa có tài khoản) gửi hồ sơ tại cổng quản lý /staff-register -> TrangThai "ChoDuyet".
 *   2) Ứng viên có thể tra cứu trạng thái bằng SĐT + mật khẩu đã đăng ký.
 *   3) Quản trị viên (ADMIN) duyệt -> hệ thống tạo tài khoản STAFF trong "nhanvien"
 *      hoặc từ chối kèm lý do. Cả hai thao tác đều ghi nhật ký kiểm toán.
 * =========================================================================================
 */
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");
const YeuCauNhanVienService = require("../services/yeu-cau-nhan-vien.service");
const ThongBaoService = require("../services/thongbao.service");

/** Hàm tiện ích tạo nhanh một instance service dùng kết nối MongoDB chung. */
const service = () => new YeuCauNhanVienService(MongoDB.client);

/**
 * Trích thông tin người duyệt từ JWT.
 * Tách riêng id (ObjectId của document nhân viên) với MSNV (mã nghiệp vụ) để service
 * đối chiếu lại cả hai với database, tránh giả mạo quyền ADMIN.
 */
// Keep the JWT document id separate from the employee business code.
const actorFrom = (req) => ({ id: req.user.id, MSNV: req.user.username, name: req.user.name || "" });

/**
 * POST /api/yeu-cau-nhan-vien — Ứng viên gửi hồ sơ đăng ký (công khai, có rate limit ở route).
 * Đầu vào: { HoTenNV, SoDienThoai, DiaChi, MatKhau }. Mật khẩu được băm bcrypt ở service.
 */
exports.submit = async (req, res, next) => {
    try {
        const data = await service().submit(req.body);
        return res.status(201).json({ message: "Đã gửi hồ sơ. Bạn chỉ có thể đăng nhập sau khi Quản trị viên duyệt.", data });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};

/**
 * GET /api/yeu-cau-nhan-vien — ADMIN xem các hồ sơ đang chờ duyệt (ChoDuyet / DangDuyet).
 */
exports.findAll = async (req, res, next) => {
    try {
        return res.json({ data: await service().findAll() });
    } catch (error) {
        return next(new ApiError(500, "Không thể tải hồ sơ đăng ký nhân viên."));
    }
};

/**
 * POST /api/yeu-cau-nhan-vien/status — Ứng viên tra cứu trạng thái hồ sơ.
 * Bắt buộc xác thực bằng SĐT + mật khẩu; sai thông tin trả 401 chung chung
 * để không tiết lộ số điện thoại nào đã từng nộp hồ sơ.
 */
exports.lookupStatus = async (req, res, next) => {
    try {
        const { SoDienThoai, MatKhau } = req.body;
        if (!SoDienThoai || !MatKhau) return next(new ApiError(400, "Vui lòng nhập số điện thoại và mật khẩu đã đăng ký."));
        const result = await service().lookupStatus(SoDienThoai, MatKhau);
        if (!result) return next(new ApiError(401, "Thông tin xác thực không chính xác hoặc không tìm thấy hồ sơ."));
        return res.json({ data: result });
    } catch (error) {
        return next(new ApiError(500, "Không thể tra cứu trạng thái hồ sơ lúc này."));
    }
};

/**
 * PUT /api/yeu-cau-nhan-vien/:id/approve — ADMIN duyệt hồ sơ.
 * Service tạo tài khoản STAFF mới; null nghĩa là hồ sơ đã được xử lý bởi người khác -> 409 Conflict.
 * Sau khi duyệt, gửi thông báo chào mừng tới tài khoản nhân viên mới.
 */
exports.approve = async (req, res, next) => {
    try {
        const staff = await service().approve(req.params.id, actorFrom(req));
        if (!staff) return next(new ApiError(409, "Hồ sơ không còn ở trạng thái chờ duyệt."));
        await new ThongBaoService(MongoDB.client).createSafely({
            recipientCode: staff.MSNV, recipientType: "nhanvien", type: "HO_SO_NHAN_VIEN_DA_DUYET",
            title: "Hồ sơ nhân viên đã được duyệt",
            message: `Tài khoản nhân viên ${staff.MSNV} đã được kích hoạt. Bạn có thể đăng nhập bằng số điện thoại đã đăng ký.`,
            reference: staff.MSNV,
        });
        // Loại bỏ trường nội bộ _applicationId khỏi response (chỉ trả dữ liệu hồ sơ nhân viên).
        const { _applicationId, ...data } = staff;
        return res.json({ message: "Đã duyệt hồ sơ và tạo tài khoản thủ thư.", data });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};

/**
 * PUT /api/yeu-cau-nhan-vien/:id/reject — ADMIN từ chối hồ sơ (bắt buộc LyDoTuChoi).
 * Ứng viên có thể nộp lại hồ sơ sau khi bị từ chối.
 */
exports.reject = async (req, res, next) => {
    try {
        const data = await service().reject(req.params.id, req.body.LyDoTuChoi, actorFrom(req));
        if (!data) return next(new ApiError(409, "Hồ sơ không còn ở trạng thái chờ duyệt."));
        return res.json({ message: "Đã từ chối hồ sơ và ghi nhật ký kiểm toán.", data });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};
