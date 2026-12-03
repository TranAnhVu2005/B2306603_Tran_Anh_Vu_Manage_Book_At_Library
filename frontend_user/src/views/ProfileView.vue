<template>
  <!-- =====================================================================================
       TRANG HỒ SƠ CÁ NHÂN & QUẢN LÝ MƯỢN TRẢ ĐỘC GIẢ (PROFILE VIEW - FRONTEND_USER)
       Trang nghiệp vụ cá nhân quan trọng nhất của Độc giả (`USER`) tại đường dẫn `/profile`:
       1. CỘT TRÁI (Reader Card):
          - Ảnh đại diện (`AnhDaiDien` hoặc chữ cái viết tắt), Họ tên, Mã thẻ (`MaDocGia`).
          - Huy hiệu Trạng thái thẻ (`HoatDong`, `Khoa` khẩn cấp, hoặc `DanhSachDen` do 3 lần vi phạm).
          - Thanh tiến trình Số lần vi phạm (`SoLanViPham / 3`) cùng thông tin SĐT, Giới tính, Địa chỉ.
          - Nút mở Modal "Chỉnh sửa hồ sơ" (cập nhật thông tin cá nhân & tải ảnh đại diện mới).
       2. CỘT PHẢI (Borrow History Panel):
          - Chia làm 3 Tab rõ ràng:
            + `Đang mượn` (`DangMuon`): Cho phép "Gia hạn 7 ngày" (tối đa 1 lần trước hạn) hoặc "Báo mất & Đền bù".
            + `Chờ xử lý` (`ChoDuyet`, `ChoNhan`): Cho phép "Hủy yêu cầu" trước khi nhận sách.
            + `Lịch sử` (`DaTra`, `MatSach`, `TuChoi`, `DaHuy`, `QuaHanNhan`): Theo dõi trạng thái duyệt đền bù.
       3. HỆ THỐNG 4 MODAL NGHIỆP VỤ:
          - Modal xác nhận Hủy yêu cầu mượn đang chờ (`showCancelBorrowModal`).
          - Modal xác nhận Gia hạn thêm 7 ngày (`showRenewBorrowModal`).
          - Modal Báo mất sách & Đền bù (`showLossPayosModal`): Hỗ trợ chọn giữa Chuyển khoản PayOS (VietQR
            tự động kèm cơ chế polling 5 giây) và Trả tiền mặt trực tiếp tại quầy (`TrucTiep`).
          - Modal Chỉnh sửa hồ sơ & Upload Avatar kiểm tra Magic Bytes (`showEditProfileModal`).
       ===================================================================================== -->
  <div class="vg-page">
    <div>
      <!-- ===== PAGE HEADER ===== -->
      <div class="vg-page-header d-flex justify-content-between align-items-center flex-wrap gap-3 reveal" data-reveal>
        <div>
          <span class="vg-section-label">TÀI KHOẢN ĐỘC GIẢ</span>
          <h1 class="page-title">Hồ sơ cá nhân</h1>
          <p class="profile-page-intro">Cập nhật thông tin thẻ độc giả và theo dõi các phiếu mượn của bạn.</p>
        </div>
        <router-link to="/" class="ath-btn-outline text-decoration-none">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          Tìm thêm sách
        </router-link>
      </div>

      <!-- Not logged in -->
      <div v-if="!currentUser" class="vg-shell reveal" data-reveal
        style="max-width: 480px; margin: 4rem auto; text-align: center;">
        <div class="vg-core empty-state">
          <div class="empty-icon-wrap">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h2 class="empty-title">Vui lòng đăng nhập</h2>
          <p class="empty-sub">Bạn cần đăng nhập để xem thông tin hồ sơ của mình.</p>
          <router-link to="/login" class="ath-btn-primary text-decoration-none">
            Đăng nhập ngay
            <span class="btn-island" aria-hidden="true">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </span>
          </router-link>
        </div>
      </div>

      <!-- Main content -->
      <div v-else class="profile-layout">
        <!-- ===== LEFT: Reader Card ===== -->
        <aside class="reveal" data-reveal>
          <div class="vg-shell reader-card-shell">
            <div class="vg-core reader-card">
              <!-- Avatar & name -->
              <div class="reader-card-top">
                <div class="vg-avatar shadow-sm overflow-hidden">
                  <img v-if="profileAvatarUrl" :src="profileAvatarUrl" :alt="displayName" class="profile-avatar-img"
                    @error="onAvatarError" />
                  <span v-else>{{ userInitials }}</span>
                </div>
                <h2 class="reader-name">{{ displayName }}</h2>
                <span class="reader-code font-mono-code">Mã thẻ: {{ currentUser.MaDocGia }}</span>

                <!-- Status badge -->
                <span v-if="readerInfo?.TrangThaiThe === 'DanhSachDen'" class="ath-badge ath-badge-danh-sach-den mt-3">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                    aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <path d="m4.9 4.9 14.2 14.2" />
                  </svg>
                  Danh sách đen
                </span>
                <span v-else-if="readerInfo?.TrangThaiThe === 'Khoa'" class="ath-badge ath-badge-out mt-3">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                    aria-hidden="true">
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Tạm Khóa
                </span>
                <span v-else class="ath-badge ath-badge-available mt-3">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                    aria-hidden="true">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <path d="m9 11 3 3L22 4" />
                  </svg>
                  Đang Hoạt Động
                </span>
              </div>

              <!-- Info rows -->
              <div class="reader-info-list">
                <!-- Vi phạm progress -->
                <div class="reader-info-row">
                  <span class="reader-info-label">Số lần vi phạm</span>
                  <span class="reader-info-val fw-bold"
                    :class="viPhamCount >= 3 ? 'text-danger' : viPhamCount > 0 ? 'text-warning' : 'text-success'">
                    {{ viPhamCount }} / 3
                  </span>
                </div>
                <div class="vg-progress-track mb-3">
                  <div class="vg-progress-bar"
                    :class="viPhamCount >= 3 ? 'danger' : viPhamCount > 0 ? 'warning' : 'safe'"
                    :style="{ width: Math.min((viPhamCount / 3) * 100, 100) + '%' }"></div>
                </div>

                <div class="reader-info-row">
                  <span class="reader-info-label">Số điện thoại</span>
                  <span class="reader-info-val font-mono-code">{{ readerInfo?.DienThoai || '—' }}</span>
                </div>
                <div class="reader-info-row">
                  <span class="reader-info-label">Giới tính</span>
                  <span class="reader-info-val">{{ genderText }}</span>
                </div>
                <div class="reader-info-row">
                  <span class="reader-info-label">Địa chỉ</span>
                  <span class="reader-info-val reader-address text-truncate" :title="readerInfo?.DiaChi">{{
                    readerInfo?.DiaChi || '—' }}</span>
                </div>
                <div class="reader-info-row border-0">
                  <span class="reader-info-label">Vai trò</span>
                  <span class="ath-badge ath-badge-neutral">ĐỘC GIẢ</span>
                </div>
              </div>

              <button v-if="readerInfo?.MaDocGia" class="ath-btn-outline profile-edit-button" type="button"
                @click="openProfileEditor">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
                </svg>
                Chỉnh sửa hồ sơ
              </button>

              <!-- Cảnh báo trạng thái danh sách đen -->
              <div v-if="readerInfo?.TrangThaiThe === 'DanhSachDen'" class="danh-sach-den-warning">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true" class="flex-shrink-0 mt-0.5">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <path d="M12 9v4" />
                  <circle cx="12" cy="17" r="1" fill="currentColor" />
                </svg>
                <span>Thẻ đang trong Danh sách đen do đạt 3 lần vi phạm. Vui lòng liên hệ quản trị viên để được xem xét
                  gỡ thẻ; lịch sử vi phạm vẫn được bảo toàn.</span>
              </div>
            </div>
          </div>
        </aside>

        <!-- ===== RIGHT: Borrow History ===== -->
        <div class="borrows-panel reveal reveal-d1" data-reveal>
          <div class="profile-section-heading">
            <span class="vg-section-label">HOẠT ĐỘNG THƯ VIỆN</span>
            <h2 class="profile-section-title">Sách đang mượn và lịch sử</h2>
            <p class="profile-page-intro">Theo dõi yêu cầu chờ duyệt, hạn trả và các giao dịch trước đây.</p>
          </div>
          <div class="vg-shell">
            <div class="vg-core p-0 overflow-hidden">
              <!-- Tab bar -->
              <div class="borrows-tabs">
                <div class="vg-tabs">
                  <button class="vg-tab" :class="{ 'is-active': activeTab === 'active' }" @click="activeTab = 'active'"
                    type="button">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                      aria-hidden="true">
                      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                    </svg>
                    Đang mượn <span class="tab-count">{{ activeBorrows.length }}</span>
                  </button>
                  <button class="vg-tab" :class="{ 'is-active': activeTab === 'pending' }"
                    @click="activeTab = 'pending'" type="button">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                      aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 6v6l4 2" />
                    </svg>
                    Chờ xử lý <span class="tab-count">{{ pendingBorrows.length }}</span>
                  </button>
                  <button class="vg-tab" :class="{ 'is-active': activeTab === 'history' }"
                    @click="activeTab = 'history'" type="button">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                      aria-hidden="true">
                      <path d="M3 3v5h5" />
                      <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
                    </svg>
                    Lịch sử <span class="tab-count">{{ historyBorrows.length }}</span>
                  </button>
                </div>
              </div>
              <p v-if="activeTab === 'pending' && pendingBorrows.length" class="pending-borrow-hint">
                Bạn có thể hủy trước khi nhận sách. Sau khi được duyệt, vui lòng nhận trong 3 ngày; hạn mượn 14 ngày chỉ bắt đầu khi thủ thư xác nhận bàn giao.
              </p>

              <!-- Loading -->
              <div v-if="loading" class="borrows-state">
                <div class="vg-spinner"></div>
                <p class="state-text">Đang tải lịch sử mượn sách...</p>
              </div>

              <!-- Empty tab -->
              <div v-else-if="currentTabList.length === 0" class="borrows-state">
                <div class="empty-icon-wrap mb-2">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"
                    stroke-linecap="round" stroke-linejoin="round" style="color: var(--ink-muted);" aria-hidden="true">
                    <rect width="16" height="20" x="4" y="2" rx="2" />
                    <path d="M8 10h8M8 14h4" />
                  </svg>
                </div>
                <p class="state-text">Chưa có bản ghi nào trong mục này.</p>
              </div>

              <!-- Table -->
              <div v-else class="borrows-table-wrap">
                <table class="ath-table mb-0">
                  <thead>
                    <tr>
                      <th class="ps-4">Sách</th>
                      <th>Ngày đăng ký / mượn</th>
                      <th>Hạn nhận / trả</th>
                      <th>Trạng thái</th>
                      <th class="pe-4">Ghi chú / Bồi thường</th>
                      <th class="pe-4 borrow-actions-heading">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in currentTabList" :key="item._id">
                      <td class="ps-4">
                        <router-link :to="'/books/' + item.MaSach" class="book-link">
                          <strong>{{ bookName(item.MaSach) }}</strong>
                        </router-link>
                        <span class="font-mono-code text-muted d-block" style="font-size: 0.7rem;">{{ item.MaSach
                          }}</span>
                      </td>
                      <td class="font-mono-code text-nowrap" style="font-size: 0.82rem;">{{ formatDateOnly(item.TrangThai === 'DangMuon' ? item.NgayMuon : (item.NgayDangKy || item.NgayDuyet)) }}</td>
                      <td class="text-nowrap">
                        <span class="font-mono-code" style="font-size: 0.82rem;"
                          :class="isOverdue(item) ? 'overdue-text' : ''">
                          {{ formatDateOnly(item.TrangThai === 'ChoNhan' ? item.HanNhan : item.NgayHenTra) }}
                        </span>
                        <span v-if="item.TrangThai === 'ChoNhan'" class="d-block small text-muted">Hạn đến nhận</span>
                        <span v-if="item.TrangThai === 'DangMuon' && item.SoLanGiaHan > 0" class="d-block small text-muted">Đã gia hạn 1 lần</span>
                        <span v-if="isOverdue(item)" class="ath-badge ath-badge-out d-inline-flex ms-1"
                          style="font-size: 0.6rem; padding: 0.1rem 0.35rem;">Quá hạn</span>
                      </td>
                      <td>
                        <span v-if="item.TrangThai === 'DangMuon'" class="ath-badge ath-badge-available">Đang
                          mượn</span>
                        <span v-else-if="item.TrangThai === 'ChoDuyet'" class="ath-badge ath-badge-pending">Chờ
                          duyệt</span>
                        <span v-else-if="item.TrangThai === 'ChoNhan'" class="ath-badge ath-badge-pending">Chờ nhận sách</span>
                        <span v-else-if="item.TrangThai === 'DaTra'" class="ath-badge ath-badge-neutral">Đã trả</span>
                        <span v-else-if="item.TrangThai === 'MatSach'" class="ath-badge ath-badge-out">Mất sách</span>
                        <span v-else-if="item.TrangThai === 'TuChoi'" class="ath-badge ath-badge-rejected">Từ
                          chối</span>
                        <span v-else-if="item.TrangThai === 'DaHuy'" class="ath-badge ath-badge-neutral">Đã hủy</span>
                        <span v-else-if="item.TrangThai === 'QuaHanNhan'" class="ath-badge ath-badge-out">Quá hạn nhận</span>

                        <!-- Trạng thái đền bù nếu phiếu Mất sách -->
                        <div v-if="item.TrangThai === 'MatSach' && compensationFor(item._id)" class="mt-1">
                          <span
                            v-if="compensationFor(item._id).TrangThaiDuyet === 'DaDuyet'"
                            class="payos-status-pill is-approved"
                          >
                            {{ compensationFor(item._id).PhuongThucDenBu === 'TrucTiep' ? 'Đã duyệt đền bù tại quầy' : 'Đã duyệt đền bù PayOS' }}
                          </span>
                          <span
                            v-else-if="compensationFor(item._id).TrangThaiDuyet === 'ChoDuyet'"
                            class="payos-status-pill is-waiting"
                          >
                            {{ compensationFor(item._id).PhuongThucDenBu === 'TrucTiep' ? 'Chờ duyệt tại quầy' : 'Chờ duyệt đền bù PayOS' }}
                          </span>
                          <span
                            v-else-if="compensationFor(item._id).TrangThaiDuyet === 'TuChoi'"
                            class="payos-status-pill is-rejected"
                          >
                            Từ chối đền bù
                          </span>
                          <span
                            v-else
                            class="payos-status-pill is-pending-pay"
                          >
                            Chờ chuyển khoản PayOS
                          </span>
                        </div>
                      </td>
                      <td class="pe-4" style="font-size: 0.82rem; color: var(--ink-muted);">
                        <span>{{ item.GhiChu || '—' }}</span>
                        <template v-if="item.GiaTriBoiThuong > 0">
                          <div class="boi-thuong fw-bold">
                            Đền bù: {{ item.GiaTriBoiThuong.toLocaleString('vi-VN') }} ₫
                          </div>
                        </template>
                        <div
                          v-if="compensationFor(item._id)?.LyDoTuChoi && compensationFor(item._id)?.TrangThaiDuyet === 'TuChoi'"
                          class="text-danger small fw-semibold mt-1"
                        >
                          Lý do từ chối: {{ compensationFor(item._id).LyDoTuChoi }}
                        </div>
                      </td>
                      <td v-if="activeTab === 'pending'" class="pe-4 borrow-actions-cell">
                        <button type="button" class="borrow-cancel-button" @click="openCancelBorrowModal(item)">
                          Hủy yêu cầu
                        </button>
                      </td>
                      <td v-else-if="activeTab === 'active'" class="pe-4 borrow-actions-cell">
                        <div class="d-flex flex-column align-items-end gap-2">
                          <button v-if="canRenew(item)" type="button" class="borrow-renew-button" @click="openRenewBorrowModal(item)">
                            Gia hạn 7 ngày
                          </button>
                          <span v-else class="borrow-renew-status">
                            {{ item.SoLanGiaHan > 0 ? 'Đã gia hạn' : 'Không thể gia hạn' }}
                          </span>
                          <button type="button" class="borrow-loss-payos-button" @click="openLossPayosModal(item)">
                            Báo mất &amp; Đền bù
                          </button>
                        </div>
                      </td>
                      <td v-else-if="activeTab === 'history'" class="pe-4 borrow-actions-cell">
                        <template v-if="item.TrangThai === 'MatSach'">
                          <span
                            v-if="compensationFor(item._id)?.TrangThaiDuyet === 'DaDuyet'"
                            class="borrow-renew-status text-success fw-bold"
                          >
                            Hoàn tất (#{{ compensationFor(item._id).MaDonThanhToan }})
                          </span>
                          <button
                            v-else-if="compensationFor(item._id)?.TrangThaiDuyet === 'ChoDuyet'"
                            type="button"
                            class="borrow-payos-view-button"
                            @click="openLossPayosModal(item)"
                          >
                            Xem GD chờ duyệt
                          </button>
                          <button
                            v-else-if="compensationFor(item._id)?.TrangThaiDuyet === 'TuChoi'"
                            type="button"
                            class="borrow-loss-payos-button"
                            @click="openLossPayosModal(item, true)"
                          >
                            Chọn lại phương thức
                          </button>
                          <button
                            v-else
                            type="button"
                            class="borrow-loss-payos-button"
                            @click="openLossPayosModal(item)"
                          >
                            {{ compensationFor(item._id) ? "Quét QR PayOS" : "Đền bù mất sách" }}
                          </button>
                        </template>
                        <span v-else class="borrow-renew-status">—</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Cancel pending borrow confirmation -->
    <div v-if="showCancelBorrowModal" class="ath-modal-overlay" @click.self="closeCancelBorrowModal">
      <div class="ath-modal-content borrow-cancel-modal" role="dialog" aria-modal="true"
        aria-labelledby="cancel-borrow-title">
        <div class="ath-modal-inner">
          <div class="modal-head borrow-cancel-head">
            <div class="borrow-cancel-heading">
              <span class="borrow-cancel-symbol" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 3 2.8 19a1.3 1.3 0 0 0 1.1 2h16.2a1.3 1.3 0 0 0 1.1-2L12 3Z" />
                  <path d="M12 9v5m0 3h.01" />
                </svg>
              </span>
              <div>
              <span class="vg-section-label">YÊU CẦU MƯỢN SÁCH</span>
              <h2 id="cancel-borrow-title" class="modal-title">Hủy yêu cầu đang chờ?</h2>
              </div>
            </div>
            <button type="button" class="modal-close" @click="closeCancelBorrowModal" :disabled="cancellingBorrow"
              aria-label="Đóng">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div class="borrow-cancel-body">
            <div class="borrow-cancel-book-card">
              <span class="borrow-cancel-book-label">SÁCH ĐĂNG KÝ</span>
              <p class="borrow-cancel-book">{{ cancelTarget ? bookName(cancelTarget.MaSach) : '' }}</p>
            </div>
            <p class="borrow-cancel-description">
              Yêu cầu chỉ hủy được trước khi thủ thư bàn giao sách. Nếu đã duyệt, cuốn sách đang được giữ cho bạn; khi hủy, sách sẽ được trả lại kho.
            </p>
            <p class="borrow-cancel-note">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" />
              </svg>
              <span>Phiếu chưa duyệt không đổi tồn kho; phiếu đã duyệt sẽ hoàn lại cuốn đang giữ.</span>
            </p>
          </div>
          <div class="profile-editor-actions borrow-cancel-actions">
            <button class="ath-btn-outline" type="button" :disabled="cancellingBorrow"
              @click="closeCancelBorrowModal">Giữ yêu cầu</button>
            <button class="borrow-cancel-confirm" type="button" :disabled="cancellingBorrow"
              @click="confirmCancelBorrow">
              {{ cancellingBorrow ? 'Đang hủy...' : 'Xác nhận hủy' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Renew active borrow confirmation -->
    <div v-if="showRenewBorrowModal" class="ath-modal-overlay" @click.self="closeRenewBorrowModal">
      <div class="ath-modal-content borrow-cancel-modal" role="dialog" aria-modal="true"
        aria-labelledby="renew-borrow-title">
        <div class="ath-modal-inner">
          <div class="modal-head borrow-cancel-head">
            <div class="borrow-cancel-heading">
              <span class="borrow-renew-symbol" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round" stroke-linejoin="round">
                  <path d="M20 7v5h-5M4 17v-5h5" />
                  <path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" />
                </svg>
              </span>
              <div>
                <span class="vg-section-label">GIA HẠN MƯỢN SÁCH</span>
                <h2 id="renew-borrow-title" class="modal-title">Gia hạn thêm 7 ngày?</h2>
              </div>
            </div>
            <button type="button" class="modal-close" @click="closeRenewBorrowModal" :disabled="renewingBorrow"
              aria-label="Đóng">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div class="borrow-cancel-body">
            <div class="borrow-cancel-book-card">
              <span class="borrow-cancel-book-label">SÁCH ĐANG MƯỢN</span>
              <p class="borrow-cancel-book">{{ renewTarget ? bookName(renewTarget.MaSach) : '' }}</p>
            </div>
            <p class="borrow-cancel-description">
              Hạn trả hiện tại: <strong>{{ formatDateOnly(renewTarget?.NgayHenTra) }}</strong>. Sau khi gia hạn, hạn trả mới là
              <strong>{{ renewalDuePreview() }}</strong>.
            </p>
            <p class="borrow-cancel-note">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" />
              </svg>
              <span>Mỗi phiếu chỉ được gia hạn một lần và phải thực hiện trước ngày đến hạn trả.</span>
            </p>
          </div>
          <div class="profile-editor-actions borrow-cancel-actions">
            <button class="ath-btn-outline" type="button" :disabled="renewingBorrow"
              @click="closeRenewBorrowModal">Để sau</button>
            <button class="borrow-renew-confirm" type="button" :disabled="renewingBorrow"
              @click="confirmRenewBorrow">
              {{ renewingBorrow ? 'Đang gia hạn...' : 'Xác nhận gia hạn' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Báo mất sách & Chuyển khoản đền bù trực tuyến qua PayOS -->
    <div v-if="showLossPayosModal" class="ath-modal-overlay" @click.self="closeLossPayosModal">
      <div class="ath-modal-content borrow-cancel-modal payos-loss-modal" role="dialog" aria-modal="true"
        aria-labelledby="loss-payos-title">
        <div class="ath-modal-inner">
          <div class="modal-head borrow-cancel-head">
            <div class="borrow-cancel-heading">
              <span class="borrow-cancel-symbol" aria-hidden="true">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round" stroke-linejoin="round">
                  <rect width="20" height="14" x="2" y="5" rx="2" />
                  <line x1="2" x2="22" y1="10" y2="10" />
                </svg>
              </span>
              <div>
                <span class="vg-section-label">BÁO MẤT &amp; ĐỀN BÙ SÁCH</span>
                <h2 id="loss-payos-title" class="modal-title">
                  {{
                    activePayosTx && !forceNewPayos
                      ? (activePayosTx.PhuongThucDenBu === "TrucTiep" ? "Đền bù trực tiếp tại quầy" : "Chuyển khoản đền bù qua PayOS")
                      : "Báo mất sách &amp; Chọn phương thức đền bù"
                  }}
                </h2>
              </div>
            </div>
            <button type="button" class="modal-close" @click="closeLossPayosModal" :disabled="creatingPayos || confirmingPayos"
              aria-label="Đóng">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>

          <div class="borrow-cancel-body">
            <!-- Thông tin sách -->
            <div class="borrow-cancel-book-card">
              <span class="borrow-cancel-book-label">SÁCH ĐỀN BÙ · {{ lossTarget?.MaSach }}</span>
              <p class="borrow-cancel-book">{{ lossTarget ? bookName(lossTarget.MaSach) : '' }}</p>
              <div class="payos-amount-line mt-1">
                Mức bồi thường (100% đơn giá sách):
                <strong class="text-danger">{{ bookCompensationAmount(lossTarget).toLocaleString("vi-VN") }} ₫</strong>
              </div>
            </div>

            <!-- Bước 1: Chọn phương thức đền bù & nhập lý do báo mất -->
            <template v-if="!activePayosTx || forceNewPayos">
              <div class="payos-form-group">
                <span class="payos-form-label">Chọn phương thức đền bù</span>
                <div class="compensation-method-grid" role="radiogroup" aria-label="Phương thức đền bù mất sách">
                  <button
                    type="button"
                    role="radio"
                    :aria-checked="compensationMethod === 'PayOS' ? 'true' : 'false'"
                    class="compensation-method-card"
                    :class="{ 'is-selected': compensationMethod === 'PayOS' }"
                    @click="selectCompensationMethod('PayOS')"
                  >
                    <span class="method-card-title">Chuyển khoản PayOS (VietQR)</span>
                    <span class="method-card-desc">Quét mã QR chuyển khoản trực tuyến, không cần đến thư viện, rồi chờ Thủ thư / Quản trị viên duyệt.</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    :aria-checked="compensationMethod === 'TrucTiep' ? 'true' : 'false'"
                    class="compensation-method-card"
                    :class="{ 'is-selected': compensationMethod === 'TrucTiep' }"
                    @click="selectCompensationMethod('TrucTiep')"
                  >
                    <span class="method-card-title">Trả trực tiếp tại quầy</span>
                    <span class="method-card-desc">Ghi nhận báo mất trên website rồi đến quầy thư viện đóng tiền mặt để Thủ thư / Quản trị viên duyệt.</span>
                  </button>
                </div>
              </div>

              <div class="payos-form-group">
                <label class="payos-form-label" for="loss-reason-input">Lý do / Ghi chú báo mất sách</label>
                <textarea
                  id="loss-reason-input"
                  v-model.trim="lossReason"
                  class="ath-input payos-textarea"
                  rows="3"
                  maxlength="500"
                  placeholder="Nhập lý do làm mất sách..."
                ></textarea>
              </div>
              <p class="borrow-cancel-note">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" />
                </svg>
                <span v-if="compensationMethod === 'TrucTiep'">
                  Hệ thống sẽ chuyển phiếu sang trạng thái <strong>Mất sách</strong> và gửi yêu cầu tới quầy thư viện. Khi bạn đến đóng tiền trực tiếp, Thủ thư / Quản trị viên sẽ duyệt hoàn tất.
                </span>
                <span v-else>
                  Bạn không cần đến trực tiếp thư viện. Sau khi xác nhận, hệ thống sẽ tạo mã <strong>VietQR / PayOS</strong> để bạn chuyển khoản và gửi chờ Quản trị viên / Thủ thư duyệt.
                </span>
              </p>
            </template>

            <!-- Bước 2A: Đã đăng ký đền bù TRỰC TIẾP tại quầy -->
            <template v-else-if="activePayosTx.PhuongThucDenBu === 'TrucTiep'">
              <div
                class="payos-review-banner"
                :class="{
                  'is-approved': activePayosTx.TrangThaiDuyet === 'DaDuyet',
                  'is-waiting': activePayosTx.TrangThaiDuyet === 'ChoDuyet',
                  'is-rejected': activePayosTx.TrangThaiDuyet === 'TuChoi',
                }"
              >
                <strong v-if="activePayosTx.TrangThaiDuyet === 'DaDuyet'">
                  Thư viện đã xác nhận nhận tiền trực tiếp tại quầy và duyệt hoàn tất khoản đền bù này.
                </strong>
                <strong v-else-if="activePayosTx.TrangThaiDuyet === 'TuChoi'">
                  Yêu cầu trước bị từ chối: {{ activePayosTx.LyDoTuChoi || "Vui lòng liên hệ thư viện." }}
                </strong>
                <strong v-else>
                  Đã đăng ký đền bù trực tiếp tại quầy — Vui lòng đến quầy thư viện đóng tiền mặt để Thủ thư / Quản trị viên duyệt.
                </strong>
              </div>

              <div class="payos-bank-details">
                <div class="payos-detail-row">
                  <span class="payos-detail-label">Mã biên nhận</span>
                  <span class="payos-detail-value font-mono-code">#{{ activePayosTx.MaDonThanhToan }}</span>
                </div>
                <div class="payos-detail-row">
                  <span class="payos-detail-label">Phương thức</span>
                  <span class="payos-detail-value">Đền bù trực tiếp tại quầy thư viện</span>
                </div>
                <div class="payos-detail-row">
                  <span class="payos-detail-label">Số tiền cần đóng</span>
                  <span class="payos-detail-value fw-bold text-danger">
                    {{ Number(activePayosTx.SoTien || 0).toLocaleString("vi-VN") }} ₫
                  </span>
                </div>
                <div v-if="activePayosTx.GhiChuDocGia" class="payos-detail-row">
                  <span class="payos-detail-label">Ghi chú</span>
                  <span class="payos-detail-value">{{ activePayosTx.GhiChuDocGia }}</span>
                </div>
              </div>
            </template>

            <!-- Bước 2B: Đã có mã thanh toán chuyển khoản PayOS -->
            <template v-else>
              <!-- Banner trạng thái duyệt -->
              <div
                class="payos-review-banner"
                :class="{
                  'is-approved': activePayosTx.TrangThaiDuyet === 'DaDuyet',
                  'is-waiting': activePayosTx.TrangThaiDuyet === 'ChoDuyet',
                  'is-rejected': activePayosTx.TrangThaiDuyet === 'TuChoi',
                }"
              >
                <strong v-if="activePayosTx.TrangThaiDuyet === 'DaDuyet'">
                  Quản trị viên đã duyệt hoàn tất khoản đền bù này.
                </strong>
                <strong v-else-if="activePayosTx.TrangThaiDuyet === 'ChoDuyet'">
                  Đã gửi xác nhận chuyển khoản — Đang đợi Quản trị viên kiểm tra và duyệt.
                </strong>
                <strong v-else-if="activePayosTx.TrangThaiDuyet === 'TuChoi'">
                  Yêu cầu trước bị từ chối: {{ activePayosTx.LyDoTuChoi || "Vui lòng kiểm tra lại giao dịch." }}
                </strong>
                <strong v-else>
                  Quét mã QR bên dưới hoặc mở trang PayOS để chuyển khoản, sau đó bấm "Tôi đã chuyển khoản".
                </strong>
              </div>

              <!-- Khung QR & Thông tin chuyển khoản -->
              <div class="payos-qr-grid">
                <div v-if="activePayosTx.UrlAnhMaVietQR" class="payos-qr-box">
                  <img
                    :src="activePayosTx.UrlAnhMaVietQR"
                    alt="Mã VietQR thanh toán đền bù PayOS"
                    class="payos-qr-img"
                  />
                  <span class="payos-qr-caption">Quét bằng App Ngân hàng bất kỳ</span>
                </div>

                <div class="payos-bank-details">
                  <div class="payos-detail-row">
                    <span class="payos-detail-label">Mã đơn PayOS</span>
                    <span class="payos-detail-value font-mono-code">#{{ activePayosTx.MaDonThanhToan }}</span>
                  </div>
                  <div class="payos-detail-row">
                    <span class="payos-detail-label">Số tiền</span>
                    <span class="payos-detail-value fw-bold text-danger">
                      {{ Number(activePayosTx.SoTien || 0).toLocaleString("vi-VN") }} ₫
                    </span>
                  </div>
                  <div v-if="activePayosTx.TenChuTaiKhoan" class="payos-detail-row">
                    <span class="payos-detail-label">Chủ tài khoản</span>
                    <span class="payos-detail-value">{{ activePayosTx.TenChuTaiKhoan }}</span>
                  </div>
                  <div v-if="activePayosTx.SoTaiKhoan" class="payos-detail-row">
                    <span class="payos-detail-label">Số tài khoản</span>
                    <span class="payos-detail-value font-mono-code">{{ activePayosTx.SoTaiKhoan }}</span>
                  </div>
                  <div class="payos-detail-row">
                    <span class="payos-detail-label">Nội dung CK</span>
                    <span class="payos-detail-value font-mono-code payos-code-highlight">
                      {{ activePayosTx.NoiDungChuyenKhoan }}
                    </span>
                  </div>
                  <div class="payos-detail-row">
                    <span class="payos-detail-label">Cổng PayOS</span>
                    <span class="payos-detail-value">
                      {{ activePayosTx.TrangThaiCongThanhToan === "PAID" ? "Đã nhận thanh toán (PAID)" : "Đang chờ chuyển khoản" }}
                    </span>
                  </div>

                  <a
                    v-if="activePayosTx.UrlThanhToan"
                    :href="activePayosTx.UrlThanhToan"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="payos-checkout-link text-decoration-none mt-2"
                  >
                    Mở trang cổng thanh toán PayOS ↗
                  </a>
                </div>
              </div>
            </template>
          </div>

          <div class="profile-editor-actions borrow-cancel-actions">
            <button
              class="ath-btn-outline"
              type="button"
              :disabled="creatingPayos || confirmingPayos"
              @click="closeLossPayosModal"
            >
              Đóng
            </button>

            <button
              v-if="activePayosTx && !forceNewPayos && activePayosTx.TrangThaiDuyet !== 'DaDuyet'"
              class="ath-btn-outline"
              type="button"
              :disabled="creatingPayos || confirmingPayos"
              @click="switchCompensationMethod(activePayosTx.PhuongThucDenBu === 'TrucTiep' ? 'PayOS' : 'TrucTiep')"
            >
              {{ activePayosTx.PhuongThucDenBu === "TrucTiep" ? "Đổi sang chuyển khoản PayOS" : "Đổi sang trả trực tiếp tại quầy" }}
            </button>

            <button
              v-if="!activePayosTx || forceNewPayos"
              class="borrow-renew-confirm"
              type="button"
              :disabled="creatingPayos || !lossReason.trim()"
              @click="createPayosCompensation"
            >
              {{
                creatingPayos
                  ? "Đang xử lý..."
                  : (compensationMethod === "TrucTiep" ? "Xác nhận báo mất & Trả tại quầy" : "Xác nhận báo mất & Tạo mã PayOS")
              }}
            </button>

            <button
              v-else-if="activePayosTx.PhuongThucDenBu !== 'TrucTiep' && activePayosTx.TrangThaiDuyet === 'ChoChuyenKhoan'"
              class="borrow-renew-confirm"
              type="button"
              :disabled="confirmingPayos"
              @click="confirmPayosTransfer"
            >
              {{ confirmingPayos ? "Đang gửi xác nhận..." : "Tôi đã chuyển khoản — Gửi chờ duyệt" }}
            </button>

            <button
              v-else-if="activePayosTx.TrangThaiDuyet === 'TuChoi'"
              class="borrow-renew-confirm"
              type="button"
              @click="forceNewPayos = true"
            >
              Chọn lại phương thức
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Profile editor modal -->
    <div v-if="showEditProfileModal" class="ath-modal-overlay" @click.self="closeProfileEditor">
      <div class="ath-modal-content profile-editor-modal shadow-lg" role="dialog" aria-modal="true"
        aria-labelledby="profile-editor-title">
        <div class="ath-modal-inner">
          <div class="modal-head">
            <div>
              <span class="vg-section-label">Thông tin cá nhân</span>
              <h2 id="profile-editor-title" class="modal-title">Chỉnh sửa hồ sơ</h2>
            </div>
            <button type="button" class="modal-close" @click="closeProfileEditor" aria-label="Đóng">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <form class="modal-body profile-editor-form" @submit.prevent="saveProfile">

            <!-- Khu vực tải ảnh đại diện -->
            <div class="profile-avatar-upload-section mb-4 text-center">
              <div class="vg-avatar shadow-sm mx-auto mb-2 overflow-hidden position-relative"
                style="width: 84px; height: 84px; font-size: 1.8rem;">
                <img v-if="(avatarPreview && !avatarPreviewError) || (!avatarPreview && profileAvatarUrl)"
                  :src="avatarPreview && !avatarPreviewError ? avatarPreview : profileAvatarUrl"
                  alt="Ảnh đại diện xem trước" class="profile-avatar-img" @error="onEditorAvatarError" />
                <span v-else>{{ userInitials }}</span>
              </div>
              <div>
                <label class="ath-btn-outline btn-sm d-inline-flex align-items-center gap-1 style-pointer mt-1">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  Tải ảnh đại diện mới
                  <input type="file" ref="avatarInput" accept="image/jpeg,image/png,image/webp" class="d-none" @change="onAvatarChange" />
                </label>
              </div>
              <div v-if="selectedAvatarFile" class="small text-success mt-1 fw-semibold">
                Đã chọn: {{ selectedAvatarFile.name }}
              </div>
            </div>

            <div class="profile-form-grid">
              <label class="profile-form-field">
                <span>Họ và tên đệm</span>
                <input v-model.trim="profileForm.HoLot" class="ath-input" type="text" autocomplete="family-name"
                  required maxlength="100" />
              </label>
              <label class="profile-form-field">
                <span>Tên</span>
                <input v-model.trim="profileForm.Ten" class="ath-input" type="text" autocomplete="given-name" required
                  maxlength="50" />
              </label>
              <label class="profile-form-field">
                <span>Ngày sinh</span>
                <input v-model="profileForm.NgaySinh" class="ath-input" type="date" />
              </label>
              <label class="profile-form-field">
                <span>Giới tính</span>
                <select v-model.number="profileForm.Phai" class="ath-input form-select py-2">
                  <option :value="1">Nam</option>
                  <option :value="0">Nữ</option>
                  <option :value="2">Khác</option>
                </select>
              </label>
              <label class="profile-form-field profile-form-field-wide">
                <span>Số điện thoại đăng nhập</span>
                <input v-model.trim="profileForm.DienThoai" class="ath-input" type="tel" inputmode="numeric" autocomplete="tel"
                  pattern="0[35789][0-9]{8}"
                  title="Số điện thoại Việt Nam gồm 10 chữ số, bắt đầu bằng 03, 05, 07, 08 hoặc 09"
                  :required="Boolean(readerInfo?.DienThoai)"
                  maxlength="10" />
                <small v-if="!readerInfo?.DienThoai" class="profile-field-hint">Tài khoản Google chưa có số điện thoại. Bạn có thể bổ sung sau; trường này không bắt buộc để lưu hồ sơ.</small>
              </label>
              <label class="profile-form-field profile-form-field-wide">
                <span>Địa chỉ</span>
                <input v-model.trim="profileForm.DiaChi" class="ath-input" type="text" autocomplete="street-address"
                  maxlength="250" />
              </label>
            </div>
            <p class="profile-editor-note">{{ profileEditorNote }}</p>
            <div class="profile-editor-actions">
              <button class="ath-btn-outline" type="button" :disabled="savingProfile"
                @click="closeProfileEditor">Hủy</button>
              <button class="ath-btn-primary" type="submit" :disabled="savingProfile">
                {{ savingProfile ? "Đang lưu..." : "Lưu thay đổi" }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
    <ToastNotification ref="toast" />
  </div>
</template>

<script>
/**
 * =========================================================================================
 * VIEW HỒ SƠ ĐỘC GIẢ & LỊCH SỬ MƯỢN SÁCH (PROFILE VIEW - FRONTEND_USER)
 * =========================================================================================
 * Quản lý toàn diện các chức năng cá nhân của Độc giả (`USER`):
 *
 * 1. Đồng bộ hồ sơ & danh sách phiếu mượn (`fetchData`):
 *    - Gọi `authService.fetchMe()` để lấy thông tin độc giả mới nhất từ JWT.
 *    - Gọi song song `theoDoiService.getAll()`, `sachService.getAll()` và `payosService.getTransactions()`.
 *
 * 2. Cập nhật hồ sơ & Tải ảnh đại diện an toàn (`onAvatarChange`, `saveProfile`):
 *    - Dùng `prepareImageUpload(file)` kiểm tra chữ ký Magic Bytes (JPEG/PNG/WebP <= 5MB) và tạo
 *      ảnh preview trên Canvas trước khi đóng gói vào `FormData` gửi lên `PUT /api/docgia/:id`.
 *    - Sau khi lưu thành công, gọi `authService.setUser(result.data)` để đồng bộ ngay với `AppHeader`.
 *
 * 3. Quản lý vòng đời phiếu mượn:
 *    - Hủy phiếu đang `ChoDuyet` hoặc `ChoNhan` (`confirmCancelBorrow` -> `PUT /api/theodoimuonsach/:id/huy`).
 *    - Gia hạn thêm 7 ngày cho phiếu `DangMuon` chưa quá hạn và `SoLanGiaHan < 1` (`confirmRenewBorrow`).
 *    - So sánh quá hạn chính xác theo múi giờ Việt Nam bằng `todayKey() > dateKey(item.NgayHenTra)`.
 *
 * 4. Báo mất sách & Thanh toán đền bù (`openLossPayosModal`, `createPayosCompensation`):
 *    - Cho phép chọn giữa 2 phương thức: `"PayOS"` (quét mã VietQR trực tuyến) hoặc `"TrucTiep"` (đóng tại quầy).
 *    - Cơ chế Polling tự động (`startPayosPolling`): Cứ mỗi 5 giây gọi `payosService.getByBorrowId(borrowId)`
 *      để kiểm tra xem cổng PayOS đã chuyển sang `"PAID"` hay chưa; khi đã thanh toán sẽ tự động dừng
 *      polling và thông báo cho độc giả.
 * =========================================================================================
 */
import ToastNotification from "../components/ToastNotification.vue";
import authService from "../services/auth.service";
import { addCalendarDays, dateKey, formatDateOnly, todayKey } from "../utils/date.util";
import docGiaService from "../services/docgia.service";
import theoDoiService from "../services/theodoimuon.service";
import sachService from "../services/sach.service";
import payosService from "../services/payos.service";
import { prepareImageUpload } from "../utils/image-upload.util";
import { validatePhone } from "../utils/validation.util";

export default {
  name: "ProfileView",
  components: { ToastNotification },
  data() {
    return {
      // Hồ sơ độc giả từ phiên đăng nhập hiện tại
      currentUser: null,
      // Hồ sơ độc giả chi tiết đã đồng bộ mới nhất từ Server
      readerInfo: null,
      // Danh sách toàn bộ phiếu mượn của độc giả
      borrows: [],
      // Danh mục sách để tra cứu tên sách và đơn giá đền bù từ MaSach
      books: [],
      // Danh sách các giao dịch đền bù mất sách (PayOS / Trực tiếp) gắn với từng phiếu mượn
      compensations: [],
      // Cờ hiển thị trạng thái đang tải dữ liệu trang hồ sơ
      loading: false,
      // Tab đang mở trong bảng hoạt động thư viện: "active" | "pending" | "history"
      activeTab: "active",
      // Trạng thái & mục tiêu của Modal hủy yêu cầu mượn đang chờ
      showCancelBorrowModal: false,
      cancelTarget: null,
      cancellingBorrow: false,
      // Trạng thái & mục tiêu của Modal gia hạn phiếu mượn thêm 7 ngày
      showRenewBorrowModal: false,
      renewTarget: null,
      renewingBorrow: false,
      // Trạng thái & dữ liệu của Modal Báo mất sách & Đền bù (PayOS / Trực tiếp)
      showLossPayosModal: false,
      lossTarget: null,
      compensationMethod: "PayOS",
      lossReason: "Làm mất sách cá nhân, xin chuyển khoản đền bù trực tuyến qua PayOS",
      activePayosTx: null,
      forceNewPayos: false,
      creatingPayos: false,
      confirmingPayos: false,
      // Bộ đếm setInterval 5 giây để tự động kiểm tra trạng thái thanh toán VietQR PayOS
      payosPollTimer: null,
      // Trạng thái & dữ liệu của Modal Chỉnh sửa hồ sơ độc giả
      showEditProfileModal: false,
      savingProfile: false,
      selectedAvatarFile: null,
      avatarPreview: null,
      avatarPreviewError: false,
      avatarLoadError: false,
      avatarSelectionVersion: 0,
      previousBodyOverflow: "",
      // Dữ liệu biểu mẫu cập nhật hồ sơ (chỉ gồm các trường được phép sửa theo quy chuẩn mục 5 AGENTS.md)
      profileForm: {
        HoLot: "",
        Ten: "",
        NgaySinh: "",
        Phai: 1,
        DiaChi: "",
        DienThoai: "",
      },
      revealObserver: null,
    };
  },
  computed: {
    /** Ghép họ lót và tên để hiển thị trên thẻ độc giả. */
    displayName() {
      return authService.getDisplayName(this.readerInfo || this.currentUser);
    },
    /** Tạo 2 chữ cái viết tắt (ví dụ: `"TV"`) để làm avatar mặc định khi độc giả chưa tải ảnh đại diện. */
    userInitials() {
      if (!this.currentUser) return "DG";
      const name = this.displayName || this.currentUser.MaDocGia || "";
      const parts = name.trim().split(" ");
      if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      return name.slice(0, 2).toUpperCase();
    },
    /** Chuẩn hóa đường dẫn ảnh đại diện của độc giả (hỗ trợ URL Cloudinary `https://` hoặc `/uploads/`). */
    profileAvatarUrl() {
      if (this.avatarLoadError) return "";
      const path = this.readerInfo?.AnhDaiDien || this.currentUser?.AnhDaiDien;
      if (!path) return "";
      if (path.startsWith("https://")) return path;
      if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//")) return "";
      return `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}${path}`;
    },
    /** Chuyển mã giới tính (`1`, `0`, `2`) sang chuỗi hiển thị (`"Nam"`, `"Nữ"`, `"Khác"`). */
    genderText() {
      const phai = this.readerInfo?.Phai ?? this.currentUser?.Phai;
      if (phai === 1 || phai === "Nam") return "Nam";
      if (phai === 0 || phai === "Nữ") return "Nữ";
      return "Khác";
    },
    /** Lấy số lần vi phạm hiện tại của độc giả (đạt 3 lần sẽ bị chuyển vào `DanhSachDen`). */
    viPhamCount() {
      return this.readerInfo?.SoLanViPham || this.currentUser?.SoLanViPham || 0;
    },
    /** Danh sách các phiếu đang mượn (`DangMuon`). */
    activeBorrows() { return this.borrows.filter(b => b.TrangThai === "DangMuon"); },
    /** Danh sách các phiếu đang chờ thủ thư duyệt (`ChoDuyet`) hoặc đã duyệt chờ độc giả đến nhận (`ChoNhan`). */
    pendingBorrows() { return this.borrows.filter(b => ["ChoDuyet", "ChoNhan"].includes(b.TrangThai)); },
    /** Danh sách các phiếu đã kết thúc vòng đời (`DaTra`, `MatSach`, `TuChoi`, `DaHuy`, `QuaHanNhan`). */
    historyBorrows() { return this.borrows.filter(b => ["DaTra", "MatSach", "TuChoi", "DaHuy", "QuaHanNhan"].includes(b.TrangThai)); },
    /** Trả về danh sách phiếu mượn tương ứng với tab mà người dùng đang chọn. */
    currentTabList() {
      if (this.activeTab === "active") return this.activeBorrows;
      if (this.activeTab === "pending") return this.pendingBorrows;
      return this.historyBorrows;
    },
    /** Ghi chú hướng dẫn về số điện thoại trong Modal chỉnh sửa hồ sơ (hỗ trợ cả tài khoản đăng nhập bằng Google). */
    profileEditorNote() {
      return this.readerInfo?.DienThoai
        ? "Nếu đổi số điện thoại, số mới sẽ được dùng để đăng nhập. Vai trò và trạng thái thẻ không thể chỉnh sửa tại đây."
        : "Bạn có thể lưu hồ sơ và ảnh đại diện khi chưa có số điện thoại. Bổ sung số điện thoại nếu muốn đăng nhập bằng số điện thoại/mật khẩu.";
    }
  },
  watch: {
    /** Khóa cuộn trang nền và gắn phím tắt Escape khi mở Modal Chỉnh sửa hồ sơ. */
    showEditProfileModal(isOpen) {
      if (isOpen) {
        this.previousBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", this.handleProfileEditorKeydown);
      } else {
        document.body.style.overflow = this.previousBodyOverflow;
        document.removeEventListener("keydown", this.handleProfileEditorKeydown);
      }
    },
    /** Khóa cuộn trang nền và gắn phím tắt Escape khi mở Modal Hủy yêu cầu mượn. */
    showCancelBorrowModal(isOpen) {
      if (isOpen) {
        this.previousBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", this.handleCancelBorrowKeydown);
      } else {
        document.body.style.overflow = this.previousBodyOverflow;
        document.removeEventListener("keydown", this.handleCancelBorrowKeydown);
      }
    },
    /** Khóa cuộn trang nền và gắn phím tắt Escape khi mở Modal Gia hạn mượn sách. */
    showRenewBorrowModal(isOpen) {
      if (isOpen) {
        this.previousBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", this.handleRenewBorrowKeydown);
      } else {
        document.body.style.overflow = this.previousBodyOverflow;
        document.removeEventListener("keydown", this.handleRenewBorrowKeydown);
      }
    },
    /** Khóa cuộn trang nền khi mở Modal Báo mất & PayOS; tự động dừng polling khi đóng Modal. */
    showLossPayosModal(isOpen) {
      if (isOpen) {
        this.previousBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", this.handleLossPayosKeydown);
      } else {
        this.stopPayosPolling();
        document.body.style.overflow = this.previousBodyOverflow;
        document.removeEventListener("keydown", this.handleLossPayosKeydown);
      }
    },
  },
  /** Khi khởi tạo View: lấy user từ `localStorage` và gọi `fetchData()` tải hồ sơ + lịch sử mượn. */
  created() {
    this.currentUser = authService.getUser();
    if (this.currentUser) this.fetchData();
  },
  /** Sau khi mount: kích hoạt hiệu ứng scroll reveal và kiểm tra query callback trả về từ cổng PayOS. */
  mounted() {
    this.initReveal();
    this.handlePayosReturnQuery();
  },
  /** Dọn dẹp toàn bộ observer, timer polling PayOS và khôi phục cuộn body khi rời trang. */
  beforeUnmount() {
    if (this.revealObserver) this.revealObserver.disconnect();
    this.stopPayosPolling();
    this.releaseAvatarPreview();
    if (this.showEditProfileModal) {
      document.body.style.overflow = this.previousBodyOverflow;
      document.removeEventListener("keydown", this.handleProfileEditorKeydown);
    }
    if (this.showCancelBorrowModal) {
      document.body.style.overflow = this.previousBodyOverflow;
      document.removeEventListener("keydown", this.handleCancelBorrowKeydown);
    }
    if (this.showRenewBorrowModal) {
      document.body.style.overflow = this.previousBodyOverflow;
      document.removeEventListener("keydown", this.handleRenewBorrowKeydown);
    }
    if (this.showLossPayosModal) {
      document.body.style.overflow = this.previousBodyOverflow;
      document.removeEventListener("keydown", this.handleLossPayosKeydown);
    }
  },
  methods: {
    /** Khởi tạo IntersectionObserver cho hiệu ứng xuất hiện mượt mà của các thẻ giao diện. */
    initReveal() {
      if (this.revealObserver) this.revealObserver.disconnect();
      this.revealObserver = new IntersectionObserver(
        (entries) => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-visible"); this.revealObserver.unobserve(e.target); } }),
        { threshold: 0.08 }
      );
      this.$el.querySelectorAll("[data-reveal]").forEach(el => this.revealObserver.observe(el));
    },
    /**
     * Đồng bộ hồ sơ độc giả từ `/api/auth/me` và tải song song:
     * 1. Danh sách phiếu mượn của độc giả (`theoDoiService.getAll`).
     * 2. Danh mục sách (`sachService.getAll`).
     * 3. Các giao dịch bồi thường mới nhất theo từng phiếu mượn (`payosService.getTransactions`).
     */
    async fetchData() {
      this.loading = true;
      this.avatarLoadError = false;
      try {
        const user = await authService.fetchMe();
        if (!user) throw new Error("Không thể tải hồ sơ người dùng.");
        this.currentUser = user;

        const [borrows, books, txRes] = await Promise.all([
          theoDoiService.getAll({ maDocGia: user.MaDocGia }),
          sachService.getAll(),
          payosService.getTransactions({ latestPerBorrow: true }).catch(() => ({ data: [] })),
        ]);
        this.readerInfo = user;
        this.borrows = borrows;
        this.books = books;
        this.compensations = Array.isArray(txRes?.data) ? txRes.data : [];
      } catch (err) {
        this.$refs.toast?.show(err.response?.data?.message || err.message || "Lỗi khi tải thông tin hồ sơ.", "error");
      } finally {
        this.loading = false;
        this.$nextTick(() => this.initReveal());
      }
    },
    /** Tìm bản ghi giao dịch bồi thường mới nhất gắn với một mã phiếu mượn (`borrowId`). */
    compensationFor(borrowId) {
      return this.compensations.find((tx) => tx.MaPhieuMuon === String(borrowId)) || null;
    },
    /** Tính số tiền bồi thường (100% đơn giá sách hoặc `GiaTriBoiThuong` đã chốt trên phiếu). */
    bookCompensationAmount(borrowItem) {
      if (!borrowItem) return 0;
      if (Number(borrowItem.GiaTriBoiThuong || 0) > 0) return Number(borrowItem.GiaTriBoiThuong);
      const book = this.books.find((b) => b.MaSach === borrowItem.MaSach);
      return Number(book?.DonGia || 0);
    },
    /**
     * Xử lý URL callback khi độc giả thanh toán trên cổng PayOS xong và được redirect về `/profile?payos=paid&orderCode=...`:
     * Gọi `payosService.syncOrder(orderCode)` để đối soát ngay với máy chủ PayOS và làm mới lịch sử.
     */
    async handlePayosReturnQuery() {
      const payosState = this.$route?.query?.payos;
      const orderCode = this.$route?.query?.orderCode;
      if (!payosState) return;

      this.activeTab = "history";
      if (payosState === "paid" && orderCode) {
        try {
          const res = await payosService.syncOrder(orderCode);
          await this.fetchData();
          this.$refs.toast?.show(
            res?.message || "Đã đồng bộ thanh toán PayOS! Yêu cầu đền bù đang chờ Quản trị viên duyệt."
          );
        } catch (err) {
          this.$refs.toast?.show(
            err.response?.data?.message || "Đã nhận phản hồi từ PayOS. Vui lòng kiểm tra trạng thái trong lịch sử.",
            "error"
          );
        }
      } else if (payosState === "cancelled") {
        this.$refs.toast?.show("Bạn đã đóng phiên thanh toán trên PayOS. Bạn có thể mở lại mã QR bất cứ lúc nào.");
      }

      this.$router.replace({ path: "/profile" }).catch(() => {});
    },
    /**
     * Mở Modal Báo mất sách & Đền bù cho phiếu mượn `item`.
     * Nếu phiếu đã ở trạng thái `MatSach` và có giao dịch PayOS đang chờ chuyển khoản,
     * tự động tải chi tiết mã VietQR và kích hoạt cơ chế polling 5 giây (`startPayosPolling`).
     */
    async openLossPayosModal(item, forceNew = false) {
      if (!item) return;
      this.lossTarget = item;
      this.forceNewPayos = Boolean(forceNew);
      this.compensationMethod = "PayOS";
      this.lossReason = "Làm mất sách cá nhân, xin chuyển khoản đền bù trực tuyến qua PayOS";

      const existing = this.compensationFor(item._id);
      this.activePayosTx = forceNew ? null : existing;
      if (existing?.PhuongThucDenBu) {
        this.compensationMethod = existing.PhuongThucDenBu;
      }
      this.showLossPayosModal = true;

      if (!forceNew && item.TrangThai === "MatSach") {
        try {
          const res = await payosService.getByBorrowId(item._id);
          if (res?.data) {
            this.activePayosTx = res.data;
            this.compensationMethod = res.data.PhuongThucDenBu || "PayOS";
            this.upsertCompensation(res.data);
            if (res.data.PhuongThucDenBu !== "TrucTiep" && res.data.TrangThaiDuyet === "ChoChuyenKhoan") {
              this.startPayosPolling(item._id);
            }
          }
        } catch {
          // Chưa có giao dịch thì giữ form tạo mới
        }
      }
    },
    /** Chọn phương thức đền bù (`"PayOS"` hoặc `"TrucTiep"`) và điền sẵn mẫu lý do báo mất phù hợp. */
    selectCompensationMethod(method) {
      this.compensationMethod = method === "TrucTiep" ? "TrucTiep" : "PayOS";
      if (
        !this.lossReason.trim() ||
        this.lossReason === "Làm mất sách cá nhân, xin chuyển khoản đền bù trực tuyến qua PayOS" ||
        this.lossReason === "Làm mất sách cá nhân, đăng ký đền bù trực tiếp tại quầy thư viện"
      ) {
        this.lossReason =
          this.compensationMethod === "TrucTiep"
            ? "Làm mất sách cá nhân, đăng ký đền bù trực tiếp tại quầy thư viện"
            : "Làm mất sách cá nhân, xin chuyển khoản đền bù trực tuyến qua PayOS";
      }
    },
    /** Cho phép độc giả chuyển đổi qua lại giữa Đền bù PayOS và Trả trực tiếp tại quầy khi chưa được duyệt. */
    switchCompensationMethod(targetMethod) {
      this.stopPayosPolling();
      this.forceNewPayos = true;
      this.selectCompensationMethod(targetMethod);
    },
    /** Đóng Modal Báo mất & PayOS và dừng timer polling. */
    closeLossPayosModal() {
      if (this.creatingPayos || this.confirmingPayos) return;
      this.stopPayosPolling();
      this.showLossPayosModal = false;
      this.lossTarget = null;
      this.activePayosTx = null;
      this.forceNewPayos = false;
    },
    /** Đóng Modal Báo mất khi nhấn phím Escape. */
    handleLossPayosKeydown(event) {
      if (event.key === "Escape") this.closeLossPayosModal();
    },
    /** Cập nhật hoặc thêm mới bản ghi giao dịch bồi thường `tx` vào mảng `compensations` tại chỗ. */
    upsertCompensation(tx) {
      if (!tx || !tx.MaPhieuMuon) return;
      const idx = this.compensations.findIndex((item) => item.MaPhieuMuon === tx.MaPhieuMuon);
      if (idx >= 0) {
        this.compensations.splice(idx, 1, tx);
      } else {
        this.compensations.unshift(tx);
      }
    },
    /**
     * Khởi chạy cơ chế Polling định kỳ mỗi 5 giây khi độc giả đang mở mã VietQR PayOS:
     * Tự động kiểm tra trạng thái đơn hàng từ Backend; ngay khi `TrangThaiCongThanhToan === "PAID"`,
     * dừng polling và cập nhật giao diện sang trạng thái chờ Quản trị viên duyệt.
     */
    startPayosPolling(borrowId) {
      this.stopPayosPolling();
      this.payosPollTimer = setInterval(async () => {
        if (!this.showLossPayosModal || !borrowId) {
          this.stopPayosPolling();
          return;
        }
        try {
          const res = await payosService.getByBorrowId(borrowId);
          if (res?.data) {
            this.activePayosTx = res.data;
            this.upsertCompensation(res.data);
            if (res.data.TrangThaiCongThanhToan === "PAID" || res.data.TrangThaiDuyet !== "ChoChuyenKhoan") {
              this.stopPayosPolling();
              await this.fetchData();
              this.$refs.toast?.show("PayOS đã ghi nhận thanh toán! Yêu cầu đã chuyển sang chờ Quản trị viên duyệt.");
            }
          }
        } catch {
          // Bỏ qua lỗi mạng tạm thời khi polling
        }
      }, 5000);
    },
    /** Hủy bộ đếm `setInterval` polling PayOS. */
    stopPayosPolling() {
      if (this.payosPollTimer) {
        clearInterval(this.payosPollTimer);
        this.payosPollTimer = null;
      }
    },
    /**
     * Gửi yêu cầu xác nhận báo mất sách và khởi tạo giao dịch đền bù (`payosService.createPayment`):
     * Hỗ trợ cả tạo mã VietQR PayOS lẫn đăng ký trả tiền mặt trực tiếp tại quầy (`phuongThuc`).
     */
    async createPayosCompensation() {
      if (!this.lossTarget || this.creatingPayos) return;
      const reason = this.lossReason.trim();
      if (!reason) {
        this.$refs.toast?.show("Vui lòng nhập lý do báo mất sách.", "error");
        return;
      }

      this.creatingPayos = true;
      try {
        const res = await payosService.createPayment({
          borrowId: this.lossTarget._id,
          ghiChu: reason,
          forceNew: this.forceNewPayos,
          phuongThuc: this.compensationMethod,
        });
        if (res?.data) {
          this.activePayosTx = res.data;
          this.forceNewPayos = false;
          this.upsertCompensation(res.data);
          await this.fetchData();
          this.activeTab = "history";
          if (res.data.PhuongThucDenBu !== "TrucTiep" && res.data.TrangThaiDuyet === "ChoChuyenKhoan") {
            this.startPayosPolling(this.lossTarget._id);
          }
        }
        this.$refs.toast?.show(
          res?.message ||
            (this.compensationMethod === "TrucTiep"
              ? "Đã đăng ký đền bù trực tiếp tại quầy. Vui lòng đến thư viện thanh toán để được duyệt."
              : "Đã tạo mã thanh toán PayOS. Vui lòng quét mã QR để chuyển khoản đền bù.")
        );
      } catch (err) {
        this.$refs.toast?.show(
          err.response?.data?.message || err.message || "Không thể khởi tạo mã thanh toán PayOS.",
          "error"
        );
      } finally {
        this.creatingPayos = false;
      }
    },
    /**
     * Xử lý khi độc giả bấm nút "Tôi đã chuyển khoản — Gửi chờ duyệt":
     * Gọi `payosService.confirmTransfer` để chuyển trạng thái giao dịch sang `ChoDuyet`.
     */
    async confirmPayosTransfer() {
      if (!this.lossTarget || this.confirmingPayos) return;
      this.confirmingPayos = true;
      try {
        const res = await payosService.confirmTransfer(this.lossTarget._id, this.lossReason);
        if (res?.data) {
          this.activePayosTx = res.data;
          this.upsertCompensation(res.data);
        }
        this.stopPayosPolling();
        await this.fetchData();
        this.activeTab = "history";
        this.$refs.toast?.show(
          res?.message || "Đã xác nhận chuyển khoản đền bù! Yêu cầu đang chờ Quản trị viên xét duyệt."
        );
      } catch (err) {
        this.$refs.toast?.show(
          err.response?.data?.message || err.message || "Không thể gửi xác nhận chuyển khoản.",
          "error"
        );
      } finally {
        this.confirmingPayos = false;
      }
    },
    /** Đánh dấu lỗi tải ảnh đại diện trên thẻ độc giả để hiển thị chữ cái viết tắt `userInitials`. */
    onAvatarError() {
      this.avatarLoadError = true;
    },
    /** Xử lý khi ảnh xem trước trong Modal chỉnh sửa hồ sơ bị lỗi giải mã. */
    onEditorAvatarError() {
      if (this.avatarPreview) {
        this.selectedAvatarFile = null;
        this.releaseAvatarPreview();
        this.avatarPreviewError = false;
        if (this.$refs.avatarInput) this.$refs.avatarInput.value = "";
        this.avatarPreviewError = true;
        this.$refs.toast?.show("Trình duyệt không thể xem trước ảnh. Hãy chọn lại tệp JPEG, PNG hoặc WebP hợp lệ.", "error");
      } else {
        this.avatarLoadError = true;
      }
    },
    /** Xóa URL ảnh xem trước tạm thời khỏi state. */
    releaseAvatarPreview() {
      this.avatarPreview = null;
    },
    /**
     * Xử lý khi độc giả chọn tệp ảnh đại diện mới từ máy tính:
     * Gọi `prepareImageUpload(file)` để kiểm tra Magic Bytes, giới hạn 5MB và sinh ảnh preview 256px.
     */
    async onAvatarChange(event) {
      const file = event.target.files[0];
      const version = ++this.avatarSelectionVersion;
      if (!file) return;

      try {
        const { file: normalizedFile, previewUrl } = await prepareImageUpload(file);
        if (version !== this.avatarSelectionVersion) return;
        this.releaseAvatarPreview();
        this.selectedAvatarFile = normalizedFile;
        this.avatarPreview = previewUrl;
        this.avatarPreviewError = false;
        this.avatarLoadError = false;
      } catch (error) {
        if (version !== this.avatarSelectionVersion) return;
        this.releaseAvatarPreview();
        this.selectedAvatarFile = null;
        this.avatarPreviewError = false;
        event.target.value = "";
        this.$refs.toast?.show(error.message || "Không thể đọc tệp ảnh đã chọn.", "error");
      }
    },
    /** Mở Modal Chỉnh sửa hồ sơ và nạp dữ liệu hiện tại của độc giả vào `profileForm`. */
    openProfileEditor() {
      const profile = this.readerInfo;
      if (!profile?._id) {
        this.$refs.toast?.show("Không tìm thấy định danh hồ sơ để cập nhật.", "error");
        return;
      }
      this.selectedAvatarFile = null;
      this.releaseAvatarPreview();
      this.avatarPreviewError = false;
      if (this.$refs.avatarInput) this.$refs.avatarInput.value = "";

      this.profileForm = {
        HoLot: profile.HoLot || "",
        Ten: profile.Ten || "",
        NgaySinh: profile.NgaySinh ? String(profile.NgaySinh).slice(0, 10) : "",
        Phai: profile.Phai ?? 1,
        DiaChi: profile.DiaChi || "",
        DienThoai: profile.DienThoai || "",
      };
      this.showEditProfileModal = true;
    },
    /** Đóng Modal Chỉnh sửa hồ sơ và giải phóng bộ nhớ ảnh preview. */
    closeProfileEditor() {
      if (!this.savingProfile) {
        this.showEditProfileModal = false;
        this.selectedAvatarFile = null;
        this.releaseAvatarPreview();
      }
    },
    /** Mở Modal xác nhận hủy phiếu mượn đang ở trạng thái `ChoDuyet` hoặc `ChoNhan`. */
    openCancelBorrowModal(item) {
      if (!["ChoDuyet", "ChoNhan"].includes(item?.TrangThai)) return;
      this.cancelTarget = item;
      this.showCancelBorrowModal = true;
    },
    /** Đóng Modal xác nhận hủy phiếu mượn. */
    closeCancelBorrowModal() {
      if (this.cancellingBorrow) return;
      this.showCancelBorrowModal = false;
      this.cancelTarget = null;
    },
    /** Đóng Modal hủy phiếu mượn khi nhấn phím Escape. */
    handleCancelBorrowKeydown(event) {
      if (event.key === "Escape") this.closeCancelBorrowModal();
    },
    /** Gọi API `PUT /api/theodoimuonsach/:id/huy` để hủy yêu cầu mượn đang chờ và chuyển sang tab Lịch sử. */
    async confirmCancelBorrow() {
      if (!this.cancelTarget || this.cancellingBorrow) return;
      const borrowId = this.cancelTarget._id;
      this.cancellingBorrow = true;
      try {
        const result = await theoDoiService.huy(borrowId);
        this.borrows = this.borrows.map((borrow) => borrow._id === borrowId ? result.data : borrow);
        this.activeTab = "history";
        this.showCancelBorrowModal = false;
        this.cancelTarget = null;
        this.$refs.toast?.show(result.message || "Đã hủy yêu cầu mượn.");
      } catch (err) {
        this.$refs.toast?.show(err.response?.data?.message || err.message || "Không thể hủy yêu cầu mượn.", "error");
      } finally {
        this.cancellingBorrow = false;
      }
    },
    /**
     * Kiểm tra một phiếu mượn có đủ điều kiện gia hạn thêm 7 ngày hay không:
     * Phải đang ở trạng thái `DangMuon`, chưa từng gia hạn (`SoLanGiaHan < 1`) và chưa đến/quá hạn trả.
     */
    canRenew(item) {
      if (item?.TrangThai !== "DangMuon" || Number(item.SoLanGiaHan || 0) >= 1 || !item.NgayHenTra) return false;
      return dateKey(item.NgayHenTra) > todayKey();
    },
    /** Mở Modal xác nhận gia hạn thêm 7 ngày cho phiếu mượn `item`. */
    openRenewBorrowModal(item) {
      if (!this.canRenew(item)) return;
      this.renewTarget = item;
      this.showRenewBorrowModal = true;
    },
    /** Đóng Modal xác nhận gia hạn phiếu mượn. */
    closeRenewBorrowModal() {
      if (this.renewingBorrow) return;
      this.showRenewBorrowModal = false;
      this.renewTarget = null;
    },
    /** Đóng Modal gia hạn khi nhấn phím Escape. */
    handleRenewBorrowKeydown(event) {
      if (event.key === "Escape") this.closeRenewBorrowModal();
    },
    /** Tính trước ngày hẹn trả mới (`NgayHenTra + 7 ngày`) để hiển thị trong Modal xác nhận gia hạn. */
    renewalDuePreview() {
      return addCalendarDays(this.renewTarget?.NgayHenTra, 7);
    },
    /** Gọi API `PUT /api/theodoimuonsach/:id/gia-han` để gia hạn thêm 7 ngày cho phiếu đang mượn. */
    async confirmRenewBorrow() {
      if (!this.renewTarget || this.renewingBorrow) return;
      const borrowId = this.renewTarget._id;
      this.renewingBorrow = true;
      try {
        const result = await theoDoiService.giaHan(borrowId);
        this.borrows = this.borrows.map((borrow) => borrow._id === borrowId ? result.data : borrow);
        this.showRenewBorrowModal = false;
        this.renewTarget = null;
        this.$refs.toast?.show(result.message || "Đã gia hạn thêm 7 ngày.");
      } catch (err) {
        this.$refs.toast?.show(err.response?.data?.message || err.message || "Không thể gia hạn phiếu mượn.", "error");
      } finally {
        this.renewingBorrow = false;
      }
    },
    /** Đóng Modal chỉnh sửa hồ sơ khi nhấn phím Escape. */
    handleProfileEditorKeydown(event) {
      if (event.key === "Escape") this.closeProfileEditor();
    },
    /**
     * Lưu thay đổi hồ sơ cá nhân của độc giả (`docGiaService.update`):
     * Đóng gói các trường được phép chỉnh sửa (`HoLot`, `Ten`, `NgaySinh`, `Phai`, `DiaChi`, `DienThoai`)
     * và tệp `AnhDaiDien` (nếu có) vào `FormData`, sau đó đồng bộ kết quả trả về vào `authService.setUser()`.
     */
    async saveProfile() {
      const hasExistingPhone = Boolean(this.readerInfo?.DienThoai);
      const trimmedPhone = String(this.profileForm.DienThoai || "").trim();
      if (hasExistingPhone || trimmedPhone) {
        const phoneError = validatePhone(trimmedPhone);
        if (phoneError) {
          this.$refs.toast?.show(phoneError, "error");
          return;
        }
      }
      this.savingProfile = true;
      try {
        const profile = this.readerInfo;
        const formData = new FormData();

        formData.append("HoLot", this.profileForm.HoLot);
        formData.append("Ten", this.profileForm.Ten);
        if (this.profileForm.NgaySinh) formData.append("NgaySinh", this.profileForm.NgaySinh);
        formData.append("Phai", this.profileForm.Phai);
        if (this.profileForm.DiaChi) formData.append("DiaChi", this.profileForm.DiaChi);
        if (this.profileForm.DienThoai) formData.append("DienThoai", this.profileForm.DienThoai);

        if (this.selectedAvatarFile) {
          formData.append("AnhDaiDien", this.selectedAvatarFile);
        }

        const result = await docGiaService.update(profile._id, formData);

        if (!result?.data) throw new Error("Máy chủ không trả về hồ sơ sau khi cập nhật.");

        this.readerInfo = result.data;
        this.currentUser = result.data;
        authService.setUser(result.data);
        this.avatarLoadError = false;

        this.showEditProfileModal = false;
        this.selectedAvatarFile = null;
        this.releaseAvatarPreview();
        this.$refs.toast?.show(result.message || "Cập nhật hồ sơ thành công.");
      } catch (err) {
        this.$refs.toast?.show(err.response?.data?.message || err.message || "Không thể cập nhật hồ sơ.", "error");
      } finally {
        this.savingProfile = false;
      }
    },
    /** Kiểm tra phiếu đang mượn có bị quá hạn trả theo ngày hiện tại ở múi giờ Việt Nam hay không. */
    isOverdue(item) {
      if (item.TrangThai !== "DangMuon" || !item.NgayHenTra) return false;
      return todayKey() > dateKey(item.NgayHenTra);
    },
    formatDateOnly,
    /** Tra cứu tên sách (`TenSach`) từ mã sách (`MaSach`) trong mảng `books`. */
    bookName(maSach) {
      return this.books.find((book) => book.MaSach === maSach)?.TenSach || maSach;
    },
  }
};
</script>

<style scoped>
.page-title {
  font-family: var(--font-serif);
  font-size: 1.9rem;
  font-weight: 700;
  color: var(--ink-primary);
  margin: 0;
  letter-spacing: -0.01em;
}

.profile-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.style-pointer {
  cursor: pointer;
}

/* Layout */
.profile-layout {
  display: grid;
  grid-template-columns: 290px minmax(0, 1fr);
  gap: 1.75rem;
  align-items: flex-start;
}

.profile-page-intro {
  margin: .45rem 0 0;
  color: var(--ink-secondary);
  max-width: 58ch;
}

.pending-borrow-hint {
  margin: 0 1rem 0.75rem;
  padding: 0.65rem 0.8rem;
  border-left: 3px solid var(--brand-yellow, #fdc800);
  background: var(--paper, #fffdf2);
  color: var(--ink-secondary);
  font-size: 0.84rem;
}

.borrow-actions-heading,
.borrow-actions-cell {
  min-width: 132px;
  text-align: right;
}

.borrow-cancel-button,
.borrow-cancel-confirm,
.borrow-renew-button,
.borrow-renew-confirm {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  padding: 0.45rem 0.7rem;
  border: 2px solid var(--ink-primary);
  border-radius: 0.55rem;
  box-shadow: 3px 3px 0 var(--ink-primary);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  transition: transform 120ms ease, box-shadow 120ms ease;
}

.borrow-cancel-button {
  background: var(--paper, #fffdf2);
  color: #a32118;
}

.borrow-cancel-confirm {
  background: var(--brand-yellow, #fdc800);
  color: var(--ink-primary, #111);
}

.borrow-renew-button,
.borrow-renew-confirm {
  background: var(--brand-yellow, #fdc800);
  color: var(--ink-primary, #111);
}

.borrow-renew-status {
  color: var(--ink-muted);
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}

.borrow-loss-payos-button,
.borrow-payos-view-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 0.4rem 0.7rem;
  border: 2px solid var(--ink-primary, #111);
  border-radius: 0.55rem;
  box-shadow: 3px 3px 0 var(--ink-primary, #111);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 120ms ease, box-shadow 120ms ease;
}

.borrow-loss-payos-button {
  background: #fff3d6;
  color: #9a3b13;
}

.borrow-payos-view-button {
  background: #eeeaff;
  color: #30217f;
}

.borrow-loss-payos-button:hover:not(:disabled),
.borrow-payos-view-button:hover:not(:disabled) {
  transform: translate(-1px, -1px);
  box-shadow: 4px 4px 0 var(--ink-primary, #111);
}

.payos-status-pill {
  display: inline-block;
  padding: 2px 7px;
  font-size: 0.67rem;
  font-weight: 800;
  border: 1.5px solid #111111;
  border-radius: 5px;
}

.payos-status-pill.is-approved {
  background: #d1fae5;
  color: #065f46;
}

.payos-status-pill.is-waiting {
  background: #fef3c7;
  color: #92400e;
}

.payos-status-pill.is-rejected {
  background: #fee2e2;
  color: #991b1b;
}

.payos-status-pill.is-pending-pay {
  background: #e0e7ff;
  color: #1e3a8a;
}

.payos-loss-modal {
  max-width: 610px;
}

.payos-amount-line {
  font-size: 0.85rem;
  color: var(--ink-secondary);
}

.payos-form-group {
  display: grid;
  gap: 0.4rem;
}

.compensation-method-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
}

.compensation-method-card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.75rem 0.85rem;
  text-align: left;
  background: #ffffff;
  color: #111111;
  border: 2px solid #111111;
  border-radius: 0.65rem;
  box-shadow: 3px 3px 0 #111111;
  cursor: pointer;
  transition: transform 0.14s ease, background-color 0.14s ease;
}

.compensation-method-card:hover {
  transform: translate(-1px, -1px);
  background: #fff9db;
}

.compensation-method-card.is-selected {
  background: #fdc800;
  border-color: #111111;
  box-shadow: 4px 4px 0 #432dd7;
}

.compensation-method-card:focus-visible {
  outline: 3px solid #432dd7;
  outline-offset: 2px;
}

.method-card-title {
  font-size: 0.84rem;
  font-weight: 800;
  color: #111111;
}

.method-card-desc {
  font-size: 0.74rem;
  line-height: 1.45;
  color: #262626;
}

@media (max-width: 575.98px) {
  .compensation-method-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.payos-form-label {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink-primary);
}

.payos-textarea {
  resize: vertical;
  min-height: 76px;
}

.payos-review-banner {
  padding: 0.7rem 0.85rem;
  border: 2px solid #111111;
  border-radius: 0.65rem;
  background: #fff8df;
  color: #111111;
  font-size: 0.84rem;
  box-shadow: 2px 2px 0 #111111;
}

.payos-review-banner.is-approved {
  background: #d1fae5;
  color: #065f46;
}

.payos-review-banner.is-waiting {
  background: #fef3c7;
  color: #92400e;
}

.payos-review-banner.is-rejected {
  background: #fee2e2;
  color: #991b1b;
}

.payos-qr-grid {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}

.payos-qr-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.65rem;
  background: #ffffff;
  border: 2px solid #111111;
  border-radius: 0.75rem;
  box-shadow: 3px 3px 0 #111111;
}

.payos-qr-img {
  width: 100%;
  max-width: 168px;
  height: auto;
  border-radius: 0.4rem;
}

.payos-qr-caption {
  margin-top: 0.4rem;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--ink-secondary);
  text-align: center;
}

.payos-bank-details {
  display: grid;
  gap: 0.5rem;
  padding: 0.85rem;
  background: #ffffff;
  border: 2px solid #111111;
  border-radius: 0.75rem;
  box-shadow: 3px 3px 0 #111111;
}

.payos-detail-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.6rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px dashed #d1d5db;
  font-size: 0.82rem;
}

.payos-detail-label {
  color: var(--ink-muted);
  font-weight: 600;
  flex-shrink: 0;
}

.payos-detail-value {
  color: var(--ink-primary);
  font-weight: 700;
  text-align: right;
  overflow-wrap: anywhere;
}

.payos-code-highlight {
  padding: 1px 6px;
  background: #fdc800;
  border: 1.5px solid #111111;
  border-radius: 4px;
}

.payos-checkout-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 0.75rem;
  background: #432dd7;
  color: #ffffff;
  border: 2px solid #111111;
  border-radius: 0.55rem;
  box-shadow: 2px 2px 0 #111111;
  font-size: 0.8rem;
  font-weight: 700;
  text-align: center;
}

.payos-checkout-link:hover {
  background: #331fb8;
  color: #ffffff;
}

@media (max-width: 575.98px) {
  .payos-qr-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.borrow-cancel-button:hover:not(:disabled),
.borrow-cancel-confirm:hover:not(:disabled),
.borrow-renew-button:hover:not(:disabled),
.borrow-renew-confirm:hover:not(:disabled) {
  transform: translate(-1px, -1px);
  box-shadow: 4px 4px 0 var(--ink-primary);
}

.borrow-cancel-button:focus-visible,
.borrow-cancel-confirm:focus-visible,
.borrow-renew-button:focus-visible,
.borrow-renew-confirm:focus-visible {
  outline: 3px solid var(--neo-violet, #432dd7);
  outline-offset: 3px;
}

.borrow-cancel-button:disabled,
.borrow-cancel-confirm:disabled,
.borrow-renew-button:disabled,
.borrow-renew-confirm:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.borrow-cancel-modal {
  max-width: 520px;
  border-radius: 1rem;
}

.borrow-cancel-modal .ath-modal-inner {
  border-radius: calc(1rem - 6px);
  background: var(--paper, #fffdf2);
}

.borrow-cancel-head {
  gap: 1rem;
  padding: 1.1rem 1.25rem;
  background: var(--paper, #fffdf2);
}

.borrow-cancel-heading {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  min-width: 0;
}

.borrow-cancel-symbol {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  border: 2px solid var(--ink-primary, #111);
  border-radius: 0.65rem;
  background: #fff3d6;
  color: #9a3b13;
  box-shadow: 2px 2px 0 var(--ink-primary, #111);
}

.borrow-renew-symbol {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  border: 2px solid var(--ink-primary, #111);
  border-radius: 0.65rem;
  background: #fff3bd;
  color: var(--neo-violet, #432dd7);
  box-shadow: 2px 2px 0 var(--ink-primary, #111);
}

.borrow-cancel-head .vg-section-label {
  display: inline-block;
  margin-bottom: 0.25rem;
}

.borrow-cancel-head .modal-title {
  font-family: var(--font-sans, "Be Vietnam Pro", sans-serif);
  font-size: clamp(1rem, 3vw, 1.18rem);
  line-height: 1.35;
}

.borrow-cancel-head .modal-close {
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border: 2px solid var(--ink-primary, #111);
  border-radius: 0.55rem;
  box-shadow: 2px 2px 0 var(--ink-primary, #111);
}

.borrow-cancel-head .modal-close:hover:not(:disabled) {
  background: var(--brand-yellow, #fdc800);
  transform: translate(-1px, -1px);
}

.borrow-cancel-body {
  display: grid;
  gap: 0.9rem;
  padding: 1.15rem 1.25rem;
  color: var(--ink-secondary);
}

.borrow-cancel-book-card {
  padding: 0.8rem 0.9rem;
  border: 2px solid var(--ink-primary, #111);
  border-radius: 0.7rem;
  background: #fff;
  box-shadow: 3px 3px 0 var(--ink-primary, #111);
}

.borrow-cancel-book-label {
  display: block;
  margin-bottom: 0.2rem;
  color: var(--ink-muted);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.borrow-cancel-book {
  margin: 0;
  color: var(--ink-primary);
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.borrow-cancel-description {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.65;
}

.borrow-cancel-note {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  margin: 0;
  padding: 0.65rem 0.75rem;
  border-left: 3px solid var(--brand-yellow, #fdc800);
  background: #fff8df;
  color: var(--ink-secondary);
  font-size: 0.82rem;
  line-height: 1.5;
}

.borrow-cancel-note svg {
  flex: 0 0 16px;
  margin-top: 1px;
}

.borrow-cancel-actions {
  gap: 0.65rem;
  margin-top: 0;
  padding: 0.9rem 1.25rem 1.1rem;
  border-top: 1px solid var(--paper-border);
}

.borrow-cancel-actions button {
  min-height: 42px;
  padding: 0.55rem 1rem;
  border-radius: 0.55rem !important;
  box-shadow: 3px 3px 0 var(--ink-primary, #111);
  font-size: 0.86rem;
}

.borrow-cancel-actions .ath-btn-outline {
  border: 2px solid var(--ink-primary, #111);
  background: var(--paper, #fffdf2);
  color: var(--ink-primary, #111);
}

.borrow-cancel-confirm:hover:not(:disabled) {
  background: #f2bd00;
}

.borrow-renew-confirm:hover:not(:disabled),
.borrow-renew-button:hover:not(:disabled) {
  background: #f2bd00;
}

.borrow-cancel-actions button:active:not(:disabled) {
  transform: translate(2px, 2px);
  box-shadow: 1px 1px 0 var(--ink-primary, #111);
}

.profile-section-heading {
  margin: 0 0 .9rem;
}

.profile-section-title {
  margin: .35rem 0 0;
  color: var(--ink-primary);
  font-size: clamp(1.2rem, 2.2vw, 1.55rem);
  font-weight: 700;
}

.profile-layout>* {
  min-width: 0;
}

.borrows-panel {
  min-width: 0;
}

@media (max-width: 991px) {
  .profile-layout {
    grid-template-columns: 1fr;
  }
}

/* Reader card */
.reader-card-shell {
  height: 100%;
}

.reader-card {
  padding: 2rem 1.5rem 1.5rem;
  display: flex;
  flex-direction: column;
}

.profile-edit-button {
  width: 100%;
  margin-top: 1.25rem;
  border-radius: 999px !important;
  font-size: 0.85rem;
  font-weight: 600;
  transition: all 0.3s var(--ease-spring);
}

.reader-card-top {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid var(--paper-border);
  margin-bottom: 1.25rem;
}

.vg-avatar {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--primary), var(--primary-dark, #0d3b2c));
  color: #fff;
  font-family: var(--font-serif);
  font-size: 1.6rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 20px rgba(15, 44, 34, 0.18);
  border: 2px solid rgba(255, 255, 255, 0.8);
}

.reader-name {
  font-family: var(--font-serif);
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--ink-primary);
  margin: 0.95rem 0 0.25rem;
  line-height: 1.3;
}

.reader-code {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-muted);
  background: var(--paper-subtle, #f4f6f4);
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  border: 1px solid var(--paper-border);
}

.reader-info-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.reader-info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--paper-border);
  font-size: 0.85rem;
  gap: 0.75rem;
}

.reader-info-label {
  color: var(--ink-muted);
  flex-shrink: 0;
  font-weight: 500;
}

.reader-info-val {
  min-width: 0;
  color: var(--ink-primary);
  font-weight: 600;
  overflow-wrap: anywhere;
  text-align: right;
}

.reader-address {
  max-width: 170px;
}

.text-danger {
  color: var(--status-out) !important;
}

.text-warning {
  color: var(--status-scarce) !important;
}

.text-success {
  color: var(--status-available) !important;
}

.danh-sach-den-warning {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  margin-top: 1.25rem;
  padding: 0.85rem 1rem;
  border-radius: 12px;
  background: #FDF2F1;
  color: var(--status-out);
  font-size: 0.78rem;
  line-height: 1.55;
  box-shadow: inset 0 0 0 1px rgba(143, 40, 34, 0.18);
}

/* Borrows panel */
.borrows-tabs {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--paper-border);
  background: rgba(248, 250, 248, 0.5);
}

.tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 0.65rem;
  background: rgba(255, 255, 255, 0.25);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.vg-tab.is-active .tab-count {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.vg-tab:not(.is-active) .tab-count {
  background: var(--paper-border);
  color: var(--ink-muted);
}

.borrows-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4rem 1.5rem;
  gap: 0.85rem;
  text-align: center;
}

.empty-icon-wrap {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--paper-subtle, #f4f6f4);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--paper-border);
}

.state-text {
  font-size: 0.9rem;
  color: var(--ink-muted);
  margin: 0;
}

.borrows-table-wrap {
  max-width: 100%;
  overflow-x: auto;
}

/* Table polishing */
.ath-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}

.ath-table th {
  background: var(--paper-subtle, #f8faf8);
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--ink-muted);
  padding: 0.9rem 1rem;
  border-bottom: 1px solid var(--paper-border);
}

.ath-table td {
  padding: 1rem;
  vertical-align: middle;
  border-bottom: 1px solid var(--paper-border);
  background: #fff;
}

.ath-table tbody tr:last-child td {
  border-bottom: none;
}

.ath-table tbody tr {
  transition: background-color 0.2s ease;
}

.ath-table tbody tr:hover td {
  background-color: rgba(248, 250, 248, 0.8);
}

.book-link {
  text-decoration: none;
  color: var(--ink-primary);
  font-size: 0.9rem;
  font-family: var(--font-serif);
  font-weight: 600;
  transition: color 0.25s;
  display: block;
}

.book-link:hover {
  color: var(--primary);
}

.overdue-text {
  color: var(--status-out);
  font-weight: 700;
}

.boi-thuong {
  font-size: 0.82rem;
  color: var(--status-out);
  margin-top: 0.3rem;
}

/* Empty state */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 4.5rem 2rem;
  gap: 1.1rem;
}

.empty-title {
  font-family: var(--font-serif);
  font-size: 1.45rem;
  font-weight: 700;
  color: var(--ink-primary);
  margin: 0;
}

.empty-sub {
  font-size: 0.9rem;
  color: var(--ink-muted);
  margin: 0;
  line-height: 1.5;
}

/* Modal */
.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.35rem 1.75rem;
  border-bottom: 1px solid var(--paper-border);
  background: rgba(248, 250, 248, 0.6);
}

.modal-title {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-family: var(--font-serif);
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--ink-primary);
  margin: 0;
}

.modal-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--paper-border);
  background: #fff;
  cursor: pointer;
  color: var(--ink-secondary);
  transition: all 0.25s var(--ease-spring);
}

.modal-close:hover {
  background: var(--paper-subtle);
  color: var(--ink-primary);
  transform: scale(1.05);
}

.modal-body {
  padding: 1.75rem;
}

.modal-sub {
  font-size: 0.86rem;
  color: var(--ink-muted);
  margin-bottom: 1.25rem;
  line-height: 1.5;
}

.profile-editor-modal {
  width: min(100% - 2rem, 640px);
}

.profile-editor-form {
  padding: 1.5rem 1.75rem 1.75rem;
}

.profile-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.15rem;
}

.profile-form-field {
  display: grid;
  gap: 0.45rem;
  min-width: 0;
  color: var(--ink-secondary);
  font-size: 0.8rem;
  font-weight: 600;
}

.profile-form-field-wide {
  grid-column: 1 / -1;
}

.profile-form-field .ath-input {
  min-width: 0;
  border-radius: 10px;
  padding: 0.65rem 0.9rem;
  border: 1px solid var(--paper-border);
  transition: all 0.2s ease;
}

.profile-form-field .ath-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(15, 44, 34, 0.12);
}

.profile-field-hint {
  display: block;
  margin-top: 0.35rem;
  color: var(--ink-muted);
  font-size: 0.74rem;
  line-height: 1.45;
}

.profile-editor-note {
  margin: 1.25rem 0 0;
  color: var(--ink-muted);
  font-size: 0.78rem;
  line-height: 1.6;
  background: var(--paper-subtle, #f8faf8);
  padding: 0.75rem 1rem;
  border-radius: 8px;
  border: 1px dashed var(--paper-border);
}

.profile-editor-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.85rem;
  margin-top: 1.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--paper-border);
}

.profile-editor-actions button {
  border-radius: 999px !important;
  padding: 0.6rem 1.4rem;
  font-weight: 600;
}

.profile-editor-actions button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.qr-wrap {
  display: inline-block;
  padding: 1.25rem;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.06), inset 0 0 0 1px var(--paper-border);
  margin-bottom: 1rem;
}

.btn-island {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
  transition: transform 0.5s var(--ease-spring), background 0.4s;
}

.ath-btn-primary:hover .btn-island {
  transform: translate(2px, -1px) scale(1.08);
  background: rgba(255, 255, 255, 0.22);
}

@media (max-width: 575.98px) {
  .vg-page-header {
    align-items: flex-start !important;
  }

  .page-title {
    font-size: clamp(1.45rem, 7vw, 1.8rem);
  }

  .reader-card {
    padding: 1.5rem 1.15rem;
  }

  .reader-address {
    max-width: 55%;
  }

  .borrows-tabs {
    padding: 0.85rem;
  }

  .borrows-tabs .vg-tabs {
    gap: 0.35rem;
  }

  .borrows-tabs .vg-tab {
    padding-inline: 0.7rem;
  }

  .profile-editor-form {
    padding: 1.15rem;
  }

  .profile-form-grid {
    grid-template-columns: 1fr;
  }

  .profile-form-field-wide {
    grid-column: auto;
  }

  .profile-editor-actions {
    flex-direction: column-reverse;
  }

  .profile-editor-actions button {
    width: 100%;
  }

  .borrow-cancel-head {
    padding: 1rem;
  }

  .borrow-cancel-body {
    padding: 1rem;
  }

  .borrow-cancel-actions {
    flex-direction: column-reverse;
    padding: 0.85rem 1rem 1rem;
  }

  .borrow-cancel-actions button {
    width: 100%;
  }
}
</style>
