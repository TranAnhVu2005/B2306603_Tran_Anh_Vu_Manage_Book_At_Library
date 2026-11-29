/**
 * =========================================================================================
 * SERVICE HỒ SƠ ĐỘC GIẢ (DOCGIA SERVICE)
 * =========================================================================================
 * Phục vụ các thao tác đọc và cập nhật thông tin cá nhân của Độc giả (`USER`) tại trang `/profile`.
 *
 * Quy tắc phân quyền & bảo mật (theo đặc tả mục 5 AGENTS.md):
 * - `PUT /api/docgia/:id` yêu cầu JWT loại `reader` và chỉ cho phép chủ tài khoản tự cập nhật
 *   đúng hồ sơ của chính mình.
 * - Chỉ cho phép sửa các trường thông tin cá nhân (`HoLot`, `Ten`, `NgaySinh`, `Phai`, `DiaChi`,
 *   `DienThoai` và file `Avatar` tải lên qua Cloudinary); không cho phép tự sửa `MaDocGia`,
 *   `TrangThai`, `SoLanViPham` hoặc `VaiTro`.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class DocGiaService {
    /**
     * Khởi tạo Axios client cho tài nguyên Độc giả (`/api/docgia`).
     * @param {string} baseUrl - Đường dẫn API độc giả
     */
    constructor(baseUrl = "/api/docgia") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy thông tin chi tiết của một độc giả theo ObjectId.
     * @param {string} id - `_id` của độc giả
     * @returns {Promise<Object>} Phản hồi chứa dữ liệu hồ sơ độc giả
     */
    async get(id) {
        return (await this.api.get(`/${id}`)).data;
    }

    /**
     * Cập nhật hồ sơ cá nhân của độc giả.
     * Tự động nhận diện nếu `data` là `FormData` (khi có đính kèm tệp ảnh đại diện `Avatar`)
     * để chuyển Header sang `multipart/form-data`.
     * @param {string} id - `_id` của độc giả đang đăng nhập
     * @param {Object|FormData} data - Dữ liệu hồ sơ cập nhật
     * @returns {Promise<Object>} Phản hồi chứa hồ sơ độc giả sau khi cập nhật
     */
    async update(id, data) {
        const isFormData = data instanceof FormData;
        return (await this.api.put(`/${id}`, data, {
            headers: isFormData ? { "Content-Type": "multipart/form-data" } : {}
        })).data;
    }
}

export default new DocGiaService();
