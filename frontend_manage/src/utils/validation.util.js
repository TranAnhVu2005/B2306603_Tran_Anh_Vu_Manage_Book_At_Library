/**
 * =========================================================================================
 * TIỆN ÍCH KIỂM TRA DỮ LIỆU ĐẦU VÀO TÀI KHOẢN (VALIDATION UTIL - FRONTEND_MANAGE)
 * =========================================================================================
 * Đồng bộ quy tắc kiểm tra Số điện thoại Việt Nam (10 chữ số) và Mật khẩu mạnh với Backend
 * để phản hồi lỗi ngay trên biểu mẫu trước khi gửi yêu cầu HTTP.
 * =========================================================================================
 */

export const PHONE_REGEX = /^0[35789][0-9]{8}$/;
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,128}$/;

export const PHONE_ERROR_MESSAGE =
  "Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam gồm 10 chữ số (bắt đầu bằng 03, 05, 07, 08 hoặc 09).";
export const PASSWORD_ERROR_MESSAGE =
  "Mật khẩu phải có từ 8 đến 128 ký tự, bao gồm ít nhất 1 chữ cái, 1 chữ số và 1 ký tự đặc biệt.";

/**
 * Kiểm tra số điện thoại hợp lệ. Trả về chuỗi thông báo lỗi nếu sai, hoặc chuỗi rỗng nếu hợp lệ.
 * @param {string} value
 * @returns {string}
 */
export function validatePhone(value) {
  return PHONE_REGEX.test(String(value || "").trim()) ? "" : PHONE_ERROR_MESSAGE;
}

/**
 * Kiểm tra mật khẩu mạnh. Trả về chuỗi thông báo lỗi nếu sai, hoặc chuỗi rỗng nếu hợp lệ.
 * @param {string} value
 * @returns {string}
 */
export function validatePassword(value) {
  return typeof value === "string" && PASSWORD_REGEX.test(value) ? "" : PASSWORD_ERROR_MESSAGE;
}
