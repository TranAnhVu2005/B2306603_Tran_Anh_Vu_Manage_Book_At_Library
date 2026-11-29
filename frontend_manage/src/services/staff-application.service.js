/**
 * =========================================================================================
 * SERVICE QUẢN LÝ HỒ SƠ ỨNG TUYỂN NHÂN VIÊN (STAFF APPLICATION SERVICE)
 * =========================================================================================
 * Giao tiếp với `/api/yeu-cau-nhan-vien` để phục vụ Quản trị viên (`ADMIN`) trên màn hình
 * `AdminStaffApplications.vue`:
 * - Xem toàn bộ danh sách hồ sơ đăng ký làm nhân viên thư viện.
 * - Phê duyệt hồ sơ (`approve` -> tự động khởi tạo tài khoản `STAFF` chính thức trong collection `nhanvien`).
 * - Từ chối hồ sơ (`reject`) kèm theo lý do cụ thể để ứng viên tra cứu được.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class StaffApplicationService {
    constructor() { this.api = createApiClient("/api/yeu-cau-nhan-vien"); }
    /** Lấy danh sách tất cả đơn đăng ký ứng tuyển nhân viên */
    async getAll() { return (await this.api.get("/")).data?.data || []; }
    /** Phê duyệt đơn ứng tuyển -> tạo tài khoản STAFF chính thức */
    async approve(id) { return (await this.api.put(`/${id}/approve`)).data; }
    /** Từ chối đơn ứng tuyển kèm lý do (`LyDoTuChoi`) */
    async reject(id, LyDoTuChoi) { return (await this.api.put(`/${id}/reject`, { LyDoTuChoi })).data; }
}

export default new StaffApplicationService();
