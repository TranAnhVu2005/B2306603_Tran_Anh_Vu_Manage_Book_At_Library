/**
 * @file backend/app/config/index.js
 * @description Trung tâm quản lý cấu hình và kiểm tra biến môi trường của hệ thống (Configuration Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Nạp biến môi trường từ file `.env` (thông qua `dotenv`) và cung cấp một đối tượng `config` thống nhất
 *   cho toàn bộ các tầng Server, Middleware, Utility và Service.
 * - Cưỡng chế quy tắc bảo mật cơ sở dữ liệu ngay từ lúc khởi động: Bắt buộc phải sử dụng đúng cụm
 *   MongoDB Atlas (`mongodb+srv://quanlymuonsach.csiixui.mongodb.net`) và đúng tên database `quanlymuonsach`.
 *   Không cho phép kết nối nhầm vào MongoDB cục bộ hoặc cluster lạ.
 * - Quản lý tập trung các thông số bảo mật: Bcrypt salt rounds, JWT secret/expiration, Google Client ID,
 *   Gemini API (cho Chatbot thư viện) và bộ khóa PayOS (cho cổng thanh toán đền bù mất sách).
 */

require("dotenv").config();

// Hostname MongoDB Atlas và tên cơ sở dữ liệu chuẩn được quy định cho toàn dự án
const atlasHost = "quanlymuonsach.csiixui.mongodb.net";
const databaseName = "quanlymuonsach";
const configuredMongoUri = process.env.MONGODB_URI?.trim();

// Kiểm tra bắt buộc phải có biến môi trường MONGODB_URI
if (!configuredMongoUri) {
    throw new Error("Cần cấu hình MONGODB_URI của MongoDB Atlas trong mọi môi trường.");
}

// Phân tích cú pháp URI để kiểm tra tính hợp lệ của chuỗi kết nối
let parsedMongoUri;
try {
    parsedMongoUri = new URL(configuredMongoUri);
} catch {
    throw new Error("MONGODB_URI không hợp lệ.");
}

// Ràng buộc giao thức phải là mongodb+srv: và trỏ đúng tới cluster Atlas đã cấu hình
if (parsedMongoUri.protocol !== "mongodb+srv:" || parsedMongoUri.hostname.toLowerCase() !== atlasHost) {
    throw new Error("Backend chỉ được kết nối MongoDB Atlas đã cấu hình.");
}

// Nếu có khai báo MONGODB_DB_NAME trong môi trường thì bắt buộc phải khớp với "quanlymuonsach"
if (process.env.MONGODB_DB_NAME && process.env.MONGODB_DB_NAME !== databaseName) {
    throw new Error(`MONGODB_DB_NAME phải là ${databaseName}.`);
}

/**
 * Đối tượng cấu hình xuất ra cho các module khác trong Backend sử dụng.
 */
const config = {
    // Cấu hình cổng lắng nghe và môi trường vận hành của ứng dụng Express
    app: {
        port: Number(process.env.PORT || 3000),
        env: process.env.NODE_ENV || "development",
    },
    // Cấu hình kết nối Cơ sở dữ liệu MongoDB Atlas
    db: {
        // All environments use only this Atlas cluster; credentials stay in env.
        uri: configuredMongoUri,
        name: databaseName,
    },
    // Cấu hình xác thực: số vòng băm Bcrypt (2^10) và khóa ký/thời hạn của JSON Web Token (JWT)
    auth: {
        bcryptSaltRounds: 10,
        jwtSecret: process.env.JWT_SECRET,
        jwtExpiresIn: process.env.JWT_EXPIRES_IN,
    },
    // Cấu hình Google OAuth / Google Identity Services dành cho đăng nhập Độc giả
    google: {
        clientId: process.env.GOOGLE_CLIENT_ID,
    },
    // Cấu hình tích hợp mô hình ngôn ngữ lớn Google Gemini cho Trợ lý ảo (Chatbot) thư viện
    gemini: {
        apiKey: process.env.GEMINI_API_KEY?.trim() || "",
        apiUrl: process.env.GEMINI_API_URL?.trim() || "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    },
    // Cấu hình thông tin xác thực và khóa kiểm tra chữ ký HMAC-SHA256 cho cổng thanh toán PayOS
    payos: {
        clientId: process.env.PAYOS_CLIENT_ID?.trim() || "",
        apiKey: process.env.PAYOS_API_KEY?.trim() || "",
        checksumKey: process.env.PAYOS_CHECKSUM_KEY?.trim() || "",
    },
};

module.exports = config;
