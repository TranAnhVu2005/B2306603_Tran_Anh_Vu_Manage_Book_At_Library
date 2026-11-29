/**
 * =========================================================================================
 * CONTROLLER: SÁCH (sach.controller.js)
 * =========================================================================================
 * Vai trò: Route (sach.route.js) -> [Controller] -> SachService -> MongoDB "sach"
 *          + CloudinaryService để lưu ảnh bìa sách trên Cloudinary.
 *
 * Phân quyền (gắn ở route):
 *   - GET danh sách / chi tiết: công khai (độc giả tra cứu sách không cần đăng nhập).
 *   - POST / PUT / DELETE: STAFF hoặc ADMIN.
 *   - Khôi phục sách đã xóa mềm và xem danh sách xóa mềm: chỉ ADMIN.
 *
 * Luồng xử lý ảnh bìa (multipart/form-data):
 *   upload.middleware kiểm tra magic bytes -> controller upload lên Cloudinary
 *   -> gán HinhAnh (URL https) + MaAnhCloudinary vào req.body -> service lưu MongoDB.
 *   Nếu lưu DB thất bại, controller xóa ảnh vừa upload để không để lại "ảnh mồ côi".
 * =========================================================================================
 */
const SachService = require("../services/sach.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");
const CloudinaryService = require("../services/cloudinary.service");

/**
 * Xóa ảnh trên Cloudinary theo publicId (dọn dẹp best-effort).
 * Dùng khi: (1) tạo/cập nhật sách thất bại sau khi đã upload ảnh mới,
 *           (2) cập nhật thành công thì xóa ảnh bìa CŨ để tiết kiệm dung lượng.
 * Lỗi khi xóa ảnh được bỏ qua để không che mất kết quả chính của request.
 */
async function deleteImageIfUnreferenced(publicId) {
    if (!publicId) return;
    try {
        await CloudinaryService.deleteImage(publicId);
    } catch { /* Cleanup is best-effort; never hide the original request result. */ }
}

/**
 * POST /api/sach — Thêm sách mới (kèm ảnh bìa tùy chọn).
 * Service tự sinh MaSach (SACH-000001...), kiểm tra NXB và thể loại tồn tại, ghi nhật ký BOOK_CREATED.
 * req.user được truyền xuống để service ghi người thực hiện vào nhật ký kiểm toán.
 */
exports.create = async (req, res, next) => {
    let uploadedImage;
    try {
        const service = new SachService(MongoDB.client);
        // Nếu có file ảnh, upload lên Cloudinary trước rồi gắn URL vào dữ liệu sách.
        if (req.file) {
            uploadedImage = await CloudinaryService.uploadImage(req.file, "library/books");
            req.body.HinhAnh = uploadedImage.secureUrl;
            req.body.MaAnhCloudinary = uploadedImage.publicId;
        }
        const result = await service.create(req.body, req.user);
        return res.status(201).json({
            message: "Thêm sách mới thành công.",
            data: result,
        });
    } catch (error) {
        // Tạo sách lỗi -> xóa ảnh vừa upload để tránh rác trên Cloudinary.
        if (uploadedImage) await deleteImageIfUnreferenced(uploadedImage.publicId);
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * GET /api/sach — Danh sách sách, hỗ trợ lọc: search, tenSach, tacGia, maNxb, maTheLoai, availableOnly.
 * includeDeleted=true (xem sách đã xóa mềm) chỉ dành cho ADMIN, người khác -> 403.
 */
exports.findAll = async (req, res, next) => {
    try {
        const service = new SachService(MongoDB.client);
        const filters = { ...req.query };
        if (filters.includeDeleted === "true" && req.user?.role !== "ADMIN") {
            return next(new ApiError(403, "Chỉ Admin được xem sách đã xóa mềm."));
        }
        const results = await service.find(filters);
        return res.json(results);
    } catch (error) {
        return next(new ApiError(500, "Lỗi xảy ra khi lấy danh sách sách."));
    }
};

/**
 * GET /api/sach/:id — Chi tiết một cuốn sách (:id là ObjectId hoặc MaSach).
 * Sách đã xóa mềm được coi như không tồn tại -> 404.
 */
exports.findOne = async (req, res, next) => {
    try {
        const service = new SachService(MongoDB.client);
        const result = await service.findById(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy cuốn sách yêu cầu."));
        }
        return res.json(result);
    } catch (error) {
        return next(new ApiError(500, `Lỗi khi lấy thông tin sách với id=${req.params.id}`));
    }
};

/**
 * PUT /api/sach/:id — Cập nhật thông tin sách (kèm ảnh bìa mới tùy chọn).
 * Bước 1: nếu có ảnh mới, đọc publicId ảnh cũ (previousImage) TRƯỚC khi ghi đè.
 * Bước 2: upload ảnh mới, cập nhật DB (service ghi nhật ký BOOK_UPDATED với giá trị trước/sau).
 * Bước 3: cập nhật thành công -> xóa ảnh cũ; thất bại -> xóa ảnh mới vừa upload.
 */
exports.update = async (req, res, next) => {
    let uploadedImage;
    try {
        const service = new SachService(MongoDB.client);
        const previousImage = req.file ? await service.findImageMetadata(req.params.id) : null;
        if (req.file) {
            uploadedImage = await CloudinaryService.uploadImage(req.file, "library/books");
            req.body.HinhAnh = uploadedImage.secureUrl;
            req.body.MaAnhCloudinary = uploadedImage.publicId;
        }
        const result = await service.update(req.params.id, req.body, req.user);
        if (!result) {
            if (uploadedImage) await deleteImageIfUnreferenced(uploadedImage.publicId);
            return next(new ApiError(404, "Không tìm thấy sách để cập nhật."));
        }
        if (previousImage?.MaAnhCloudinary) {
            await deleteImageIfUnreferenced(previousImage.MaAnhCloudinary);
        }
        return res.json({
            message: "Cập nhật thông tin sách thành công.",
            data: result,
        });
    } catch (error) {
        if (uploadedImage) await deleteImageIfUnreferenced(uploadedImage.publicId);
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * DELETE /api/sach/:id — Xóa MỀM sách (DaXoa=true, ThoiGianXoa, MaNguoiXoa).
 * Không xóa vật lý để giữ lịch sử phiếu mượn. Service từ chối nếu sách đang có phiếu
 * ChoDuyet / ChoNhan / DangMuon.
 */
exports.delete = async (req, res, next) => {
    try {
        const service = new SachService(MongoDB.client);
        const result = await service.delete(req.params.id, req.user);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy sách để xóa."));
        }
        return res.json({ message: "Đã chuyển sách sang trạng thái xóa mềm; dữ liệu và lịch sử vẫn được lưu." });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};

/**
 * PUT /api/sach/:id/restore — ADMIN khôi phục sách đã xóa mềm (ghi nhật ký BOOK_RESTORED).
 */
exports.restore = async (req, res, next) => {
    try {
        const service = new SachService(MongoDB.client);
        const result = await service.restore(req.params.id, req.user);
        if (!result) return next(new ApiError(404, "Không tìm thấy sách đã xóa mềm để khôi phục."));
        return res.json({ message: "Đã khôi phục sách vào danh mục đang hoạt động." });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};
