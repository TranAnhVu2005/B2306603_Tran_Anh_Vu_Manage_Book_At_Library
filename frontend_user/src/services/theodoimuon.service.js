/**
 * =========================================================================================
 * SERVICE THEO DÕI MƯỢN SÁCH (THEODOIMUON SERVICE - FRONTEND_USER)
 * =========================================================================================
 * Quản lý toàn bộ nghiệp vụ mượn-trả sách dành cho Độc giả (`USER`):
 *  - Xem danh sách lịch sử phiếu mượn của bản thân (`getAll`).
 *  - Đăng ký mượn sách trực tuyến (`dangKyMuon` - tạo phiếu trạng thái `"Chờ duyệt"` và giữ chỗ tồn kho).
 *  - Hủy yêu cầu mượn khi phiếu còn đang ở trạng thái `"Chờ duyệt"` (`huy` - hoàn lại tồn kho `SoQuyen`).
 *  - Gia hạn thời gian mượn thêm 7 ngày khi sách đang mượn và chưa quá hạn (`giaHan` - tối đa 1 lần/phiếu).
 *  - Chủ động khai báo mất sách và chọn thanh toán bồi thường trực tiếp tại quầy (`baoMatDocGia`).
 * =========================================================================================
 */
import createApiClient from "./api.service";

class TheoDoiMuonService {
    /**
     * Khởi tạo Axios client cho tài nguyên Theo dõi mượn sách (`/api/theodoimuonsach`).
     * @param {string} baseUrl - Đường dẫn API theo dõi mượn sách
     */
    constructor(baseUrl = "/api/theodoimuonsach") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy danh sách phiếu mượn (Backend tự động lọc theo `MaDocGia` trong JWT của độc giả đang đăng nhập).
     * @param {Object} params - Tham số lọc theo trạng thái hoặc phân trang
     * @returns {Promise<Object>} Danh sách phiếu mượn kèm thông tin sách đã join
     */
    async getAll(params = {}) {
        return (await this.api.get("/", { params })).data;
    }

    /**
     * Lấy chi tiết một phiếu mượn theo `_id`.
     * @param {string} id - `_id` của phiếu mượn
     * @returns {Promise<Object>} Chi tiết phiếu mượn
     */
    async get(id) {
        return (await this.api.get(`/${id}`)).data;
    }

    /**
     * Gửi yêu cầu đăng ký mượn sách mới.
     * Backend sẽ kiểm tra các ràng buộc: thẻ độc giả `HoatDong` (không bị `Khoa` hay `DanhSachDen`),
     * tổng số sách đang giữ/chờ duyệt < 3 cuốn, không mượn trùng đầu sách đang giữ, và `SoQuyen > 0`.
     * @param {Object} data - Dữ liệu đăng ký gồm `{ MaDocGia, MaSach, NgayMuon, HanTra }`
     * @returns {Promise<Object>} Phiếu mượn vừa tạo ở trạng thái `"Chờ duyệt"`
     */
    async dangKyMuon(data) {
        return (await this.api.post("/", data)).data;
    }

    /**
     * Độc giả tự hủy phiếu đăng ký mượn khi phiếu đang ở trạng thái `"Chờ duyệt"`.
     * @param {string} id - `_id` của phiếu mượn cần hủy
     * @returns {Promise<Object>} Kết quả hủy phiếu và hoàn tồn kho
     */
    async huy(id) {
        return (await this.api.put(`/${id}/huy`)).data;
    }

    /**
     * Độc giả yêu cầu gia hạn thêm 7 ngày cho phiếu đang ở trạng thái `"Đang mượn"` (chưa quá hạn và chưa từng gia hạn).
     * @param {string} id - `_id` của phiếu mượn cần gia hạn
     * @returns {Promise<Object>} Phiếu mượn với `HanTra` mới
     */
    async giaHan(id) {
        return (await this.api.put(`/${id}/gia-han`)).data;
    }

    /**
     * Độc giả chủ động báo mất sách và đăng ký nộp tiền bồi thường trực tiếp tại quầy thư viện.
     * @param {string} id - `_id` của phiếu mượn bị mất sách
     * @param {string} ghiChu - Ghi chú trình bày lý do mất sách / hẹn ngày lên quầy đền bù
     * @returns {Promise<Object>} Kết quả ghi nhận báo mất
     */
    async baoMatDocGia(id, ghiChu) {
        return (await this.api.put(`/${id}/bao-mat-doc-gia`, { ghiChu })).data;
    }
}

export default new TheoDoiMuonService();
