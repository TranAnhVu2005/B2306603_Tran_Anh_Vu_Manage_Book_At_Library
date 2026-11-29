/**
 * =========================================================================================
 * SERVICE TRA CỨU NHÀ XUẤT BẢN (NHAXUATBAN SERVICE - FRONTEND_USER)
 * =========================================================================================
 * Cung cấp API đọc danh sách và thông tin chi tiết Nhà Xuất Bản (`nhaxuatban`) cho Độc giả
 * để phục vụ bộ lọc tìm kiếm trên Trang chủ và hiển thị tên NXB trong trang Chi tiết sách.
 *
 * Lưu ý: Vì cổng `frontend_user` chỉ dành cho Độc giả (`USER`), service này chỉ chứa các
 * phương thức đọc (`getAll`, `get`) với cờ `skipAuth: true` (công khai), không chứa các
 * phương thức thêm/sửa/xóa NXB (vốn chỉ thuộc về `frontend_manage`).
 * =========================================================================================
 */
import createApiClient from "./api.service";

class NhaXuatBanService {
    /**
     * Khởi tạo Axios client cho tài nguyên Nhà Xuất Bản (`/api/nhaxuatban`).
     * @param {string} baseUrl - Đường dẫn API nhà xuất bản
     */
    constructor(baseUrl = "/api/nhaxuatban") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy toàn bộ danh sách Nhà Xuất Bản để đổ vào dropdown bộ lọc danh mục sách.
     * Đặt `skipAuth: true` để đọc công khai mà không bị ảnh hưởng bởi token cũ trong localStorage.
     * @param {Object} params - Tham số truy vấn tùy chọn
     * @returns {Promise<Object>} Phản hồi chứa mảng danh sách Nhà Xuất Bản
     */
    async getAll(params = {}) {
        return (await this.api.get("/", { params, skipAuth: true })).data;
    }

    /**
     * Lấy thông tin chi tiết một Nhà Xuất Bản theo ID hoặc `MaNXB`.
     * @param {string} id - Định danh nhà xuất bản
     * @returns {Promise<Object>} Phản hồi chứa thông tin NXB
     */
    async get(id) {
        return (await this.api.get(`/${id}`, { skipAuth: true })).data;
    }
}

export default new NhaXuatBanService();
