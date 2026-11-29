<!--
  =========================================================================================
  CHÂN TRANG HỆ THỐNG CỔNG QUẢN LÝ (APP FOOTER COMPONENT)
  =========================================================================================
  Vai trò:
  - Hiển thị thông tin nhận diện thương hiệu hệ thống quản lý thư viện, tóm tắt 4 quy định
    nghiệp vụ cốt lõi (tối đa 3 quyển/thẻ, hạn mượn 14 ngày, khóa thẻ vào Danh sách đen khi
    vi phạm 3 lần, và bồi hoàn theo đơn giá khi làm mất sách) cùng thông tin liên hệ.
  - Giữ thiết kế và bố cục 3 cột đồng nhất hoàn toàn với Cổng Độc Giả (`frontend_user`).
  =========================================================================================
-->
<template>
  <footer
    class="w-100 text-light py-5 mt-auto"
    style="background-color: #181614; border-top: 1px solid #292524"
  >
    <div class="container">
      <!-- Khối nội dung chính chia 3 cột responsive (Identity - Nội quy - Liên hệ) -->
      <div class="row pb-3 mb-4" style="border-bottom: 1px solid #292524">
        <!-- Col 1: Identity (Logo & Thông tin tác giả đồ án CT449) -->
        <div class="col-lg-4 col-md-6 mb-4 mb-lg-0">
          <div class="d-flex align-items-center mb-3">
            <img
              src="@/assets/library_logo.png"
              alt="Logo Thư Viện"
              class="me-2"
              style="width: 36px; height: 36px; object-fit: contain; filter: brightness(1.05);"
            />
            <span
              class="font-serif-headline h5 mb-0 text-white fw-bold"
              >Library Book Management System</span
            >
          </div>
          <p
            class="text-muted small leading-relaxed"
            style="color: #a8a29e !important"
          >
            Hệ thống quản lý mượn sách thư viện được phát triển bởi sinh viên
            Trần Anh Vũ. Thuộc trường Công nghệ thông tin và Truyền thông. Đại
            học Cần Thơ
          </p>
        </div>

        <!-- Col 2: Nội quy (Tóm tắt các ràng buộc logic nghiệp vụ mượn trả) -->
        <div class="col-lg-4 col-md-6 mb-4 mb-lg-0">
          <h6
            class="text-uppercase fw-bold mb-3"
            style="font-size: 0.75rem; letter-spacing: 0.1em; color: #fff"
          >
            Nội Quy Mượn Sách
          </h6>
          <ul
            class="list-unstyled small text-muted mb-0"
            style="color: #a8a29e !important; line-height: 2"
          >
            <li>- Mỗi thẻ được mượn tối đa 03 quyển sách</li>
            <li>- Thời hạn mượn tiêu chuẩn: 14 ngày</li>
            <li>
              - Vi phạm (làm mất sách hoặc trễ hạn trả sách) 3 lần sẽ bị khóa
              thẻ
            </li>
            <li>- Bồi hoàn theo đơn giá nếu làm mất</li>
          </ul>
        </div>

        <!-- Col 4: Liên hệ (Địa chỉ Trường CNTT&TT - ĐH Cần Thơ, Email, SĐT) -->
        <div class="col-lg-4 col-md-6">
          <h6
            class="text-uppercase fw-bold mb-3"
            style="font-size: 0.75rem; letter-spacing: 0.1em; color: #fff"
          >
            Thông Tin Liên Hệ
          </h6>
          <p class="small text-muted mb-1 footer-contact" style="color: #a8a29e !important">
            <i class="fas fa-map-marker-alt me-2"></i> Khu II, Đường 3/2, P.
            Xuân Khánh, Q. Ninh Kiều, TP. Cần Thơ
          </p>
          <p class="small text-muted mb-1 footer-contact" style="color: #a8a29e !important">
            <i class="fas fa-envelope me-2"></i> trananhvu314159@gmail.com
          </p>
          <p class="small text-muted mb-0 footer-contact" style="color: #a8a29e !important">
            <i class="fas fa-phone-alt me-2"></i> 0359906510
          </p>
        </div>
      </div>

      <!-- Copyright (Bản quyền hệ thống ở cuối chân trang) -->
      <div
        class="d-flex flex-column flex-sm-row justify-content-between align-items-center small text-muted"
      >
        <div>© Library Book Management System</div>
      </div>
    </div>
  </footer>
</template>

<script>
/**
 * Component chân trang tĩnh dùng chung cho toàn bộ các trang trên Cổng Quản Lý.
 */
export default {
  name: "AppFooter",
};
</script>

<style scoped>
/* Đảm bảo chuỗi email/địa chỉ dài tự động xuống dòng trên màn hình nhỏ (320px/375px) */
.footer-contact { overflow-wrap: anywhere; }
</style>
