/**
 * =========================================================================================
 * SERVICE: XÁC THỰC GOOGLE (google-auth.service.js)
 * =========================================================================================
 * Mục đích: xác minh Google ID Token mà frontend nhận được từ Google Identity Services
 * (nút "Đăng nhập bằng Google" ở cổng độc giả).
 *
 * Luồng đăng nhập Google:
 *   1) Frontend hiển thị nút Google -> người dùng chọn tài khoản -> Google trả "credential" (ID Token).
 *   2) Frontend gửi ID Token lên POST /api/auth/google.
 *   3) Service này dùng thư viện chính thức google-auth-library để kiểm tra:
 *        chữ ký số của Google, issuer (accounts.google.com), audience (= GOOGLE_CLIENT_ID của dự án),
 *        thời hạn (exp) và email đã được Google xác minh.
 *   4) Hợp lệ -> trả hồ sơ rút gọn để DocGiaService tìm/tạo độc giả và cấp JWT vai trò USER.
 * Chỉ ĐỘC GIẢ được đăng nhập bằng Google; nhân viên bắt buộc dùng số điện thoại + mật khẩu.
 * =========================================================================================
 */
const { OAuth2Client } = require("google-auth-library");
const config = require("../config");

class GoogleAuthService {
    /**
     * Xác minh Google ID Token.
     * @param {String} idToken - chuỗi JWT do Google cấp cho frontend.
     * @returns {{ googleId, email, fullName, picture }}
     * Lỗi: 503 (chưa cấu hình Client ID), 400 (token sai định dạng), 401 (token giả/hết hạn/email chưa xác minh).
     */
    async verifyIdToken(idToken) {
        if (!config.google.clientId) {
            const error = new Error("Đăng nhập Google chưa được cấu hình trên máy chủ.");
            error.statusCode = 503;
            throw error;
        }
        // Chặn input không phải chuỗi hoặc quá dài trước khi gọi thư viện.
        if (typeof idToken !== "string" || !idToken.trim() || idToken.length > 10000) {
            const error = new Error("Google ID Token không hợp lệ.");
            error.statusCode = 400;
            throw error;
        }

        const client = new OAuth2Client(config.google.clientId);
        let ticket;
        try {
            // Thư viện tự tải public key của Google và kiểm tra chữ ký, iss, aud, exp.
            ticket = await client.verifyIdToken({ idToken, audience: config.google.clientId });
        } catch (_) {
            const error = new Error("Google ID Token không hợp lệ hoặc đã hết hạn.");
            error.statusCode = 401;
            throw error;
        }
        const payload = ticket.getPayload();
        // "sub" là mã định danh duy nhất, cố định của tài khoản Google.
        if (!payload?.sub || !payload.email || payload.email_verified !== true) {
            const error = new Error("Tài khoản Google cần có email đã xác minh.");
            error.statusCode = 401;
            throw error;
        }
        return {
            googleId: String(payload.sub),
            email: String(payload.email).trim().toLowerCase(),
            fullName: String(payload.name || "").trim(),
            picture: typeof payload.picture === "string" ? payload.picture : "",
        };
    }
}

// Xuất một instance duy nhất (singleton) vì service không giữ trạng thái.
module.exports = new GoogleAuthService();
