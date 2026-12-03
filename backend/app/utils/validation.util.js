/**
 * @file backend/app/utils/validation.util.js
 * @description Tiện ích kiểm tra hợp lệ Số điện thoại Việt Nam và Mật khẩu mạnh (Account Input Validation Utility).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Utility (`app/utils/`), được dùng chung bởi `DocGiaService`, `NhanVienService` và `YeuCauNhanVienService`.
 * - Đảm bảo mọi luồng đăng ký mới và cập nhật thông tin tài khoản tuân thủ chuẩn định dạng thống nhất.
 */

const PHONE_REGEX = /^0[35789][0-9]{8}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,128}$/;

const PHONE_ERROR_MESSAGE = "Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam gồm 10 chữ số (bắt đầu bằng 03, 05, 07, 08 hoặc 09).";
const PASSWORD_ERROR_MESSAGE = "Mật khẩu phải có từ 8 đến 128 ký tự, bao gồm ít nhất 1 chữ cái, 1 chữ số và 1 ký tự đặc biệt.";

/**
 * Kiểm tra chuỗi số điện thoại có đúng định dạng Việt Nam 10 chữ số (03, 05, 07, 08, 09) hay không.
 * @param {string} value - Số điện thoại cần kiểm tra.
 * @returns {boolean} `true` nếu hợp lệ, ngược lại `false`.
 */
function isValidPhone(value) {
    return PHONE_REGEX.test(String(value || "").trim());
}

/**
 * Xác thực số điện thoại hợp lệ; ném `Error` với thông báo chuẩn nếu không đạt.
 * @param {string} value - Số điện thoại cần xác thực.
 */
function assertValidPhone(value) {
    if (!isValidPhone(value)) {
        throw new Error(PHONE_ERROR_MESSAGE);
    }
}

/**
 * Kiểm tra mật khẩu có độ dài 8–128 ký tự, gồm ít nhất 1 chữ cái, 1 chữ số và 1 ký tự đặc biệt (không tính khoảng trắng).
 * @param {string} value - Mật khẩu dạng văn bản thuần cần kiểm tra.
 * @returns {boolean} `true` nếu hợp lệ, ngược lại `false`.
 */
function isValidPassword(value) {
    return typeof value === "string" && PASSWORD_REGEX.test(value);
}

/**
 * Xác thực mật khẩu mạnh; ném `Error` với thông báo chuẩn nếu không đạt.
 * @param {string} value - Mật khẩu dạng văn bản thuần cần xác thực.
 */
function assertValidPassword(value) {
    if (!isValidPassword(value)) {
        throw new Error(PASSWORD_ERROR_MESSAGE);
    }
}

module.exports = {
    PHONE_REGEX,
    PASSWORD_REGEX,
    PHONE_ERROR_MESSAGE,
    PASSWORD_ERROR_MESSAGE,
    isValidPhone,
    assertValidPhone,
    isValidPassword,
    assertValidPassword,
};
