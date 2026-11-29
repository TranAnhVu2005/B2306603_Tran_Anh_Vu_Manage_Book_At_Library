/**
 * =========================================================================================
 * SERVICE THÔNG BÁO ĐỘC GIẢ (THONGBAO SERVICE)
 * =========================================================================================
 * Phục vụ component chuông thông báo (`NotificationBell.vue`) trên thanh Header của Độc giả:
 *  - Lấy 10 thông báo mới nhất của độc giả đang đăng nhập (duyệt phiếu mượn, từ chối phiếu,
 *    nhắc sắp đến hạn trả, cảnh báo quá hạn, xác nhận đền bù mất sách...).
 *  - Đánh dấu từng thông báo hoặc toàn bộ thông báo là đã đọc.
 * =========================================================================================
 */
import createApiClient from "./api.service";

// Khởi tạo Axios client kết nối tới `/api/thongbao`
const api = createApiClient("/api/thongbao");

export default {
  /**
   * Lấy danh sách 10 thông báo gần nhất cùng tổng số thông báo chưa đọc (`unreadCount`).
   * @returns {Promise<Object>} Phản hồi gồm `{ data: [...], unreadCount }`
   */
  async getMine() {
    return (await api.get("/", { params: { limit: 10 } })).data;
  },

  /**
   * Đánh dấu một thông báo cụ thể là đã đọc khi người dùng bấm vào thông báo đó.
   * @param {string} id - `_id` của thông báo
   * @returns {Promise<Object>} Kết quả cập nhật
   */
  async markRead(id) {
    return (await api.put(`/${id}/read`)).data;
  },

  /**
   * Đánh dấu tất cả thông báo chưa đọc của độc giả thành đã đọc.
   * @returns {Promise<Object>} Kết quả cập nhật hàng loạt
   */
  async markAllRead() {
    return (await api.put("/read-all")).data;
  },
};
