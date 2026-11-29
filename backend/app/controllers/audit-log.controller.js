/**
 * @file backend/app/controllers/audit-log.controller.js
 * @description Bộ điều khiển xử lý yêu cầu tra cứu Nhật ký kiểm toán hệ thống (Audit Log Controller Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Controller (`app/controllers/`), nhận request từ `audit-log.route.js` (sau khi đã qua `authenticate` và `authorizeAdmin`).
 * - Đảm nhiệm việc kiểm tra tính hợp lệ (Validation & Sanitization) của các tham số lọc trên URL (`req.query`)
 *   trước khi ủy quyền truy vấn cơ sở dữ liệu cho `AuditLogService` (`app/services/audit-log.service.js`).
 */

const AuditLogService = require("../services/audit-log.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

/**
 * Xử lý GET `/api/nhatkykiemtoan` — Truy vấn danh sách nhật ký kiểm toán có bộ lọc và phân trang.
 * - Đầu vào (`req.query`): Chỉ chấp nhận các tham số trong danh sách trắng:
 *   `HanhDong`, `LoaiDoiTuong`, `MaSach`, `MaDocGia`, `MSNV`, `from`, `to`, `limit`, `skip`.
 * - Kiểm tra bảo mật & dữ liệu:
 *   1. Từ chối mọi tham số lạ ngoài allowlist với mã HTTP 400 Bad Request.
 *   2. Đảm bảo mỗi giá trị lọc là một chuỗi đơn (scalar string) dài không quá 120 ký tự (chống mảng/object injection).
 *   3. Kiểm tra định dạng thời gian hợp lệ cho `from`, `to` và đảm bảo mốc bắt đầu `from` không lớn hơn mốc kết thúc `to`.
 * - Kết quả trả về: HTTP 200 OK kèm danh sách bản ghi nhật ký kiểm toán từ `AuditLogService.find()`.
 */
exports.findAll = async (req, res, next) => {
    try {
        // Danh sách trắng (Allowlist) các tham số query được phép sử dụng khi lọc nhật ký
        const allowed = ["HanhDong", "LoaiDoiTuong", "MaSach", "MaDocGia", "MSNV", "from", "to", "limit", "skip"];
        const unknown = Object.keys(req.query).filter((key) => !allowed.includes(key));
        if (unknown.length) return next(new ApiError(400, `Tham số lọc không được hỗ trợ: ${unknown.join(", ")}.`));

        // Đảm bảo tất cả tham số truyền vào đều là chuỗi văn bản ngắn gọn (<= 120 ký tự)
        for (const [key, value] of Object.entries(req.query)) {
            if (typeof value !== "string" || value.length > 120) {
                return next(new ApiError(400, `Tham số '${key}' phải là một giá trị đơn không quá 120 ký tự.`));
            }
        }

        // Kiểm tra tính hợp lệ của chuỗi ngày tháng lọc khoảng thời gian (from, to)
        for (const field of ["from", "to"]) {
            if (req.query[field] && Number.isNaN(Date.parse(req.query[field]))) {
                return next(new ApiError(400, `Thời gian '${field}' không hợp lệ.`));
            }
        }
        // Ràng buộc logic: thời điểm bắt đầu (from) không được sau thời điểm kết thúc (to)
        if (req.query.from && req.query.to && new Date(req.query.from) > new Date(req.query.to)) {
            return next(new ApiError(400, "Khoảng thời gian lọc không hợp lệ."));
        }
        const service = new AuditLogService(MongoDB.client);
        return res.json(await service.find(req.query));
    } catch (error) {
        return next(new ApiError(500, "Không thể tải nhật ký kiểm toán."));
    }
};
