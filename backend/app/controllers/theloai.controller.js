/**
 * =========================================================================================
 * CONTROLLER: THỂ LOẠI SÁCH (theloai.controller.js)
 * =========================================================================================
 * Vai trò: Route (theloai.route.js) -> [Controller] -> TheLoaiService -> MongoDB "theloai".
 * Danh mục thể loại là dữ liệu cố định (được tạo sẵn khi server khởi động qua ensureDefaults),
 * sách tham chiếu tới thể loại bằng trường MaTheLoai. API này chỉ cho phép ĐỌC, công khai.
 * =========================================================================================
 */
const TheLoaiService = require("../services/theloai.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

/**
 * GET /api/theloai — Lấy toàn bộ danh mục thể loại (dùng cho bộ lọc và form thêm/sửa sách).
 * Tham số _req không dùng nên đặt tiền tố "_" theo quy ước.
 */
exports.findAll = async (_req, res, next) => {
    try {
        const result = await new TheLoaiService(MongoDB.client).findAll();
        return res.json(result);
    } catch {
        return next(new ApiError(500, "Không thể tải danh mục thể loại sách."));
    }
};
