/**
 * @file backend/app/utils/mongodb.util.js
 * @description Quản lý kết nối Cơ sở dữ liệu MongoDB theo mẫu thiết kế Singleton (Database Connection Utility).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Utility (`app/utils/`), được khởi tạo một lần duy nhất tại `backend/server.js` khi bật máy chủ.
 * - Các Controller và Middleware truy cập đối tượng `MongoDB.client` để truyền vào các lớp Service
 *   (`new SachService(MongoDB.client)`, `new DocGiaService(MongoDB.client)`...), giúp tái sử dụng
 *   Connection Pool của MongoDB Native Driver mà không phải mở kết nối mới trên từng HTTP request.
 */

const { MongoClient } = require("mongodb");

class MongoDB {
    /**
     * Thiết lập hoặc trả về kết nối MongoClient hiện có (Singleton Pattern).
     * @param {string} uri - Chuỗi kết nối MongoDB Atlas (`mongodb+srv://...`).
     * @param {string} [dbName] - Tên cơ sở dữ liệu mặc định (`quanlymuonsach`).
     * @returns {Promise<MongoClient>} Thực thể MongoClient đã kết nối thành công.
     */
    static connect = async (uri, dbName) => {
        // Nếu đã có kết nối trước đó thì tái sử dụng ngay để tiết kiệm tài nguyên
        if (this.client) return this.client;
        if (!uri) throw new Error("MONGODB_URI chưa được cấu hình.");
        // Mở kết nối mới tới cụm MongoDB Atlas với tên database được chỉ định
        this.client = await MongoClient.connect(uri, dbName ? { dbName } : {});
        return this.client;
    }
}

module.exports = MongoDB;
