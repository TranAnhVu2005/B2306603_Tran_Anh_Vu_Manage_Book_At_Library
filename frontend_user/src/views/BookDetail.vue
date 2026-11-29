<template>
  <!-- =====================================================================================
       TRANG CHI TIẾT ĐẦU SÁCH (BOOK DETAIL VIEW - FRONTEND_USER)
       Hiển thị đầy đủ thông tin một ấn phẩm theo mã sách (`:id` trên URL `/books/:id`):
       - Nút điều hướng quay lại trang danh mục (`/`).
       - Trạng thái Loading / Không tìm thấy sách (`ResourceNotFound`) / Lỗi kết nối.
       - Lưới thông tin 2 cột (`book-detail-grid`):
         + Cột trái: Khung ảnh bìa sách hiệu ứng gáy sách 3D (`cover-spine`) + Huy hiệu tồn kho (`SoQuyen`).
         + Cột phải: Mã sách, Tên sách, Tác giả, Bảng thông số kỹ thuật (Nhà xuất bản, Thể loại,
           Năm xuất bản, Đơn giá đền bù bảo lưu), Tóm tắt nội dung (`MoTa`) và nút "Đăng ký mượn cuốn này".
       - Tích hợp `BorrowModal` để gửi yêu cầu mượn trực tuyến và `ToastNotification` báo kết quả.
       ===================================================================================== -->
  <div class="vg-page">
    <div>
      <!-- Back button (Nút quay về trang chủ danh mục sách) -->
      <div class="mb-4 reveal" data-reveal>
        <router-link to="/" class="ath-btn-outline text-decoration-none">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m19 12H5M12 5l-7 7 7 7"/></svg>
          Quay lại mục lục
        </router-link>
      </div>

      <!-- Loading (Trạng thái đang tải dữ liệu sách từ Backend) -->
      <div v-if="loading" class="state-center reveal" data-reveal>
        <div class="vg-spinner"></div>
        <p class="state-text">Đang tải thông tin sách...</p>
      </div>

      <!-- Hiển thị thẻ 404 khi mã sách không tồn tại hoặc đã bị xóa mềm -->
      <ResourceNotFound v-else-if="notFound" title="Không tìm thấy cuốn sách này"
        message="Mã sách không tồn tại hoặc ấn phẩm đã được gỡ khỏi danh mục." />
      <!-- Hiển thị thông báo lỗi mạng và nút thử tải lại -->
      <div v-else-if="loadError" class="vg-shell reveal" role="alert" style="max-width: 640px; margin: 4rem auto; text-align: center;">
        <div class="vg-core empty-state"><h2 class="empty-title">Không thể tải thông tin sách</h2><p class="empty-sub">{{ loadError }}</p><button class="ath-btn-primary" type="button" @click="fetchData">Thử tải lại</button></div>
      </div>

      <!-- Book detail (Nội dung chi tiết sách khi tải thành công) -->
      <div v-else class="book-detail-grid">
        <!-- ===== LEFT: Cover (Cột trái: Ảnh bìa sách & Trạng thái tồn kho) ===== -->
        <div class="cover-col reveal" data-reveal>
          <div class="cover-shell">
            <div class="cover-core">
              <img
                :src="coverUrl"
                :alt="book.TenSach"
                class="cover-img"
                @error="onImageError"
              />
              <!-- Spine (Hiệu ứng gáy sách đổ bóng) -->
              <span class="cover-spine" aria-hidden="true"></span>
            </div>
          </div>

          <!-- Status below cover (Huy hiệu báo còn sách hay tạm hết trong kho) -->
          <div class="cover-status-wrap">
            <span
              v-if="book.SoQuyen > 0"
              class="ath-badge ath-badge-available"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></svg>
              Sẵn sàng phục vụ — {{ book.SoQuyen }} cuốn
            </span>
            <span v-else class="ath-badge ath-badge-out">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>
              Tạm hết tại kho
            </span>
          </div>
        </div>

        <!-- ===== RIGHT: Meta (Cột phải: Thông tin học thuật, Tóm tắt & Nút đăng ký mượn) ===== -->
        <div class="meta-col">
          <!-- Eyebrow code (Nhãn mã định danh sách) -->
          <div class="reveal" data-reveal>
            <span class="eyebrow">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
              MÃ SÁCH: {{ book.MaSach }}
            </span>
          </div>

          <!-- Title (Tên đầy đủ của đầu sách) -->
          <h1 class="book-title reveal reveal-d1" data-reveal>{{ book.TenSach }}</h1>

          <!-- Author (Tên tác giả) -->
          <p class="book-author reveal reveal-d2" data-reveal>
            Tác giả: <em>{{ book.TacGia }}</em>
          </p>

          <!-- Spec grid (Lưới thông số xuất bản: NXB, Thể loại, Năm XB, Đơn giá bảo lưu) -->
          <div class="spec-shell reveal reveal-d2" data-reveal>
            <div class="spec-core">
              <dl class="spec-grid">
                <div class="spec-item">
                  <dt>Nhà xuất bản</dt>
                  <dd>{{ publisherName }} <span class="font-mono-code" style="font-size: 0.7rem; color: var(--ink-muted);">({{ book.MaNXB }})</span></dd>
                </div>
                <div class="spec-item">
                  <dt>Thể loại</dt>
                  <dd>{{ genreName }}</dd>
                </div>
                <div class="spec-item">
                  <dt>Năm xuất bản</dt>
                  <dd>{{ book.NamXuatBan || '—' }}</dd>
                </div>
                <div class="spec-item">
                  <dt>Đơn giá bảo lưu (đền bù)</dt>
                  <dd class="font-mono-code" style="font-weight: 700; color: var(--ink-primary);">{{ formatCurrency(book.DonGia) }}</dd>
                </div>
              </dl>
            </div>
          </div>

          <!-- Description (Tóm tắt nội dung cuốn sách) -->
          <div class="book-desc reveal reveal-d3" data-reveal>
            <h2 class="desc-heading">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              Tóm tắt nội dung
            </h2>
            <p class="desc-text">{{ book.MoTa || 'Hiện chưa có tóm tắt chi tiết cho cuốn sách này.' }}</p>
          </div>

          <!-- CTA (Khu vực nút bấm Đăng ký mượn sách và ghi chú thời hạn 3 ngày nhận / 14 ngày mượn) -->
          <div class="cta-row reveal reveal-d4" data-reveal>
            <button
              v-if="book.SoQuyen > 0"
              class="ath-btn-primary borrow-btn"
              @click="handleOpenBorrow"
              :disabled="checkingBorrowStatus"
              type="button"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
              {{ checkingBorrowStatus ? 'Đang kiểm tra trạng thái thẻ…' : 'Đăng ký mượn cuốn này' }}
              <span class="btn-island" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M7.5 16.5l9-9M9 7.5h7.5V15"/></svg>
              </span>
            </button>
            <button v-else class="ath-btn-outline borrow-btn" disabled>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>
              Tạm hết trong kho
            </button>

            <p class="cta-note">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color: var(--status-available);" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              Nhận trong 3 ngày sau khi duyệt · Mượn 14 ngày từ lúc bàn giao
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Borrow Modal (Modal xác nhận thông tin đăng ký mượn) -->
    <BorrowModal :show="showBorrowModal" :book="book" @close="showBorrowModal = false" @confirm="submitBorrowRequest" />
    <!-- Toast hiển thị thông báo kết quả thao tác -->
    <ToastNotification ref="toast" />
  </div>
</template>

<script>
/**
 * =========================================================================================
 * VIEW CHI TIẾT SÁCH (BOOK DETAIL VIEW - FRONTEND_USER)
 * =========================================================================================
 * Luồng hoạt động chính:
 * 1. Nhận tham số `:id` (`MaSach` hoặc `_id`) từ Vue Router (`this.$route.params.id`).
 * 2. Gọi `sachService.get(id)` để lấy thông tin sách, kết hợp `Promise.allSettled` tải danh mục
 *    Nhà xuất bản (`nxbService.getAll`) và Thể loại (`theloaiService.getAll`) để ánh xạ tên hiển thị.
 * 3. Trước khi mở `BorrowModal` (`handleOpenBorrow`), gọi `authService.fetchMe()` để kiểm tra
 *    trạng thái thẻ độc giả theo thời gian thực từ Server: chặn ngay nếu thẻ đang bị `Khoa`
 *    hoặc nằm trong `DanhSachDen` (3 lần vi phạm).
 * 4. Theo dõi watcher `"$route.params.id"` để tự động tải lại dữ liệu khi độc giả bấm chọn một
 *    cuốn sách gợi ý khác từ khung chat Trợ lý AI (`LibraryChatbox`) ngay trên trang chi tiết.
 * =========================================================================================
 */
import BorrowModal from "../components/BorrowModal.vue";
import ToastNotification from "../components/ToastNotification.vue";
import ResourceNotFound from "../components/ResourceNotFound.vue";
import sachService from "../services/sach.service";
import nxbService from "../services/nhaxuatban.service";
import theloaiService from "../services/theloai.service";
import theoDoiService from "../services/theodoimuon.service";
import authService from "../services/auth.service";

export default {
  name: "BookDetail",
  components: { BorrowModal, ToastNotification, ResourceNotFound },
  data() {
    return {
      // Đối tượng dữ liệu chi tiết đầu sách hiện tại
      book: null,
      // Danh sách Nhà xuất bản để tra cứu tên NXB từ MaNXB
      publishers: [],
      // Danh sách Thể loại để tra cứu tên thể loại từ MaTheLoai
      genres: [],
      // Cờ trạng thái đang tải dữ liệu
      loading: false,
      // Cờ đánh dấu lỗi 404 khi sách không tồn tại hoặc đã bị xóa mềm
      notFound: false,
      // Chuỗi thông báo lỗi mạng/máy chủ
      loadError: "",
      // Cờ điều khiển đóng/mở modal xác nhận mượn sách
      showBorrowModal: false,
      // Cờ khóa nút mượn trong lúc đang gọi API fetchMe() kiểm tra trạng thái thẻ
      checkingBorrowStatus: false,
      // Ảnh bìa mặc định khi sách chưa có ảnh hoặc URL ảnh bị lỗi
      defaultCover: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80",
      // Đối tượng IntersectionObserver phục vụ hiệu ứng xuất hiện mượt mà (scroll reveal)
      revealObserver: null,
    };
  },
  computed: {
    /** Chuẩn hóa đường dẫn ảnh bìa sách (ưu tiên HTTPS Cloudinary, hỗ trợ `/uploads/`, fallback về `defaultCover`). */
    coverUrl() {
      const path = this.book?.HinhAnh || "";
      if (/^https:\/\//i.test(path)) return path;
      if (path.startsWith("/uploads/")) return `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}${path}`;
      return this.defaultCover;
    },
    /** Tra cứu tên Nhà xuất bản (`TENNXB`) từ mã `book.MaNXB`. */
    publisherName() {
      if (!this.book || !this.book.MaNXB) return "—";
      const p = this.publishers.find(n => n.MaNXB === this.book.MaNXB);
      return p ? p.TENNXB : this.book.MaNXB;
    },
    /** Tra cứu tên Thể loại (`TenTheLoai`) từ mã `book.MaTheLoai`. */
    genreName() {
      const genre = this.genres.find(item => item.MaTheLoai === this.book?.MaTheLoai);
      return genre?.TenTheLoai || "Chưa phân loại";
    },
  },
  watch: {
    /** Khi tham số `:id` trên URL thay đổi (ví dụ bấm link sách gợi ý trong AI Chatbox), tải lại dữ liệu sách mới. */
    "$route.params.id"() {
      this.fetchData();
    },
  },
  /** Tải thông tin sách ngay khi component được khởi tạo. */
  created() { this.fetchData(); },
  /** Kích hoạt hiệu ứng scroll reveal sau khi DOM đã render. */
  mounted() { this.initReveal(); },
  /** Ngắt kết nối IntersectionObserver trước khi hủy component để tránh rò rỉ bộ nhớ. */
  beforeUnmount() { if (this.revealObserver) this.revealObserver.disconnect(); },
  methods: {
    /** Khởi tạo IntersectionObserver để gắn class `is-visible` cho các phần tử có thuộc tính `[data-reveal]`. */
    initReveal() {
      if (this.revealObserver) this.revealObserver.disconnect();
      this.revealObserver = new IntersectionObserver(
        (entries) => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-visible"); this.revealObserver.unobserve(e.target); } }),
        { threshold: 0.06 }
      );
      this.$el.querySelectorAll("[data-reveal]").forEach(el => this.revealObserver.observe(el));
    },
    /**
     * Tải dữ liệu chi tiết sách, danh mục NXB và Thể loại từ Backend.
     * Nếu API sách trả về HTTP 404 -> bật cờ `notFound = true` để hiển thị component `ResourceNotFound`.
     */
    async fetchData() {
      this.loading = true;
      this.book = null;
      this.notFound = false;
      this.loadError = "";
      try {
        const id = this.$route.params.id;
        this.book = await sachService.get(id);
        const [publishers, genres] = await Promise.allSettled([nxbService.getAll(), theloaiService.getAll()]);
        this.publishers = publishers.status === "fulfilled" ? publishers.value : [];
        this.genres = genres.status === "fulfilled" ? genres.value : [];
        if (publishers.status === "rejected") this.$refs.toast.show(publishers.reason.response?.data?.message || "Không thể tải danh mục nhà xuất bản.", "error");
      } catch (error) {
        if (error.response?.status === 404) this.notFound = true;
        else this.loadError = error.response?.data?.message || "Vui lòng kiểm tra kết nối và thử lại.";
      } finally {
        this.loading = false;
        this.$nextTick(() => this.initReveal());
      }
    },
    /** Định dạng đơn giá sách theo chuẩn tiền tệ Việt Nam (`vi-VN`, đơn vị `₫`). */
    formatCurrency(val) {
      if (!val) return "0 ₫";
      return Number(val).toLocaleString("vi-VN") + " ₫";
    },
    /** Thay thế bằng ảnh bìa mặc định nếu ảnh bìa chính bị lỗi tải. */
    onImageError(e) { e.target.src = this.defaultCover; },
    /**
     * Xử lý khi độc giả bấm nút "Đăng ký mượn cuốn này":
     * 1. Nếu chưa đăng nhập -> chuyển hướng sang `/login?redirect=...`.
     * 2. Gọi `authService.fetchMe()` để đồng bộ trạng thái thẻ mới nhất từ Server.
     * 3. Kiểm tra thẻ không nằm trong `DanhSachDen` hay bị `Khoa`, nếu hợp lệ mới mở `BorrowModal`.
     */
    async handleOpenBorrow() {
      let u = authService.getUser();
      if (!u) { this.$router.push(`/login?redirect=${this.$route.fullPath}`); return; }
      if (!authService.isReader(u)) {
        this.$refs.toast.show("Chỉ độc giả mới có thể đăng ký mượn sách.", "error");
        return;
      }
      if (this.checkingBorrowStatus) return;
      this.checkingBorrowStatus = true;
      try {
        u = await authService.fetchMe();
      } catch (error) {
        this.$refs.toast.show(error.response?.data?.message || "Không thể kiểm tra trạng thái thẻ lúc này. Vui lòng thử lại.", "error", 5000);
        this.checkingBorrowStatus = false;
        return;
      }
      this.checkingBorrowStatus = false;
      if (!u || !authService.isReader(u)) {
        this.$refs.toast.show("Không thể xác minh hồ sơ độc giả. Vui lòng đăng nhập lại.", "error", 5000);
        return;
      }
      if (u.TrangThaiThe === "DanhSachDen") {
        this.$refs.toast.show("Thẻ của bạn đang ở Danh sách đen. Vui lòng liên hệ quầy thủ thư!", "error", 5000); return;
      }
      if (u.TrangThaiThe === "Khoa") {
        this.$refs.toast.show("Thẻ của bạn hiện đang bị khóa tạm thời. Vui lòng liên hệ thủ thư!", "error", 5000); return;
      }
      this.showBorrowModal = true;
    },
    /**
     * Gửi yêu cầu đăng ký mượn sách (`theoDoiService.dangKyMuon`) khi độc giả xác nhận trong `BorrowModal`.
     * Sau khi thành công: đóng Modal, hiển thị Toast thông báo và gọi `fetchData()` để cập nhật lại tồn kho.
     */
    async submitBorrowRequest(payload) {
      if (!authService.isLoggedIn()) { this.$router.push(`/login?redirect=${this.$route.fullPath}`); return; }
      try {
        const result = await theoDoiService.dangKyMuon({ MaDocGia: authService.getUser()?.MaDocGia, MaSach: payload.maSach, GhiChu: payload.ghiChu });
        this.showBorrowModal = false;
        this.$refs.toast.show(result.message || "Đăng ký mượn thành công!");
        this.fetchData();
      } catch (err) {
        this.$refs.toast.show(err.response?.data?.message || "Không thể đăng ký mượn.", "error", 4500);
      }
    }
  }
};
</script>

<style scoped>
.book-detail-grid {
  display: grid;
  grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
  gap: clamp(1.5rem, 3vw, 2.75rem);
  align-items: start;
  max-width: 1240px;
  margin-inline: auto;
  padding: clamp(1rem, 2.4vw, 2rem);
  border: 2px solid var(--ink-primary, #111);
  border-radius: 1rem;
  background: var(--paper, #fffdf2);
  box-shadow: 5px 5px 0 var(--ink-primary, #111);
}
.cover-col { min-width: 0; }
.meta-col { min-width: 0; }
.cover-shell {
  max-width: 280px;
  margin-inline: auto;
  padding: .45rem;
  border: 2px solid var(--ink-primary, #111);
  border-radius: .85rem;
  background: var(--paper-subtle, #fff);
  box-shadow: 4px 4px 0 var(--ink-primary, #111);
}
.cover-core {
  position: relative;
  border-radius: .5rem;
  overflow: hidden;
  background: var(--paper-subtle, #fff);
}
.cover-img {
  display: block;
  width: 100%;
  aspect-ratio: 3/4;
  object-fit: cover;
}
.cover-spine {
  position: absolute;
  inset: 0 auto 0 0;
  width: 10px;
  pointer-events: none;
  background: linear-gradient(90deg, rgba(0,0,0,.24), rgba(255,255,255,.12) 45%, rgba(0,0,0,.06));
}
.cover-status-wrap {
  display: flex;
  justify-content: center;
  margin-top: 1rem;
}

.cover-status-wrap { padding-inline: .25rem; }
.cover-status-wrap :deep(.ath-badge) { white-space: normal; text-align: center; }
.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: .45rem;
  max-width: 100%;
  padding: .4rem .65rem;
  border: 2px solid var(--ink-primary, #111);
  border-radius: .45rem;
  background: var(--brand-yellow, #fdc800);
  color: var(--ink-primary, #111);
  font: 700 .75rem/1.3 var(--font-sans, "Be Vietnam Pro", sans-serif);
  letter-spacing: .06em;
  overflow-wrap: anywhere;
}
.book-title {
  font-family: var(--font-sans, "Be Vietnam Pro", sans-serif);
  font-size: clamp(1.8rem, 3.4vw, 2.8rem);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--ink-primary);
  margin: .9rem 0 .5rem;
  overflow-wrap: anywhere;
}
.book-author {
  font-family: var(--font-sans, "Be Vietnam Pro", sans-serif);
  font-size: 1rem;
  color: var(--ink-secondary);
  margin-bottom: 1.25rem;
}
.book-author em { font-style: italic; color: var(--ink-primary); font-weight: 600; }
.spec-shell {
  padding: .85rem;
  border: 2px solid var(--ink-primary, #111);
  border-radius: .75rem;
  background: var(--paper-subtle, #fff);
  box-shadow: 3px 3px 0 var(--ink-primary, #111);
  margin-bottom: 1.5rem;
}
.spec-core {
  background: transparent;
}
.spec-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .35rem .75rem;
}
.spec-item {
  min-width: 0;
  padding: .7rem;
  border-left: 3px solid var(--brand-violet, #432dd7);
  background: var(--paper, #fffdf2);
}
.spec-item dt {
  font-size: .67rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-muted);
  margin-bottom: 0.3rem;
}
.spec-item dd {
  margin: 0;
  font-size: .9rem;
  font-weight: 600;
  color: var(--ink-primary);
  overflow-wrap: anywhere;
}
.book-desc { margin-bottom: 1.5rem; }
.desc-heading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: .75rem;
  font-weight: 600;
  letter-spacing: .08em;
  text-transform: uppercase;
  color: var(--ink-muted);
  margin-bottom: .55rem;
}
.desc-text {
  font-size: .95rem;
  line-height: 1.75;
  color: var(--ink-secondary);
  overflow-wrap: anywhere;
}
.cta-row {
  padding-top: 1rem;
  border-top: 2px solid var(--ink-primary, #111);
}
.borrow-btn { min-height: 48px; max-width: 100%; justify-content: space-between; padding: .5rem .55rem .5rem 1rem; }
.cta-note {
  display: flex;
  align-items: flex-start;
  gap: .5rem;
  font-size: .85rem;
  color: var(--ink-muted);
  margin: 0;
  line-height: 1.6;
}
.state-center { display: flex; flex-direction: column; align-items: center; padding: 5rem 1rem; gap: 1rem; }
.state-text { font-size: 0.9rem; color: var(--ink-muted); margin: 0; }
.empty-state { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 4rem 2rem; gap: 1rem; }
.empty-title { font-family: var(--font-sans, "Be Vietnam Pro", sans-serif); font-size: 1.4rem; font-weight: 700; color: var(--ink-primary); margin: 0; }
.empty-sub { font-size: 0.9rem; color: var(--ink-muted); margin: 0; }
.btn-island { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; margin-left: .5rem; border: 2px solid currentColor; border-radius: .35rem; flex-shrink: 0;
}
@media (max-width: 767px) {
  .book-detail-grid { grid-template-columns: minmax(0, 1fr); gap: 1.5rem; }
  .cover-shell { width: min(100%, 220px); }
}
@media (max-width: 420px) {
  .book-detail-grid { padding: .85rem; box-shadow: 3px 3px 0 var(--ink-primary, #111); }
  .spec-grid { grid-template-columns: minmax(0, 1fr); }
  .book-title { font-size: clamp(1.55rem, 8vw, 2rem); }
}
</style>
