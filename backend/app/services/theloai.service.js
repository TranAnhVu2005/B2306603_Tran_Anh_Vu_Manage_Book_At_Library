/**
 * =========================================================================================
 * SERVICE: THỂ LOẠI SÁCH (theloai.service.js)
 * =========================================================================================
 * Collection MongoDB: "theloai" — danh mục cố định gồm 17 thể loại.
 * Mỗi cuốn sách tham chiếu thể loại qua trường sach.MaTheLoai -> theloai.MaTheLoai.
 * Danh mục được tự động khởi tạo khi server khởi động (ensureDefaults trong server.js).
 * =========================================================================================
 */

/** Danh mục thể loại mặc định: [MaTheLoai, TenTheLoai]. */
const THE_LOAI_MAC_DINH = [
    ["TL-0001", "Giáo trình và tài liệu học tập"],
    ["TL-0002", "Công nghệ thông tin"],
    ["TL-0003", "Khoa học tự nhiên và Toán học"],
    ["TL-0004", "Kỹ thuật và Công nghệ"],
    ["TL-0005", "Kinh tế và Quản trị"],
    ["TL-0006", "Luật và Chính trị"],
    ["TL-0007", "Ngoại ngữ"],
    ["TL-0008", "Giáo dục và Tâm lý"],
    ["TL-0009", "Nông nghiệp và Môi trường"],
    ["TL-0010", "Y học và Sức khỏe"],
    ["TL-0011", "Văn học Việt Nam"],
    ["TL-0012", "Văn học thiếu nhi"],
    ["TL-0013", "Lịch sử và Văn hóa"],
    ["TL-0014", "Triết học và Tôn giáo"],
    ["TL-0015", "Kỹ năng và Phát triển bản thân"],
    ["TL-0016", "Từ điển và Tài liệu tra cứu"],
    ["TL-0017", "Khác"],
];

/** Các trường trả về cho client. */
const publicFields = { _id: 1, MaTheLoai: 1, TenTheLoai: 1, MoTa: 1 };

class TheLoaiService {
    constructor(client) {
        this.TheLoai = client.db().collection("theloai");
    }

    /**
     * Đảm bảo 17 thể loại mặc định luôn tồn tại.
     * Dùng upsert + $setOnInsert: nếu thể loại chưa có thì thêm mới, nếu đã có thì KHÔNG ghi đè
     * (giữ nguyên tên/mô tả đã chỉnh sửa). Chạy nhiều lần vẫn an toàn (idempotent).
     */
    async ensureDefaults() {
        await Promise.all(THE_LOAI_MAC_DINH.map(([MaTheLoai, TenTheLoai]) =>
            this.TheLoai.updateOne(
                { MaTheLoai },
                { $setOnInsert: { MaTheLoai, TenTheLoai, MoTa: "", CreatedAt: new Date() } },
                { upsert: true }
            )
        ));
    }

    /** Lấy toàn bộ thể loại, sắp xếp theo mã tăng dần. */
    async findAll() {
        return this.TheLoai.find({}, { projection: publicFields }).sort({ MaTheLoai: 1 }).toArray();
    }
}

// Gắn danh mục mặc định làm thuộc tính tĩnh để script seed / test có thể dùng lại.
TheLoaiService.THE_LOAI_MAC_DINH = THE_LOAI_MAC_DINH;
module.exports = TheLoaiService;
