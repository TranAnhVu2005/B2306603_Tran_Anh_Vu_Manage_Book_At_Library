/**
 * @file backend/app/utils/jwt.util.js
 * @description Tiện ích ký phát hành và xác minh JSON Web Token (JWT Security Utility).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Utility (`app/utils/`), được gọi bởi `AuthController` (khi người dùng đăng nhập thành công)
 *   và `auth.middleware.js` (khi kiểm tra quyền truy cập trên từng request).
 * - Đảm bảo các nguyên tắc bảo mật JWT theo chuẩn công nghiệp:
 *   1. Bắt buộc khóa bí mật `JWT_SECRET` phải có độ dài tối thiểu 32 bytes (256 bits) để chống brute-force.
 *   2. Cố định thuật toán ký `HS256` (ngăn chặn tấn công Algorithm Confusion / `alg: none`).
 *   3. Ràng buộc chặt chẽ định danh bên phát hành (`issuer: "library-management-api"`) và đối tượng
 *      sử dụng (`audience: "library-management-client"`).
 */

const jwt = require("jsonwebtoken");
const config = require("../config");
const ApiError = require("../api-error");


const JwtUtil = {
    /**
     * Ký và phát hành một chuỗi JWT mới khi Độc giả hoặc Nhân viên đăng nhập thành công.
     * - Đầu vào (`payload`): Đối tượng chứa thông tin phiên (`id`, `username`, `role`, `type`, `sessionVersion`).
     * - Bảo mật: Kiểm tra độ dài `JWT_SECRET` (>= 32 bytes) và `JWT_EXPIRES_IN` từ tầng Config trước khi ký.
     * - Kết quả trả về: Chuỗi JWT đã ký bằng thuật toán HS256.
     */
    // Hàm ký jwt lúc đăng nhập
    //Có payload để đính kèm thêm thông tin + secret key mã khóa, thời gian hết hạn token cũng từ config
    sign(payload) {
        if (!config.auth.jwtSecret || Buffer.byteLength(config.auth.jwtSecret) < 32 || !config.auth.jwtExpiresIn) {
            throw new ApiError(500, "JWT_SECRET (ít nhất 32 byte) và JWT_EXPIRES_IN bắt buộc phải được cấu hình.");
        }
        return jwt.sign(payload, config.auth.jwtSecret, {
            expiresIn: config.auth.jwtExpiresIn,
            algorithm: "HS256",
            issuer: "library-management-api",
            audience: "library-management-client",
        });
    },

    /**
     * Giải mã và xác minh tính hợp lệ của JWT gửi lên từ header `Authorization: Bearer <token>`.
     * - Đầu vào (`token`): Chuỗi JWT của client.
     * - Bảo mật: Chỉ chấp nhận thuật toán `HS256`, kiểm tra chữ ký số, hạn dùng (`exp`), `issuer` và `audience`.
     * - Kết quả trả về: Payload đã giải mã nếu hợp lệ; ném lỗi (`JsonWebTokenError` / `TokenExpiredError`) nếu sai hoặc hết hạn.
     */
    // Token lấy từ Authorization header + secret để giải mã kiểm tra xem token hợp lệ không
    verify(token) {
        if (!config.auth.jwtSecret || Buffer.byteLength(config.auth.jwtSecret) < 32 || !config.auth.jwtExpiresIn) {
            throw new ApiError(500, "JWT_SECRET/JWT_EXPIRES_IN chưa được cấu hình an toàn.");
        }
        return jwt.verify(token, config.auth.jwtSecret, {
            algorithms: ["HS256"],
            issuer: "library-management-api",
            audience: "library-management-client",
        });
    },
};

module.exports = JwtUtil;
