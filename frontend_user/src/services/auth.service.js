import createApiClient from "./api.service";

/**
 * =========================================================================================
 * SERVICE XÁC THỰC FRONTEND CỔNG ĐỘC GIẢ (AUTH SERVICE - FRONTEND_USER)
 * =========================================================================================
 * Quản lý toàn bộ vòng đời phiên đăng nhập phía Client cho Độc giả (`USER`):
 *  - Gọi API đăng nhập bằng số điện thoại + mật khẩu (`POST /api/auth/login`)
 *  - Gọi API đăng nhập bằng Google Identity Services ID Token (`POST /api/auth/google`)
 *  - Đăng ký thẻ thư viện trực tuyến (`POST /api/auth/register`)
 *  - Lưu/xóa JWT token và hồ sơ `user` trong `localStorage`, phát sự kiện `auth-user-updated`
 *    để `AppHeader` và các component khác tự động cập nhật giao diện theo thời gian thực.
 *  - Cung cấp các hàm kiểm tra phân quyền: `isReader()`, `isStaffOrAdmin()`, `isLoggedIn()`.
 * =========================================================================================
 */
class AuthService {
    /**
     * Khởi tạo Axios client trỏ vào nhánh `/api/auth`.
     * @param {string} baseUrl - Đường dẫn API xác thực
     */
    constructor(baseUrl = "/api/auth") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Đăng nhập bằng số điện thoại và mật khẩu.
     * Lưu JWT token và thông tin user vào localStorage.
     * @param {string} phone - Số điện thoại độc giả
     * @param {string} password - Mật khẩu
     * @returns {Promise<Object>} Phản hồi từ server chứa `{ message, token, data }`
     */
    async login(phone, password) {
        const response = await this.api.post("/login", { phone, password });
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
     * Đăng nhập độc giả bằng Google Identity Services ID Token.
     * Backend sẽ xác minh chữ ký JWT của Google, issuer, audience và email đã xác thực,
     * sau đó cấp JWT nội bộ của hệ thống với vai trò `USER`.
     * @param {string} credential - Chuỗi ID Token do Google GSI SDK trả về
     * @returns {Promise<Object>} Phản hồi từ server chứa `{ message, token, data }`
     */
    async loginWithGoogle(credential) {
        const response = await this.api.post("/google", { idToken: credential });
        if (response.data?.token) localStorage.setItem("token", response.data.token);
        if (response.data?.data) this.setUser(response.data.data);
        return response.data;
    }

    /**
     * Đăng ký thẻ độc giả mới trực tuyến.
     * @param {Object} data - Thông tin đăng ký (`HoLot`, `Ten`, `NgaySinh`, `Phai`, `DiaChi`, `DienThoai`, `Password`)
     * @returns {Promise<Object>} Hồ sơ độc giả vừa khởi tạo
     */
    async register(data) {
        return (await this.api.post("/register", data)).data;
    }

    /**
     * Đăng xuất: gọi API `/api/auth/logout` để thu hồi token (blacklist jti) ở Backend,
     * đồng thời xóa `token` và `user` khỏi `localStorage` trong khối `finally` để đảm bảo
     * luôn đăng xuất thành công ở phía trình duyệt ngay cả khi mất kết nối mạng.
     */
    async logout() {
        try {
            if (this.getToken()) await this.api.post("/logout");
        } catch (_) {
            // Local sign-out must still complete when the API is unavailable.
        } finally {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            // Phát sự kiện toàn cục để Header/Chatbox/Views biết người dùng đã đăng xuất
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
     * Ghép họ lót và tên để tạo tên hiển thị thân thiện trên Header và Hồ sơ.
     * @param {Object|null} user - Đối tượng user hiện tại
     * @returns {string} Tên hiển thị của người dùng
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
     * Lấy mã định danh chính của tài khoản (`MaDocGia`, `MSNV` hoặc số điện thoại).
     * @param {Object|null} user - Đối tượng user hiện tại
     * @returns {string} Mã định danh
     */
    getIdentifier(user = this.getUser()) {
        return user?.MSNV || user?.MaDocGia || user?.DienThoai || user?.SoDienThoai || "";
    }

    /**
     * Xác định vai trò chuẩn hóa (`USER`, `STAFF`, `ADMIN`) dựa trên cấu trúc CDM của bản ghi.
     * Lưu ý: Hồ sơ nhân viên dùng trường `ChucVu`, còn độc giả không có `ChucVu` nên trả về `"USER"`.
     * @param {Object|null} user - Đối tượng user hiện tại
     * @returns {string|null} Vai trò của người dùng
     */
    getRole(user = this.getUser()) {
        if (!user) return null;
        if (user.ChucVu === "ADMIN") return "ADMIN";
        if (user.ChucVu === "STAFF") return "STAFF";
        if (user.ChucVu) return null;
        return "USER";
    }

    /**
     * Lấy số điện thoại liên hệ của người dùng hiện tại.
     * @param {Object|null} user - Đối tượng user hiện tại
     * @returns {string} Số điện thoại
     */
    getPhone(user = this.getUser()) {
        return user?.DienThoai || user?.SoDienThoai || "";
    }

    /**
     * Cập nhật đối tượng `user` vào `localStorage` và phát CustomEvent `auth-user-updated`
     * để đồng bộ tức thì thông tin hiển thị (tên, ảnh đại diện, trạng thái thẻ) trên toàn ứng dụng.
     * @param {Object} user - Dữ liệu hồ sơ mới nhất
     */
    setUser(user) {
        localStorage.setItem("user", JSON.stringify(user));
        window.dispatchEvent(new CustomEvent("auth-user-updated", { detail: user }));
    }

    /**
     * Kiểm tra tài khoản hiện tại có phải là Độc giả hợp lệ (có trường `MaDocGia`) hay không.
     * @param {Object|null} user - Đối tượng user hiện tại
     * @returns {boolean}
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
     * @returns {boolean}
     */
    isLoggedIn() {
        return !!(this.getToken() && this.getUser());
    }

    /**
     * Kiểm tra người dùng có phải Nhân viên hoặc Admin không (dựa vào trường `ChucVu` của bảng NhanVien).
     * Nếu hàm này trả về `true` trên cổng `frontend_user`, ứng dụng sẽ yêu cầu chuyển sang `frontend_manage`.
     * @param {Object|null} user - Đối tượng user hiện tại
     * @returns {boolean}
     */
    isStaffOrAdmin(user = this.getUser()) {
        // The manage portal authenticates employee records, not reader VaiTro values.
        return Boolean(user?.ChucVu);
    }

    /**
     * Kiểm tra người dùng có phải Admin không.
     * @param {Object|null} user - Đối tượng user hiện tại
     * @returns {boolean}
     */
    isAdmin(user = this.getUser()) {
        return user?.ChucVu === "ADMIN";
    }

    /**
     * Gọi API GET /api/auth/me để lấy thông tin user mới nhất từ server (dùng JWT).
     * Dùng khi cần đồng bộ lại dữ liệu user sau khi có thay đổi (ví dụ: cập nhật hồ sơ, bị khóa thẻ, tăng số lần vi phạm).
     * @returns {Promise<Object|null>} Hồ sơ người dùng mới nhất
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
