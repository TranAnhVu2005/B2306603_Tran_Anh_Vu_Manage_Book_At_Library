/**
 * =========================================================================================
 * CONTROLLER: NHÀ XUẤT BẢN (nhaxuatban.controller.js)
 * =========================================================================================
 * Vai trò trong kiến trúc phân lớp:
 *   Route (nhaxuatban.route.js) -> [Controller này] -> NhaXuatBanService -> MongoDB "nhaxuatban"
 *
 * Nhiệm vụ của Controller:
 *   - Nhận HTTP request, lấy tham số từ req.params / req.query / req.body.
 *   - Gọi service xử lý nghiệp vụ, KHÔNG tự truy vấn MongoDB.
 *   - Trả JSON theo envelope chuẩn { message, data } hoặc chuyển lỗi qua next(new ApiError(...))
 *     để middleware xử lý lỗi tập trung trong app.js định dạng phản hồi.
 *
 * Phân quyền (được gắn ở tầng route):
 *   - GET danh sách / chi tiết: công khai (độc giả cũng cần xem NXB khi lọc sách).
 *   - POST / PUT / DELETE: chỉ STAFF hoặc ADMIN (authenticate + authorizeStaff).
 * =========================================================================================
 */
const NhaXuatBanService = require("../services/nhaxuatban.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

/**
 * POST /api/nhaxuatban — Tạo nhà xuất bản mới.
 * Đầu vào: req.body = { TENNXB, DiaChi } (đã được allowFields lọc ở route).
 * Kết quả: 201 Created + bản ghi NXB vừa tạo (MaNXB do service tự sinh).
 * Lỗi nghiệp vụ (thiếu tên, trùng tên...) -> 400 Bad Request.
 */
exports.create = async (req, res, next) => {
    try {
        const service = new NhaXuatBanService(MongoDB.client);
        const result = await service.create(req.body);
        return res.status(201).json({
            message: "Tạo nhà xuất bản thành công.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};

/**
 * GET /api/nhaxuatban — Lấy danh sách nhà xuất bản.
 * Đầu vào: req.query (ví dụ ?tenNXB=... để lọc theo tên).
 * Kết quả: 200 + mảng NXB. Lỗi hệ thống -> 500.
 */
exports.findAll = async (req, res, next) => {
    try {
        const service = new NhaXuatBanService(MongoDB.client);
        const results = await service.find(req.query);
        return res.json(results);
    } catch (error) {
        return next(new ApiError(500, "Lỗi xảy ra khi lấy danh sách nhà xuất bản."));
    }
};

/**
 * GET /api/nhaxuatban/:id — Xem chi tiết một nhà xuất bản.
 * :id có thể là ObjectId hoặc mã nghiệp vụ MaNXB (service tự nhận diện).
 * Không tìm thấy -> 404 Not Found.
 */
exports.findOne = async (req, res, next) => {
    try {
        const service = new NhaXuatBanService(MongoDB.client);
        const result = await service.findById(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy nhà xuất bản."));
        }
        return res.json(result);
    } catch (error) {
        return next(new ApiError(500, `Lỗi khi lấy thông tin NXB với id=${req.params.id}`));
    }
};

/**
 * PUT /api/nhaxuatban/:id — Cập nhật tên / địa chỉ nhà xuất bản.
 * Chỉ TENNXB và DiaChi được sửa; MaNXB là khóa nghiệp vụ, không cho đổi
 * vì bảng "sach" đang tham chiếu tới MaNXB.
 */
exports.update = async (req, res, next) => {
    try {
        const service = new NhaXuatBanService(MongoDB.client);
        const result = await service.update(req.params.id, req.body);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy nhà xuất bản để cập nhật."));
        }
        return res.json({
            message: "Cập nhật nhà xuất bản thành công.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};

/**
 * DELETE /api/nhaxuatban/:id — Xóa nhà xuất bản.
 * Service sẽ từ chối (ném lỗi -> 400) nếu NXB vẫn còn sách tham chiếu,
 * nhằm bảo toàn tính toàn vẹn tham chiếu giữa "sach" và "nhaxuatban".
 */
exports.delete = async (req, res, next) => {
    try {
        const service = new NhaXuatBanService(MongoDB.client);
        const result = await service.delete(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy nhà xuất bản để xóa."));
        }
        return res.json({ message: "Xóa nhà xuất bản thành công." });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};
