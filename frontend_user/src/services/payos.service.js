/**
 * =========================================================================================
 * SERVICE THANH TOÁN ĐỀN BÙ MẤT SÁCH QUA CỔNG PAYOS (PAYOS SERVICE)
 * =========================================================================================
 * Phục vụ quy trình bồi thường mất sách trực tuyến bằng mã VietQR / chuyển khoản ngân hàng
 * tự động qua cổng thanh toán PayOS tại trang Hồ sơ độc giả (`/profile`):
 *  - Khởi tạo link thanh toán và mã VietQR theo công thức: `DonGia + 20.000đ` phí xử lý.
 *  - Kiểm tra thông tin giao dịch gắn với một phiếu mượn cụ thể (`getByBorrowId`).
 *  - Đồng bộ trạng thái đơn hàng (`syncOrder`) khi polling hoặc khi độc giả bấm "Kiểm tra thanh toán ngay".
 *  - Lấy lịch sử giao dịch bồi thường của độc giả (`getTransactions`).
 * =========================================================================================
 */
import createApiClient from "./api.service";

class PayosService {
    /**
     * Khởi tạo Axios client cho phân hệ thanh toán PayOS (`/api/payment/payos`).
     * @param {string} baseUrl - Đường dẫn API PayOS
     */
    constructor(baseUrl = "/api/payment/payos") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Tạo yêu cầu thanh toán PayOS mới cho một phiếu mượn cần đền bù mất sách.
     * @param {Object} payload - Dữ liệu gồm `{ borrowId, ghiChu }`
     * @returns {Promise<Object>} Thông tin phiên thanh toán (QR code, checkoutUrl, số tài khoản, số tiền, orderCode)
     */
    async createPayment(payload) {
        return (await this.api.post("/create", payload)).data;
    }

    /**
     * Tra cứu thông tin giao dịch PayOS hiện tại của một phiếu mượn.
     * @param {string} borrowId - `_id` của phiếu mượn (`theodoimuonsach`)
     * @returns {Promise<Object>} Dữ liệu giao dịch PayOS tương ứng
     */
    async getByBorrowId(borrowId) {
        return (await this.api.get(`/borrow/${borrowId}`)).data;
    }

    /**
     * Gửi xác nhận đã chuyển khoản cho một phiếu mượn kèm ghi chú (nếu có).
     * @param {string} borrowId - `_id` của phiếu mượn
     * @param {string} ghiChu - Ghi chú bổ sung của độc giả
     * @returns {Promise<Object>} Kết quả xác nhận
     */
    async confirmTransfer(borrowId, ghiChu = "") {
        const body = ghiChu ? { ghiChu } : {};
        return (await this.api.put(`/borrow/${borrowId}/confirm`, body)).data;
    }

    /**
     * Chủ động yêu cầu Backend đối soát (pull/sync) trạng thái đơn hàng `orderCode` trực tiếp với máy chủ PayOS.
     * Được gọi định kỳ mỗi 4 giây (polling) khi modal QR đang mở hoặc khi độc giả bấm nút kiểm tra thủ công.
     * @param {number|string} orderCode - Mã đơn hàng PayOS
     * @returns {Promise<Object>} Trạng thái giao dịch mới nhất (`PAID`, `PENDING`, `CANCELLED`, `EXPIRED`)
     */
    async syncOrder(orderCode) {
        return (await this.api.post(`/order/${orderCode}/sync`, {})).data;
    }

    /**
     * Lấy danh sách lịch sử các giao dịch thanh toán đền bù mất sách của độc giả hiện tại.
     * @param {Object} params - Tham số lọc/phân trang tùy chọn
     * @returns {Promise<Object>} Danh sách giao dịch
     */
    async getTransactions(params = {}) {
        return (await this.api.get("/transactions", { params })).data;
    }
}

export default new PayosService();
