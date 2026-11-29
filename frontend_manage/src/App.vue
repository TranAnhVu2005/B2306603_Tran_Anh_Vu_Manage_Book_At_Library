<!--
  =========================================================================================
  COMPONENT GỐC CỦA CỔNG QUẢN LÝ (ROOT COMPONENT - APP.VUE)
  =========================================================================================
  Vai trò:
  - Khung bố cục (Layout Shell) bao bọc toàn bộ ứng dụng `frontend_manage` (chạy trên cổng 3002).
  - Duy trì cấu trúc nhận diện đồng nhất với cổng độc giả (`AppHeader`, vùng nội dung `<router-view />`,
    `AppFooter` và trợ lý AI `LibraryChatbox`), nhưng điều hướng nội bộ cho vai trò STAFF và ADMIN.
  =========================================================================================
-->
<script>
  import AppHeader from './components/AppHeader.vue';
  import AppFooter from './components/AppFooter.vue';
  import LibraryChatbox from './components/LibraryChatbox.vue';

  export default {
    // Đăng ký các component bố cục dùng chung toàn trang
    components: {
      AppHeader,
      AppFooter,
      LibraryChatbox,
    },
  };
</script>

<template>
  <!-- Khung bọc toàn trang sử dụng Flexbox dọc (min-vh-100) để đẩy Footer luôn nằm sát đáy màn hình -->
  <div id="app" class="d-flex flex-column min-vh-100">
    <!-- Thanh điều hướng trên cùng: hiển thị menu theo vai trò STAFF/ADMIN và trạng thái phiên nhân viên -->
    <AppHeader />

    <!-- Vùng nội dung chính: nơi Vue Router kết xuất các màn hình quản lý tương ứng với URL hiện tại -->
    <main class="app-main container flex-grow-1">
      <router-view />
    </main>

    <!-- Chân trang tiêu chuẩn của hệ thống thư viện -->
    <AppFooter />

    <!--
      Hộp thoại trợ lý ảo AI (Gemini + MongoDB):
      Truyền prop `bookDetailPrefix="/catalog/books"` để mọi đường dẫn gợi ý sách trong chatbox
      điều hướng nội bộ ngay trên Cổng Quản Lý (/catalog/books/:id), không nhảy sang domain độc giả.
    -->
    <LibraryChatbox bookDetailPrefix="/catalog/books" />
  </div>
</template>

<style>
/* Thiết lập màu nền giấy sáng và màu chữ mực đậm theo chuẩn Neo-brutalism */
#app {
  background-color: var(--paper);
  color: var(--ink-primary);
}

/* Khoảng đệm trên/dưới linh hoạt theo kích thước màn hình (responsive clamp) */
.app-main {
  min-width: 0;
  padding-top: clamp(1.25rem, 3vw, 2rem);
  padding-bottom: clamp(1.75rem, 4vw, 3rem);
}
</style>
