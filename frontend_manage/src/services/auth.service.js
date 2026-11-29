/**
 * =========================================================================================
 * SERVICE XÁC THỰC FRONTEND CỔNG QUẢN LÝ (AUTH SERVICE - FRONTEND MANAGE)
 * =========================================================================================
 * Quản lý toàn bộ vòng đời phiên đăng nhập phía Client cho Nhân viên (`STAFF`) và Quản trị viên (`ADMIN`):
 *  - Gọi API đăng nhập nhân sự bằng Số điện thoại & Mật khẩu (`POST /api/auth/staff-login`).
 *  - Gửi đơn đăng ký ứng tuyển nhân viên mới và tra cứu trạng thái xét duyệt hồ sơ (`/api/yeu-cau-nhan-vien`).
 *  - Lưu trữ độc lập JWT token và thông tin nhân viên trong `localStorage` của origin cổng 3002
 *    (tách biệt hoàn toàn với phiên của độc giả ở cổng 3001).
 *  - Phát sự kiện toàn cục `auth-user-updated` để `AppHeader` và các component tự động đồng bộ giao diện.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class AuthService {
    /**
     * Khởi tạo client gọi API xác thực (`/api/auth`) và API hồ sơ ứng tuyển nhân viên (`/api/yeu-cau-nhan-vien`).
     */
    constructor(baseUrl = "/api/auth") {
        this.api = createApiClient(baseUrl);
        this.staffApplicationApi = createApiClient("/api/yeu-cau-nhan-vien");
    }

    /**
     * Đăng nhập nhân viên bằng số điện thoại và mật khẩu.
     * Lưu JWT token và thông tin user vào localStorage.
     * @param {string} phone - Số điện thoại đăng ký của nhân viên/Admin
     * @param {string} password - Mật khẩu đăng nhập
     */
    async login(phone, password) {
        const response = await this.api.post("/staff-login", { phone, password });
        if (response.data) {
            if (response.data.token) {
                localStorage.setItem("token", response.data.token);
            }
            if (response.data.data) {
                this.setUser(response.data.data);
            }
        }
        return response.data;
    }

    /**
     * Nộp hồ sơ đăng ký làm nhân viên thư viện (chờ Admin xét duyệt).
     * @param {Object} data - Thông tin ứng viên (HoTenNV, SoDienThoai, DiaChi, MatKhau)
     */
    async registerStaff(data) {
        return (await this.staffApplicationApi.post("/", data)).data;
    }

    /**
     * Tra cứu trạng thái hồ sơ ứng tuyển nhân viên bằng số điện thoại và mật khẩu đã đăng ký.
     * @param {Object} data - Gồm `{ phone, password }` hoặc `{ SoDienThoai, MatKhau }`
     */
    async lookupStaffApplication(data) {
        return (await this.staffApplicationApi.post("/status", data)).data;
    }

    /**
     * Đăng xuất: gọi API thu hồi phiên (blacklist JWT trên server) và xóa sạch dữ liệu phiên ở localStorage.
     */
    async logout() {
        try {
            if (this.getToken()) await this.api.post("/logout");
        } catch (_) {
            // Local sign-out must still complete when the API is unavailable.
        } finally {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            // Phát sự kiện để Header cập nhật lại trạng thái chưa đăng nhập ngay lập tức
            window.dispatchEvent(new CustomEvent("auth-user-updated", { detail: null }));
        }
    }

    /**
     * Lấy thông tin user đang đăng nhập từ localStorage.
     * @returns {Object|null} Dữ liệu user hoặc null nếu chưa đăng nhập
     */
    getUser() {
        try {
            const data = localStorage.getItem("user");
            return data ? JSON.parse(data) : null;
        } catch (e) {
            return null;
        }
    }

    /**
     * Lấy tên hiển thị ưu tiên của người dùng hiện tại (`HoTenNV` đối với nhân sự).
     * @param {Object|null} user - Đối tượng user trong phiên
     * @returns {string} Tên hiển thị trên Header/Profile
     */
    getDisplayName(user = this.getUser()) {
        if (!user) return "";
        return user.HoTenNV ||
            [user.HoLot, user.Ten].filter(Boolean).join(" ") ||
            user.MSNV ||
            user.MaDocGia ||
            "";
    }

    /**
     * Lấy mã định danh của tài khoản đang đăng nhập (`MSNV` hoặc số điện thoại).
     * @param {Object|null} user - Đối tượng user trong phiên
     * @returns {string}
     */
    getIdentifier(user = this.getUser()) {
        return user?.MSNV || user?.MaDocGia || user?.DienThoai || user?.SoDienThoai || "";
    }

    /**
     * Xác định vai trò chuẩn hóa (`ADMIN`, `STAFF`, hoặc `USER`) dựa trên trường `ChucVu` của hồ sơ nhân sự.
     * @param {Object|null} user - Đối tượng user trong phiên
     * @returns {string|null}
     */
    getRole(user = this.getUser()) {
        if (!user) return null;
        if (user.ChucVu === "ADMIN") return "ADMIN";
        if (user.ChucVu === "STAFF") return "STAFF";
        if (user.ChucVu) return null;
        return "USER";
    }

    /**
     * Lấy số điện thoại của tài khoản hiện tại.
     * @param {Object|null} user - Đối tượng user trong phiên
     * @returns {string}
     */
    getPhone(user = this.getUser()) {
        return user?.DienThoai || user?.SoDienThoai || "";
    }

    /**
     * Lưu thông tin hồ sơ người dùng vào `localStorage` và phát sự kiện đồng bộ UI toàn cục.
     * @param {Object} user - Dữ liệu hồ sơ nhân viên vừa đăng nhập hoặc vừa cập nhật
     */
    setUser(user) {
        localStorage.setItem("user", JSON.stringify(user));
        window.dispatchEvent(new CustomEvent("auth-user-updated", { detail: user }));
    }

    /**
     * Kiểm tra xem đối tượng user có phải là hồ sơ Độc giả không.
     */
    isReader(user = this.getUser()) {
        return Boolean(user?.MaDocGia);
    }

    /**
     * Lấy JWT token hiện tại từ localStorage.
     * @returns {string|null}
     */
    getToken() {
        return localStorage.getItem("token") || null;
    }

    /**
     * Kiểm tra xem người dùng đã đăng nhập chưa (có cả token lẫn user data).
     */
    isLoggedIn() {
        return !!(this.getToken() && this.getUser());
    }

    /**
     * Kiểm tra người dùng có phải Nhân viên (`STAFF`) hoặc Quản trị viên (`ADMIN`) hợp lệ không.
     */
    isStaffOrAdmin(user = this.getUser()) {
        const role = this.getRole(user);
        return Boolean(user?.ChucVu) && (role === "STAFF" || role === "ADMIN");
    }

    /**
     * Kiểm tra người dùng có phải Quản trị viên cấp cao (`ADMIN`) không.
     */
    isAdmin(user = this.getUser()) {
        return user?.ChucVu === "ADMIN";
    }

    /**
     * Gọi API GET /api/auth/me để lấy thông tin user mới nhất từ server (dùng JWT).
     * Dùng khi cần đồng bộ lại dữ liệu user sau khi có thay đổi.
     */
    async fetchMe() {
        const response = await this.api.get("/me");
        if (response.data?.data) {
            this.setUser(response.data.data);
        }
        return response.data?.data || null;
    }
}

export default new AuthService();
