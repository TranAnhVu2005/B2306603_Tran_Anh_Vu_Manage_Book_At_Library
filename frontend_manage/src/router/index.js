/**
 * =========================================================================================
 * BỘ ĐỊNH TUYẾN & KIỂM SOÁT TRUY CẬP CỔNG QUẢN LÝ (VUE ROUTER - FRONTEND MANAGE)
 * =========================================================================================
 * Vai trò:
 * - Định nghĩa toàn bộ các đường dẫn (routes) của ứng dụng Cổng Quản Lý (cổng 3002).
 * - Phân tách rõ 3 nhóm màn hình:
 *   1. Công khai / Xác thực nhân sự: Đăng nhập (`/login`), Đăng ký ứng tuyển nhân viên (`/staff-register`),
 *      Tra cứu trạng thái hồ sơ ứng tuyển (`/staff-application-status`), và Tra cứu danh mục sách nội bộ (`/catalog`).
 *   2. Phân hệ Thủ thư (`meta: { role: "staff" }`): Hồ sơ cá nhân (`/profile`), Quản lý mượn trả & duyệt đền bù
 *      (`/manager/borrows`), Quản lý kho sách (`/manager/books`), Quản lý Nhà xuất bản (`/manager/publishers`).
 *      Lưu ý: Theo quy tắc kế thừa quyền, tài khoản `ADMIN` có toàn bộ quyền truy cập vào các route `role: "staff"`.
 *   3. Phân hệ Quản trị viên cấp cao (`meta: { role: "admin" }`): Quản trị người dùng & xét gỡ Danh sách đen
 *      (`/admin/users`), Duyệt hồ sơ đăng ký nhân viên (`/admin/staff-applications`), Nhật ký kiểm toán (`/admin/audit-logs`).
 * - Cài đặt Navigation Guard (`router.beforeEach`) để chặn người dùng chưa đăng nhập hoặc không đủ quyền ở tầng giao diện
 *   (đồng thời Backend API vẫn luôn cưỡng chế kiểm tra JWT và RBAC độc lập).
 * =========================================================================================
 */
import { createRouter, createWebHistory } from "vue-router";
import authService from "@/services/auth.service";
import StaffApplicationStatus from "@/views/StaffApplicationStatus.vue";

/**
 * Danh sách cấu hình các tuyến đường (routes) trong Cổng Quản Lý.
 * Sử dụng kỹ thuật Lazy Loading `() => import(...)` để tối ưu tốc độ tải trang ban đầu.
 */
const routes = [
  // Trang gốc tự động điều hướng về màn hình đăng nhập nhân viên
  { path: "/", redirect: "/login" },
  // Tra cứu danh mục/chi tiết là công khai; thao tác nghiệp vụ vẫn được bảo vệ riêng ở API.
  { path: "/catalog", name: "manager.catalog", component: () => import("@/views/ManagerCatalog.vue") },
  { path: "/catalog/books/:id", name: "manager.catalog.book", component: () => import("@/views/ManagerBookDetail.vue") },
  // Các màn hình xác thực và nộp/tra cứu hồ sơ ứng tuyển nhân viên thư viện
  { path: "/login", name: "login", component: () => import("@/views/StaffLoginView.vue") },
  { path: "/staff-register", name: "staff-register", component: () => import("@/views/StaffRegisterView.vue") },
  { path: "/staff-application-status", name: "staff-application-status", component: StaffApplicationStatus },
  // Các màn hình nghiệp vụ Thủ thư (cả STAFF và ADMIN đều được phép truy cập)
  { path: "/profile", name: "profile", component: () => import("@/views/ProfileView.vue"), meta: { role: "staff" } },
  { path: "/manager/borrows", name: "manager.borrows", component: () => import("@/views/ManagerBorrows.vue"), meta: { role: "staff" } },
  { path: "/manager/books", name: "manager.books", component: () => import("@/views/ManagerBooks.vue"), meta: { role: "staff" } },
  { path: "/manager/publishers", name: "manager.publishers", component: () => import("@/views/ManagerPublishers.vue"), meta: { role: "staff" } },
  // Các màn hình Quản trị hệ thống chuyên biệt (chỉ dành riêng cho ADMIN)
  { path: "/admin/users", name: "admin.users", component: () => import("@/views/AdminUsers.vue"), meta: { role: "admin" } },
  { path: "/admin/staff-applications", name: "admin.staff-applications", component: () => import("@/views/AdminStaffApplications.vue"), meta: { role: "admin" } },
  { path: "/admin/audit-logs", name: "admin.audit-logs", component: () => import("@/views/AdminAuditLogs.vue"), meta: { role: "admin" } },
  // Bắt mọi đường dẫn không tồn tại (404 Not Found)
  { path: "/:pathMatch(.*)*", name: "notfound", component: () => import("@/views/NotFound.vue") },
];

/**
 * Khởi tạo đối tượng Router sử dụng HTML5 History Mode
 * và tự động cuộn lên đầu trang (`top: 0`) mỗi khi chuyển màn hình.
 */
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

/**
 * Route Guard toàn cục (`beforeEach`): Kiểm tra xác thực và phân quyền trước mỗi lần chuyển trang.
 * @param {import('vue-router').RouteLocationNormalized} to - Route đích người dùng muốn truy cập
 */
router.beforeEach((to) => {
  // Trường hợp 1: Người dùng truy cập trang `/login`
  if (to.path === "/login") {
    // Nếu chưa đăng nhập bằng tài khoản STAFF/ADMIN thì cho phép vào trang đăng nhập
    if (!authService.isStaffOrAdmin()) return true;
    // Nếu đã đăng nhập rồi, kiểm tra tham số `?redirect=...` hợp lệ (chống lỗi bảo mật Open Redirect)
    const requested = typeof to.query.redirect === "string" ? to.query.redirect : "";
    if (/^\/(manager\/|admin\/|profile(?:\?|$)|catalog(?:\/|\?|$))/.test(requested) && !requested.startsWith("//")) {
      return requested;
    }
    // Điều hướng mặc định theo chức vụ: ADMIN về trang Quản trị người dùng, STAFF về trang Quản lý mượn trả
    return authService.isAdmin() ? { name: "admin.users" } : { name: "manager.borrows" };
  }

  // Trường hợp 2: Route công khai (không khai báo `meta.role`) -> cho phép đi tiếp
  if (!to.meta.role) return true;

  // Trường hợp 3: Route yêu cầu quyền (`meta.role` là "staff" hoặc "admin") nhưng chưa đăng nhập
  if (!authService.isLoggedIn()) {
    return { name: "login", query: { redirect: to.fullPath } };
  }

  // Trường hợp 4: Đã có token nhưng không phải nhân sự hợp lệ (ví dụ token độc giả) -> bắt đăng nhập lại
  if (!authService.isStaffOrAdmin()) {
    return { name: "login", query: { redirect: to.fullPath } };
  }

  // Trường hợp 5: Route yêu cầu quyền `admin` nhưng tài khoản hiện tại chỉ là `STAFF` -> đẩy về trang Quản lý mượn trả
  if (to.meta.role === "admin" && !authService.isAdmin()) return { name: "manager.borrows" };

  // Thỏa mãn toàn bộ điều kiện phân quyền -> cho phép truy cập
  return true;
});

export default router;
