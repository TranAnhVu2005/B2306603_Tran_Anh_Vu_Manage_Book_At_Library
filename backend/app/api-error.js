/**
 * @file backend/app/api-error.js
 * @description Lớp biểu diễn lỗi nghiệp vụ và lỗi HTTP chuẩn hóa (Custom HTTP Error Utility).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Được sử dụng xuyên suốt các tầng Middleware, Controller và Service để đóng gói mã trạng thái HTTP
 *   (`statusCode`: 400, 401, 403, 404, 409, 415, 429, 500, 503...) cùng thông điệp lỗi tiếng Việt rõ ràng (`message`).
 * - Khi được ném ra (`throw new ApiError(...)`) hoặc truyền vào `next(new ApiError(...))`, đối tượng này
 *   sẽ được chuyển thẳng về Middleware xử lý lỗi tập trung trong `backend/app.js` để trả về JSON chuẩn cho Frontend.
 */

class ApiError extends Error {
    /**
     * Khởi tạo một đối tượng lỗi API.
     * @param {number} statusCode - Mã trạng thái HTTP (ví dụ: 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found).
     * @param {string} message - Thông báo lỗi chi tiết hiển thị cho người dùng hoặc phục vụ kiểm thử.
     */
    constructor(statusCode, message) {
        super();
        this.statusCode = statusCode;
        this.message = message;
    }
}

module.exports = ApiError;
