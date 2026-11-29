/**
 * =========================================================================================
 * SERVICE QUẢN LÝ GIAO DỊCH ĐỀN BÙ MẤT SÁCH (PAYOS & DIRECT COMPENSATION SERVICE)
 * =========================================================================================
 * Giao tiếp với `/api/payment/payos` để hỗ trợ Thủ thư (`STAFF`) và Quản trị viên (`ADMIN`)
 * theo dõi, đối soát và phê duyệt các giao dịch bồi thường mất sách trên màn hình `ManagerBorrows.vue`:
 * - Lấy danh sách giao dịch đền bù (cả phương thức chuyển khoản QR PayOS lẫn nộp tiền mặt trực tiếp tại quầy).
 * - Duyệt xác nhận hoàn tất đền bù (`approve`) hoặc từ chối giao dịch (`reject`) kèm lý do.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class PayosService {
    constructor(baseUrl = "/api/payment/payos") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy danh sách toàn bộ giao dịch đền bù mất sách (hỗ trợ lọc theo trạng thái/phương thức).
     * @param {Object} params - Tham số truy vấn
     */
    async getTransactions(params = {}) {
        return (await this.api.get("/transactions", { params })).data;
    }

    /**
     * Tra cứu thông tin giao dịch đền bù gắn với một mã phiếu mượn cụ thể.
     * @param {string} borrowId - ObjectId của phiếu mượn (`theodoimuonsach`)
     */
    async getByBorrowId(borrowId) {
        return (await this.api.get(`/borrow/${borrowId}`)).data;
    }

    /**
     * Thủ thư/Admin xác nhận đã thu tiền hoặc duyệt giao dịch đền bù mất sách thành công (`PUT /transactions/:id/approve`).
     * @param {string} id - ObjectId của giao dịch đền bù
     */
    async approve(id) {
        return (await this.api.put(`/transactions/${id}/approve`, {})).data;
    }

    /**
     * Thủ thư/Admin từ chối yêu cầu xác nhận đền bù mất sách kèm lý do (`PUT /transactions/:id/reject`).
     * @param {string} id - ObjectId của giao dịch đền bù
     * @param {string} lyDo - Lý do từ chối giao dịch
     */
    async reject(id, lyDo) {
        return (await this.api.put(`/transactions/${id}/reject`, { lyDo })).data;
    }
}

export default new PayosService();
