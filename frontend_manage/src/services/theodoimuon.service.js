/**
 * =========================================================================================
 * SERVICE QUẢN LÝ PHIẾU THEO DÕI MƯỢN SÁCH (THEO DOI MUON SERVICE)
 * =========================================================================================
 * Giao tiếp với `/api/theodoimuonsach` để thực thi toàn bộ vòng đời xử lý phiếu mượn tại thư viện:
 * 1. Tạo phiếu mượn trực tiếp tại quầy (`dangKyMuon`).
 * 2. Duyệt phiếu đăng ký trực tuyến (`duyet`): chuyển trạng thái từ `ChoDuyet` -> `ChoNhan`,
 *    trừ tạm tồn kho `SoQuyen - 1` và giữ sách tại quầy trong tối đa 3 ngày (`HanNhanSach`).
 * 3. Xác nhận bàn giao sách tại quầy (`giaoSach`): chuyển trạng thái từ `ChoNhan` -> `DangMuon`
 *    và bắt đầu tính thời hạn mượn tiêu chuẩn 14 ngày (`NgayHenTra`).
 * 4. Từ chối yêu cầu mượn (`tuChoi`): chuyển sang `TuChoi` kèm lý do và hoàn lại tồn kho nếu đã giữ sách.
 * 5. Xác nhận độc giả trả sách (`xacNhanTra`): chuyển sang `DaTra`, cộng hoàn lại `SoQuyen + 1`,
 *    và tự động kiểm tra nếu trả trễ hạn thì ghi nhận +1 lần vi phạm (đủ 3 lần sẽ vào `DanhSachDen`).
 * 6. Lập biên bản báo mất sách (`baoMat`): chuyển sang `MatSach`, giữ nguyên tồn kho đã trừ,
 *    tăng +1 lần vi phạm và kích hoạt quy trình bồi thường (200% giá bìa + phí phạt trễ hạn nếu có).
 * =========================================================================================
 */
import createApiClient from "./api.service";

class TheoDoiMuonService {
    constructor(baseUrl = "/api/theodoimuonsach") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Lấy danh sách tất cả phiếu theo dõi mượn sách (hỗ trợ lọc theo trạng thái, mã độc giả, mã sách).
     * @param {Object} params - Tham số truy vấn
     */
    async getAll(params = {}) {
        return (await this.api.get("/", { params })).data;
    }

    /**
     * Lấy chi tiết một phiếu mượn theo ObjectId.
     * @param {string} id - ObjectId của phiếu mượn
     */
    async get(id) {
        return (await this.api.get(`/${id}`)).data;
    }

    /**
     * Tạo mới phiếu mượn sách trực tiếp tại quầy cho độc giả.
     * @param {Object} data - Gồm `{ MaDocGia, MaSach, NgayMuon, NgayHenTra }`
     */
    async dangKyMuon(data) {
        return (await this.api.post("/", data)).data;
    }

    /**
     * Duyệt đơn đăng ký mượn sách (`ChoDuyet` -> `ChoNhan`), giữ sách tại quầy 3 ngày cho độc giả đến nhận.
     * @param {string} id - ObjectId của phiếu mượn
     */
    async duyet(id) {
        return (await this.api.put(`/${id}/duyet`)).data;
    }

    /**
     * Xác nhận độc giả đã đến quầy nhận sách (`ChoNhan` -> `DangMuon`), ấn định hạn trả 14 ngày.
     * @param {string} id - ObjectId của phiếu mượn
     */
    async giaoSach(id) {
        return (await this.api.put(`/${id}/giao-sach`)).data;
    }

    /**
     * Từ chối phiếu đăng ký mượn sách kèm lý do (`ChoDuyet`/`ChoNhan` -> `TuChoi`).
     * @param {string} id - ObjectId của phiếu mượn
     * @param {string} lyDo - Lý do từ chối
     */
    async tuChoi(id, lyDo) {
        return (await this.api.put(`/${id}/tu-choi`, { lyDo })).data;
    }

    /**
     * Xác nhận độc giả đã trả sách tại quầy (`DangMuon` -> `DaTra`, hoàn lại `SoQuyen + 1`).
     * @param {string} id - ObjectId của phiếu mượn
     */
    async xacNhanTra(id) {
        return (await this.api.put(`/${id}/tra-sach`)).data;
    }

    /**
     * Lập biên bản ghi nhận độc giả làm mất sách (`DangMuon` -> `MatSach`, tính phí đền bù & cộng lỗi vi phạm).
     * @param {string} id - ObjectId của phiếu mượn
     * @param {string} ghiChu - Ghi chú tình trạng/biên bản mất sách
     */
    async baoMat(id, ghiChu) {
        return (await this.api.put(`/${id}/bao-mat`, { ghiChu })).data;
    }

    /**
     * Xóa bản ghi phiếu mượn (chỉ áp dụng cho các phiếu đã đóng/hủy theo quy định hệ thống).
     * @param {string} id - ObjectId của phiếu mượn
     */
    async delete(id) {
        return (await this.api.delete(`/${id}`)).data;
    }
}

export default new TheoDoiMuonService();
