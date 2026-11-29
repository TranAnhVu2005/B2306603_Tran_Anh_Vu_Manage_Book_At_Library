/**
 * =========================================================================================
 * SERVICE DANH MỤC THỂ LOẠI SÁCH (THE LOAI SERVICE)
 * =========================================================================================
 * Giao tiếp với `/api/theloai` để lấy danh sách các thể loại sách chuẩn (`MaTheLoai`, `TenTheLoai`).
 * Các đầu sách trong collection `sach` tham chiếu tới danh mục này thông qua khóa ngoại `MaTheLoai`.
 * =========================================================================================
 */
import createApiClient from "./api.service";

const api = createApiClient("/api/theloai");

export default {
  /**
   * Lấy toàn bộ danh mục thể loại sách (truy vấn công khai `skipAuth: true`).
   * @returns {Promise<Object>} Phản hồi chứa danh sách thể loại
   */
  async getAll() {
    return (await api.get("/", { skipAuth: true })).data;
  },
};
