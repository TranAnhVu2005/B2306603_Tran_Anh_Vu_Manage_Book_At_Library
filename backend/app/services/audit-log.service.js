/**
 * =========================================================================================
 * SERVICE: NHẬT KÝ KIỂM TOÁN (audit-log.service.js)
 * =========================================================================================
 * Collection MongoDB: "nhatkykiemtoan" (append-only — chỉ THÊM, không có API sửa/xóa).
 *
 * Mục đích: lưu vết mọi thao tác quan trọng (tạo/sửa/xóa mềm/khôi phục sách; đăng ký, duyệt,
 * từ chối, hủy, giao, trả, mất sách; đền bù PayOS/trực tiếp; duyệt hồ sơ nhân viên; khóa tài khoản...)
 * để Quản trị viên tra cứu "ai đã làm gì, lúc nào, trên đối tượng nào".
 *
 * Nguyên tắc thiết kế:
 *   - Lưu SNAPSHOT tên sách / tên độc giả / tên nhân viên tại thời điểm xảy ra, để nhật ký vẫn
 *     đọc được dù sau này bản ghi gốc bị đổi tên hoặc xóa mềm.
 *   - Tên hành động và tên trường chi tiết được dịch sang tiếng Việt (schema riêng).
 *   - Không bao giờ ghi mật khẩu, token hay secret.
 * =========================================================================================
 */

/** Danh sách trường được phép trả về khi đọc nhật ký (projection). */
const auditFields = {
    _id: 1, HanhDong: 1, LoaiDoiTuong: 1, MaDoiTuong: 1,
    MaSach: 1, TenSach: 1, MaDocGia: 1, TenDocGia: 1, MSNV: 1, TenNhanVien: 1,
    LoaiTacNhan: 1, MaTacNhan: 1, TenTacNhan: 1, ChiTiet: 1, ThoiGian: 1,
};

/**
 * Bảng ánh xạ mã hành động nội bộ (tiếng Anh, dùng trong code) -> mã hành động tiếng Việt
 * được lưu vào database và hiển thị ở trang Nhật ký kiểm toán.
 */
const actionNames = {
    BOOK_CREATED: "SACH_TAO", BOOK_UPDATED: "SACH_CAP_NHAT", BOOK_SOFT_DELETED: "SACH_XOA_MEM",
    BOOK_RESTORED: "SACH_KHOI_PHUC", BORROW_REQUESTED: "PHIEU_DANG_KY_MUON",
    BORROW_APPROVED: "PHIEU_DUYET_MUON", BORROW_HANDED_OVER: "PHIEU_BAN_GIAO_SACH",
    BORROW_PICKUP_EXPIRED: "PHIEU_QUA_HAN_NHAN", BORROW_REJECTED: "PHIEU_TU_CHOI_MUON",
    BORROW_EXTENDED: "PHIEU_GIA_HAN", BOOK_RETURNED: "PHIEU_TRA_SACH", BOOK_REPORTED_LOST: "PHIEU_BAO_MAT_SACH",
    BORROW_CANCELLED: "PHIEU_HUY_DANG_KY",
    BORROW_RECORD_DELETED: "PHIEU_XOA",
    PAYOS_COMPENSATION_CREATED: "PHIEU_TAO_MA_PAYOS",
    DIRECT_COMPENSATION_REQUESTED: "PHIEU_DEN_BU_TRUC_TIEP",
    PAYOS_COMPENSATION_SUBMITTED: "PHIEU_XAC_NHAN_CK_PAYOS",
    PAYOS_COMPENSATION_APPROVED: "PHIEU_DUYET_DEN_BU",
    PAYOS_COMPENSATION_REJECTED: "PHIEU_TU_CHOI_DEN_BU",
    NHANVIEN_DANG_KY: "NHANVIEN_DANG_KY",
    NHANVIEN_DUYET_DANG_KY: "NHANVIEN_DUYET_DANG_KY",
    NHANVIEN_TU_CHOI_DANG_KY: "NHANVIEN_TU_CHOI_DANG_KY",
    STAFF_ACCOUNT_LOCKED: "NHANVIEN_KHOA_TAI_KHOAN",
    STAFF_ACCOUNT_UNLOCKED: "NHANVIEN_MO_KHOA_TAI_KHOAN",
    READER_BLACKLIST_REINSTATED: "DOCGIA_GO_DANH_SACH_DEN",
    READER_SOFT_DELETED: "DOCGIA_XOA_MEM",
    READER_RESTORED: "DOCGIA_KHOI_PHUC",
    STAFF_SOFT_DELETED: "NHANVIEN_XOA_MEM",
    STAFF_RESTORED: "NHANVIEN_KHOI_PHUC",
};
/** Bảng dịch tên khóa trong phần chi tiết (Details -> ChiTiet) sang tiếng Việt. */
const detailNames = { from: "Tu", to: "Den", changes: "ThayDoi", createdFields: "TruongDuocTao", reason: "LyDo", overdue: "QuaHan", compensation: "GiaTriBoiThuong", HanTraCu: "HanTraCu", HanTraMoi: "HanTraMoi", SoNgayGiaHan: "SoNgayGiaHan", MaDonThanhToan: "MaDonPayOS", PhuongThucDenBu: "PhuongThucDenBu", TrangThaiDuyet: "TrangThaiDuyet", TrangThaiCongThanhToan: "TrangThaiCongThanhToan", GhiChuDocGia: "GhiChuDocGia" };

/**
 * Dịch đệ quy tên khóa của object chi tiết (hỗ trợ object lồng nhau và mảng).
 * Giá trị nguyên thủy và Date được giữ nguyên.
 */
const translateDetails = (value) => {
    if (Array.isArray(value)) return value.map(translateDetails);
    if (!value || typeof value !== "object" || value instanceof Date) return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [detailNames[key] || key, translateDetails(item)]));
};

class AuditLogService {
    constructor(client) {
        this.db = client.db();
        this.Logs = this.db.collection("nhatkykiemtoan");
    }

    /**
     * Ghi một sự kiện vào nhật ký.
     * @param {Object} event
     *   - action      : mã hành động nội bộ (ví dụ "BORROW_APPROVED").
     *   - entityType  : loại đối tượng ("book" | "borrow" | "reader" | "staff" | "yeucaunhanvien").
     *   - entityId    : mã đối tượng bị tác động.
     *   - actorType   : "staff" | "reader" | "system"; actorId: mã người thực hiện (lấy từ JWT).
     *   - actorName   : tên người thực hiện (nếu thiếu sẽ tự tra cứu).
     *   - MaSach, TenSach, MaDocGia, TenDocGia, MSNV, TenNhanVien: snapshot tùy chọn.
     *   - Details     : dữ liệu chi tiết (trạng thái trước/sau, lý do, số tiền...).
     */
    async record(event) {
        const actorType = event.actorType || "system";
        const actorId = String(event.actorId || "system");
        let actorName = String(event.actorName || "");

        // Nếu không truyền tên tác nhân, tự tra cứu tên hiện tại để lưu snapshot.
        if (!actorName && actorType === "staff") {
            const actor = await this.db.collection("nhanvien").findOne({ MSNV: actorId }, { projection: { HoTenNV: 1 } });
            actorName = actor?.HoTenNV || actorId;
        } else if (!actorName && actorType === "reader") {
            const actor = await this.db.collection("docgia").findOne({ MaDocGia: actorId }, { projection: { HoLot: 1, Ten: 1 } });
            actorName = [actor?.HoLot, actor?.Ten].filter(Boolean).join(" ") || actorId;
        }

        // Dựng bản ghi theo schema tiếng Việt của collection nhatkykiemtoan.
        const entry = {
            HanhDong: actionNames[event.action] || String(event.action),
            LoaiDoiTuong: ({ book: "sach", borrow: "phieumuon", yeucaunhanvien: "yeucaunhanvien", staff: "nhanvien", reader: "docgia" })[event.entityType] || "phieumuon",
            MaDoiTuong: String(event.entityId || ""),
            LoaiTacNhan: actorType === "staff" ? "nhanvien" : actorType === "reader" ? "docgia" : "hethong",
            MaTacNhan: actorId,
            TenTacNhan: actorName || actorId,
            ThoiGian: new Date(),
        };

        // Chỉ chép các trường snapshot có giá trị; "Details" được đổi tên thành "ChiTiet" và dịch khóa.
        for (const key of ["MaSach", "TenSach", "MaDocGia", "TenDocGia", "MSNV", "TenNhanVien", "Details"]) {
            if (event[key] !== undefined && event[key] !== null) entry[key === "Details" ? "ChiTiet" : key] = key === "Details" ? translateDetails(event[key]) : event[key];
        }
        // Với thao tác của nhân viên, luôn có MSNV/TenNhanVien để lọc nhật ký theo nhân viên.
        if (actorType === "staff") {
            entry.MSNV = entry.MSNV || actorId;
            entry.TenNhanVien = entry.TenNhanVien || actorName || actorId;
        }

        await this.Logs.insertOne(entry);
        return entry;
    }

    /**
     * Tra cứu nhật ký (chỉ ADMIN gọi qua audit-log.controller).
     * Bộ lọc hỗ trợ: HanhDong, LoaiDoiTuong, MaSach, MaDocGia, MSNV, from, to (khoảng thời gian),
     * và phân trang limit (1..300, mặc định 100) / skip.
     * @returns {{ items, total, limit, skip }}
     */
    async find(filters = {}) {
        const query = {};
        // Chỉ nhận các trường trong allowlist, ép về chuỗi (chống NoSQL injection).
        for (const field of ["HanhDong", "LoaiDoiTuong", "MaSach", "MaDocGia", "MSNV"]) {
            if (filters[field]) query[field] = String(filters[field]).trim();
        }
        if (filters.from || filters.to) {
            query.ThoiGian = {};
            if (filters.from) query.ThoiGian.$gte = new Date(filters.from);
            if (filters.to) {
                const upperBound = new Date(filters.to);
                // Nếu "to" chỉ là ngày (YYYY-MM-DD) thì lấy hết ngày đó: cận trên là 00:00 ngày kế tiếp.
                if (/^\d{4}-\d{2}-\d{2}$/.test(String(filters.to))) upperBound.setDate(upperBound.getDate() + 1);
                query.ThoiGian.$lt = upperBound;
            }
        }
        // Kẹp giá trị phân trang trong khoảng an toàn để tránh truy vấn quá nặng.
        const limit = Math.min(Math.max(Number.parseInt(filters.limit, 10) || 100, 1), 300);
        const skip = Math.min(Math.max(Number.parseInt(filters.skip, 10) || 0, 0), 100000);
        const cursor = this.Logs.find(query, { projection: auditFields })
            .sort({ ThoiGian: -1, _id: -1 }).skip(skip).limit(limit);
        // Chạy song song: lấy trang dữ liệu và đếm tổng số bản ghi khớp bộ lọc.
        const [items, total] = await Promise.all([cursor.toArray(), this.Logs.countDocuments(query)]);
        return { items, total, limit, skip };
    }
}

module.exports = AuditLogService;
