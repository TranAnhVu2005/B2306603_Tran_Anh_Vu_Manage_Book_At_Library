/**
 * =========================================================================================
 * CONTROLLER: THÔNG BÁO (thongbao.controller.js)
 * =========================================================================================
 * Vai trò: Route (thongbao.route.js) -> [Controller] -> ThongBaoService -> MongoDB "thongbao".
 * Mỗi người dùng (độc giả hoặc nhân viên) chỉ được xem / đánh dấu đọc thông báo của CHÍNH MÌNH.
 * Người nhận được xác định bằng cặp (MaNguoiNhan, LoaiNguoiNhan) lấy từ JWT.
 * Frontend (NotificationBell.vue) gọi các API này định kỳ để hiển thị chuông thông báo.
 * =========================================================================================
 */
const ThongBaoService = require("../services/thongbao.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

/**
 * Xác định loại người nhận từ JWT: độc giả -> "docgia", nhân viên/admin -> "nhanvien".
 * Cần phân biệt vì mã độc giả (DG-xxxxxx) và mã nhân viên (NV-xxxx) nằm ở 2 collection khác nhau.
 */
const recipientType = (user) => user.type === "reader" ? "docgia" : "nhanvien";

/**
 * GET /api/thongbao — Lấy danh sách thông báo của người đang đăng nhập (mới nhất trước).
 * req.query.limit giới hạn số lượng (service tự kẹp trong khoảng an toàn).
 */
exports.findMine = async (req, res, next) => {
    try {
        const service = new ThongBaoService(MongoDB.client);
        const result = await service.findForRecipient(req.user.username, recipientType(req.user), req.query.limit);
        return res.json(result);
    } catch (error) {
        return next(new ApiError(500, "Không thể tải thông báo của bạn."));
    }
};

/**
 * PUT /api/thongbao/:id/read — Đánh dấu một thông báo là đã đọc.
 * Truy vấn luôn kèm điều kiện người nhận, nên không thể đánh dấu thông báo của người khác (trả 404).
 */
exports.markRead = async (req, res, next) => {
    try {
        const service = new ThongBaoService(MongoDB.client);
        const updated = await service.markRead(req.params.id, req.user.username, recipientType(req.user));
        if (!updated) return next(new ApiError(404, "Không tìm thấy thông báo."));
        return res.json({ message: "Đã đánh dấu thông báo là đã đọc." });
    } catch (error) {
        return next(new ApiError(500, "Không thể cập nhật thông báo."));
    }
};

/**
 * PUT /api/thongbao/read-all — Đánh dấu tất cả thông báo của người dùng là đã đọc.
 * Trả về modifiedCount = số thông báo vừa được cập nhật.
 */
exports.markAllRead = async (req, res, next) => {
    try {
        const service = new ThongBaoService(MongoDB.client);
        const modifiedCount = await service.markAllRead(req.user.username, recipientType(req.user));
        return res.json({ message: "Đã đánh dấu tất cả thông báo là đã đọc.", data: { modifiedCount } });
    } catch (error) {
        return next(new ApiError(500, "Không thể cập nhật thông báo."));
    }
};
