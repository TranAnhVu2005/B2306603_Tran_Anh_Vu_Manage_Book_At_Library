/**
 * @file backend/server.js
 * @description Điểm khởi chạy máy chủ vật lý (Server Bootstrap & Database Initialization).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Là Entry Point chính khi chạy lệnh `node server.js` hoặc `npm start`.
 * - Kết nối tầng cấu hình (`app/config/index.js`), tầng tiện ích kết nối CSDL (`app/utils/mongodb.util.js`),
 *   ứng dụng Express (`app.js`) và một số Service khởi tạo nền (`TheLoaiService`, `TheoDoiMuonSachService`).
 * - Đảm nhiệm việc thiết lập các chỉ mục (MongoDB Indexes) quan trọng để đảm bảo tính toàn vẹn dữ liệu
 *   (unique index), tự động dọn token hết hạn (TTL index) và tối ưu tốc độ truy vấn.
 * - Khởi chạy tiến trình ngầm (cron timer mỗi 60 giây) để tự động hủy các phiếu mượn đã duyệt nhưng
 *   độc giả không đến nhận sách đúng hạn và hoàn trả tồn kho `SoQuyen`.
 * - Xử lý tín hiệu dừng hệ thống (`SIGINT`, `SIGTERM`) để đóng kết nối HTTP và MongoDB an toàn (Graceful Shutdown).
 */

const app = require("./app");
const config = require("./app/config");
const MongoDB = require("./app/utils/mongodb.util");
const TheLoaiService = require("./app/services/theloai.service");
const TheoDoiMuonSachService = require("./app/services/theodoimuonsach.service");

/**
 * Hàm bất đồng bộ khởi tạo toàn bộ tài nguyên CSDL và lắng nghe kết nối HTTP.
 * Nếu kết nối MongoDB Atlas thất bại, tiến trình sẽ ghi lỗi và dừng ngay (`process.exit(1)`).
 */
async function startServer() {
    try {
        console.log("Đang khởi tạo kết nối cơ sở dữ liệu MongoDB...");
        // Kết nối tới cụm MongoDB Atlas duy nhất thông qua lớp tiện ích Singleton MongoDB
        await MongoDB.connect(config.db.uri, config.db.name);
        console.log(`-> Kết nối MongoDB thành công (database: ${config.db.name}).`);

        const db = MongoDB.client.db();
        /**
         * Thiết lập các chỉ mục (Indexes) bảo mật và ràng buộc duy nhất (Unique Constraints):
         * 1. `phienbithuhoi.ThoiGianHetHan`: TTL Index (`expireAfterSeconds: 0`) giúp MongoDB tự động xóa
         *    các bản ghi token đã bị thu hồi ngay khi thời점 hết hạn gốc của JWT đi qua.
         * 2. `docgia.MaTaiKhoanGoogle`: Unique + Sparse Index đảm bảo mỗi tài khoản Google chỉ liên kết với
         *    tối đa 1 hồ sơ độc giả, đồng thời bỏ qua các độc giả đăng ký bằng số điện thoại chưa có mã Google.
         * 3. `nhanvien.MaYeuCauDangKy`: Unique + Sparse Index chống tạo trùng tài khoản nhân viên từ cùng 1 đơn đăng ký.
         * 4. `yeucaunhanvien(SoDienThoai, TrangThai)`: Ngăn một số điện thoại gửi nhiều yêu cầu đăng ký nhân viên cùng trạng thái.
         */
        await Promise.all([
            db.collection("phienbithuhoi").createIndex({ ThoiGianHetHan: 1 }, { expireAfterSeconds: 0 }),
            db.collection("docgia").createIndex({ MaTaiKhoanGoogle: 1 }, { unique: true, sparse: true, name: "uq_docgia_google_id" }),
            db.collection("nhanvien").createIndex({ MaYeuCauDangKy: 1 }, { unique: true, sparse: true, name: "uq_nhanvien_yeucau_dangky" }),
            db.collection("yeucaunhanvien").createIndex({ SoDienThoai: 1, TrangThai: 1 }, { unique: true, name: "uq_yeucaunv_phone_status" }),
        ]);

        // Đảm bảo danh mục Thể loại sách mặc định luôn tồn tại khi khởi động và đánh unique index cho MaTheLoai
        const genres = new TheLoaiService(MongoDB.client);
        await genres.ensureDefaults();
        await db.collection("theloai").createIndex({ MaTheLoai: 1 }, { unique: true });

        // Tạo các compound index cho collection Nhật ký kiểm toán (`nhatkykiemtoan`) để tăng tốc độ lọc và sắp xếp theo thời gian giảm dần
        const auditLogs = db.collection("nhatkykiemtoan");
        await Promise.all([
            auditLogs.createIndex({ ThoiGian: -1, _id: -1 }),
            auditLogs.createIndex({ MaSach: 1, ThoiGian: -1 }),
            auditLogs.createIndex({ MaDocGia: 1, ThoiGian: -1 }),
            auditLogs.createIndex({ MSNV: 1, ThoiGian: -1 }),
        ]);

        // Tạo index cho collection Thông báo (`thongbao`) phục vụ truy vấn danh sách thông báo và đếm số thông báo chưa đọc của từng người dùng
        const notifications = db.collection("thongbao");
        await Promise.all([
            notifications.createIndex({ LoaiNguoiNhan: 1, MaNguoiNhan: 1, ThoiGian: -1 }),
            notifications.createIndex({ LoaiNguoiNhan: 1, MaNguoiNhan: 1, DaDoc: 1 }),
        ]);

        // Tạo index cho collection Giao dịch bồi thường PayOS (`giaodichboithuong`) đảm bảo mã đơn `MaDonThanhToan` là duy nhất
        const payosTransactions = db.collection("giaodichboithuong");
        await Promise.all([
            payosTransactions.createIndex({ MaDonThanhToan: 1 }, { unique: true }),
            payosTransactions.createIndex({ MaPhieuMuon: 1, ThoiGianTao: -1 }),
            payosTransactions.createIndex({ MaDocGia: 1, ThoiGianTao: -1 }),
            payosTransactions.createIndex({ TrangThaiDuyet: 1, ThoiGianTao: -1 }),
        ]);

        /**
         * Cơ chế tự động thu hồi sách giữ chỗ quá hạn nhận:
         * - Chạy ngay 1 lần khi máy chủ vừa khởi động để xử lý các phiếu quá hạn trong lúc server tắt.
         * - Đặt bộ đếm định kỳ `setInterval` mỗi 60 giây (60 * 1000 ms) để quét và hủy các phiếu
         *   đã duyệt (`DaDuyet`) nhưng quá ngày hẹn lấy sách, hoàn trả lại `SoQuyen` vào kho sách.
         */
        const borrowService = new TheoDoiMuonSachService(MongoDB.client);
        await borrowService.expirePickupReservations();
        const pickupExpiryTimer = setInterval(() => {
            borrowService.expirePickupReservations().catch((error) => console.error("Lỗi xử lý phiếu quá hạn nhận:", error));
        }, 60 * 1000);

        // Khởi chạy HTTP Server lắng nghe trên cổng đã cấu hình (mặc định: 3000)
        const PORT = config.app.port;
        const server = app.listen(PORT, "0.0.0.0", () => {
            console.log(`====================================================`);
            console.log(`Máy chủ Backend đang lắng nghe tại: http://localhost:${PORT}`);
            console.log(`Hệ thống Quản Lý Mượn Sách Thư Viện (CT449 - ĐH Cần Thơ)`);
            console.log(`====================================================`);
        });

        /**
         * Xử lý dừng máy chủ an toàn (Graceful Shutdown) khi nhận tín hiệu từ hệ điều hành (Ctrl+C hoặc Docker/Render stop).
         * - Hủy bộ đếm `pickupExpiryTimer`.
         * - Ngừng nhận request HTTP mới, đợi các request đang xử lý hoàn tất rồi đóng kết nối MongoDB.
         */
        const handleShutdown = async (signal) => {
            console.log(`\nNhận tín hiệu ${signal}. Đang đóng các kết nối an toàn...`);
            clearInterval(pickupExpiryTimer);
            server.close(async () => {
                if (MongoDB.client) {
                    await MongoDB.client.close();
                    console.log("-> Đã đóng kết nối MongoDB.");
                }
                process.exit(0);
            });
        };

        process.on("SIGINT", () => handleShutdown("SIGINT"));
        process.on("SIGTERM", () => handleShutdown("SIGTERM"));
    } catch (error) {
        console.error("Không thể kết nối đến cơ sở dữ liệu MongoDB!", error);
        process.exit(1);
    }
}

startServer();
