/**
 * @file backend/app.js
 * @description Khởi tạo và cấu hình ứng dụng Express 5 (Application Entry & Middleware Pipeline).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Là tầng cấu hình HTTP trung tâm (Application Layer), được nạp bởi `backend/server.js`.
 * - Thiết lập hàng rào bảo mật đầu tiên cho toàn bộ request: Security Headers, chống XXE/XML,
 *   chống CSRF qua form đơn giản, cấu hình CORS allowlist cho 2 cổng Frontend (`frontend_user`
 *   cổng 3001 và `frontend_manage` cổng 3002), giới hạn kích thước JSON/form body, và chặn
 *   toán tử NoSQL Injection (`$`, `.`).
 * - Định tuyến (mount) toàn bộ các RESTful API sang tầng Router (`app/routes/*.route.js`).
 * - Xử lý lỗi 404 Not Found và gom toàn bộ ngoại lệ về Middleware xử lý lỗi tập trung
 *   (Centralized Error Handler) ở cuối pipeline.
 */

const express = require("express");
const cors = require("cors");
const path = require("path");
const app = express();
const { securityHeaders, rejectXml, rejectSimpleFormMutations, rejectMongoOperators } = require("./app/middleware/security.middleware");

// Ẩn header "X-Powered-By: Express" để không tiết lộ công nghệ máy chủ cho kẻ tấn công (Reconnaissance)
app.disable("x-powered-by");

// Áp dụng các HTTP Security Headers (CSP, X-Frame-Options, HSTS, nosniff...) cho mọi phản hồi
app.use(securityHeaders);

// Chặn toàn bộ request gửi định dạng XML/SOAP (trả về 415) để phòng chống triệt để lỗ hổng XXE
app.use(rejectXml);

// Chặn các request thay đổi dữ liệu (POST/PUT/PATCH/DELETE) gửi bằng form-urlencoded hoặc text/plain để chống CSRF cổ điển
app.use(rejectSimpleFormMutations);

// Phục vụ các tài nguyên tĩnh công khai (ví dụ: ảnh bìa/avatar cũ trong thư mục public/uploads)
app.use(express.static(path.join(__dirname, "public")));
const ApiError = require("./app/api-error");

// Import các bộ định tuyến API (Routes) tương ứng với từng phân hệ nghiệp vụ
const authRouter = require("./app/routes/auth.route");
const nxbRouter = require("./app/routes/nhaxuatban.route");
const sachRouter = require("./app/routes/sach.route");
const docGiaRouter = require("./app/routes/docgia.route");
const nhanVienRouter = require("./app/routes/nhanvien.route");
const theoDoiRouter = require("./app/routes/theodoimuonsach.route");
const auditLogRouter = require("./app/routes/audit-log.route");
const thongBaoRouter = require("./app/routes/thongbao.route");
const theLoaiRouter = require("./app/routes/theloai.route");
const staffApplicationRouter = require("./app/routes/yeu-cau-nhan-vien.route");
const payosRouter = require("./app/routes/payos.route");
const chatbotRouter = require("./app/routes/chatbot.route");

/**
 * Cấu hình CORS (Cross-Origin Resource Sharing) theo cơ chế Allowlist nghiêm ngặt:
 * - Ở môi trường development: mặc định chỉ cho phép 2 cổng `http://localhost:3001` (Độc giả)
 *   và `http://localhost:3002` (Thủ thư/Admin).
 * - Ở môi trường production: bắt buộc đọc danh sách domain từ biến môi trường `CORS_ALLOWED_ORIGINS`.
 * - Không bật `credentials: true` vì hệ thống xác thực bằng JWT qua header `Authorization: Bearer`,
 *   giúp loại bỏ nguy cơ trình duyệt tự động đính kèm cookie phiên gây lỗi CSRF.
 */
const defaultOrigins = process.env.NODE_ENV === "production" ? "" : "http://localhost:3001,http://localhost:3002";
const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || defaultOrigins)
    .split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors({
    origin(origin, callback) {
        // Cho phép request không có header Origin (ví dụ: gọi từ Postman, curl, hoặc test_api.js)
        // hoặc Origin nằm trong danh sách allowlist đã cấu hình
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        // Trả về HTTP 403 Forbidden nếu request đến từ một domain lạ không được cấp phép
        return callback(new ApiError(403, "Origin không được phép truy cập API."));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
    credentials: false,
    maxAge: 600, // Cache kết quả preflight OPTIONS trong 600 giây (10 phút)
}));

// Parse body JSON với giới hạn tối đa 1MB để chống tấn công làm cạn kiệt bộ nhớ (DoS payload lớn)
app.use(express.json({ limit: "1mb", strict: true }));

// Parse dữ liệu URL-encoded (chỉ dùng cho các truy vấn hợp lệ, giới hạn 1MB và tối đa 100 tham số)
app.use(express.urlencoded({ extended: false, limit: "1mb", parameterLimit: 100 }));

// Kiểm tra đệ quy toàn bộ req.body và req.query, từ chối ngay (HTTP 400) nếu chứa khóa bắt đầu bằng "$" hoặc có dấu "." (chống NoSQL Injection)
app.use(rejectMongoOperators);

// Cấm trình duyệt và proxy lưu cache đối với mọi phản hồi từ "/api" để đảm bảo dữ liệu nghiệp vụ và quyền hạn luôn mới nhất
app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
});

// Middleware ghi nhận nhật ký (log) thời gian, phương thức HTTP và đường dẫn của mỗi request phục vụ theo dõi và gỡ lỗi
app.use((req, res, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.path}`);
    next();
});

// Đăng ký các Endpoint RESTful API vào cây định tuyến của ứng dụng
app.use("/api/auth", authRouter);
app.use("/api/nhaxuatban", nxbRouter);
app.use("/api/sach", sachRouter);
app.use("/api/docgia", docGiaRouter);
app.use("/api/nhanvien", nhanVienRouter);
app.use("/api/theodoimuonsach", theoDoiRouter);
app.use("/api/nhatkykiemtoan", auditLogRouter);
app.use("/api/thongbao", thongBaoRouter);
app.use("/api/theloai", theLoaiRouter);
app.use("/api/yeu-cau-nhan-vien", staffApplicationRouter);
app.use("/api/payment/payos", payosRouter);
app.use("/api/chatbot", chatbotRouter);

/**
 * Endpoint kiểm tra tình trạng hoạt động của máy chủ (Health Check).
 * - Đầu vào: GET /api/health (không yêu cầu xác thực).
 * - Kết quả trả về: HTTP 200 OK kèm thông tin trạng thái, tên hệ thống, phiên bản và thời gian máy chủ.
 */
app.get("/api/health", (req, res) => {
    res.json({
        status: "OK",
        name: "Library Management System Backend API",
        version: "2.0.0",
        timestamp: new Date().toISOString()
    });
});

/**
 * Middleware bắt các yêu cầu truy cập vào đường dẫn API không tồn tại (404 Not Found).
 * Chuyển tiếp một đối tượng `ApiError(404, ...)` xuống Middleware xử lý lỗi tập trung bên dưới.
 */
app.use((req, res, next) => {
    return next(new ApiError(404, `Không tìm thấy tài nguyên API yêu cầu: ${req.method} ${req.originalUrl}`));
});

/**
 * Middleware xử lý lỗi tập trung (Centralized Error Handler).
 * - Nhận mọi lỗi được chuyển qua `next(error)` từ các middleware, route và controller.
 * - Phân loại mã trạng thái HTTP (`statusCode`): mặc định là 500 nếu lỗi chưa được gắn mã cụ thể.
 * - Bảo mật vận hành: Ở môi trường `production`, nếu xảy ra lỗi hệ thống (`statusCode >= 500`),
 *   ẩn chi tiết lỗi kỹ thuật/stack trace khỏi client và chỉ trả về thông báo chung `"Lỗi máy chủ nội bộ."`.
 */
app.use((error, req, res, next) => {
    const statusCode = error.statusCode || error.status || 500;
    const message = statusCode >= 500 && statusCode !== 503 && process.env.NODE_ENV === "production"
        ? "Lỗi máy chủ nội bộ."
        : error.message || "Lỗi máy chủ nội bộ (Internal Server Error)";

    // Ghi log stack trace ra console máy chủ đối với các lỗi 5xx để lập trình viên kiểm tra
    if (statusCode >= 500) {
        console.error(">>> Server Error Stack:", error);
    }

    return res.status(statusCode).json({
        success: false,
        statusCode,
        message,
    });
});

module.exports = app;
