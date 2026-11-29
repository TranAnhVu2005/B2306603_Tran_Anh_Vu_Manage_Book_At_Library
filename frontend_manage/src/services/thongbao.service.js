/**
 * =========================================================================================
 * SERVICE THÔNG BÁO HỆ THỐNG (THONG BAO SERVICE)
 * =========================================================================================
 * Giao tiếp với `/api/thongbao` để nạp danh sách thông báo thời gian thực cho Thủ thư và Admin
 * trên biểu tượng chuông (`NotificationBell.vue`), cũng như đánh dấu đã đọc từng thông báo
 * hoặc đánh dấu đã đọc tất cả.
 * =========================================================================================
 */
import createApiClient from "./api.service";

const api = createApiClient("/api/thongbao");

export default {
  /**
   * Lấy 10 thông báo mới nhất của nhân viên/Admin đang đăng nhập.
   */
  async getMine() {
    return (await api.get("/", { params: { limit: 10 } })).data;
  },
  /**
   * Đánh dấu một thông báo cụ thể là đã đọc (`PUT /api/thongbao/:id/read`).
   * @param {string} id - ObjectId của thông báo
   */
  async markRead(id) {
    return (await api.put(`/${id}/read`)).data;
  },
  /**
   * Đánh dấu toàn bộ thông báo của người dùng hiện tại là đã đọc (`PUT /api/thongbao/read-all`).
   */
  async markAllRead() {
    return (await api.put("/read-all")).data;
  },
};
