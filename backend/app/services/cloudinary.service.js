/**
 * =========================================================================================
 * SERVICE: LƯU TRỮ ẢNH TRÊN CLOUDINARY (cloudinary.service.js)
 * =========================================================================================
 * Mục đích: upload ảnh bìa sách và ảnh đại diện lên Cloudinary, xóa ảnh cũ khi được thay thế.
 *
 * Bảo mật:
 *   - Dùng "Signed Upload": backend ký tham số bằng CLOUDINARY_API_SECRET (SHA-1), nên
 *     API Key / Secret KHÔNG bao giờ gửi về frontend hay nằm trong biến VITE_*.
 *   - public_id là chuỗi ngẫu nhiên 36 ký tự hex (crypto.randomBytes(18)), không dùng tên file
 *     do người dùng gửi -> tránh đoán đường dẫn và ghi đè ảnh người khác.
 *   - Host đích cố định là api.cloudinary.com (chống SSRF), có timeout.
 *   - File đã được upload.middleware kiểm tra magic bytes trước khi tới đây.
 * MongoDB chỉ lưu URL ảnh (secure_url) và public_id để có thể xóa sau này.
 * =========================================================================================
 */
const crypto = require("crypto");

/**
 * Đọc cấu hình Cloudinary từ biến môi trường.
 * Thiếu cấu hình -> ném lỗi 503 Service Unavailable (tính năng tải ảnh tạm không dùng được).
 */
function getConfig() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
    const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET?.trim() || "manage_book_at_library";
    if (!cloudName || !apiKey || !apiSecret || !uploadPreset) {
        const error = new Error("Tính năng tải ảnh chưa được cấu hình đầy đủ trên máy chủ.");
        error.statusCode = 503;
        throw error;
    }
    return { cloudName, apiKey, apiSecret, uploadPreset };
}

/**
 * Tạo chữ ký theo chuẩn Cloudinary:
 *   1) Bỏ tham số rỗng, sắp xếp khóa theo bảng chữ cái.
 *   2) Nối thành chuỗi "key1=value1&key2=value2".
 *   3) Nối thêm API Secret rồi băm SHA-1 (hex).
 * Cloudinary tính lại chữ ký phía họ; nếu khớp mới chấp nhận request.
 */
function signParameters(params, apiSecret) {
    const canonical = Object.keys(params)
        .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== "")
        .sort()
        .map((key) => `${key}=${params[key]}`)
        .join("&");
    return crypto.createHash("sha1").update(`${canonical}${apiSecret}`).digest("hex");
}

/**
 * Đọc phản hồi JSON từ Cloudinary; nếu lỗi thì trả thông điệp chung chung
 * (không lộ thông tin tài khoản). Lỗi phía Cloudinary (5xx) -> 502 Bad Gateway, còn lại -> 400.
 */
async function parseResponse(response) {
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        // Cloudinary errors may echo account/request details; keep API error generic.
        const error = new Error("Cloudinary không thể xử lý ảnh tải lên. Vui lòng thử lại.");
        error.statusCode = response.status >= 500 ? 502 : 400;
        throw error;
    }
    return result;
}

/**
 * Upload một ảnh lên Cloudinary.
 * @param {Object} file   - file từ multer (memoryStorage): { buffer, mimetype }.
 * @param {String} folder - thư mục đích, ví dụ "library/books" hoặc "library/avatars".
 * @returns {{ secureUrl, publicId }} URL https của ảnh và mã định danh để xóa sau này.
 */
async function uploadImage(file, folder) {
    if (!file?.buffer || !file.mimetype) throw new Error("Thiếu tệp ảnh hợp lệ.");
    const { cloudName, apiKey, apiSecret, uploadPreset } = getConfig();
    const timestamp = Math.floor(Date.now() / 1000);
    // Tên ảnh ngẫu nhiên, không phụ thuộc tên file người dùng.
    const publicId = `${crypto.randomBytes(18).toString("hex")}`;
    const signedParams = { folder, public_id: publicId, timestamp, upload_preset: uploadPreset };
    const signature = signParameters(signedParams, apiSecret);
    // Dựng form multipart gửi sang Cloudinary (FormData/Blob có sẵn trong Node 18+).
    const form = new FormData();
    form.set("file", new Blob([file.buffer], { type: file.mimetype }), "upload");
    form.set("api_key", apiKey);
    form.set("timestamp", String(timestamp));
    form.set("upload_preset", uploadPreset);
    form.set("folder", folder);
    form.set("public_id", publicId);
    form.set("signature", signature);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(30_000),
    });
    const result = await parseResponse(response);
    if (!result.secure_url || !result.public_id) {
        throw new Error("Cloudinary trả về kết quả tải ảnh không hợp lệ.");
    }
    return { secureUrl: result.secure_url, publicId: result.public_id };
}

/**
 * Xóa ảnh trên Cloudinary theo public_id (dùng khi thay ảnh mới hoặc rollback upload lỗi).
 */
async function deleteImage(publicId) {
    if (!publicId) return;
    const { cloudName, apiKey, apiSecret } = getConfig();
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signParameters({ public_id: publicId, timestamp }, apiSecret);
    const form = new FormData();
    form.set("public_id", publicId);
    form.set("timestamp", String(timestamp));
    form.set("api_key", apiKey);
    form.set("signature", signature);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(15_000),
    });
    await parseResponse(response);
}

module.exports = { uploadImage, deleteImage };
