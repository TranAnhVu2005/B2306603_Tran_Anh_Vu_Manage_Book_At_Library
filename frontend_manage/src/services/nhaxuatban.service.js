/**
 * =========================================================================================
 * SERVICE QUẢN LÝ NHÀ XUẤT BẢN (NHA XUAT BAN SERVICE)
 * =========================================================================================
 * Giao tiếp với `/api/nhaxuatban` để phục vụ:
 * - Đọc danh mục Nhà xuất bản công khai (`skipAuth: true`) hiển thị trên bộ lọc sách và form sách.
 * - Thực hiện các thao tác thêm mới (`create`), chỉnh sửa (`update`) và xóa (`delete`) Nhà xuất bản
 *   trên màn hình `ManagerPublishers.vue` (yêu cầu JWT quyền `STAFF` hoặc `ADMIN`).
 * =========================================================================================
 */
import createApiClient from "./api.service";

class NhaXuatBanService {
    constructor(baseUrl = "/api/nhaxuatban") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy toàn bộ danh sách Nhà xuất bản (chế độ công khai `skipAuth: true`).
     * @param {Object} params - Tham số lọc (nếu có)
     */
    async getAll(params = {}) {
        return (await this.api.get("/", { params, skipAuth: true })).data;
    }

    /**
     * Lấy chi tiết một Nhà xuất bản theo ObjectId hoặc MaNXB.
     * @param {string} id - Định danh Nhà xuất bản
     */
    async get(id) {
        return (await this.api.get(`/${id}`, { skipAuth: true })).data;
    }

    /**
     * Tạo mới một Nhà xuất bản (mã `MaNXB` có thể để hệ thống tự sinh hoặc nhập theo quy chuẩn).
     * @param {Object} data - Gồm `{ MaNXB, TenNXB, DiaChi }`
     */
    async create(data) {
        return (await this.api.post("/", data)).data;
    }

    /**
     * Cập nhật thông tin `TenNXB`, `DiaChi` của Nhà xuất bản.
     * @param {string} id - ObjectId của Nhà xuất bản
     * @param {Object} data - Dữ liệu cập nhật
     */
    async update(id, data) {
        return (await this.api.put(`/${id}`, data)).data;
    }

    /**
     * Xóa Nhà xuất bản (Backend sẽ từ chối nếu NXB đang có sách tham chiếu để bảo toàn toàn vẹn dữ liệu).
     * @param {string} id - ObjectId của Nhà xuất bản
     */
    async delete(id) {
        return (await this.api.delete(`/${id}`)).data;
    }
}

export default new NhaXuatBanService();
