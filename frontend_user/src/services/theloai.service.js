/**
 * =========================================================================================
 * SERVICE DANH MỤC THỂ LOẠI SÁCH (THELOAI SERVICE - FRONTEND_USER)
 * =========================================================================================
 * Truy vấn danh sách các thể loại sách (`theloai`) được đầu sách tham chiếu qua khóa ngoại `MaTheLoai`.
 * Dùng để hiển thị bộ lọc thể loại trên Trang chủ và gắn nhãn tên thể loại ở Thẻ sách / Chi tiết sách.
 * =========================================================================================
 */
import createApiClient from "./api.service";

// Khởi tạo Axios client trỏ tới endpoint `/api/theloai`
const api = createApiClient("/api/theloai");

export default {
  /**
   * Lấy toàn bộ danh mục thể loại sách (truy vấn công khai với `skipAuth: true`).
   * @returns {Promise<Object>} Phản hồi chứa mảng danh sách thể loại (`MaTheLoai`, `TenTheLoai`)
   */
  async getAll() {
    return (await api.get("/", { skipAuth: true })).data;
  },
};
