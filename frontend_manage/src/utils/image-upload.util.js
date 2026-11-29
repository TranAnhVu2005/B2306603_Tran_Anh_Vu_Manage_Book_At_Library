/**
 * =========================================================================================
 * TIỆN ÍCH KIỂM TRA BẢO MẬT & XỬ LÝ ẢNH TRƯỚC KHI TẢI LÊN (IMAGE UPLOAD UTILITY)
 * =========================================================================================
 * Đảm bảo an toàn bảo mật cho chức năng tải ảnh bìa sách và ảnh hồ sơ nhân viên:
 * - Không tin tưởng `Content-Type` hay phần mở rộng tên file do trình duyệt gửi.
 * - Đọc trực tiếp byte chữ ký đầu file (Magic Bytes) để xác thực đúng định dạng JPEG, PNG hoặc WebP.
 * - Giới hạn dung lượng tối đa 5 MB và độ phân giải tối đa 40 Megapixels (chống tấn công Image Bomb / DoS).
 * - Giải mã thử qua `createImageBitmap` và vẽ lại ảnh thu nhỏ (thumbnail 256px) lên `<canvas>` để tạo preview.
 * =========================================================================================
 */

// Giới hạn kích thước tệp ảnh tải lên tối đa là 5 MB
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

/**
 * Nhận diện MIME type thực tế của tệp ảnh thông qua chữ ký byte đầu (Magic Bytes).
 * @param {Uint8Array} bytes - Mảng 12 byte đầu tiên của tệp
 * @returns {string|null} MIME type hợp lệ ("image/jpeg", "image/png", "image/webp") hoặc null
 */
function detectImageMime(bytes) {
  // Chữ ký JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // Chữ ký PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) {
    return "image/png";
  }
  // Chữ ký WebP: bắt đầu bằng "RIFF" (byte 0..3) và có "WEBP" tại byte 8..11
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * Kiểm tra tính hợp lệ, chuẩn hóa MIME type và tạo ảnh xem trước (preview Data URL) cho tệp ảnh.
 * @param {File} file - Tệp ảnh người dùng chọn từ `<input type="file">`
 * @returns {Promise<{file: File, previewUrl: string}>} Tệp đã chuẩn hóa và URL xem trước dạng PNG
 */
export async function prepareImageUpload(file) {
  // 1. Kiểm tra tệp tồn tại và dung lượng nằm trong ngưỡng cho phép (<= 5MB)
  if (!file || file.size === 0) throw new Error("Tệp ảnh đang trống hoặc không đọc được.");
  if (file.size > MAX_IMAGE_SIZE) throw new Error("Ảnh không được vượt quá 5 MB.");

  // 2. Đọc 12 byte đầu tiên để đối chiếu chữ ký Magic Bytes, chống giả mạo đuôi file (.exe/.svg đổi thành .jpg)
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const mimeType = detectImageMime(bytes);
  if (!mimeType) throw new Error("Tệp không phải ảnh JPEG, PNG hoặc WebP hợp lệ.");

  // 3. Tạo đối tượng File chuẩn hóa với MIME type thực tế đã được xác minh
  const normalizedFile = new File([file], file.name, {
    type: mimeType,
    lastModified: file.lastModified,
  });

  // 4. Giải mã bitmap ảnh để kiểm tra tính toàn vẹn của luồng ảnh và tạo ảnh thu nhỏ xem trước
  let bitmap;
  try {
    bitmap = await createImageBitmap(normalizedFile);
    // Chặn ảnh có kích thước pixel bất thường (vượt quá 40 triệu điểm ảnh)
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 40_000_000) {
      throw new Error("Kích thước ảnh không hợp lệ hoặc vượt quá giới hạn xử lý.");
    }

    // Tính tỷ lệ thu nhỏ để cạnh lớn nhất của ảnh preview không vượt quá 256px
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Không thể tạo ảnh xem trước trên trình duyệt này.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { file: normalizedFile, previewUrl: canvas.toDataURL("image/png") };
  } catch (error) {
    if (error.message === "Kích thước ảnh không hợp lệ hoặc vượt quá giới hạn xử lý.") throw error;
    throw new Error("Không thể giải mã ảnh. Hãy lưu lại ảnh dưới dạng JPEG, PNG hoặc WebP rồi thử lại.");
  } finally {
    // Giải phóng bộ nhớ đồ họa của ImageBitmap sau khi xử lý xong
    bitmap?.close?.();
  }
}
