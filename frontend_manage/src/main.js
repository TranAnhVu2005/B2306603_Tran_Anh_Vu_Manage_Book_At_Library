/**
 * =========================================================================================
 * ĐIỂM KHỞI ĐỘNG ỨNG DỤNG CỔNG QUẢN LÝ (MAIN ENTRY POINT - FRONTEND MANAGE)
 * =========================================================================================
 * Vai trò trong kiến trúc hệ thống:
 * - Hệ thống tách biệt thành 2 cổng Frontend hoàn toàn độc lập:
 *   1. `frontend_user` (cổng 3001): Chỉ phục vụ Độc giả (USER).
 *   2. `frontend_manage` (cổng 3002 - ứng dụng này): Dành riêng cho Thủ thư (STAFF) và
 *      Quản trị viên (ADMIN) để vận hành thư viện (quản lý kho sách, NXB, xử lý phiếu mượn,
 *      duyệt đền bù mất sách, quản trị tài khoản và tra cứu nhật ký kiểm toán).
 * - File này khởi tạo Vue 3 App instance, nạp các bộ CSS nền tảng (Bootstrap 5, FontAwesome,
 *   design tokens Athenaeum và hệ thống giao diện Neo-brutalism), gắn Vue Router và mount vào DOM.
 * =========================================================================================
 */
import { createApp } from 'vue';
import App from './App.vue';
// Nạp Bootstrap 5 Grid & Utilities hỗ trợ dàn trang responsive
import "bootstrap/dist/css/bootstrap.min.css";
// Nạp bộ icon FontAwesome 6 cho các nút thao tác nghiệp vụ và trạng thái
import "@fortawesome/fontawesome-free/css/all.min.css";
// Nạp biến CSS gốc (typography Be Vietnam Pro, bảng màu nền giấy/mực)
import "./assets/athenaeum.css";
// Nạp quy chuẩn thiết kế Neo-brutalism (viền đậm 2-3px, bóng cứng lệch, màu vàng #FDC800 & violet #432DD7)
import "./assets/neobrutalism.css";
import router from './router';

// Khởi tạo ứng dụng Vue 3, tích hợp bộ định tuyến Vue Router 4 và gắn vào phần tử #app trong index.html
createApp(App).use(router).mount('#app');
