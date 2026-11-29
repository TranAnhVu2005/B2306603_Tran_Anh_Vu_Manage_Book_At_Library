/**
 * @file backend/app/utils/token-revocation.util.js
 * @description Tiện ích thu hồi và kiểm tra trạng thái thu hồi phiên JWT (Token Revocation / Blacklist Utility).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Utility (`app/utils/`), phối hợp chặt chẽ giữa `AuthController.logout` và `auth.middleware.js`.
 * - Vì JWT bản chất là stateless (không tự hủy trước thời hạn `exp`), module này lưu mã băm SHA-256 của
 *   những token đã đăng xuất vào collection `jwt_revocations`.
 * - Bảo mật: Tuyệt đối không lưu chuỗi JWT gốc vào cơ sở dữ liệu mà chỉ lưu giá trị băm `sha256(token)`
 *   (`tokenHash`), đảm bảo nếu DB bị lộ cũng không ai lấy lại được token còn hạn.
 * - Các bản ghi trong `jwt_revocations` sẽ tự động được MongoDB dọn dẹp nhờ TTL Index trên trường `expiresAt`
 *   (đã cấu hình trong `backend/server.js`).
 */

const crypto = require("crypto");
const MongoDB = require("./mongodb.util");

// Hàm nội bộ băm chuỗi JWT bằng thuật toán SHA-256 sang dạng chuỗi hex 64 ký tự
const tokenHash = (token) => crypto.createHash("sha256").update(token).digest("hex");

/**
 * Kiểm tra xem một JWT có nằm trong danh sách đã bị thu hồi (do người dùng đã đăng xuất) hay không.
 * @param {string} token - Chuỗi JWT trích xuất từ header `Authorization`.
 * @returns {Promise<boolean>} `true` nếu token đã bị thu hồi, `false` nếu vẫn còn hiệu lực.
 */
async function isRevoked(token) {
    return Boolean(await MongoDB.client.db().collection("jwt_revocations").findOne({ tokenHash: tokenHash(token) }));
}

/**
 * Đưa một JWT vào danh sách thu hồi khi người dùng thực hiện đăng xuất (`POST /api/auth/logout`).
 * @param {string} token - Chuỗi JWT hiện tại cần thu hồi.
 * @param {number} expiresAt - Thời điểm hết hạn `exp` của JWT (tính bằng giây theo chuẩn Unix Epoch).
 */
async function revoke(token, expiresAt) {
    // Nếu token không có thời hạn hoặc đã hết hạn tự nhiên rồi thì không cần lưu vào DB
    if (!expiresAt || expiresAt * 1000 <= Date.now()) return;
    // Lưu mã băm của token kèm mốc thời gian hết hạn (Date) để TTL Index tự động xóa khi hết hạn
    await MongoDB.client.db().collection("jwt_revocations").updateOne(
        { tokenHash: tokenHash(token) },
        { $set: { tokenHash: tokenHash(token), expiresAt: new Date(expiresAt * 1000) } },
        { upsert: true },
    );
}

module.exports = { isRevoked, revoke };
