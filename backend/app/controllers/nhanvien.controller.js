/**
 * @file backend/app/controllers/nhanvien.controller.js
 * @description Bộ điều khiển xử lý các nghiệp vụ Quản lý Nhân viên, Cập nhật hồ sơ, Khóa/Mở khóa và Xóa mềm (Staff Controller Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Controller (`app/controllers/`), được gọi bởi `nhanvien.route.js`.
 * - Tương tác với `NhanVienService`, `CloudinaryService`, `ThongBaoService` và `AuditLogService`.
 * - Đảm bảo các nguyên tắc bảo mật và phân quyền:
 *   1. Khi nhân viên (`STAFF` hoặc `ADMIN`) cập nhật hồ sơ (`PUT /api/nhanvien/:id`), bắt buộc chỉ được sửa
 *      đúng hồ sơ của chính mình (`isOwnStaffProfile`).
 *   2. Các thao tác quản trị nhân sự (tạo mới, xóa mềm, khôi phục, khóa/mở khóa tài khoản thủ thư)
 *      đều ghi lại dấu vết đầy đủ vào Nhật ký kiểm toán (`nhatkykiemtoan`) và gửi thông báo cho nhân viên liên quan.
 */

const NhanVienService = require("../services/nhanvien.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");
const ThongBaoService = require("../services/thongbao.service");
const AuditLogService = require("../services/audit-log.service");
const CloudinaryService = require("../services/cloudinary.service");

/**
 * Hàm phụ trợ xóa ảnh đại diện trên Cloudinary nếu quá trình lưu DB gặp lỗi hoặc sau khi nhân viên thay ảnh mới.
 * @param {string} publicId - Định danh `public_id` của ảnh trên Cloudinary.
 */
async function deleteAvatarIfUnreferenced(publicId) {
    if (!publicId) return;
    try {
        await CloudinaryService.deleteImage(publicId);
    } catch { /* Cleanup is best-effort; never hide the original request result. */ }
}

/**
 * Xử lý POST `/api/nhanvien` — Quản trị viên tạo mới một tài khoản nhân viên (`STAFF` hoặc `ADMIN`).
 * - Đầu vào: `req.body` (`HoTenNV`, `ChucVu`, `MatKhau`, `SoDienThoai`, `DiaChi`) và `req.file` (ảnh đại diện tùy chọn).
 * - Luồng xử lý:
 *   1. Nếu có đính kèm tệp ảnh, tải lên Cloudinary (`library/avatars`).
 *   2. Gọi `NhanVienService.create(req.body)` để sinh mã `MSNV`, băm mật khẩu Bcrypt và lưu vào MongoDB.
 *   3. Khởi tạo thông báo chào mừng gửi tới tài khoản nhân viên mới.
 * - Kết quả trả về: HTTP 201 Created kèm hồ sơ nhân viên vừa tạo (không trả trường `MatKhau`).
 */
// Tạo tài khoản nhân viên - Completed
exports.create = async (req, res, next) => {
    let uploadedAvatar;
    try {
        const service = new NhanVienService(MongoDB.client);
        if (req.file) {
            uploadedAvatar = await CloudinaryService.uploadImage(req.file, "library/avatars");
            req.body.AnhDaiDien = uploadedAvatar.secureUrl;
            req.body.AnhDaiDienPublicId = uploadedAvatar.publicId;
        }
        const result = await service.create(req.body);
        await new ThongBaoService(MongoDB.client).createSafely({
            recipientCode: result.MSNV,
            recipientType: "nhanvien",
            type: "TAO_TAI_KHOAN_NHAN_VIEN",
            title: "Tài khoản nhân viên đã được tạo",
            message: `Quản trị viên đã tạo tài khoản ${result.MSNV} cho bạn. Bạn có thể đăng nhập vào cổng quản lý bằng thông tin được cấp.`,
            reference: result.MSNV,
        });
        return res.status(201).json({
            message: "Tạo tài khoản nhân viên thành công.",
            data: result,
        });
    } catch (error) {
        if (uploadedAvatar) await deleteAvatarIfUnreferenced(uploadedAvatar.publicId);
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * Xử lý GET `/api/nhanvien` — Quản trị viên lấy danh sách nhân viên trong hệ thống.
 * - Đầu vào (`req.query`): Bộ lọc tìm kiếm và cờ `includeDeleted=true` (chỉ cho phép `ADMIN` xem tài khoản đã xóa mềm).
 * - Kết quả trả về: HTTP 200 OK kèm mảng hồ sơ nhân viên.
 */
//Hàm tìm tất cả nhân viên - Completed
exports.findAll = async (req, res, next) => {
    try {
        const service = new NhanVienService(MongoDB.client);
        if (req.query.includeDeleted === "true" && req.user?.role !== "ADMIN") {
            return next(new ApiError(403, "Chỉ quản trị viên mới được xem tài khoản đã xóa mềm."));
        }
        const results = await service.find({ ...req.query, includeDeleted: req.user?.role === "ADMIN" && req.query.includeDeleted === "true" });
        return res.json(results);
    } catch (error) {
        return next(new ApiError(500, "Lỗi xảy ra khi lấy danh sách nhân viên."));
    }
};

/**
 * Xử lý GET `/api/nhanvien/:id` — Lấy thông tin chi tiết một nhân viên theo `_id` hoặc `MSNV`.
 * - Kết quả trả về: HTTP 200 OK kèm đối tượng hồ sơ nhân viên, hoặc HTTP 404 nếu không tìm thấy.
 */
//Lấy thông tin một nhân viên - Completed
exports.findOne = async (req, res, next) => {
    try {
        const service = new NhanVienService(MongoDB.client);
        const result = await service.findById(req.params.id);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy thông tin nhân viên."));
        }
        return res.json(result);
    } catch (error) {
        return next(new ApiError(500, `Lỗi khi lấy thông tin nhân viên với id=${req.params.id}`));
    }
};

/**
 * Xử lý PUT `/api/nhanvien/:id` — Nhân viên/Quản trị viên tự cập nhật hồ sơ cá nhân của chính mình.
 * - Đầu vào: `req.params.id`, `req.body` (chỉ nhận `HoTenNV`, `SoDienThoai`, `DiaChi` nhờ middleware `allowFields`) và `req.file` (ảnh đại diện mới).
 * - Bảo mật quyền sở hữu:
 *   + Kiểm tra `req.user.type === "staff"` và `req.params.id` phải trùng với `req.user.id` hoặc `req.user.username` (`MSNV`).
 *   + Nếu cố tình sửa hồ sơ của đồng nghiệp khác, trả về ngay HTTP 403 Forbidden.
 * - Kết quả trả về: HTTP 200 OK kèm `{ message, data }` để cổng `frontend_manage` đồng bộ lại thông tin phiên.
 */
// Cập nhật hồ sơ nhân viên - Completed
exports.update = async (req, res, next) => {
    let uploadedAvatar;
    try {
        // Kiểm tra quyền sở hữu: nhân viên chỉ được cập nhật đúng hồ sơ của chính mình
        const isOwnStaffProfile = req.user?.type === "staff" &&
            (req.user.id === req.params.id || req.user.username === req.params.id);
        if (!isOwnStaffProfile) {
            return next(new ApiError(403, "Bạn chỉ có thể cập nhật hồ sơ nhân viên của chính mình."));
        }

        const service = new NhanVienService(MongoDB.client);
        const previousAvatar = req.file ? await service.findImageMetadata(req.params.id) : null;
        if (req.file) {
            uploadedAvatar = await CloudinaryService.uploadImage(req.file, "library/avatars");
            req.body.AnhDaiDien = uploadedAvatar.secureUrl;
            req.body.AnhDaiDienPublicId = uploadedAvatar.publicId;
        }
        const result = await service.update(req.params.id, req.body);
        if (!result) {
            if (uploadedAvatar) await deleteAvatarIfUnreferenced(uploadedAvatar.publicId);
            return next(new ApiError(404, "Không tìm thấy nhân viên để cập nhật."));
        }
        if (previousAvatar?.AnhDaiDienPublicId) {
            await deleteAvatarIfUnreferenced(previousAvatar.AnhDaiDienPublicId);
        }
        return res.json({
            message: "Cập nhật thông tin nhân viên thành công.",
            data: result,
        });
    } catch (error) {
        if (uploadedAvatar) await deleteAvatarIfUnreferenced(uploadedAvatar.publicId);
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};

/**
 * Xử lý DELETE `/api/nhanvien/:id` — Quản trị viên xóa mềm (`soft delete`) tài khoản nhân viên.
 * - Nghiệp vụ: Đánh dấu `deleted: true`, tăng `PhienBanToken` để thu hồi ngay phiên JWT của nhân viên đó,
 *   và ghi nhật ký kiểm toán `STAFF_SOFT_DELETED`.
 */
// Xóa hồ sơ nhân viên - Completed
exports.delete = async (req, res, next) => {
    try {
        const service = new NhanVienService(MongoDB.client);
        const result = await service.delete(req.params.id, req.user?.username);
        if (!result) {
            return next(new ApiError(404, "Không tìm thấy nhân viên để xóa."));
        }
        await new AuditLogService(MongoDB.client).record({
            action: "STAFF_SOFT_DELETED", entityType: "staff", entityId: result.MSNV,
            MSNV: result.MSNV, TenNhanVien: result.HoTenNV,
            actorType: req.user?.type, actorId: req.user?.username,
            Details: { to: "XoaMem" },
        });
        return res.json({ message: "Đã chuyển tài khoản nhân viên vào trạng thái xóa mềm." });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};

/**
 * Xử lý PUT `/api/nhanvien/:id/restore` — Quản trị viên khôi phục tài khoản nhân viên đã bị xóa mềm.
 * - Nghiệp vụ: Gỡ trạng thái xóa mềm và ghi nhận sự kiện `STAFF_RESTORED` vào nhật ký kiểm toán.
 */
exports.restore = async (req, res, next) => {
    try {
        const service = new NhanVienService(MongoDB.client);
        const result = await service.restore(req.params.id);
        if (!result) return next(new ApiError(404, "Không tìm thấy nhân viên đã xóa mềm để khôi phục."));
        await new AuditLogService(MongoDB.client).record({
            action: "STAFF_RESTORED", entityType: "staff", entityId: result.MSNV,
            MSNV: result.MSNV, TenNhanVien: result.HoTenNV,
            actorType: req.user?.type, actorId: req.user?.username, Details: { from: "XoaMem", to: "HoatDong" },
        });
        return res.json({ message: "Đã khôi phục tài khoản nhân viên.", data: result });
    } catch (error) {
        return next(new ApiError(400, error.message));
    }
};

/**
 * Hàm dùng chung để Quản trị viên khóa (`Khoa`) hoặc mở khóa (`HoatDong`) tài khoản thủ thư.
 * - Đầu vào: `req.params.id`, `req.body.LyDo` (bắt buộc từ 1 đến 500 ký tự), và trạng thái đích `status`.
 * - Luồng xử lý:
 *   1. Kiểm tra độ dài lý do (`LyDo`).
 *   2. Gọi `NhanVienService.setAccountStatus` (nếu khóa tài khoản thì Service sẽ tăng `PhienBanToken` để ngắt phiên đăng nhập hiện tại của thủ thư).
 *   3. Ghi nhật ký kiểm toán (`STAFF_ACCOUNT_LOCKED` / `STAFF_ACCOUNT_UNLOCKED`) và gửi thông báo kèm lý do cho nhân viên.
 */
async function updateStaffAccountStatus(req, res, next, status) {
    try {
        const reason = typeof req.body?.LyDo === "string" ? req.body.LyDo.trim() : "";
        if (!reason || reason.length > 500) {
            return next(new ApiError(400, "Vui lòng nhập lý do từ 1 đến 500 ký tự."));
        }

        const service = new NhanVienService(MongoDB.client);
        const result = await service.setAccountStatus(req.params.id, status, {
            id: req.user?.id,
            username: req.user?.username,
        });
        const locked = status === "Khoa";
        const action = locked ? "STAFF_ACCOUNT_LOCKED" : "STAFF_ACCOUNT_UNLOCKED";
        const verb = locked ? "khóa" : "mở khóa";

        await new AuditLogService(MongoDB.client).record({
            action,
            entityType: "staff",
            entityId: result.MSNV,
            actorType: "staff",
            actorId: req.user.username,
            actorName: req.user.HoTenNV,
            MSNV: result.MSNV,
            TenNhanVien: result.HoTenNV,
            Details: { reason, from: locked ? "HoatDong" : "Khoa", to: status },
        });
        await new ThongBaoService(MongoDB.client).createSafely({
            recipientCode: result.MSNV,
            recipientType: "nhanvien",
            type: locked ? "TAI_KHOAN_NHAN_VIEN_BI_KHOA" : "TAI_KHOAN_NHAN_VIEN_DUOC_MO_KHOA",
            title: locked ? "Tài khoản nhân viên đã bị khóa" : "Tài khoản nhân viên đã được mở khóa",
            message: locked
                ? `Quản trị viên đã khóa tài khoản của bạn. Lý do: ${reason}`
                : `Quản trị viên đã mở khóa tài khoản của bạn. Lý do: ${reason}`,
            reference: result.MSNV,
        });

        return res.json({
            message: locked ? "Đã khóa tài khoản thủ thư." : "Đã mở khóa tài khoản thủ thư.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
}

// PUT /api/nhanvien/:id/lock — Khóa tài khoản thủ thư
exports.lockAccount = (req, res, next) => updateStaffAccountStatus(req, res, next, "Khoa");

// PUT /api/nhanvien/:id/unlock — Mở khóa tài khoản thủ thư
exports.unlockAccount = (req, res, next) => updateStaffAccountStatus(req, res, next, "HoatDong");
