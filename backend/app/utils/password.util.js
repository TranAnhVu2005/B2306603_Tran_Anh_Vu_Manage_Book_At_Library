/**
 * @file backend/app/utils/password.util.js
 * @description Tiện ích băm một chiều và đối soát mật khẩu người dùng bằng thuật toán Bcrypt (Password Hashing Utility).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Utility (`app/utils/`), được gọi bởi `DocGiaService`, `NhanVienService` và `YeuCauNhanVienService`.
 * - Đảm bảo mật khẩu không bao giờ được lưu dưới dạng văn bản thuần (plaintext) trong MongoDB.
 * - Khi người dùng đăng ký hoặc được cấp tài khoản, mật khẩu được trộn với chuỗi ngẫu nhiên (Salt)
 *   và băm qua `2^10` vòng lặp (`bcryptSaltRounds = 10`).
 */

const bcrypt = require("bcryptjs");
const config = require("../config");


// Lớp băm mật khẩu bằng Bcrypt
class PasswordUtil {
    /**
     * Băm mật khẩu dạng văn bản thuần (plain text) thành chuỗi Bcrypt Hash an toàn.
     * @param {string} plainPassword - Mật khẩu gốc do người dùng nhập.
     * @returns {Promise<string>} Chuỗi mật khẩu đã được băm (hoặc chuỗi rỗng nếu đầu vào trống).
     */
    static async hash(plainPassword) {
        if (!plainPassword) return "";
        const salt = await bcrypt.genSalt(config.auth.bcryptSaltRounds); //Số vòng tính toán, 2^x cho mỗi lần tạo salt
        return await bcrypt.hash(String(plainPassword), salt);
    }

    /**
     * Đối soát mật khẩu người dùng nhập lúc đăng nhập với chuỗi mật khẩu băm lưu trong MongoDB.
     * @param {string} plainPassword - Mật khẩu người dùng gửi lên.
     * @param {string} hashedPassword - Chuỗi hash `$2a$`, `$2b$` hoặc `$2y$` lưu trong bản ghi CSDL.
     * @returns {Promise<boolean|undefined>} `true` nếu khớp, `false` nếu không khớp hoặc thiếu thông tin.
     */
    //So sánh mật khẩu người dùng với mật khẩu băm
    static async compare(plainPassword, hashedPassword) {
        if (!plainPassword || !hashedPassword) return false;

        // Kiểm tra xem chuỗi có phải định dạng Bcrypt Hash hay không ($2a$, $2b$, $2y$)
        const isBcrypt = /^\$2[aby]\$\d{2}\$/.test(hashedPassword);
        if (isBcrypt) {
            return await bcrypt.compare(String(plainPassword), hashedPassword);
        }
    }
}

module.exports = PasswordUtil;
