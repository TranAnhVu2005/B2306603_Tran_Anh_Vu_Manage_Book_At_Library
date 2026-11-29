/**
 * =========================================================================================
 * TIỆN ÍCH KIỂM TRA BẢO MẬT & XỬ LÝ ẢNH ĐẠI DIỆN TRƯỚC KHI UPLOAD (IMAGE UPLOAD UTILITY)
 * =========================================================================================
 * Thực hiện kiểm soát bảo mật tệp tải lên (File Upload Security) ngay tại phía Client
 * trước khi gửi `FormData` lên Backend/Cloudinary:
 * 1. Giới hạn kích thước tối đa 5 MB để chống làm nghẽn băng thông.
 * 2. Kiểm tra chữ ký byte thực tế (Magic Bytes / File Signature) của 12 byte đầu tiên,
 *    tuyệt đối KHÔNG tin vào đuôi file (`.jpg`, `.png`) hay `Content-Type` giả mạo từ client
 *    (ngăn chặn tấn công tải lên script độc hại hoặc SVG/HTML chứa mã XSS).
 * 3. Giải mã thử bằng `createImageBitmap` để xác nhận cấu trúc ảnh lành mạnh, chống Decompression Bomb
 *    (giới hạn tổng điểm ảnh <= 40 Megapixels) và vẽ lên `<canvas>` để tạo ảnh xem trước (preview) an toàn.
 * =========================================================================================
 */

// Giới hạn dung lượng tệp ảnh tối đa: 5 MB (5 * 1024 * 1024 bytes)
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

/**
 * Nhận diện định dạng MIME thực sự của tệp ảnh dựa trên chữ ký nhị phân (Magic Bytes).
 * - JPEG: bắt đầu bằng 3 byte `FF D8 FF`
 * - PNG: bắt đầu bằng 8 byte `89 50 4E 47 0D 0A 1A 0A` (137, 80, 78, 71, 13, 10, 26, 10)
 * - WebP: 4 byte đầu là `"RIFF"` và byte 8..11 là `"WEBP"`
 *
 * @param {Uint8Array} bytes - Mảng 12 byte đầu tiên đọc từ tệp
 * @returns {string|null} Chuỗi MIME hợp lệ (`"image/jpeg"`, `"image/png"`, `"image/webp"`) hoặc `null`
 */
function detectImageMime(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) {
    return "image/png";
  }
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
 * Kiểm tra tính hợp lệ của tệp ảnh đại diện, chuẩn hóa MIME type và sinh Data URL xem trước (256px).
 * @param {File} file - Đối tượng File người dùng chọn từ `<input type="file">`
 * @returns {Promise<{file: File, previewUrl: string}>} File đã chuẩn hóa và URL ảnh thu nhỏ để hiển thị preview
 */
export async function prepareImageUpload(file) {
  // Bước 1: Kiểm tra tệp tồn tại và nằm trong ngưỡng dung lượng 5 MB
  if (!file || file.size === 0) throw new Error("Tệp ảnh đang trống hoặc không đọc được.");
  if (file.size > MAX_IMAGE_SIZE) throw new Error("Ảnh không được vượt quá 5 MB.");

  // Bước 2: Đọc 12 byte đầu tiên của file dưới dạng ArrayBuffer để đối chiếu Magic Bytes
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const mimeType = detectImageMime(bytes);
  if (!mimeType) throw new Error("Tệp không phải ảnh JPEG, PNG hoặc WebP hợp lệ.");

  // Chuẩn hóa MIME theo nội dung thật để không phụ thuộc metadata trình duyệt gửi lên.
  const normalizedFile = new File([file], file.name, {
    type: mimeType,
    lastModified: file.lastModified,
  });

  let bitmap;
  try {
    // Bước 3: Giải mã ảnh thật bằng trình duyệt để chống tệp hỏng hoặc ảnh có độ phân giải quá lớn (> 40MP)
    bitmap = await createImageBitmap(normalizedFile);
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 40_000_000) {
      throw new Error("Kích thước ảnh không hợp lệ hoặc vượt quá giới hạn xử lý.");
    }

    // Bước 4: Thu nhỏ ảnh về cạnh tối đa 256px trên thẻ Canvas để tạo ảnh xem trước (previewUrl) mượt mà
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
    // Giải phóng bộ nhớ GPU/RAM của ImageBitmap sau khi đã vẽ xong lên Canvas
    bitmap?.close?.();
  }
}
