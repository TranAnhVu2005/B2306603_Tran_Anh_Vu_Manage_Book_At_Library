/**
 * =========================================================================================
 * SERVICE TRA CỨU NHẬT KÝ KIỂM TOÁN (AUDIT LOG SERVICE)
 * =========================================================================================
 * Giao tiếp với endpoint `/api/nhatkykiemtoan` (chỉ dành cho Quản trị viên `ADMIN`).
 * Nhật ký kiểm toán được ghi theo cơ chế append-only (chỉ ghi thêm, không có API sửa/xóa)
 * để lưu vết toàn bộ thao tác quan trọng: thêm/sửa/xóa mềm/khôi phục sách, duyệt/giao/trả/báo mất
 * phiếu mượn, khóa thẻ và quyết định xét gỡ Danh sách đen (`DanhSachDen`).
 * =========================================================================================
 */
import createApiClient from "./api.service";

const api = createApiClient("/api/nhatkykiemtoan");

export default {
  /**
   * Lấy danh sách bản ghi nhật ký kiểm toán kèm bộ lọc truy vấn (từ khóa, hành động, đối tượng, phân trang).
   * @param {Object} params - Tham số query lọc nhật ký
   * @returns {Promise<Object>} Dữ liệu phản hồi chứa danh sách nhật ký kiểm toán
   */
  async getAll(params = {}) {
    return (await api.get("/", { params })).data;
  },
};
