/**
 * =========================================================================================
 * BỘ ĐỊNH TUYẾN CỔNG ĐỘC GIẢ (VUE ROUTER 4 - FRONTEND_USER)
 * =========================================================================================
 * Quản lý điều hướng phía Client cho cổng Độc giả (`frontend_user`, chạy ở cổng 3001).
 *
 * Kiến trúc tách 2 cổng độc lập:
 * - Cổng này CHỈ phục vụ Độc giả (`USER` / `reader`): Tra cứu danh mục sách, xem chi tiết sách,
 *   đăng ký/đăng nhập độc giả, quản lý hồ sơ cá nhân, lịch sử mượn sách và đền bù mất sách.
 * - Tuyệt đối không chứa các route quản trị của Thủ thư (`STAFF`) hay Quản trị viên (`ADMIN`).
 * - Nếu phát hiện phiên đăng nhập của Nhân viên/Admin trong `localStorage`, Navigation Guard
 *   (`router.beforeEach`) sẽ tự động chuyển hướng sang Cổng Quản Lý (`frontend_manage` - cổng 3002).
 * =========================================================================================
 */
import { createWebHistory, createRouter } from "vue-router";
import HomeView from "@/views/HomeView.vue";
import authService from "@/services/auth.service";

/**
 * Danh sách các định tuyến (routes) dành riêng cho Độc giả.
 * Các trang phụ sử dụng kỹ thuật Lazy Loading (`() => import(...)`) để tối ưu tốc độ tải trang đầu tiên.
 */
const routes = [
    {
        // Trang chủ: Hero banner, thống kê nhanh và danh mục tra cứu sách
        path: "/",
        name: "home",
        component: HomeView,
    },
    {
        // Đường dẫn phụ trỏ về cùng trang danh mục tra cứu sách
        path: "/books",
        name: "books",
        component: HomeView,
    },
    {
        // Trang chi tiết đầu sách; `props: true` giúp truyền trực tiếp `:id` trên URL vào prop `id` của BookDetail.vue
        path: "/books/:id",
        name: "book.detail",
        component: () => import("@/views/BookDetail.vue"),
        props: true,
    },
    {
        // Trang đăng nhập độc giả (hỗ trợ Số điện thoại + Mật khẩu hoặc Google Identity Services)
        path: "/login",
        name: "login",
        component: () => import("@/views/LoginView.vue"),
    },
    {
        // Trang đăng ký thẻ thư viện trực tuyến cho độc giả mới
        path: "/register",
        name: "register",
        component: () => import("@/views/RegisterView.vue"),
    },
    {
        // Trang hồ sơ cá nhân, lịch sử mượn trả và thanh toán bồi thường mất sách (yêu cầu đăng nhập quyền reader)
        path: "/profile",
        name: "profile",
        component: () => import("@/views/ProfileView.vue"),
        meta: { role: "reader" },
    },
    {
        // Route bắt mọi đường dẫn không tồn tại (404 Not Found)
        path: "/:pathMatch(.*)*",
        name: "notfound",
        component: () => import("@/views/NotFound.vue"),
    },
];

/**
 * Khởi tạo đối tượng Vue Router với HTML5 History Mode.
 * `scrollBehavior` luôn đưa thanh cuộn lên đầu trang (`top: 0`) mỗi khi chuyển trang.
 */
const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes,
    scrollBehavior() {
        return { top: 0 };
    }
});

/**
 * Navigation Guard toàn cục (`beforeEach`): chạy trước mọi thao tác chuyển trang.
 * Lưu ý bảo mật: Route guard ở frontend giúp cải thiện trải nghiệm điều hướng (UX),
 * còn quyền truy cập thực tế luôn được cưỡng chế nghiêm ngặt ở Backend qua JWT Middleware.
 */
router.beforeEach((to) => {
    // Lấy địa chỉ Cổng Nội Bộ (frontend_manage) từ biến môi trường hoặc mặc định localhost:3002
    const manageAppUrl = import.meta.env.VITE_MANAGE_APP_URL || "http://localhost:3002";

    // Nếu tài khoản đang lưu là Nhân viên (STAFF) hoặc Quản trị viên (ADMIN), không cho dùng cổng Độc giả
    if (authService.isStaffOrAdmin()) {
        if (import.meta.env.DEV || import.meta.env.VITE_MANAGE_APP_URL) {
            // Chuyển hướng cứng trình duyệt sang trang đăng nhập của Cổng Quản Lý
            window.location.assign(`${manageAppUrl.replace(/\/$/, "")}/login`);
            return false;
        }
        return to.name === "login" ? true : { name: "login", query: { managePortalRequired: "1" } };
    }

    // Kiểm tra xem route đích có yêu cầu vai trò cụ thể (ví dụ `meta: { role: "reader" }` ở trang /profile) hay không
    const requiredRole = to.meta.role;
    if (!requiredRole) return true;

    // Nếu route cần đăng nhập mà người dùng chưa có phiên hợp lệ -> chuyển về /login kèm query `redirect`
    if (!authService.isLoggedIn()) {
        return { name: "login", query: { redirect: to.fullPath } };
    }

    // Nếu route yêu cầu quyền Độc giả (`reader`) nhưng tài khoản không có `MaDocGia` -> đẩy về trang chủ
    if (requiredRole === "reader" && !authService.isReader()) {
        return { name: "home" };
    }

    return true;
});

export default router;
