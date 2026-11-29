/**
 * =========================================================================================
 * SERVICE: THÔNG BÁO NGƯỜI DÙNG (thongbao.service.js)
 * =========================================================================================
 * Collection MongoDB: "thongbao".
 * Cấu trúc bản ghi: MaNguoiNhan (mã độc giả DG-... hoặc mã nhân viên NV-...), LoaiNguoiNhan
 * ("docgia" | "nhanvien"), LoaiThongBao, TieuDe, NoiDung, MaThamChieu, DaDoc, ThoiGian.
 *
 * Được các service nghiệp vụ gọi để báo cho người dùng khi: phiếu được duyệt/từ chối, bàn giao,
 * trả sách, quá hạn nhận, vi phạm, vào/gỡ danh sách đen, đền bù được duyệt, hồ sơ nhân viên được duyệt...
 * Index (LoaiNguoiNhan, MaNguoiNhan, ThoiGian) được tạo trong server.js để truy vấn nhanh.
 * =========================================================================================
 */
const { ObjectId } = require("mongodb");

/** Các trường trả về cho client. */
const notificationFields = {
    _id: 1,
    LoaiNguoiNhan: 1,
    MaNguoiNhan: 1,
    LoaiThongBao: 1,
    TieuDe: 1,
    NoiDung: 1,
    MaThamChieu: 1,
    DaDoc: 1,
    ThoiGian: 1,
};

class ThongBaoService {
    constructor(client) {
        this.ThongBao = client.db().collection("thongbao");
    }

    /**
     * Tạo một thông báo mới (trạng thái chưa đọc).
     * Tham số: recipientCode (mã người nhận), recipientType ("docgia"/"nhanvien"), type, title,
     * message, reference (mã tham chiếu như MaSach). Độ dài các trường được cắt giới hạn an toàn.
     * Trả null nếu người nhận không hợp lệ.
     */
    async create({ recipientCode, recipientType, type, title, message, reference }) {
        const code = String(recipientCode || "").trim();
        if (!code || !["docgia", "nhanvien"].includes(recipientType)) return null;

        const notification = {
            MaNguoiNhan: code,
            LoaiNguoiNhan: recipientType,
            LoaiThongBao: String(type).slice(0, 40),
            TieuDe: String(title).trim().slice(0, 120),
            NoiDung: String(message).trim().slice(0, 1000),
            DaDoc: false,
            ThoiGian: new Date(),
        };
        if (reference) notification.MaThamChieu = String(reference).slice(0, 80);

        const result = await this.ThongBao.insertOne(notification);
        return { ...notification, _id: result.insertedId };
    }

    /**
     * Phiên bản "an toàn" của create: nuốt lỗi và chỉ ghi log.
     * Lý do: thông báo là tác vụ phụ — nếu lưu thông báo lỗi thì KHÔNG được làm hỏng
     * nghiệp vụ chính đã hoàn tất (ví dụ phiếu đã duyệt xong).
     */
    async createSafely(payload) {
        try {
            return await this.create(payload);
        } catch (error) {
            // Notification persistence must not turn an already completed business action into an API error.
            console.error("Không thể lưu thông báo người dùng.", error);
            return null;
        }
    }

    /**
     * Lấy thông báo của một người nhận, mới nhất trước.
     * requestedLimit được kẹp trong 1..50 (mặc định 10).
     * @returns {{ data: Array, unreadCount: Number }} danh sách và số thông báo chưa đọc (cho badge chuông).
     */
    async findForRecipient(recipientCode, recipientType, requestedLimit = 10) {
        const code = String(recipientCode || "").trim();
        if (!code || !["docgia", "nhanvien"].includes(recipientType)) return { data: [], unreadCount: 0 };
        const numericLimit = Number(requestedLimit);
        const limit = Number.isInteger(numericLimit) ? Math.min(Math.max(numericLimit, 1), 50) : 10;
        const filter = { MaNguoiNhan: code, LoaiNguoiNhan: recipientType };
        // Chạy song song: lấy danh sách + đếm chưa đọc.
        const [data, unreadCount] = await Promise.all([
            this.ThongBao.find(filter, { projection: notificationFields }).sort({ ThoiGian: -1, _id: -1 }).limit(limit).toArray(),
            this.ThongBao.countDocuments({ ...filter, DaDoc: false }),
        ]);
        return { data, unreadCount };
    }

    /**
     * Đánh dấu một thông báo đã đọc. Điều kiện truy vấn gồm cả người nhận,
     * nên người dùng không thể đánh dấu thông báo của người khác.
     * @returns true nếu tìm thấy thông báo.
     */
    async markRead(id, recipientCode, recipientType) {
        const code = String(recipientCode || "").trim();
        if (!ObjectId.isValid(id) || !code || !["docgia", "nhanvien"].includes(recipientType)) return false;
        const result = await this.ThongBao.updateOne(
            { _id: new ObjectId(id), MaNguoiNhan: code, LoaiNguoiNhan: recipientType },
            { $set: { DaDoc: true } }
        );
        return result.matchedCount > 0;
    }

    /**
     * Đánh dấu tất cả thông báo chưa đọc của người nhận là đã đọc.
     * @returns số bản ghi được cập nhật.
     */
    async markAllRead(recipientCode, recipientType) {
        const code = String(recipientCode || "").trim();
        if (!code || !["docgia", "nhanvien"].includes(recipientType)) return 0;
        const result = await this.ThongBao.updateMany(
            { MaNguoiNhan: code, LoaiNguoiNhan: recipientType, DaDoc: false },
            { $set: { DaDoc: true } }
        );
        return result.modifiedCount;
    }
}

module.exports = ThongBaoService;
