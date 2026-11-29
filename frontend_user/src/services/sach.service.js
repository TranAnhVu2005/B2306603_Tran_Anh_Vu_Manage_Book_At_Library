/**
 * =========================================================================================
 * SERVICE TRA CỨU SÁCH (SACH SERVICE - FRONTEND_USER)
 * =========================================================================================
 * Cung cấp các phương thức truy vấn danh mục đầu sách (`sach`) cho Cổng Độc Giả (`frontend_user`).
 *
 * Lưu ý kiến trúc:
 * - Cổng Độc Giả chỉ thực hiện thao tác tra cứu công khai (`getAll`, `get`) với cờ `skipAuth: true`
 *   để mọi người dùng (kể cả khách chưa đăng nhập) đều có thể xem danh mục và chi tiết sách.
 * - Các thao tác thêm/sửa/xóa mềm/khôi phục sách chỉ tồn tại ở `frontend_manage` dành cho STAFF/ADMIN.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class SachService {
    /**
     * Khởi tạo Axios client cho tài nguyên Sách (`/api/sach`).
     * @param {string} baseUrl - Đường dẫn API sách
     */
    constructor(baseUrl = "/api/sach") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy danh sách toàn bộ đầu sách đang hoạt động (chưa xóa mềm).
     * @param {Object} params - Các tham số lọc/tìm kiếm tùy chọn
     * @returns {Promise<Object>} Phản hồi từ server chứa mảng `data` các đầu sách
     */
    async getAll(params = {}) {
        return (await this.api.get("/", { params, skipAuth: true })).data;
    }

    /**
     * Lấy thông tin chi tiết của một đầu sách theo `_id` hoặc `MaSach`.
     * @param {string} id - Định danh của sách
     * @returns {Promise<Object>} Phản hồi chứa đối tượng sách chi tiết
     */
    async get(id) {
        return (await this.api.get(`/${id}`, { skipAuth: true })).data;
    }
}

export default new SachService();
