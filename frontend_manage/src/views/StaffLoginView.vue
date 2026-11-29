<!--
  =========================================================================================
  MÀN HÌNH ĐĂNG NHẬP NHÂN VIÊN & QUẢN TRỊ VIÊN (STAFF LOGIN VIEW - FRONTEND MANAGE)
  =========================================================================================
  Vai trò:
  - Cổng xác thực duy nhất của ứng dụng Quản Lý (`frontend_manage` - cổng 3002).
  - Theo quy chuẩn bảo mật: Nhân sự (`STAFF` và `ADMIN`) CHỈ đăng nhập bằng Số điện thoại
    và Mật khẩu (`POST /api/auth/staff-login`), không dùng Google OAuth (Google OAuth chỉ dành
    cho Độc giả ở cổng 3001) và không dùng `MSNV` làm tên đăng nhập.
  - Sau khi xác thực thành công:
    + Lưu JWT và hồ sơ nhân sự vào `localStorage` của origin cổng 3002.
    + Kiểm tra tham số `?redirect=...` hợp lệ hoặc điều hướng mặc định theo vai trò:
      `ADMIN` -> `/admin/users`, `STAFF` -> `/manager/borrows`.
  =========================================================================================
-->
<template>
  <!-- Giữ nguyên ảnh nền background_login.jpg theo đúng quy chuẩn giao diện -->
  <section class="login-background">
    <div class="container">
      <div class="row justify-content-center">
        <div class="col-md-7 col-lg-5">
          <div class="ath-card p-4 p-md-5">
            <!-- Đầu thẻ: Logo thư viện & Tiêu đề cổng nghiệp vụ -->
            <div class="text-center pb-3 mb-4 border-bottom" style="border-color: var(--paper-border) !important;">
              <img src="@/assets/library_logo.png" alt="Logo Thư viện" class="mb-2"
                style="width:54px;height:54px;object-fit:contain" />
              <h1 class="font-serif-headline fw-bold mb-1 text-dark h4">Đăng nhập cho nhân viên</h1>
              <p class="text-muted small mb-0">Cổng nghiệp vụ dành cho Thủ thư và Quản trị viên</p>
            </div>
            <!-- Biểu mẫu đăng nhập bằng Số điện thoại và Mật khẩu -->
            <form @submit.prevent="handleLogin">
              <div class="mb-3">
                <label for="staff-phone" class="small fw-bold text-dark mb-1">Số điện thoại</label>
                <input id="staff-phone" v-model.trim="phone" class="form-control ath-input" type="tel" inputmode="tel"
                  autocomplete="tel" placeholder="Nhập số điện thoại..." required />
              </div>
              <div class="mb-4">
                <label for="staff-password" class="small fw-bold text-dark mb-1">Mật khẩu</label>
                <input id="staff-password" v-model="password" type="password" class="form-control ath-input"
                  autocomplete="current-password" placeholder="Nhập mật khẩu..." required />
              </div>
              <button class="ath-btn-primary w-100 py-2" type="submit" :disabled="loading">
                {{ loading ? "Đang xác thực..." : "Đăng nhập" }}
              </button>
            </form>
            <!-- Liên kết chuyển sang trang nộp hồ sơ ứng tuyển hoặc tra cứu trạng thái hồ sơ -->
            <p class="small text-center mt-4 mb-0 text-muted">
              Bạn muốn đăng ký làm nhân viên?
              <router-link class="fw-bold text-dark" to="/staff-register">Gửi hồ sơ đăng ký</router-link>
            </p>
            <p class="small text-center mt-2 mb-0 text-muted">Đã đăng ký? <router-link class="fw-bold text-dark" to="/staff-application-status">Tra cứu trạng thái hồ sơ</router-link></p>
          </div>
        </div>
      </div>
    </div>
    <ToastNotification ref="toast" />
  </section>
</template>

<script>
import ToastNotification from "@/components/ToastNotification.vue";
import authService from "@/services/auth.service";

export default {
  components: { ToastNotification },
  data: () => ({ phone: "", password: "", loading: false }),
  methods: {
    /**
     * Xử lý sự kiện submit form đăng nhập nhân viên:
     * - Gọi `authService.login(phone, password)`.
     * - Kiểm tra an toàn đường dẫn `redirect` trên query string (chỉ cho phép các route nội bộ hợp lệ).
     * - Điều hướng tới trang đích hoặc hiển thị Toast báo lỗi nếu sai thông tin / tài khoản bị khóa.
     */
    async handleLogin() {
      this.loading = true;
      try {
        const response = await authService.login(this.phone, this.password);
        const defaultDestination = authService.isAdmin(response?.data) ? "/admin/users" : "/manager/borrows";
        const requested = typeof this.$route.query.redirect === "string" ? this.$route.query.redirect : defaultDestination;
        const redirect = /^\/(manager\/|admin\/|profile(?:\?|$)|catalog(?:\/|\?|$))/.test(requested) && !requested.startsWith("//")
          ? requested
          : defaultDestination;
        await this.$router.replace(redirect);
      } catch (error) {
        this.password = "";
        this.$refs.toast.show(error.response?.data?.message || "Tài khoản hoặc mật khẩu không chính xác.", "error");
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>

<style scoped>
.login-background {
  min-height: 100vh;
  display: flex;
  align-items: center;
  padding: 50px 0;
  background: linear-gradient(135deg, rgba(67, 45, 215, .42), rgba(253, 200, 0, .28)), url('@/assets/background_login.jpg') center/cover no-repeat;
}

.ath-card {
  background: rgba(255, 255, 255, .9);
  backdrop-filter: blur(14px);
  border-radius: 20px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, .2);
}
</style>
