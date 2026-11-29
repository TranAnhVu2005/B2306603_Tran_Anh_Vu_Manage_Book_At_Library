/**
 * @file backend/app/middleware/security.middleware.js
 * @description Bộ Middleware phòng thủ bảo mật ứng dụng theo chuẩn OWASP (Application Security Middleware).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Được kích hoạt ở cả cấp toàn cục (`backend/app.js`) và cấp từng Route (`app/routes/*.route.js`).
 * - Giải quyết trực tiếp các rủi ro bảo mật trọng yếu:
 *   1. Thiết lập HTTP Security Headers (`securityHeaders`) chống Clickjacking, MIME-sniffing, XSS.
 *   2. Phòng chống XXE (`rejectXml`) bằng cách từ chối mọi payload XML/SOAP (HTTP 415).
 *   3. Phòng chống CSRF qua HTML Form (`rejectSimpleFormMutations`) bằng cách chặn `application/x-www-form-urlencoded`
 *      và `text/plain` trên các phương thức thay đổi dữ liệu.
 *   4. Phòng chống NoSQL Injection (`rejectMongoOperators`) bằng cách kiểm tra đệ quy và cấm mọi khóa chứa `$` hoặc `.`.
 *   5. Chống tấn công Brute-force mật khẩu (`authRateLimit`) bằng cơ chế giới hạn tần suất theo IP + Endpoint (HTTP 429).
 *   6. Chống Mass Assignment (`allowFields`) bằng cách chỉ cho phép đúng danh sách trường (allowlist) dạng scalar hợp lệ đi vào Controller.
 */

const ApiError = require("../api-error");

// Bộ nhớ lưu vết số lần thử đăng nhập/đăng ký theo khóa "<IP>:<Endpoint>" để giới hạn tốc độ (Rate Limiting)
const loginAttempts = new Map();

/**
 * Middleware gắn các HTTP Security Headers chuẩn vào mọi phản hồi từ Backend.
 * - `X-Content-Type-Options: nosniff`: Ngăn trình duyệt tự đoán kiểu MIME, chống thực thi script giả dạng file.
 * - `X-Frame-Options: DENY` & `frame-ancestors 'none'`: Cấm nhúng API/trang vào `<iframe/>`, chống Clickjacking.
 * - `Strict-Transport-Security`: Bắt buộc trình duyệt chỉ giao tiếp qua HTTPS khi ở môi trường `production`.
 * - `Content-Security-Policy`: Khóa chặt nguồn tài nguyên mặc định (`default-src 'none'`).
 */
function securityHeaders(req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    if (process.env.NODE_ENV === "production") {
        res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
    }
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    next();
}

/**
 * Middleware từ chối mọi request có `Content-Type` là XML hoặc SOAP (trả về HTTP 415 Unsupported Media Type).
 * Mục đích: Loại bỏ hoàn toàn bề mặt tấn công XML External Entity (XXE).
 */
function rejectXml(req, res, next) {
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    if (contentType.includes("xml") || contentType.includes("soap")) {
        return next(new ApiError(415, "API không hỗ trợ nội dung XML."));
    }
    next();
}

/**
 * Middleware chặn các request thay đổi dữ liệu (`POST`, `PUT`, `PATCH`, `DELETE`) sử dụng `Content-Type` của HTML Form đơn giản.
 * Mục đích: Bắt buộc client phải gửi `application/json` hoặc `multipart/form-data` (kèm preflight CORS và Bearer JWT),
 * ngăn chặn trang web độc hại dùng thẻ `<form>` gửi request ngầm (Simple CSRF Request).
 */
function rejectSimpleFormMutations(req, res, next) {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    if (contentType.startsWith("application/x-www-form-urlencoded") || contentType.startsWith("text/plain")) {
        return next(new ApiError(415, "API yêu cầu JSON hoặc multipart/form-data có xác thực."));
    }
    next();
}

/**
 * Hàm đệ quy kiểm tra tính an toàn của tên khóa (key) trong một object/array.
 * - Giới hạn độ sâu tối đa 12 cấp để tránh tấn công làm tràn ngăn xếp (Stack Overflow DoS).
 * - Từ chối ngay nếu phát hiện bất kỳ key nào bắt đầu bằng ký tự `$` (ví dụ: `$ne`, `$gt`, `$where`)
 *   hoặc chứa dấu chấm `.` nhằm ngăn chặn triệt để tấn công NoSQL Injection vào MongoDB Native Driver.
 *
 * @param {any} value - Dữ liệu cần kiểm tra (`req.body` hoặc `req.query`).
 * @param {number} [depth=0] - Độ sâu đệ quy hiện tại.
 * @returns {boolean} `true` nếu cấu trúc dữ liệu an toàn, `false` nếu chứa toán tử độc hại hoặc quá sâu.
 */
function inspectKeys(value, depth = 0) {
    if (depth > 12) return false;
    if (!value || typeof value !== "object") return true;
    for (const [key, child] of Object.entries(value)) {
        if (key.startsWith("$") || key.includes(".")) return false;
        if (!inspectKeys(child, depth + 1)) return false;
    }
    return true;
}

/**
 * Middleware kiểm tra và chặn NoSQL Injection trên toàn bộ `req.query` và `req.body`.
 * - Giới hạn số lượng tham số `req.query` tối đa 30 tham số và độ dài mỗi chuỗi lọc không quá 500 ký tự.
 * - Trả về HTTP 400 Bad Request nếu vi phạm giới hạn hoặc chứa toán tử MongoDB (`$`, `.`).
 */
function rejectMongoOperators(req, res, next) {
    if (Object.keys(req.query || {}).length > 30 || Object.values(req.query || {}).some((value) => typeof value === "string" && value.length > 500)) {
        return next(new ApiError(400, "Tham số truy vấn vượt giới hạn cho phép."));
    }
    if (!inspectKeys(req.body) || !inspectKeys(req.query)) {
        return next(new ApiError(400, "Dữ liệu đầu vào không hợp lệ."));
    }
    next();
}

/**
 * Middleware giới hạn tần suất gọi API xác thực (Rate Limiter) để chống tấn công dò mật khẩu (Brute-force).
 * - Mặc định: Tối đa `max = 10` lần thử trong cửa sổ thời gian `windowMs = 15 phút` cho mỗi cặp (IP + Đường dẫn).
 * - Khi vượt ngưỡng: Gắn header `Retry-After` (số giây cần chờ) và trả về lỗi HTTP 429 Too Many Requests.
 *
 * @param {object} [options] - Tùy chọn cấu hình `{ windowMs, max }`.
 */
function authRateLimit({ windowMs = 15 * 60 * 1000, max = 10 } = {}) {
    return (req, res, next) => {
        const key = `${req.ip}:${req.baseUrl}${req.path}`;
        const now = Date.now();
        const current = loginAttempts.get(key);
        // Nếu chưa có lịch sử hoặc cửa sổ thời gian cũ đã hết hạn -> khởi tạo bộ đếm mới
        if (!current || current.resetAt <= now) {
            loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }
        current.count += 1;
        // Nếu số lần gọi vượt quá ngưỡng cho phép trong cửa sổ hiện tại -> chặn với mã 429
        if (current.count > max) {
            res.setHeader("Retry-After", String(Math.ceil((current.resetAt - now) / 1000)));
            return next(new ApiError(429, "Quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau."));
        }
        next();
    };
}

/**
 * Hàm tiện ích xóa bộ đếm Rate Limit, chỉ phục vụ bộ kiểm thử tự động (`backend/test_api.js`).
 * Đảm bảo các ca kiểm thử đăng nhập liên tiếp trên cùng localhost không bị chặn nhầm bởi giới hạn IP.
 */
// Mỗi ca trong test_api.js độc lập; không để giới hạn theo IP của ca trước làm nhiễu ca sau.
function resetAuthRateLimitsForTests() {
    loginAttempts.clear();
}

/**
 * Middleware kiểm soát danh sách trường được phép gửi trong `req.body` (Allowlist Schema & Chống Mass Assignment).
 * - Đầu vào (`...fields`): Danh sách tên các trường hợp lệ mà API đó chấp nhận.
 *   (Ví dụ: khi cập nhật hồ sơ độc giả, chỉ cho phép `HoLot`, `Ten`, `NgaySinh`, `Phai`, `DiaChi`, `DienThoai`;
 *   ngăn chặn kẻ tấn công tự chèn thêm `TrangThaiThe: "HoatDong"` hoặc `SoLanViPham: 0`).
 * - Đồng thời kiểm tra kiểu dữ liệu: chỉ nhận giá trị đơn (scalar: string/number/boolean), từ chối giá trị `null`,
 *   object/array lồng nhau (tránh NoSQL operator injection kiểu `{ "phone": { "$ne": "" } }`) hoặc chuỗi dài quá 10.000 ký tự.
 * - Nếu vi phạm: Trả về ngay HTTP 400 Bad Request với thông báo `"Request chứa trường không được phép."`.
 */
function allowFields(...fields) {
    const allowed = new Set(fields);
    return (req, res, next) => {
        const body = req.body || {};
        const invalidValue = body && typeof body === "object" && Object.entries(body).some(([, value]) =>
            (typeof value === "string" && value.length > 10000) ||
            value === null || typeof value === "object"
        );
        if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !allowed.has(key)) || invalidValue) {
            return next(new ApiError(400, "Request chứa trường không được phép."));
        }
        next();
    };
}

module.exports = { securityHeaders, rejectXml, rejectSimpleFormMutations, rejectMongoOperators, authRateLimit, resetAuthRateLimitsForTests, allowFields };
