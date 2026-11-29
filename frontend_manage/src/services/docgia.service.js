/**
 * =========================================================================================
 * SERVICE QUẢN LÝ ĐỘC GIẢ (DOC GIA SERVICE - FRONTEND MANAGE)
 * =========================================================================================
 * Giao tiếp với `/api/docgia` để phục vụ các nghiệp vụ quản lý độc giả trên Cổng Quản Lý:
 * - Tra cứu danh sách/chi tiết độc giả (phục vụ tạo phiếu mượn tại quầy hoặc quản trị tài khoản).
 * - Phân biệt rạch ròi 2 cơ chế khóa thẻ theo quy chuẩn nghiệp vụ:
 *   1. Khóa khẩn cấp (`lock` / `unblock`): Đổi trạng thái sang `Khoa` hoặc mở khóa. Khi mở khóa `Khoa`,
 *      hệ thống giữ nguyên `SoLanViPham` (nếu đã đủ 3 lần vi phạm thì chuyển về `DanhSachDen`).
 *   2. Xét gỡ Danh sách đen (`reinstate` - chỉ dành cho ADMIN): Xét duyệt khôi phục thẻ từ trạng thái
 *      `DanhSachDen` về `HoatDong`, đặt lại `SoLanViPham = 0` cho chu kỳ mới và ghi Nhật ký kiểm toán.
 * - Hỗ trợ xóa mềm (`delete`) và khôi phục tài khoản độc giả đã xóa mềm (`restore`) cho ADMIN.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class DocGiaService {
    constructor(baseUrl = "/api/docgia") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy danh sách độc giả (hỗ trợ truyền `{ includeDeleted: true }` khi Admin xem mục Đã xóa mềm).
     * @param {Object} params - Tham số truy vấn/lọc
     */
    async getAll(params = {}) {
        return (await this.api.get("/", { params })).data;
    }

    /**
     * Lấy thông tin chi tiết của một độc giả theo ObjectId hoặc MaDocGia.
     * @param {string} id - Định danh độc giả
     */
    async get(id) {
        return (await this.api.get(`/${id}`)).data;
    }

    /**
     * Tạo mới hồ sơ độc giả.
     * @param {Object} data - Dữ liệu độc giả mới
     */
    async create(data) {
        return (await this.api.post("/", data)).data;
    }

    /**
     * Cập nhật thông tin hồ sơ độc giả (hỗ trợ cả JSON và `multipart/form-data` khi kèm ảnh đại diện).
     * @param {string} id - ObjectId của độc giả
     * @param {Object|FormData} data - Dữ liệu cập nhật
     */
    async update(id, data) {
        const isFormData = data instanceof FormData;
        return (await this.api.put(`/${id}`, data, {
            headers: isFormData ? { "Content-Type": "multipart/form-data" } : {}
        })).data;
    }

    /**
     * Khóa thẻ khẩn cấp (`PUT /api/docgia/:id/lock`) -> chuyển `TrangThai` sang `Khoa`.
     * @param {string} id - ObjectId của độc giả
     */
    async lock(id) {
        return (await this.api.put(`/${id}/lock`)).data;
    }

    /**
     * Mở khóa thẻ khẩn cấp (`PUT /api/docgia/:id/unblock`).
     * Lưu ý: Không reset `SoLanViPham`; nếu độc giả đã có >= 3 lần vi phạm thì trạng thái sau mở khóa là `DanhSachDen`.
     * @param {string} id - ObjectId của độc giả
     */
    async unblock(id) {
        return (await this.api.put(`/${id}/unblock`)).data;
    }

    /**
     * Xét duyệt gỡ Danh sách đen (`PUT /api/docgia/:id/reinstate` - chỉ ADMIN).
     * Đưa trạng thái từ `DanhSachDen` về `HoatDong`, reset `SoLanViPham = 0` và ghi log kiểm toán trước/sau.
     * @param {string} id - ObjectId của độc giả
     */
    async reinstate(id) {
        return (await this.api.put(`/${id}/reinstate`)).data;
    }

    /**
     * Xóa mềm tài khoản độc giả (`DaXoa = true`, lưu `ThoiGianXoa`, `MaNguoiXoa`) và thu hồi phiên đăng nhập.
     * @param {string} id - ObjectId của độc giả
     */
    async delete(id) {
        return (await this.api.delete(`/${id}`)).data;
    }

    /**
     * Khôi phục tài khoản độc giả đã bị xóa mềm (`PUT /api/docgia/:id/restore` - chỉ ADMIN).
     * @param {string} id - ObjectId của độc giả
     */
    async restore(id) {
        return (await this.api.put(`/${id}/restore`)).data;
    }
}

export default new DocGiaService();
