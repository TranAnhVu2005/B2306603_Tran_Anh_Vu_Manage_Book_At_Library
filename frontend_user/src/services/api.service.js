/**
 * =========================================================================================
 * CẤU HÌNH AXIOS CLIENT DÙNG CHUNG & INTERCEPTORS (API SERVICE FACTORY)
 * =========================================================================================
 * Cung cấp hàm factory `createApiClient(baseURL)` để khởi tạo Axios instance cho từng phân hệ
 * nghiệp vụ (`auth`, `sach`, `theloai`, `nhaxuatban`, `docgia`, `theodoimuonsach`, `payos`, `chatbot`).
 *
 * Cơ chế hoạt động trong kiến trúc tách 2 cổng:
 * 1. Ở môi trường Dev (`localhost:3001`), Vite Proxy tự động chuyển tiếp các request `/api/...`
 *    về Backend Express ở cổng `3000`. Ở Production (Vercel), biến môi trường `VITE_API_URL`
 *    chỉ định trực tiếp origin HTTPS của Backend Render.
 * 2. Request Interceptor: Tự động đính kèm JWT từ `localStorage` vào header `Authorization: Bearer <token>`.
 *    Hỗ trợ cờ `skipAuth: true` cho các API tra cứu công khai (Sách, Thể loại, NXB) để không gửi kèm
 *    token cũ/lỗi gây cản trở việc xem danh mục.
 * 3. Response Interceptor: Tự động bắt lỗi `401 Unauthorized` (khi token hết hạn, bị thu hồi hoặc
 *    tài khoản bị khóa/xóa mềm) để dọn sạch `localStorage` và điều hướng độc giả về `/login?expired=1`.
 * =========================================================================================
 */
import axios from "axios";

// Cấu hình Header mặc định cho các request trao đổi dữ liệu JSON với RESTful API
const commonConfig = {
    headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
    }
};

/**
 * Tạo Axios instance với baseURL và tự động gắn JWT Bearer token vào mọi request.
 * Token được đọc từ localStorage mỗi lần gửi request (request interceptor).
 *
 * @param {string} baseURL - Đường dẫn gốc của tài nguyên API (ví dụ: `"/api/sach"`)
 * @returns {import("axios").AxiosInstance} Đối tượng Axios đã cấu hình interceptor
 */
export default (baseURL = "") => {
    // Đọc URL Backend từ biến môi trường VITE_API_URL (dùng khi deploy tách domain trên Vercel/Render)
    const targetApiUrl = import.meta.env.VITE_API_URL?.trim();

    // Ghép nối origin của Backend với đường dẫn endpoint và chuẩn hóa dấu gạch chéo "/"
    const base = targetApiUrl
        ? `${targetApiUrl.replace(/\/+$/, "")}/${baseURL.replace(/^\/+/, "")}`
        : baseURL;

    const instance = axios.create({
        baseURL: base,
        ...commonConfig,
    });

    // Request interceptor: tự động gắn Authorization header nếu có token
    instance.interceptors.request.use(
        (config) => {
            const token = localStorage.getItem("token");
            // Public catalogue reads must not inherit a stale/foreign session token.
            // Các endpoint tra cứu danh mục công khai đặt `skipAuth: true` sẽ bỏ qua việc gắn Bearer token
            if (config.skipAuth) {
                delete config.headers.Authorization;
                delete config.headers.authorization;
                delete config.skipAuth;
            } else if (token) {
                // Đính kèm JWT vào Header chuẩn Bearer Authentication để Backend xác thực danh tính độc giả
                config.headers["Authorization"] = `Bearer ${token}`;
            }
            return config;
        },
        (error) => Promise.reject(error)
    );

    // Response interceptor: xử lý 401 toàn cục (token hết hạn)
    instance.interceptors.response.use(
        (response) => response,
        (error) => {
            const authorization = error.config?.headers?.Authorization || error.config?.headers?.authorization;
            // Chỉ xử lý thu hồi phiên khi request có gửi kèm token mà bị Server từ chối với mã 401
            if (error.response?.status === 401 && authorization) {
                // Token hết hạn hoặc không hợp lệ → xóa dữ liệu phiên
                const isAuthRoute = error.config?.url?.includes("/auth/login") ||
                    error.config?.url?.includes("/auth/register");

                if (!isAuthRoute) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");
                    // Chuyển về trang đăng nhập nếu đang ở route cần auth
                    if (window.location.pathname !== "/login") {
                        window.location.href = "/login?expired=1";
                    }
                }
            }
            return Promise.reject(error);
        }
    );

    return instance;
};
