/**
 * =========================================================================================
 * ĐIỂM KHỞI ĐẦU ỨNG DỤNG CỔNG ĐỘC GIẢ (FRONTEND_USER ENTRY POINT)
 * =========================================================================================
 * File này khởi tạo ứng dụng Vue 3 cho phân hệ Độc giả (`frontend_user`), chạy độc lập
 * ở cổng phát triển 3001 (tách biệt hoàn toàn với `frontend_manage` của Nhân viên/Admin ở cổng 3002).
 *
 * Nhiệm vụ chính:
 * 1. Nạp thư viện CSS nền tảng (Bootstrap 5, FontAwesome Icons).
 * 2. Nạp bộ quy chuẩn thiết kế giao diện (Athenaeum & Neo-brutalism với font Be Vietnam Pro,
 *    bảng màu vàng #FDC800 / tím violet #432DD7, viền đậm 2-3px và đổ bóng cứng).
 * 3. Kết nối bộ định tuyến (Vue Router 4) và gắn (mount) root component `App.vue` vào thẻ `#app`.
 * =========================================================================================
 */
import { createApp } from 'vue';
import App from './App.vue';
import "bootstrap/dist/css/bootstrap.min.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./assets/athenaeum.css";
import "./assets/neobrutalism.css";
import router from './router';

// Khởi tạo instance Vue 3, kích hoạt plugin Vue Router và mount vào phần tử DOM #app trong index.html
createApp(App).use(router).mount('#app');
