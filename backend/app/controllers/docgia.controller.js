/**
 * @file backend/app/controllers/docgia.controller.js
 * @description Bộ điều khiển xử lý các nghiệp vụ Quản lý Độc giả, Khóa thẻ, Danh sách đen và Xóa mềm (Reader Controller Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Controller (`app/controllers/`), được gọi từ `docgia.route.js`.
 * - Phối hợp giữa `DocGiaService` (nghiệp vụ CSDL), `CloudinaryService` (lưu trữ ảnh đại diện trên đám mây),
 *   `ThongBaoService` (gửi thông báo tự động cho bạn đọc) và `AuditLogService` (ghi nhật ký kiểm toán cho Admin).
 * - Đảm bảo các quy tắc nghiệp vụ cốt lõi:
 *   1. Kiểm tra quyền sở hữu hồ sơ: Độc giả chỉ được xem (`findOne`) và cập nhật (`update`) đúng hồ sơ của chính mình.
 *   2. Tách biệt rạch ròi giữa Khóa thẻ khẩn cấp (`Khoa`) và Danh sách đen (`DanhSachDen` do vi phạm 3 lần).
 *   3. Quản lý vòng đời ảnh đại diện trên Cloudinary: tự động dọn ảnh rác nếu tạo/cập nhật DB thất bại hoặc khi thay ảnh mới.
 */

const DocGiaService = require("../services/docgia.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");
const ThongBaoService = require("../services/thongbao.service");
const AuditLogService = require("../services/audit-log.service");
const CloudinaryService = require("../services/cloudinary.service");

/**
 * Hàm phụ trợ xóa tệp ảnh đại diện trên Cloudinary theo `publicId` (cơ chế Best-Effort Cleanup).
 * Dùng để thu hồi ảnh vừa upload nếu bước lưu vào MongoDB bị lỗi, hoặc xóa ảnh đại diện cũ sau khi người dùng đổi ảnh mới.
 *
 * @param {string} publicId - Định danh `public_id` của ảnh trên Cloudinary.
 */
async function deleteAvatarIfUnreferenced(publicId) {
    if (!publicId) return;
    try {
        await CloudinaryService.deleteImage(publicId);
    } catch { /* Cleanup is best-effort; never hide the original request result. */ }
}

/**
 * Hàm phụ trợ gửi thông báo hệ thống tới hộp thư của một độc giả.
 * @param {object} reader - Bản ghi độc giả nhận thông báo (cần có `MaDocGia`).
 * @param {string} type - Mã loại thông báo (`THE_MO_KHOA`, `THE_KHOA`, `THE_GO_DANH_SACH_DEN`...).
 * @param {string} title - Tiêu đề thông báo.
 * @param {string} message - Nội dung chi tiết của thông báo.
 */
async function notifyReader(reader, type, title, message) {
    if (!reader?.MaDocGia) return;
    await new ThongBaoService(MongoDB.client).createSafely({
        recipientCode: reader.MaDocGia, recipientType: "docgia", type, title, message, reference: reader.MaDocGia,
    });
}

/**
 * Xử lý POST `/api/docgia` — Quản trị viên tạo mới hồ sơ độc giả.
 * - Đầu vào: `req.body` (`HoLot`, `Ten`, `NgaySinh`, `Phai`, `DiaChi`, `DienThoai`, `MatKhau`) và tệp `req.file` (nếu có tải ảnh đại diện).
 * - Luồng xử lý:
 *   1. Nếu có `req.file`, tải ảnh lên thư mục `library/avatars` của Cloudinary và gán URL/PublicId vào `req.body`.
 *   2. Gọi `DocGiaService.create(req.body)` để kiểm tra trùng số điện thoại, băm mật khẩu và lưu vào MongoDB.
 *   3. Nếu lưu DB thất bại (ví dụ: trùng số điện thoại), tự động xóa ảnh vừa tải lên Cloudinary để tránh rác.
 * - Kết quả trả về: HTTP 201 Created kèm thông tin độc giả mới.
 */
// Thêm một độc giả mới - Completed
exports.create = async (req, res, next) => {
    let uploadedAvatar;
    try {
        const service = new DocGiaService(MongoDB.client);
        if (req.file) {
            uploadedAvatar = await CloudinaryService.uploadImage(req.file, "library/avatars");
            req.body.AnhDaiDien = uploadedAvatar.secureUrl;
            req.body.AnhDaiDienPublicId = uploadedAvatar.publicId;
        }
        const result = await service.create(req.body);
        return res.status(201).json({
            message: "Đăng ký thẻ bạn đọc trực tuyến thành công.",
            data: result,
        });
    } catch (error) {
        if (uploadedAvatar) await deleteAvatarIfUnreferenced(uploadedAvatar.publicId);
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * Xử lý GET `/api/docgia` — Lấy danh sách độc giả trong hệ thống.
 * - Đầu vào (`req.query`): Từ khóa tìm kiếm hoặc cờ `includeDeleted=true`.
 * - Bảo mật/Phân quyền: Chỉ `ADMIN` mới được phép truyền `includeDeleted=true` để xem danh sách tài khoản đã xóa mềm (nếu `STAFF` gọi sẽ trả về HTTP 403).
 * - Kết quả trả về: HTTP 200 OK kèm mảng hồ sơ độc giả.
 */
// Tìm danh sách tất cả độc giả - Completed
exports.findAll = async (req, res, next) => {
    try {
        const service = new DocGiaService(MongoDB.client);
        if (req.query.includeDeleted === "true" && req.user?.role !== "ADMIN") {
            return next(new ApiError(403, "Chỉ quản trị viên mới được xem tài khoản đã xóa mềm."));
        }
        const results = await service.find({ ...req.query, includeDeleted: req.user?.role === "ADMIN" && req.query.includeDeleted === "true" });
        return res.json(results);
    } catch (error) {
        return next(new ApiError(500, "Lỗi xảy ra khi lấy danh sách độc giả."));
    }
};

/**
 * Xử lý GET `/api/docgia/:id` — Xem thông tin chi tiết của một độc giả theo `_id` hoặc `MaDocGia`.
 * - Bảo mật quyền sở hữu (Resource Ownership Check):
 *   + Nếu người gọi là Độc giả (`req.user.type === "reader"`), bắt buộc `req.params.id` phải khớp với `id` hoặc `username` (`MaDocGia`) của chính người đó.
 *   + Nếu cố tình xem hồ sơ của độc giả khác (IDOR), trả về ngay HTTP 403 Forbidden.
 *   + Nhân viên (`type === "staff"`) được phép xem hồ sơ độc giả để phục vụ nghiệp vụ mượn-trả.
 * - Kết quả trả về: HTTP 200 OK kèm hồ sơ độc giả, hoặc HTTP 404 nếu không tồn tại.
 */
// Tìm một độc giả - Completed
exports.findOne = async (req, res, next) => {
    try {
        const isSelf = req.user?.type === "reader" &&
            (req.user.id === req.params.id || req.user.username === req.params.id);
        if (!isSelf && req.user?.type !== "staff") {
            return next(new ApiError(403, "Bạn chỉ có thể xem hồ sơ của chính mình."));
        }
        const service = new DocGiaService(MongoDB.client);
        const result = await service.findById(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy hồ sơ độc giả."));
        }
        return res.json(result);
    } catch (error) {
        return next(new ApiError(500, `Lỗi khi lấy thông tin độc giả với id=${req.params.id}`));
    }
};

/**
 * Xử lý PUT `/api/docgia/:id` — Độc giả tự cập nhật thông tin hồ sơ cá nhân của mình.
 * - Đầu vào: `req.params.id`, `req.body` (đã qua `allowFields`: chỉ gồm `HoLot`, `Ten`, `NgaySinh`, `Phai`, `DiaChi`, `DienThoai`) và `req.file` (ảnh đại diện mới nếu có).
 * - Bảo mật quyền sở hữu:
 *   + Bắt buộc người gọi phải là tài khoản loại `reader` và đang cập nhật đúng hồ sơ của chính mình (`isOwnReaderProfile`).
 *   + Kể cả Nhân viên hay Admin cũng không cập nhật thông tin cá nhân của độc giả qua endpoint này (trả về HTTP 403).
 * - Kết quả trả về: HTTP 200 OK kèm `{ message, data }` để trang `/profile` đồng bộ lại thông tin phiên đăng nhập.
 */
// Cập nhật thông tin độc giả - Completed
exports.update = async (req, res, next) => {
    let uploadedAvatar;
    try {
        // Kiểm tra nghiêm ngặt: chỉ chủ hồ sơ loại "reader" mới được cập nhật hồ sơ của chính mình
        const isOwnReaderProfile = req.user?.type === "reader" &&
            (req.user.id === req.params.id || req.user.username === req.params.id);
        if (!isOwnReaderProfile) {
            return next(new ApiError(403, "Bạn chỉ có thể cập nhật hồ sơ độc giả của chính mình."));
        }

        const service = new DocGiaService(MongoDB.client);
        // Nếu người dùng tải lên ảnh đại diện mới, lưu lại metadata ảnh cũ để xóa khỏi Cloudinary sau khi cập nhật DB thành công
        const previousAvatar = req.file ? await service.findImageMetadata(req.params.id) : null;
        if (req.file) {
            uploadedAvatar = await CloudinaryService.uploadImage(req.file, "library/avatars");
            req.body.AnhDaiDien = uploadedAvatar.secureUrl;
            req.body.AnhDaiDienPublicId = uploadedAvatar.publicId;
        }

        const result = await service.update(req.params.id, req.body);
        if (!result) {
            if (uploadedAvatar) await deleteAvatarIfUnreferenced(uploadedAvatar.publicId);
            return next(new ApiError(404, "Không tìm thấy độc giả để cập nhật."));
        }
        // Dọn dẹp ảnh đại diện cũ trên Cloudinary sau khi DB đã lưu URL ảnh mới thành công
        if (previousAvatar?.AnhDaiDienPublicId) {
            await deleteAvatarIfUnreferenced(previousAvatar.AnhDaiDienPublicId);
        }
        return res.json({
            message: "Cập nhật hồ sơ độc giả thành công.",
            data: result,
        });
    } catch (error) {
        if (uploadedAvatar) await deleteAvatarIfUnreferenced(uploadedAvatar.publicId);
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * Xử lý PUT `/api/docgia/:id/unblock` — Quản trị viên mở khóa cho thẻ đang bị khóa khẩn cấp (`Khoa`).
 * - Quy tắc nghiệp vụ quan trọng:
 *   + Mở khóa `Khoa` tuyệt đối KHÔNG reset `SoLanViPham`.
 *   + Nếu độc giả đã tích lũy từ 3 lần vi phạm trở lên (`SoLanViPham >= 3`), trạng thái thẻ sau khi mở khóa khẩn cấp
 *     phải chuyển về `DanhSachDen` (thay vì `HoatDong`).
 *   + Gửi thông báo tự động cho độc giả biết trạng thái thẻ sau khi mở khóa.
 */
// Mở khóa thẻ - Completed
exports.unblock = async (req, res, next) => {
    try {
        if (req.user?.type !== "staff" || req.user?.role !== "ADMIN") {
            return next(new ApiError(403, "Chỉ Quản trị viên tối cao mới được mở khóa thẻ."));
        }

        const service = new DocGiaService(MongoDB.client);
        const result = await service.unblock(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy thẻ đang khóa để mở khóa."));
        }
        await notifyReader(
            result,
            "THE_MO_KHOA",
            result.TrangThaiThe === "DanhSachDen" ? "Thẻ vẫn thuộc danh sách đen" : "Thẻ thư viện đã được mở khóa",
            result.TrangThaiThe === "DanhSachDen"
                ? "Quản trị viên đã mở khóa khẩn cấp. Thẻ vẫn ở Danh sách đen do lịch sử vi phạm; vui lòng liên hệ thư viện để được xem xét."
                : "Quản trị viên đã mở khóa thẻ. Bạn có thể đăng ký mượn sách trở lại."
        );
        return res.json({
            message: result.TrangThaiThe === "DanhSachDen"
                ? "Đã mở khóa khẩn cấp; thẻ vẫn thuộc danh sách đen do có từ 3 lần vi phạm."
                : "Mở khóa thẻ khẩn cấp thành công. Số lần vi phạm được giữ nguyên.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * Xử lý PUT `/api/docgia/:id/lock` — Quản trị viên khóa thẻ khẩn cấp (`TrangThaiThe = "Khoa"`).
 * - Nghiệp vụ: Chuyển trạng thái thẻ sang `Khoa` để tạm dừng quyền đăng nhập và đăng ký mượn sách, đồng thời giữ nguyên `SoLanViPham`.
 */
// Khóa thẻ - Completed
exports.lock = async (req, res, next) => {
    try {
        if (req.user?.type !== "staff" || req.user?.role !== "ADMIN") {
            return next(new ApiError(403, "Chỉ Quản trị viên tối cao mới được khóa thẻ khẩn cấp."));
        }

        const service = new DocGiaService(MongoDB.client);
        const result = await service.lock(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy độc giả để khóa thẻ."));
        }
        await notifyReader(result, "THE_KHOA", "Thẻ thư viện đã bị khóa", "Quản trị viên đã khóa thẻ của bạn. Bạn vẫn có thể xem hồ sơ và lịch sử; việc đăng ký mượn sẽ bị tạm dừng. Vui lòng liên hệ thư viện nếu cần hỗ trợ.");
        return res.json({
            message: "Đã khóa thẻ khẩn cấp. Số lần vi phạm được giữ nguyên.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * Xử lý PUT `/api/docgia/:id/reinstate` — Quản trị viên xét duyệt gỡ độc giả khỏi Danh sách đen (`DanhSachDen`).
 * - Quy tắc nghiệp vụ:
 *   1. Chỉ `ADMIN` mới có quyền thực hiện thao tác xét duyệt này.
 *   2. Đưa trạng thái thẻ từ `DanhSachDen` về `HoatDong` và đặt lại `SoLanViPham = 0` cho chu kỳ mới.
 *   3. Bắt buộc ghi lại trạng thái trước (`from`) và sau (`to`) vào Nhật ký kiểm toán (`AuditLogService.record`)
 *      với mã hành động `READER_BLACKLIST_REINSTATED` để lưu vết lịch sử vi phạm/quyết định vĩnh viễn.
 */
// Xét gỡ người dùng khỏi danh sách đen và bắt đầu lại bộ đếm vi phạm.
exports.reinstate = async (req, res, next) => {
    try {
        if (req.user?.type !== "staff" || req.user?.role !== "ADMIN") {
            return next(new ApiError(403, "Chỉ Quản trị viên tối cao mới được xét gỡ độc giả khỏi danh sách đen."));
        }

        const service = new DocGiaService(MongoDB.client);
        // Lấy snapshot trạng thái trước khi gỡ để ghi vào nhật ký kiểm toán
        const previous = await service.findById(req.params.id);
        const result = await service.reinstate(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy độc giả đang ở trạng thái danh sách đen."));
        }
        // Ghi nhật ký kiểm toán append-only lưu rõ trạng thái và số lần vi phạm trước/sau khi gỡ DanhSachDen
        await new AuditLogService(MongoDB.client).record({
            action: "READER_BLACKLIST_REINSTATED",
            entityType: "reader",
            entityId: result.MaDocGia,
            MaDocGia: result.MaDocGia,
            TenDocGia: [result.HoLot, result.Ten].filter(Boolean).join(" "),
            actorType: req.user.type,
            actorId: req.user.username,
            Details: {
                from: { TrangThaiThe: previous?.TrangThaiThe, SoLanViPham: previous?.SoLanViPham },
                to: { TrangThaiThe: result.TrangThaiThe, SoLanViPham: result.SoLanViPham },
            },
        });
        await notifyReader(result, "THE_GO_DANH_SACH_DEN", "Thẻ đã được gỡ khỏi danh sách đen", "Quản trị viên đã xét gỡ thẻ của bạn khỏi Danh sách đen và đặt lại số lần vi phạm về 0. Bạn có thể tiếp tục sử dụng các chức năng theo trạng thái thẻ hiện tại.");
        return res.json({
            message: "Đã gỡ thẻ khỏi danh sách đen sau khi xét duyệt và đặt lại số lần vi phạm về 0.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * Xử lý DELETE `/api/docgia/:id` — Quản trị viên xóa mềm (`soft delete`) hồ sơ độc giả.
 * - Nghiệp vụ: Đánh dấu `deleted: true`, lưu thời điểm `DeletedAt` và người xóa `DeletedBy`, tăng `PhienBanToken`
 *   để vô hiệu hóa phiên JWT của độc giả đó, đồng thời ghi nhật ký kiểm toán `READER_SOFT_DELETED`.
 */
// Hàm xóa người dùng khỏi cơ sở dữ liệu - Completed
exports.delete = async (req, res, next) => {
    try {
        const service = new DocGiaService(MongoDB.client);
        const result = await service.delete(req.params.id, req.user?.username);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy độc giả để xóa."));
        }
        await new AuditLogService(MongoDB.client).record({
            action: "READER_SOFT_DELETED",
            entityType: "reader",
            entityId: result.MaDocGia,
            MaDocGia: result.MaDocGia,
            TenDocGia: [result.HoLot, result.Ten].filter(Boolean).join(" "),
            actorType: req.user?.type,
            actorId: req.user?.username,
            Details: { to: "XoaMem" },
        });
        return res.json({ message: "Đã chuyển hồ sơ độc giả vào trạng thái xóa mềm." });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};

/**
 * Xử lý PUT `/api/docgia/:id/restore` — Quản trị viên khôi phục hồ sơ độc giả đã xóa mềm.
 * - Nghiệp vụ: Gỡ cờ `deleted`, đưa hồ sơ trở lại danh sách hoạt động và ghi nhật ký kiểm toán `READER_RESTORED`.
 */
exports.restore = async (req, res, next) => {
    try {
        const service = new DocGiaService(MongoDB.client);
        const result = await service.restore(req.params.id);
        if (!result) return next(new ApiError(404, "Không tìm thấy độc giả đã xóa mềm để khôi phục."));
        await new AuditLogService(MongoDB.client).record({
            action: "READER_RESTORED", entityType: "reader", entityId: result.MaDocGia,
            MaDocGia: result.MaDocGia, TenDocGia: [result.HoLot, result.Ten].filter(Boolean).join(" "),
            actorType: req.user?.type, actorId: req.user?.username, Details: { from: "XoaMem", to: "HoatDong" },
        });
        return res.json({ message: "Đã khôi phục hồ sơ độc giả.", data: result });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};
