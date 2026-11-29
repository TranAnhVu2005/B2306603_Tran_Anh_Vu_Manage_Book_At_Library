/**
 * =========================================================================================
 * CẤU HÌNH AXIOS CLIENT DÙNG CHUNG (API SERVICE FACTORY)
 * =========================================================================================
 * Vai trò:
 * - Khởi tạo các Axios instance kết nối từ Cổng Quản Lý (`frontend_manage`, cổng 3002)
 *   tới Backend API (cổng 3000 ở môi trường dev qua Vite proxy hoặc `VITE_API_URL` trên production).
 * - Tự động đính kèm JWT Bearer Token của nhân viên/Admin vào header `Authorization` thông qua
 *   Request Interceptor, ngoại trừ các request tra cứu danh mục công khai có cờ `skipAuth: true`.
 * - Tự động phát hiện lỗi `401 Unauthorized` (khi token hết hạn, bị thu hồi hoặc tài khoản nhân viên
 *   bị khóa/xóa mềm) qua Response Interceptor để xóa phiên cục bộ và chuyển hướng về `/login`.
 * =========================================================================================
 */
import axios from "axios";

// Cấu hình Header mặc định cho các request/response dạng JSON
const commonConfig = {
    headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
    }
};

/**
 * Tạo Axios instance với baseURL và tự động gắn JWT Bearer token vào mọi request.
 * Token được đọc từ localStorage mỗi lần gửi request (request interceptor).
 * @param {string} baseURL - Đường dẫn gốc của phân hệ API (ví dụ: "/api/sach", "/api/theodoimuonsach")
 * @returns {import('axios').AxiosInstance} Đối tượng Axios đã cấu hình interceptor
 */
export default (baseURL = "") => {
    // Đọc biến môi trường VITE_API_URL (dùng khi triển khai tách domain trên Vercel/Render)
    const targetApiUrl = import.meta.env.VITE_API_URL?.trim();

    // Ghép nối origin backend với đường dẫn endpoint, hoặc giữ đường dẫn tương đối để chạy qua Vite proxy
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
            // Các API đọc danh mục công khai (sách, thể loại, NXB) dùng `skipAuth: true` để tránh gửi token cũ
            if (config.skipAuth) {
                delete config.headers.Authorization;
                delete config.headers.authorization;
                delete config.skipAuth;
            } else if (token) {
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
