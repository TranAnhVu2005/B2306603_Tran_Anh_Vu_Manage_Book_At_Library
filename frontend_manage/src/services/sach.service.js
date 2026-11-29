/**
 * =========================================================================================
 * SERVICE QUẢN LÝ KHO SÁCH (SACH SERVICE)
 * =========================================================================================
 * Giao tiếp với `/api/sach` để thực hiện các nghiệp vụ liên quan đến đầu sách:
 * - Tra cứu danh sách và chi tiết sách công khai (`skipAuth: true`) cho màn hình `ManagerCatalog` & `ManagerBookDetail`.
 * - Khi Admin xem danh sách sách đã xóa mềm (`params.includeDeleted`), gửi kèm JWT để Backend xác thực quyền `ADMIN`.
 * - Thêm sách mới (`create`), cập nhật thông tin & ảnh bìa sách qua Cloudinary (`update`),
 *   xóa mềm sách (`delete` -> đặt `deleted = true`) và khôi phục sách đã xóa mềm (`restore` - chỉ ADMIN).
 * =========================================================================================
 */
import createApiClient from "./api.service";

class SachService {
    constructor(baseUrl = "/api/sach") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy danh sách đầu sách trong kho.
     * Nếu không yêu cầu `includeDeleted`, dùng `skipAuth: true` như truy vấn danh mục công khai;
     * nếu có `includeDeleted`, giữ nguyên JWT header để Backend kiểm tra quyền ADMIN.
     * @param {Object} params - Tham số tìm kiếm, lọc thể loại/NXB hoặc `includeDeleted`
     */
    async getAll(params = {}) {
        return (await this.api.get("/", { params, skipAuth: !params?.includeDeleted })).data;
    }

    /**
     * Lấy thông tin chi tiết của một đầu sách theo ObjectId hoặc MaSach.
     * @param {string} id - Định danh đầu sách
     */
    async get(id) {
        return (await this.api.get(`/${id}`, { skipAuth: true })).data;
    }

    /**
     * Thêm đầu sách mới vào kho (hỗ trợ `FormData` để tải tệp ảnh bìa lên Cloudinary qua Backend).
     * @param {Object|FormData} data - Thông tin sách (`TenSach`, `MaTheLoai`, `DonGia`, `SoQuyen`, `NamXuatBan`, `MaNXB`, `TacGia`, `MoTa`, `HinhAnh`)
     */
    async create(data) {
        const isFormData = data instanceof FormData;
        return (await this.api.post("/", data, {
            headers: isFormData ? { "Content-Type": "multipart/form-data" } : {}
        })).data;
    }

    /**
     * Cập nhật thông tin đầu sách và ảnh bìa.
     * @param {string} id - ObjectId của đầu sách
     * @param {Object|FormData} data - Dữ liệu cập nhật
     */
    async update(id, data) {
        const isFormData = data instanceof FormData;
        return (await this.api.put(`/${id}`, data, {
            headers: isFormData ? { "Content-Type": "multipart/form-data" } : {}
        })).data;
    }

    /**
     * Xóa mềm một đầu sách (`DELETE /api/sach/:id` -> đánh dấu `deleted = true`, ghi Nhật ký kiểm toán).
     * @param {string} id - ObjectId của đầu sách
     */
    async delete(id) {
        return (await this.api.delete(`/${id}`)).data;
    }

    /**
     * Khôi phục đầu sách đã bị xóa mềm (`PUT /api/sach/:id/restore` - chỉ ADMIN).
     * @param {string} id - ObjectId của đầu sách
     */
    async restore(id) {
        return (await this.api.put(`/${id}/restore`)).data;
    }
}

export default new SachService();
