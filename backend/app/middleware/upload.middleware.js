/**
 * @file backend/app/middleware/upload.middleware.js
 * @description Middleware tiếp nhận và kiểm tra an toàn tệp hình ảnh tải lên (Secure Image Upload Middleware).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Đặt tại các route có tải ảnh bìa sách (`sach.route.js`) hoặc ảnh đại diện độc giả/nhân viên
 *   (`docgia.route.js`, `nhanvien.route.js`) trước khi đi vào Controller và đẩy lên Cloudinary.
 * - Tuân thủ quy tắc bảo mật Upload:
 *   1. Lưu tạm tệp trên RAM (`multer.memoryStorage()`) với giới hạn dung lượng tối đa 5MB và chỉ nhận 1 file/request.
 *   2. Không tin tưởng tuyệt đối vào `Content-Type` hay đuôi file do client khai báo.
 *   3. Hàm `validateImageUpload` kiểm tra trực tiếp các byte đầu tiên của tệp (Magic Bytes / File Signature)
 *      trong Buffer để xác nhận tệp thực sự là ảnh JPEG, PNG hoặc WebP hợp lệ, chặn đứng việc đổi đuôi
 *      tệp mã độc/HTML/SVG thành `.jpg` để tải lên hệ thống.
 */

const multer = require("multer");
const ApiError = require("../api-error");

// Danh sách trắng (Allowlist) các định dạng MIME hình ảnh được hệ thống chấp nhận
const imageTypes = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
};

/**
 * Kiểm tra chữ ký nhị phân (Magic Bytes) thực tế ở đầu Buffer của tệp có khớp với kiểu MIME đã khai báo không.
 * - JPEG: Bắt đầu bằng 3 byte `FF D8 FF`.
 * - PNG: Bắt đầu bằng 8 byte chuẩn `89 50 4E 47 0D 0A 1A 0A` (`\x89PNG\r\n\x1a\n`).
 * - WebP: Có header container `"RIFF"` ở byte 0..3 và định danh `"WEBP"` ở byte 8..11.
 *
 * @param {Buffer} buffer - Dữ liệu nhị phân của tệp nằm trong bộ nhớ.
 * @param {string} mimeType - Kiểu MIME do client gửi lên.
 * @returns {boolean} `true` nếu chữ ký byte khớp hoàn toàn với định dạng ảnh, ngược lại `false`.
 */
function hasValidImageSignature(buffer, mimeType) {
    if (mimeType === "image/jpeg") return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (mimeType === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (mimeType === "image/webp") return buffer.length > 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
    return false;
}

/**
 * Khởi tạo instance Multer cấu hình lưu trữ trên bộ nhớ RAM (`memoryStorage`) kèm bộ lọc MIME và giới hạn kích thước.
 * @returns {multer.Multer} Middleware Multer dùng để parse `multipart/form-data`.
 */
// Giữ tệp trong bộ nhớ để kiểm tra chữ ký rồi chuyển thẳng lên Cloudinary.
const createUploader = () => {
    const fileFilter = (req, file, cb) => {
        if (imageTypes[file.mimetype]) {
            cb(null, true);
        } else {
            cb(new Error("Chỉ chấp nhận file định dạng hình ảnh (jpg, png, jpeg,...)!"), false);
        }
    };

    return multer({
        storage: multer.memoryStorage(),
        fileFilter,
        limits: {
            fileSize: 5 * 1024 * 1024, // Giới hạn tối đa 5MB mỗi file
            files: 1,                  // Mỗi request chỉ được đính kèm tối đa 1 tệp ảnh
            fields: 12,                // Giới hạn tối đa 12 trường dữ liệu văn bản đi kèm
            parts: 13,                 // Tổng số phần (files + fields) tối đa trong multipart request
        }
    });
};

/**
 * Middleware hậu kiểm chữ ký nội dung tệp ảnh sau khi Multer đã nạp tệp vào `req.file`.
 * - Nếu request không đính kèm tệp ảnh (`!req.file`), cho phép đi tiếp (`next()`).
 * - Nếu có tệp nhưng nội dung nhị phân không khớp chữ ký JPEG/PNG/WebP: trả về lỗi HTTP 400 Bad Request.
 */
const validateImageUpload = (req, res, next) => {
    if (!req.file) return next();
    if (!Buffer.isBuffer(req.file.buffer) || !hasValidImageSignature(req.file.buffer, req.file.mimetype)) {
        return next(new ApiError(400, "Nội dung tệp không khớp định dạng ảnh được phép (JPEG, PNG, WebP)."));
    }
    next();
};

module.exports = createUploader;
module.exports.validateImageUpload = validateImageUpload;
