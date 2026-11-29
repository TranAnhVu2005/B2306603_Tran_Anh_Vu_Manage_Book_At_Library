/**
 * =========================================================================================
 * SERVICE QUẢN LÝ NHÂN VIÊN (NHAN VIEN SERVICE)
 * =========================================================================================
 * Giao tiếp với `/api/nhanvien` phục vụ:
 * - Nhân viên / Quản trị viên tự cập nhật hồ sơ cá nhân của chính mình (`PUT /api/nhanvien/:id`
 *   với whitelist trường `HoTenNV`, `SoDienThoai`, `DiaChi` và ảnh đại diện).
 * - Quản trị viên (`ADMIN`) quản lý danh sách nhân sự: xem danh sách, khóa/mở khóa tài khoản nhân viên,
 *   xóa mềm (`deleted = true`) và khôi phục tài khoản nhân viên đã xóa mềm.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class NhanVienService {
    constructor(baseUrl = "/api/nhanvien") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy danh sách nhân viên (Admin có thể truyền `{ includeDeleted: true }` để xem nhân viên đã xóa mềm).
     * @param {Object} params - Tham số lọc truy vấn
     */
    async getAll(params = {}) {
        return (await this.api.get("/", { params })).data;
    }

    /**
     * Cập nhật hồ sơ cá nhân của nhân viên đang đăng nhập (`HoTenNV`, `SoDienThoai`, `DiaChi`, `Avatar`).
     * Không cho phép tự ý thay đổi `MSNV`, `ChucVu` hay `MatKhau` qua endpoint này.
     * @param {string} id - ObjectId của nhân viên
     * @param {Object|FormData} data - Dữ liệu hồ sơ cần cập nhật
     */
    async update(id, data) {
        const isFormData = data instanceof FormData;
        return (await this.api.put(`/${id}`, data, {
            headers: isFormData ? { "Content-Type": "multipart/form-data" } : {}
        })).data;
    }

    /**
     * Khóa tài khoản nhân viên kèm lý do (`PUT /api/nhanvien/:id/lock` - chỉ ADMIN).
     * @param {string} id - ObjectId của nhân viên
     * @param {string} LyDo - Lý do khóa tài khoản
     */
    async lockAccount(id, LyDo) {
        return (await this.api.put(`/${id}/lock`, { LyDo })).data;
    }

    /**
     * Mở khóa tài khoản nhân viên (`PUT /api/nhanvien/:id/unlock` - chỉ ADMIN).
     * @param {string} id - ObjectId của nhân viên
     * @param {string} LyDo - Ghi chú/lý do mở khóa
     */
    async unlockAccount(id, LyDo) {
        return (await this.api.put(`/${id}/unlock`, { LyDo })).data;
    }

    /**
     * Xóa mềm tài khoản nhân viên (`DELETE /api/nhanvien/:id` - chỉ ADMIN).
     * @param {string} id - ObjectId của nhân viên
     */
    async delete(id) {
        return (await this.api.delete(`/${id}`)).data;
    }

    /**
     * Khôi phục tài khoản nhân viên đã xóa mềm (`PUT /api/nhanvien/:id/restore` - chỉ ADMIN).
     * @param {string} id - ObjectId của nhân viên
     */
    async restore(id) {
        return (await this.api.put(`/${id}/restore`)).data;
    }
}

export default new NhanVienService();
