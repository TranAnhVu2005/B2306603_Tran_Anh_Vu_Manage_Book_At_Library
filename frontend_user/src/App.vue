<script>
  /**
   * =========================================================================================
   * COMPONENT GỐC CỦA CỔNG ĐỘC GIẢ (ROOT COMPONENT - APP.VUE)
   * =========================================================================================
   * Đóng vai trò là khung bố cục (Layout Wrapper) xuyên suốt toàn bộ cổng `frontend_user` (cổng 3001).
   * Cấu trúc gồm 4 thành phần chính:
   *  - `AppHeader`: Thanh điều hướng trên cùng (hiển thị thương hiệu, menu tra cứu, chuông thông báo, thông tin độc giả).
   *  - `<router-view />`: Vùng nội dung động thay đổi theo URL hiện tại (Trang chủ, Chi tiết sách, Hồ sơ, Đăng nhập, Đăng ký).
   *  - `AppFooter`: Chân trang đồng nhất nhận diện Neo-brutalism của hệ thống thư viện.
   *  - `LibraryChatbox`: Khung chat nổi tích hợp Trợ lý AI (Gemini API + dữ liệu MongoDB) hỗ trợ độc giả tra cứu sách 24/7.
   * =========================================================================================
   */
  import AppHeader from './components/AppHeader.vue';
  import AppFooter from './components/AppFooter.vue';
  import LibraryChatbox from './components/LibraryChatbox.vue';

  export default {
    // Đăng ký các component bố cục dùng chung cho toàn ứng dụng độc giả
    components: {
      AppHeader,
      AppFooter,
      LibraryChatbox,
    },
  };
</script>

<template>
  <!-- Khung chứa toàn trang: sử dụng Flexbox dọc (flex-column) và chiều cao tối thiểu 100vh để đẩy Footer luôn nằm dưới đáy -->
  <div id="app" class="d-flex flex-column min-vh-100">
    <!-- Thanh Header cố định nhận diện Cổng Độc Giả -->
    <AppHeader />

    <!-- Vùng nội dung chính (flex-grow-1 tự giãn hết khoảng trống giữa Header và Footer) -->
    <main class="app-main container flex-grow-1">
      <!-- Nơi Vue Router render các View tương ứng với đường dẫn URL -->
      <router-view />
    </main>

    <!-- Chân trang thông tin thư viện & liên kết nhanh -->
    <AppFooter />

    <!-- Trợ lý AI thư viện nổi ở góc phải dưới màn hình; truyền prefix "/books" để tạo link điều hướng tới trang chi tiết sách -->
    <LibraryChatbox bookDetailPrefix="/books" />
  </div>
</template>

<style>
#app {
  background-color: var(--paper);
  color: var(--ink-primary);
}

.app-main {
  min-width: 0;
  padding-top: clamp(1.25rem, 3vw, 2rem);
  padding-bottom: clamp(1.75rem, 4vw, 3rem);
}
</style>
