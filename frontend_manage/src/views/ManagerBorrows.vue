<!--
  =========================================================================================
  MÀN HÌNH QUẢN LÝ MƯỢN — TRẢ SÁCH & DUYỆT ĐỀN BÙ (MANAGER BORROWS VIEW - FRONTEND MANAGE)
  =========================================================================================
  Vai trò:
  - Trung tâm vận hành nghiệp vụ cốt lõi hàng ngày của Thủ thư (`STAFF`) và Quản trị viên (`ADMIN`)
    tại `/manager/borrows`.
  - Tổ chức thành 4 thẻ thống kê nhanh (Stat Cards) và 4 Tab chuyên biệt:
    1. Tab `Chờ xử lý` (`pending`): Gồm các phiếu `ChoDuyet` (độc giả mới gửi yêu cầu trực tuyến)
       và `ChoNhan` (thủ thư đã duyệt giữ sách tại quầy 3 ngày chờ độc giả đến lấy).
       + Thao tác `Duyệt & giữ sách` (`handleApprove`): Chuyển `ChoDuyet` -> `ChoNhan`, trừ tạm tồn kho
         `SoQuyen - 1` và đặt hạn nhận sách 3 ngày (`HanNhan`).
       + Thao tác `Từ chối` (`openRejectModal` / `confirmReject`): Chuyển sang `TuChoi` kèm lý do.
       + Thao tác `Xác nhận giao sách` (`handleHandover`): Khi độc giả đến quầy nhận sách, chuyển
         `ChoNhan` -> `DangMuon` và bắt đầu tính thời hạn mượn tiêu chuẩn 14 ngày (`NgayHenTra`).
    2. Tab `Đang mượn` (`borrowing`): Theo dõi sách đang lưu hành và lọc nhanh sách `Chỉ quá hạn` (`onlyOverdue`).
       + Thao tác `Đã trả` (`handleReturn`): Chuyển `DangMuon` -> `DaTra`, hoàn lại tồn kho `SoQuyen + 1`.
         Nếu trả quá hạn `NgayHenTra`, Backend tự động cộng +1 lỗi vi phạm (đủ 3 lần vào `DanhSachDen`).
       + Thao tác `Báo mất` (`openLossModal` / `confirmLoss`): Lập biên bản chuyển `DangMuon` -> `MatSach`,
         cộng +1 lỗi vi phạm và tính số tiền đền bù (`GiaTriBoiThuong`).
    3. Tab `Lịch sử` (`completed`): Lưu trữ các phiếu đã kết thúc (`DaTra`, `MatSach`, `TuChoi`, `DaHuy`, `QuaHanNhan`).
    4. Tab `Đền bù mất sách` (`compensation`): Quản lý đối soát và phê duyệt các giao dịch đền bù mất sách
       (cả 2 phương thức: Chuyển khoản QR `PayOS` và Trả tiền mặt `TrucTiep` tại quầy).
       + Hỗ trợ `Kiểm tra PayOS` (`handleSyncPayos`), `Duyệt đền bù` (`confirmApprovePayos`) và
         `Từ chối đền bù` (`confirmRejectPayos`).
  =========================================================================================
-->
<template>
  <div class="vg-page">
    <div class="manager-borrows-page">
      <!-- ===== PAGE HEADER ===== -->
      <div class="vg-page-header d-flex justify-content-between align-items-center flex-wrap gap-3 reveal" data-reveal>
        <div>
          <h1 class="page-title">Quản Lý Mượn — Trả Sách &amp; Phê Duyệt</h1>
        </div>
        <button class="ath-btn-outline" @click="fetchData" type="button">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
            <path d="M8 16H3v5" />
          </svg>
          Làm mới
        </button>
      </div>

      <!-- ===== STAT CARDS (4 thẻ thống kê tổng quan có thể click để chuyển nhanh sang Tab tương ứng) ===== -->
      <div class="stats-row reveal reveal-d1" data-reveal>
        <div class="vg-stat-card accent-yellow" @click="activeTab = 'pending'; onlyOverdue = false" role="button"
          tabindex="0">
          <div class="vg-stat-inner">
            <span class="vg-stat-label">Chờ duyệt / nhận</span>
            <span class="vg-stat-number" style="color: #F59E0B;">{{ pendingList.length }}</span>
            <span class="vg-stat-sub">đơn yêu cầu</span>
          </div>
        </div>
        <div class="vg-stat-card accent-green" @click="activeTab = 'borrowing'" role="button" tabindex="0">
          <div class="vg-stat-inner">
            <span class="vg-stat-label">Đang lưu hành</span>
            <span class="vg-stat-number" style="color: var(--status-available);">{{ borrowingList.length }}</span>
            <span class="vg-stat-sub">cuốn đang mượn</span>
          </div>
        </div>
        <div class="vg-stat-card accent-red" @click="activeTab = 'borrowing'; onlyOverdue = true" role="button"
          tabindex="0">
          <div class="vg-stat-inner">
            <span class="vg-stat-label">Quá hạn trả</span>
            <span class="vg-stat-number" style="color: var(--status-out);">{{ overdueList.length }}</span>
            <span class="vg-stat-sub">cuốn quá hạn</span>
          </div>
        </div>
        <div class="vg-stat-card accent-dark" @click="activeTab = 'completed'; onlyOverdue = false" role="button"
          tabindex="0">
          <div class="vg-stat-inner">
            <span class="vg-stat-label">Đã hoàn tất / Mất</span>
            <span class="vg-stat-number">{{ completedList.length }}</span>
            <span class="vg-stat-sub">phiếu lưu trữ</span>
          </div>
        </div>
      </div>

      <!-- ===== MAIN TABLE SECTION ===== -->
      <div class="vg-shell reveal reveal-d2" data-reveal>
        <div class="vg-section-body">
          <!-- Top bar: tabs + filter (Thanh chuyển đổi 4 Tab nghiệp vụ & ô tìm kiếm nhanh) -->
          <div class="vg-section-header">
            <div class="vg-tabs">
              <button class="vg-tab" :class="{ 'is-active': activeTab === 'pending' }"
                @click="activeTab = 'pending'; onlyOverdue = false" type="button">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
                Chờ xử lý <span class="tc">{{ pendingList.length }}</span>
              </button>
              <button class="vg-tab" :class="{ 'is-active': activeTab === 'borrowing' }"
                @click="activeTab = 'borrowing'" type="button">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                </svg>
                Đang mượn <span class="tc">{{ borrowingList.length }}</span>
              </button>
              <button class="vg-tab" :class="{ 'is-active': activeTab === 'completed' }"
                @click="activeTab = 'completed'; onlyOverdue = false" type="button">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M3 3v5h5" />
                  <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
                </svg>
                Lịch sử <span class="tc">{{ completedList.length }}</span>
              </button>
              <button class="vg-tab" :class="{ 'is-active': activeTab === 'compensation' }"
                @click="activeTab = 'compensation'; onlyOverdue = false" type="button">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <rect width="20" height="14" x="2" y="5" rx="2" />
                  <line x1="2" x2="22" y1="10" y2="10" />
                </svg>
                Đền bù mất sách <span class="tc">{{ compensationBorrowList.length }}</span>
              </button>
            </div>

            <div class="filter-row">
              <label v-if="activeTab === 'borrowing'" class="overdue-check-label">
                <input type="checkbox" class="overdue-check-input" v-model="onlyOverdue" />
                <span class="overdue-dot" aria-hidden="true"></span>
                Chỉ quá hạn
              </label>
              <div class="table-search-wrap">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
                  style="color: var(--ink-muted); flex-shrink: 0;">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
                <input type="text" class="table-search-input" v-model="search" placeholder="Lọc độc giả, mã sách..." />
              </div>
            </div>
          </div>

          <!-- Loading -->
          <div v-if="loading" class="borrows-state">
            <div class="vg-spinner"></div>
            <p class="state-text">Đang tải dữ liệu lưu chiểu...</p>
          </div>

          <!-- Empty -->
          <div v-else-if="filteredDisplayList.length === 0" class="borrows-state">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"
              stroke-linecap="round" stroke-linejoin="round" style="color: var(--ink-muted);" aria-hidden="true">
              <rect width="16" height="20" x="4" y="2" rx="2" />
              <path d="M8 10h8M8 14h4" />
            </svg>
            <h2 style="font-family: var(--font-serif); font-size: 1.1rem; color: var(--ink-primary); margin: 0;">Không
              có bản ghi nào phù hợp</h2>
            <p class="state-text">Hệ thống đang ở trạng thái đồng bộ.</p>
          </div>

          <!-- Table (Bảng danh sách phiếu mượn & giao dịch đền bù) -->
          <div v-else class="table-wrap">
            <table class="ath-table">
              <thead>
                <tr>
                  <th>Độc giả</th>
                  <th>Sách mượn</th>
                  <th>Ngày đăng ký / mượn</th>
                  <th>Hạn nhận / trả</th>
                  <th>Trạng thái</th>
                  <th>Ghi chú / Bồi thường</th>
                  <th style="text-align: right;">Hành động</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in filteredDisplayList" :key="item._id">
                  <td>
                    <strong class="row-name">{{ readerName(item.MaDocGia) }}</strong>
                    <span class="row-sub font-mono-code">{{ item.MaDocGia }} · {{ readerPhone(item.MaDocGia) || '—'
                    }}</span>
                    <span v-if="readerFor(item.MaDocGia)?.TrangThaiThe === 'DanhSachDen'"
                      class="ath-badge ath-badge-danh-sach-den" style="margin-top: 4px; font-size: 0.6rem;">
                      Danh sách đen ({{ readerFor(item.MaDocGia).SoLanViPham }} lỗi)
                    </span>
                  </td>
                  <td>
                    <strong class="row-book font-serif-headline">{{ bookName(item.MaSach) }}</strong>
                    <span class="row-sub font-mono-code">{{ item.MaSach }} · {{
                      bookPrice(item.MaSach).toLocaleString('vi-VN') }} ₫</span>
                  </td>
                  <td class="font-mono-code row-date">{{ formatDateOnly(item.TrangThai === 'DangMuon' ? item.NgayMuon :
                    (item.NgayDangKy || item.NgayDuyet)) }}</td>
                  <td>
                    <span class="font-mono-code row-date" :class="isLate(item) ? 'overdue-text' : ''">{{ formatDateOnly(item.TrangThai
                      === 'ChoNhan' ? item.HanNhan : item.NgayHenTra) }}</span>
                    <span v-if="item.TrangThai === 'ChoNhan'" class="row-sub d-block">Hạn đến nhận</span>
                    <span v-if="isLate(item)" class="ath-badge ath-badge-out"
                      style="display: block; margin-top: 3px; font-size: 0.6rem;">Quá hạn!</span>
                  </td>
                  <td>
                    <span v-if="item.TrangThai === 'ChoDuyet'" class="ath-badge ath-badge-pending">Chờ duyệt</span>
                    <span v-else-if="item.TrangThai === 'ChoNhan'" class="ath-badge ath-badge-pending">Chờ nhận
                      sách</span>
                    <span v-else-if="item.TrangThai === 'DangMuon'" class="ath-badge ath-badge-available">Đang
                      mượn</span>
                    <span v-else-if="item.TrangThai === 'DaTra'" class="ath-badge ath-badge-neutral">Đã trả</span>
                    <span v-else-if="item.TrangThai === 'MatSach'" class="ath-badge ath-badge-out">Mất sách</span>
                    <span v-else-if="item.TrangThai === 'TuChoi'" class="ath-badge ath-badge-rejected">Từ chối</span>
                    <span v-else-if="item.TrangThai === 'QuaHanNhan'" class="ath-badge ath-badge-out">Quá hạn
                      nhận</span>
                    <span v-else-if="item.TrangThai === 'DaHuy'" class="ath-badge ath-badge-neutral">Đã hủy</span>

                    <!-- Trạng thái giao dịch đền bù mất sách (PayOS / Trực tiếp tại quầy) -->
                    <div v-if="compensationFor(item._id)" class="mt-1">
                      <span
                        v-if="compensationFor(item._id).TrangThaiDuyet === 'DaDuyet'"
                        class="payos-admin-pill is-approved"
                      >
                        {{ compensationFor(item._id).PhuongThucDenBu === 'TrucTiep' ? 'Đã duyệt (Trả tại quầy)' : 'Đã duyệt (PayOS)' }}
                      </span>
                      <span
                        v-else-if="compensationFor(item._id).TrangThaiDuyet === 'ChoDuyet'"
                        class="payos-admin-pill is-waiting"
                      >
                        {{ compensationFor(item._id).PhuongThucDenBu === 'TrucTiep' ? 'Chờ duyệt (Trả tại quầy)' : 'Chờ duyệt (PayOS)' }}
                      </span>
                      <span
                        v-else-if="compensationFor(item._id).TrangThaiDuyet === 'TuChoi'"
                        class="payos-admin-pill is-rejected"
                      >
                        Đã từ chối đền bù
                      </span>
                      <span
                        v-else
                        class="payos-admin-pill is-pending-pay"
                      >
                        Chờ độc giả CK PayOS
                      </span>
                    </div>
                  </td>
                  <td class="row-sub">
                    {{ item.GhiChu || '—' }}
                    <div v-if="item.GiaTriBoiThuong > 0" class="boi-thuong">
                      Đền bù: {{ item.GiaTriBoiThuong.toLocaleString('vi-VN') }} ₫
                    </div>
                    <div v-if="compensationFor(item._id)" class="payos-tx-meta">
                      <div>
                        Phương thức:
                        <strong>
                          {{ compensationFor(item._id).PhuongThucDenBu === 'TrucTiep' ? 'Trả trực tiếp tại quầy' : 'Chuyển khoản PayOS' }}
                        </strong>
                      </div>
                      <div class="font-mono-code">
                        Mã {{ compensationFor(item._id).PhuongThucDenBu === 'TrucTiep' ? 'biên nhận' : 'đơn PayOS' }}:
                        <strong>#{{ compensationFor(item._id).MaDonThanhToan }}</strong>
                        <template v-if="compensationFor(item._id).PhuongThucDenBu !== 'TrucTiep'">
                          · ND: <strong>{{ compensationFor(item._id).NoiDungChuyenKhoan }}</strong>
                        </template>
                      </div>
                      <div v-if="compensationFor(item._id).PhuongThucDenBu !== 'TrucTiep'">
                        Cổng PayOS:
                        <strong :class="compensationFor(item._id).TrangThaiCongThanhToan === 'PAID' ? 'text-success' : 'text-warning'">
                          {{ compensationFor(item._id).TrangThaiCongThanhToan === 'PAID' ? 'Đã xác nhận PAID' : 'Chờ đối soát / Độc giả báo đã CK' }}
                        </strong>
                      </div>
                      <div v-else>
                        Trạng thái quầy: <strong class="text-primary">Độc giả đăng ký thanh toán trực tiếp</strong>
                      </div>
                      <div v-if="compensationFor(item._id).NguoiDuyet" class="font-mono-code">
                        Người duyệt đền bù: {{ compensationFor(item._id).NguoiDuyet }}
                      </div>
                    </div>
                    <div v-if="item.MSNV" class="font-mono-code"
                      style="font-size: 0.7rem; color: var(--ink-muted); margin-top: 2px;">Nhân viên xử lý: {{ item.MSNV
                      }}
                    </div>
                  </td>
                  <td style="text-align: right;">
                    <div class="row-actions">
                      <template v-if="item.TrangThai === 'ChoDuyet'">
                        <button class="ath-action-btn ath-action-btn-success" @click="handleApprove(item)" type="button">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="1.5" aria-hidden="true">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                            <path d="m9 11 3 3L22 4" />
                          </svg>
                          Duyệt & giữ sách
                        </button>
                        <button class="ath-action-btn ath-action-btn-danger" @click="openRejectModal(item)" type="button">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="1.5" aria-hidden="true">
                            <path d="M18 6 6 18M6 6l12 12" />
                          </svg>
                          Từ chối
                        </button>
                      </template>
                      <template v-else-if="item.TrangThai === 'ChoNhan'">
                        <button class="ath-action-btn ath-action-btn-success" @click="handleHandover(item)" type="button">
                          Xác nhận giao sách
                        </button>
                      </template>
                      <template v-else-if="item.TrangThai === 'DangMuon'">
                        <button class="ath-action-btn ath-action-btn-success" @click="openReturnModal(item)" type="button">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="1.5" aria-hidden="true">
                            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                            <path d="M21 3v5h-5" />
                            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                            <path d="M8 16H3v5" />
                          </svg>
                          Đã trả
                        </button>
                        <button class="ath-action-btn ath-action-btn-danger" @click="openLossModal(item)" type="button">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="1.5" aria-hidden="true">
                            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                            <path d="M12 9v4" />
                            <circle cx="12" cy="17" r="1" fill="currentColor" />
                          </svg>
                          Báo mất
                        </button>
                      </template>
                      <template v-else-if="item.TrangThai === 'MatSach' && compensationFor(item._id) && ['ChoDuyet', 'ChoChuyenKhoan'].includes(compensationFor(item._id).TrangThaiDuyet)">
                        <button
                          class="ath-action-btn ath-action-btn-success"
                          type="button"
                          @click="openApprovePayosModal(item)"
                        >
                          Duyệt đền bù
                        </button>
                        <button
                          class="ath-action-btn ath-action-btn-danger"
                          type="button"
                          @click="openRejectPayosModal(item)"
                        >
                          Từ chối đền bù
                        </button>
                        <button
                          v-if="compensationFor(item._id).PhuongThucDenBu !== 'TrucTiep'"
                          class="ath-action-btn"
                          type="button"
                          @click="handleSyncPayos(item)"
                        >
                          Kiểm tra PayOS
                        </button>
                      </template>
                      <template v-else>
                        <button class="ath-action-btn ath-action-btn-danger" @click="openDeleteModal(item)" type="button">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            stroke-width="1.5" aria-hidden="true">
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                          </svg>
                          Xóa
                        </button>
                      </template>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- ===== REJECT MODAL (Modal chọn hoặc nhập Lý do từ chối yêu cầu mượn sách) ===== -->
      <div v-if="showRejectModal" class="ath-modal-overlay" @click.self="showRejectModal = false">
        <div class="ath-modal-content">
          <div class="ath-modal-inner">
            <div class="modal-head">
              <h3 class="modal-title" style="color: var(--status-out);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
                Từ Chối Yêu Cầu Mượn Sách
              </h3>
              <button type="button" class="modal-close" @click="showRejectModal = false" aria-label="Đóng">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div class="modal-body">
              <p class="modal-sub" v-if="selectedRejectItem">
                Từ chối yêu cầu mượn <strong>{{ bookName(selectedRejectItem.MaSach) }}</strong> của độc giả <strong>{{
                  readerName(selectedRejectItem.MaDocGia) }}</strong>.
              </p>
              <div class="mb-3">
                <label class="form-label-sm">Lý do từ chối:</label>
                <select class="ath-input mb-2" v-model="rejectReason">
                  <option value="Độc giả đã đạt định mức tối đa 3 cuốn đang mượn">Sách đang được thu hồi để kiểm kê
                    /phục chế
                  </option>
                  <option value="Khác">Lý do khác (tự nhập)...</option>
                </select>
                <input v-if="rejectReason === 'Khác'" type="text" class="ath-input" v-model="customRejectReason"
                  placeholder="Nhập lý do cụ thể..." />
              </div>
              <div class="modal-footer-actions">
                <button class="ath-btn-outline" @click="showRejectModal = false" type="button">Hủy</button>
                <button class="ath-btn-danger" @click="confirmReject" type="button">Xác nhận Từ chối</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== LOSS MODAL (Modal lập biên bản ghi nhận độc giả làm mất sách) ===== -->
      <div v-if="showLossModal" class="ath-modal-overlay" @click.self="showLossModal = false">
        <div class="ath-modal-content">
          <div class="ath-modal-inner">
            <div class="modal-head">
              <h3 class="modal-title" style="color: var(--status-out);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <path d="M12 9v4" />
                  <circle cx="12" cy="17" r="1" fill="currentColor" />
                </svg>
                Xác Nhận Báo Mất Sách
              </h3>
              <button type="button" class="modal-close" @click="showLossModal = false" aria-label="Đóng">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label-sm">Lý do / Tình trạng ghi nhận:</label>
                <input type="text" class="ath-input" v-model="lossReason"
                  placeholder="VD: Độc giả làm rơi mất sách trong quá trình di chuyển..." />
              </div>
              <div class="modal-footer-actions">
                <button class="ath-btn-outline" @click="showLossModal = false" type="button">Hủy</button>
                <button class="ath-btn-danger" @click="confirmLoss" type="button">Xác nhận Báo mất &amp; Phạt</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== PAYOS APPROVE MODAL (Modal xác nhận duyệt giao dịch đền bù mất sách PayOS hoặc Trả tại quầy) ===== -->
      <div v-if="showApprovePayosModal" class="ath-modal-overlay" @click.self="closeApprovePayosModal">
        <div class="ath-modal-content" role="dialog" aria-modal="true" aria-labelledby="approve-payos-title">
          <div class="ath-modal-inner">
            <div class="modal-head">
              <h3 id="approve-payos-title" class="modal-title" style="color: var(--status-available, #17633b);">
                Xác Nhận Duyệt Đền Bù Mất Sách
              </h3>
              <button type="button" class="modal-close" :disabled="processingPayos" @click="closeApprovePayosModal" aria-label="Đóng">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div class="modal-body" v-if="selectedPayosBorrow && selectedPayosTx">
              <p class="modal-sub">
                Xác nhận độc giả <strong>{{ readerName(selectedPayosBorrow.MaDocGia) }}</strong>
                (<span class="font-mono-code">{{ selectedPayosBorrow.MaDocGia }}</span>) đã hoàn tất đền bù
                <strong>{{ selectedPayosTx.PhuongThucDenBu === "TrucTiep" ? "trực tiếp tại quầy" : "chuyển khoản qua PayOS" }}</strong>
                cho cuốn <strong>{{ bookName(selectedPayosBorrow.MaSach) }}</strong>.
              </p>
              <div class="payos-admin-summary">
                <div><strong>Phương thức:</strong> {{ selectedPayosTx.PhuongThucDenBu === "TrucTiep" ? "Trả trực tiếp tại quầy thư viện" : "Chuyển khoản qua PayOS" }}</div>
                <div><strong>Mã {{ selectedPayosTx.PhuongThucDenBu === "TrucTiep" ? "biên nhận" : "đơn PayOS" }}:</strong> <span class="font-mono-code">#{{ selectedPayosTx.MaDonThanhToan }}</span></div>
                <div><strong>Số tiền đền bù:</strong> <span class="text-danger fw-bold">{{ Number(selectedPayosTx.SoTien || 0).toLocaleString("vi-VN") }} ₫</span></div>
                <div v-if="selectedPayosTx.PhuongThucDenBu !== 'TrucTiep'"><strong>Nội dung CK:</strong> <span class="font-mono-code">{{ selectedPayosTx.NoiDungChuyenKhoan }}</span></div>
                <div v-if="selectedPayosTx.PhuongThucDenBu !== 'TrucTiep'">
                  <strong>Trạng thái cổng PayOS:</strong>
                  <span :class="selectedPayosTx.TrangThaiCongThanhToan === 'PAID' ? 'text-success fw-bold' : 'text-warning fw-bold'">
                    {{ selectedPayosTx.TrangThaiCongThanhToan === "PAID" ? "Đã xác thực PAID trên PayOS" : "Độc giả báo đã chuyển khoản (Vui lòng kiểm tra sao kê)" }}
                  </span>
                </div>
                <div v-if="selectedPayosTx.GhiChuDocGia"><strong>Ghi chú độc giả:</strong> {{ selectedPayosTx.GhiChuDocGia }}</div>
              </div>
              <div class="modal-footer-actions mt-3">
                <button class="ath-btn-outline" type="button" :disabled="processingPayos" @click="closeApprovePayosModal">Hủy</button>
                <button class="ath-action-btn ath-action-btn-success px-3 py-2" type="button" :disabled="processingPayos" @click="confirmApprovePayos">
                  {{ processingPayos ? "Đang duyệt..." : "Xác nhận Duyệt đền bù" }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== PAYOS REJECT MODAL (Modal nhập lý do từ chối yêu cầu xác nhận đền bù mất sách) ===== -->
      <div v-if="showRejectPayosModal" class="ath-modal-overlay" @click.self="closeRejectPayosModal">
        <div class="ath-modal-content" role="dialog" aria-modal="true" aria-labelledby="reject-payos-title">
          <div class="ath-modal-inner">
            <div class="modal-head">
              <h3 id="reject-payos-title" class="modal-title" style="color: var(--status-out);">
                Từ Chối Yêu Cầu Đền Bù Mất Sách (PayOS)
              </h3>
              <button type="button" class="modal-close" :disabled="processingPayos" @click="closeRejectPayosModal" aria-label="Đóng">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div class="modal-body" v-if="selectedPayosBorrow && selectedPayosTx">
              <p class="modal-sub">
                Từ chối xác nhận đền bù mã đơn <strong class="font-mono-code">#{{ selectedPayosTx.MaDonThanhToan }}</strong> của độc giả
                <strong>{{ readerName(selectedPayosBorrow.MaDocGia) }}</strong> cho sách <strong>{{ bookName(selectedPayosBorrow.MaSach) }}</strong>.
              </p>
              <div class="mb-3">
                <label class="form-label-sm">Lý do từ chối (tối đa 500 ký tự):</label>
                <textarea
                  v-model.trim="rejectPayosReason"
                  class="ath-input"
                  rows="3"
                  maxlength="500"
                  placeholder="Nhập lý do từ chối (VD: Chưa nhận được khoản chuyển khoản tương ứng với mã đơn PayOS)..."
                ></textarea>
              </div>
              <div class="modal-footer-actions">
                <button class="ath-btn-outline" type="button" :disabled="processingPayos" @click="closeRejectPayosModal">Hủy</button>
                <button class="ath-btn-danger" type="button" :disabled="processingPayos || !rejectPayosReason.trim()" @click="confirmRejectPayos">
                  {{ processingPayos ? "Đang xử lý..." : "Xác nhận Từ chối" }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== RETURN MODAL (Modal xác nhận độc giả đã trả sách tại quầy) ===== -->
      <div v-if="showReturnModal" class="ath-modal-overlay" @click.self="closeReturnModal">
        <div class="ath-modal-content" role="dialog" aria-modal="true" aria-labelledby="return-modal-title">
          <div class="ath-modal-inner">
            <div class="modal-head">
              <h3 id="return-modal-title" class="modal-title" style="color: var(--status-available, #17633b);">
                Xác Nhận Độc Giả Trả Sách
              </h3>
              <button type="button" class="modal-close" :disabled="processingReturn" @click="closeReturnModal" aria-label="Đóng">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div class="modal-body" v-if="selectedReturnItem">
              <p class="modal-sub">
                Xác nhận độc giả <strong>{{ readerName(selectedReturnItem.MaDocGia) }}</strong>
                (<span class="font-mono-code">{{ selectedReturnItem.MaDocGia }}</span>) đã hoàn trả cuốn sách
                <strong>{{ bookName(selectedReturnItem.MaSach) }}</strong>.
              </p>
              <div class="payos-admin-summary">
                <div><strong>Mã sách:</strong> <span class="font-mono-code">{{ selectedReturnItem.MaSach }}</span></div>
                <div><strong>Ngày mượn:</strong> <span class="font-mono-code">{{ formatDateOnly(selectedReturnItem.NgayMuon) }}</span></div>
                <div>
                  <strong>Hạn trả:</strong>
                  <span class="font-mono-code" :class="isLate(selectedReturnItem) ? 'text-danger fw-bold' : ''">
                    {{ formatDateOnly(selectedReturnItem.NgayHenTra) }}
                  </span>
                </div>
                <div v-if="isLate(selectedReturnItem)" class="text-danger fw-semibold mt-1">
                  Cảnh báo: Phiếu đã quá hạn trả! Hệ thống sẽ tự động cộng +1 lần vi phạm cho độc giả (đủ 3 lần sẽ chuyển vào Danh sách đen) và hoàn lại +1 quyển vào kho.
                </div>
                <div v-else class="text-success fw-semibold mt-1">
                  Trả đúng hạn: Hệ thống sẽ cập nhật trạng thái Đã trả và tự động cộng lại +1 quyển vào kho sách.
                </div>
              </div>
              <div class="modal-footer-actions mt-3">
                <button class="ath-btn-outline" type="button" :disabled="processingReturn" @click="closeReturnModal">Hủy</button>
                <button class="ath-action-btn ath-action-btn-success px-3 py-2" type="button" :disabled="processingReturn" @click="confirmReturn">
                  {{ processingReturn ? "Đang xác nhận..." : "Xác nhận Đã trả" }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== DELETE BORROW MODAL (Modal xác nhận xóa phiếu lưu trữ) ===== -->
      <div v-if="showDeleteModal" class="ath-modal-overlay" @click.self="closeDeleteModal">
        <div class="ath-modal-content" role="dialog" aria-modal="true" aria-labelledby="delete-borrow-title">
          <div class="ath-modal-inner">
            <div class="modal-head">
              <h3 id="delete-borrow-title" class="modal-title" style="color: var(--status-out);">
                Xác Nhận Xóa Phiếu Lưu Trữ
              </h3>
              <button type="button" class="modal-close" :disabled="processingDelete" @click="closeDeleteModal" aria-label="Đóng">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                  aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div class="modal-body" v-if="selectedDeleteItem">
              <p class="modal-sub">
                Bạn có chắc chắn muốn xóa phiếu lưu trữ của độc giả
                <strong>{{ readerName(selectedDeleteItem.MaDocGia) }}</strong> cho cuốn
                <strong>{{ bookName(selectedDeleteItem.MaSach) }}</strong>?
              </p>
              <div class="payos-admin-summary">
                <div><strong>Mã phiếu:</strong> <span class="font-mono-code">{{ selectedDeleteItem._id }}</span></div>
                <div class="text-danger fw-semibold mt-1">
                  Lưu ý: Thao tác này sẽ xóa vĩnh viễn bản ghi phiếu lưu trữ và không thể hoàn tác.
                </div>
              </div>
              <div class="modal-footer-actions mt-3">
                <button class="ath-btn-outline" type="button" :disabled="processingDelete" @click="closeDeleteModal">Hủy</button>
                <button class="ath-btn-danger" type="button" :disabled="processingDelete" @click="confirmDelete">
                  {{ processingDelete ? "Đang xóa..." : "Xác nhận Xóa" }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ToastNotification ref="toast" />
    </div>
  </div>
</template>

<script>
import ToastNotification from "../components/ToastNotification.vue";
import theoDoiService from "../services/theodoimuon.service";
import sachService from "../services/sach.service";
import docGiaService from "../services/docgia.service";
import payosService from "../services/payos.service";
import { dateKey, formatDateOnly, todayKey } from "../utils/date.util";

export default {
  name: "ManagerBorrows",
  components: { ToastNotification },
  data() {
    return {
      borrows: [],
      books: [],
      readers: [],
      compensations: [],
      loading: false,
      activeTab: "pending",
      search: "",
      onlyOverdue: false,
      // Trạng thái Modal báo mất sách
      showLossModal: false,
      selectedLossItem: null,
      lossReason: "Độc giả làm mất sách vật lý",
      // Trạng thái Modal từ chối yêu cầu mượn
      showRejectModal: false,
      selectedRejectItem: null,
      rejectReason: "Độc giả đã đạt định mức tối đa 3 cuốn đang mượn",
      customRejectReason: "",
      // Trạng thái Modal duyệt / từ chối giao dịch đền bù mất sách (PayOS / Trực tiếp)
      showApprovePayosModal: false,
      showRejectPayosModal: false,
      selectedPayosBorrow: null,
      selectedPayosTx: null,
      rejectPayosReason: "Chưa ghi nhận được giao dịch chuyển khoản tương ứng trên hệ thống ngân hàng / PayOS.",
      processingPayos: false,
      // Trạng thái Modal xác nhận trả sách & xóa phiếu lưu trữ
      showReturnModal: false,
      selectedReturnItem: null,
      processingReturn: false,
      showDeleteModal: false,
      selectedDeleteItem: null,
      processingDelete: false,
      revealObserver: null,
    };
  },
  computed: {
    /** Danh sách các phiếu đang chờ duyệt (`ChoDuyet`) hoặc đã duyệt chờ độc giả đến quầy nhận (`ChoNhan`) */
    pendingList() { return this.borrows.filter(b => ["ChoDuyet", "ChoNhan"].includes(b.TrangThai)); },
    /** Danh sách các phiếu đang trong thời gian mượn sách (`DangMuon`) */
    borrowingList() { return this.borrows.filter(b => b.TrangThai === "DangMuon"); },
    /** Danh sách các phiếu đang mượn nhưng ngày hiện tại (`todayKey`) đã vượt quá `NgayHenTra` */
    overdueList() {
      const today = todayKey();
      return this.borrows.filter(b => b.TrangThai === "DangMuon" && b.NgayHenTra && today > dateKey(b.NgayHenTra));
    },
    /** Danh sách các phiếu đã kết thúc vòng đời mượn trả (`DaTra`, `MatSach`, `TuChoi`, `DaHuy`, `QuaHanNhan`) */
    completedList() { return this.borrows.filter(b => ["DaTra", "MatSach", "TuChoi", "DaHuy", "QuaHanNhan"].includes(b.TrangThai)); },
    /** Danh sách các phiếu báo mất sách (`MatSach`) hoặc có giao dịch đền bù gắn kèm */
    compensationBorrowList() {
      const txBorrowIds = new Set(this.compensations.map((tx) => tx.MaPhieuMuon));
      return this.borrows.filter((b) => b.TrangThai === "MatSach" || txBorrowIds.has(String(b._id)));
    },
    /** Chọn danh sách nguồn tương ứng với Tab đang mở (`pending`, `borrowing`, `compensation`, `completed`) */
    currentDisplayList() {
      if (this.activeTab === "pending") return this.pendingList;
      if (this.activeTab === "borrowing") return this.onlyOverdue ? this.overdueList : this.borrowingList;
      if (this.activeTab === "compensation") return this.compensationBorrowList;
      return this.completedList;
    },
    /** Lọc danh sách hiển thị theo từ khóa tìm kiếm (Mã độc giả, Tên độc giả, Mã sách, Tên sách) */
    filteredDisplayList() {
      if (!this.search.trim()) return this.currentDisplayList;
      const q = this.search.toLowerCase();
      return this.currentDisplayList.filter(item => {
        const rn = this.readerName(item.MaDocGia).toLowerCase();
        const bn = this.bookName(item.MaSach).toLowerCase();
        return item.MaDocGia.toLowerCase().includes(q) || item.MaSach.toLowerCase().includes(q) || rn.includes(q) || bn.includes(q);
      });
    }
  },
  watch: {
    showLossModal(val) { this.syncModalScroll(val || this.showRejectModal || this.showApprovePayosModal || this.showRejectPayosModal); },
    showRejectModal(val) { this.syncModalScroll(val || this.showLossModal || this.showApprovePayosModal || this.showRejectPayosModal); },
    showApprovePayosModal(val) { this.syncModalScroll(val || this.showLossModal || this.showRejectModal || this.showRejectPayosModal); },
    showRejectPayosModal(val) { this.syncModalScroll(val || this.showLossModal || this.showRejectModal || this.showApprovePayosModal); }
  },
  beforeUnmount() {
    document.body.style.overflow = "";
    window.removeEventListener("keydown", this.handleKeyDown);
    if (this.revealObserver) this.revealObserver.disconnect();
  },
  created() { this.fetchData(); },
  mounted() { this.initReveal(); },
  methods: {
    /** Khởi tạo hiệu ứng xuất hiện mượt cho các khối giao diện có `data-reveal` */
    initReveal() {
      if (this.revealObserver) this.revealObserver.disconnect();
      this.revealObserver = new IntersectionObserver(
        (entries) => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-visible"); this.revealObserver.unobserve(e.target); } }),
        { threshold: 0.05 }
      );
      this.$el.querySelectorAll("[data-reveal]").forEach(el => this.revealObserver.observe(el));
    },
    /** Khóa/mở cuộn trang nền và gắn sự kiện phím Escape khi có bất kỳ Modal nào đang mở */
    syncModalScroll(isOpen) {
      if (isOpen) { document.body.style.overflow = "hidden"; window.addEventListener("keydown", this.handleKeyDown); }
      else { document.body.style.overflow = ""; window.removeEventListener("keydown", this.handleKeyDown); }
    },
    /** Đóng các Modal khi nhấn phím Escape */
    handleKeyDown(e) {
      if (e.key === "Escape") {
        this.showLossModal = false;
        this.showRejectModal = false;
        if (!this.processingPayos) {
          this.showApprovePayosModal = false;
          this.showRejectPayosModal = false;
        }
      }
    },
    /** Tải đồng thời danh sách Phiếu mượn, Sách, Độc giả và Giao dịch đền bù mới nhất từ Backend */
    async fetchData() {
      this.loading = true;
      try {
        const [borrows, books, readers, txRes] = await Promise.all([
          theoDoiService.getAll(),
          sachService.getAll(),
          docGiaService.getAll(),
          payosService.getTransactions({ latestPerBorrow: true }).catch(() => ({ data: [] })),
        ]);
        this.borrows = borrows;
        this.books = books;
        this.readers = readers;
        this.compensations = Array.isArray(txRes?.data) ? txRes.data : [];
      }
      catch (err) { this.$refs.toast?.show(err.response?.data?.message || "Lỗi khi tải danh sách phiếu mượn.", "error"); }
      finally { this.loading = false; this.$nextTick(() => this.initReveal()); }
    },
    /** Tìm giao dịch đền bù mất sách gắn với `borrowId` */
    compensationFor(borrowId) {
      return this.compensations.find((tx) => tx.MaPhieuMuon === String(borrowId)) || null;
    },
    /** Mở Modal xác nhận duyệt giao dịch đền bù (PayOS hoặc Trả tại quầy) */
    openApprovePayosModal(borrowItem) {
      const tx = this.compensationFor(borrowItem?._id);
      if (!tx) return;
      this.selectedPayosBorrow = borrowItem;
      this.selectedPayosTx = tx;
      this.showApprovePayosModal = true;
    },
    /** Đóng Modal duyệt đền bù */
    closeApprovePayosModal() {
      if (this.processingPayos) return;
      this.showApprovePayosModal = false;
      this.selectedPayosBorrow = null;
      this.selectedPayosTx = null;
    },
    /** Gửi xác nhận duyệt giao dịch đền bù mất sách (`PUT /api/payment/payos/transactions/:id/approve`) */
    async confirmApprovePayos() {
      if (!this.selectedPayosTx || this.processingPayos) return;
      this.processingPayos = true;
      try {
        const res = await payosService.approve(this.selectedPayosTx._id);
        this.showApprovePayosModal = false;
        this.selectedPayosBorrow = null;
        this.selectedPayosTx = null;
        this.$refs.toast?.show(res?.message || "Đã duyệt xác nhận đền bù mất sách thành công.");
        await this.fetchData();
      } catch (err) {
        this.$refs.toast?.show(err.response?.data?.message || "Không thể duyệt giao dịch đền bù.", "error");
      } finally {
        this.processingPayos = false;
      }
    },
    /** Mở Modal nhập lý do từ chối giao dịch đền bù */
    openRejectPayosModal(borrowItem) {
      const tx = this.compensationFor(borrowItem?._id);
      if (!tx) return;
      this.selectedPayosBorrow = borrowItem;
      this.selectedPayosTx = tx;
      this.rejectPayosReason = "Chưa ghi nhận được giao dịch chuyển khoản tương ứng trên hệ thống ngân hàng / PayOS.";
      this.showRejectPayosModal = true;
    },
    /** Đóng Modal từ chối đền bù */
    closeRejectPayosModal() {
      if (this.processingPayos) return;
      this.showRejectPayosModal = false;
      this.selectedPayosBorrow = null;
      this.selectedPayosTx = null;
    },
    /** Gửi yêu cầu từ chối giao dịch đền bù kèm lý do (`PUT /api/payment/payos/transactions/:id/reject`) */
    async confirmRejectPayos() {
      if (!this.selectedPayosTx || this.processingPayos) return;
      const reason = this.rejectPayosReason.trim();
      if (!reason) {
        this.$refs.toast?.show("Vui lòng nhập lý do từ chối.", "error");
        return;
      }
      this.processingPayos = true;
      try {
        const res = await payosService.reject(this.selectedPayosTx._id, reason);
        this.showRejectPayosModal = false;
        this.selectedPayosBorrow = null;
        this.selectedPayosTx = null;
        this.$refs.toast?.show(res?.message || "Đã từ chối giao dịch đền bù.");
        await this.fetchData();
      } catch (err) {
        this.$refs.toast?.show(err.response?.data?.message || "Không thể từ chối giao dịch đền bù.", "error");
      } finally {
        this.processingPayos = false;
      }
    },
    /** Chủ động đồng bộ/kiểm tra trạng thái thanh toán thực tế của đơn đền bù từ cổng PayOS */
    async handleSyncPayos(borrowItem) {
      try {
        const res = await payosService.getByBorrowId(borrowItem._id);
        if (res?.data) {
          await this.fetchData();
          const st = res.data.TrangThaiCongThanhToan;
          this.$refs.toast?.show(
            st === "PAID"
              ? `PayOS xác nhận đơn #${res.data.MaDonThanhToan} ĐÃ THANH TOÁN (PAID). Bạn có thể duyệt ngay!`
              : `Trạng thái cổng PayOS cho đơn #${res.data.MaDonThanhToan} hiện là: ${st}.`
          );
        }
      } catch (err) {
        this.$refs.toast?.show(err.response?.data?.message || "Không thể kiểm tra trạng thái PayOS.", "error");
      }
    },
    /** Tra cứu đối tượng Độc giả từ `MaDocGia` */
    readerFor(maDocGia) {
      return this.readers.find((reader) => reader.MaDocGia === maDocGia) || null;
    },
    /** Lấy họ tên đầy đủ của độc giả */
    readerName(maDocGia) {
      const reader = this.readerFor(maDocGia);
      return reader ? `${reader.HoLot} ${reader.Ten}`.trim() : maDocGia;
    },
    /** Lấy số điện thoại của độc giả */
    readerPhone(maDocGia) {
      return this.readerFor(maDocGia)?.DienThoai || "";
    },
    /** Tra cứu đối tượng Sách từ `MaSach` */
    bookFor(maSach) {
      return this.books.find((book) => book.MaSach === maSach) || null;
    },
    /** Lấy tên đầu sách */
    bookName(maSach) {
      return this.bookFor(maSach)?.TenSach || maSach;
    },
    /** Lấy đơn giá sách */
    bookPrice(maSach) {
      return this.bookFor(maSach)?.DonGia || 0;
    },
    /** Kiểm tra phiếu đang mượn có bị trễ hạn trả (`todayKey() > dateKey(NgayHenTra)`) hay không */
    isLate(item) {
      if (item.TrangThai !== "DangMuon" || !item.NgayHenTra) return false;
      return todayKey() > dateKey(item.NgayHenTra);
    },
    formatDateOnly,
    /**
     * Duyệt yêu cầu mượn sách (`PUT /api/theodoimuonsach/:id/duyet`):
     * Chuyển trạng thái `ChoDuyet` -> `ChoNhan`, trừ tạm tồn kho `SoQuyen - 1` và giữ sách 3 ngày.
     */
    async handleApprove(item) {
      try {
        const res = await theoDoiService.duyet(item._id);
        this.$refs.toast.show(res.message || "Đã duyệt và giữ sách trong 3 ngày để độc giả đến nhận.");
        this.fetchData();
      } catch (err) { this.$refs.toast.show(err.response?.data?.message || "Không thể duyệt yêu cầu mượn.", "error"); }
    },
    /**
     * Xác nhận bàn giao sách tại quầy (`PUT /api/theodoimuonsach/:id/giao-sach`):
     * Chuyển trạng thái `ChoNhan` -> `DangMuon` và bắt đầu tính thời hạn mượn 14 ngày (`NgayHenTra`).
     */
    async handleHandover(item) {
      try {
        const res = await theoDoiService.giaoSach(item._id);
        this.$refs.toast.show(res.message || "Đã xác nhận bàn giao. Hạn trả tính từ hôm nay.");
        this.fetchData();
      } catch (err) { this.$refs.toast.show(err.response?.data?.message || "Không thể xác nhận bàn giao sách.", "error"); }
    },
    /** Mở Modal chọn lý do từ chối yêu cầu mượn */
    openRejectModal(item) { this.selectedRejectItem = item; this.rejectReason = "Độc giả đã đạt định mức tối đa 3 cuốn đang mượn"; this.customRejectReason = ""; this.showRejectModal = true; },
    /** Gửi xác nhận từ chối yêu cầu mượn (`PUT /api/theodoimuonsach/:id/tu-choi`) */
    async confirmReject() {
      if (!this.selectedRejectItem) return;
      const finalReason = this.rejectReason === "Khác" ? (this.customRejectReason.trim() || "Không đủ điều kiện") : this.rejectReason;
      try { const res = await theoDoiService.tuChoi(this.selectedRejectItem._id, finalReason); this.showRejectModal = false; this.$refs.toast.show(res.message || "Đã từ chối yêu cầu."); this.fetchData(); }
      catch { this.$refs.toast.show("Lỗi khi từ chối yêu cầu.", "error"); }
    },
    /** Mở Modal xác nhận độc giả đã trả sách tại quầy */
    openReturnModal(item) {
      this.selectedReturnItem = item;
      this.showReturnModal = true;
    },
    /** Đóng Modal xác nhận trả sách */
    closeReturnModal() {
      if (this.processingReturn) return;
      this.showReturnModal = false;
      this.selectedReturnItem = null;
    },
    /**
     * Xác nhận độc giả trả sách tại quầy (`PUT /api/theodoimuonsach/:id/tra-sach`):
     * Chuyển `DangMuon` -> `DaTra`, hoàn lại tồn kho `SoQuyen + 1` và kiểm tra vi phạm trễ hạn.
     */
    async confirmReturn() {
      if (!this.selectedReturnItem || this.processingReturn) return;
      this.processingReturn = true;
      try {
        const res = await theoDoiService.xacNhanTra(this.selectedReturnItem._id);
        this.showReturnModal = false;
        this.selectedReturnItem = null;
        this.$refs.toast.show(res.message || "Đã xác nhận trả sách và hoàn lại kho.");
        this.fetchData();
      } catch (err) {
        this.$refs.toast.show(err.response?.data?.message || "Không thể xác nhận trả sách.", "error");
      } finally {
        this.processingReturn = false;
      }
    },
    /** Mở Modal lập biên bản báo mất sách */
    openLossModal(item) { this.selectedLossItem = item; this.lossReason = "Độc giả làm mất sách vật lý"; this.showLossModal = true; },
    /**
     * Xác nhận báo mất sách (`PUT /api/theodoimuonsach/:id/bao-mat`):
     * Chuyển `DangMuon` -> `MatSach`, tính tiền bồi thường và cộng +1 lần vi phạm cho độc giả.
     */
    async confirmLoss() {
      if (!this.selectedLossItem) return;
      try { const res = await theoDoiService.baoMat(this.selectedLossItem._id, this.lossReason); this.showLossModal = false; this.$refs.toast.show(res.message || "Đã ghi nhận mất sách."); this.fetchData(); }
      catch (err) { this.$refs.toast.show(err.response?.data?.message || "Lỗi khi báo mất sách.", "error"); }
    },
    /** Mở Modal xác nhận xóa bản ghi phiếu lưu trữ */
    openDeleteModal(item) {
      this.selectedDeleteItem = item;
      this.showDeleteModal = true;
    },
    /** Đóng Modal xác nhận xóa phiếu lưu trữ */
    closeDeleteModal() {
      if (this.processingDelete) return;
      this.showDeleteModal = false;
      this.selectedDeleteItem = null;
    },
    /** Xóa bản ghi phiếu lưu trữ đã hoàn tất/hủy (`DELETE /api/theodoimuonsach/:id`) */
    async confirmDelete() {
      if (!this.selectedDeleteItem || this.processingDelete) return;
      this.processingDelete = true;
      try {
        await theoDoiService.delete(this.selectedDeleteItem._id);
        this.showDeleteModal = false;
        this.selectedDeleteItem = null;
        this.$refs.toast.show("Đã xóa phiếu lưu trữ.");
        this.fetchData();
      } catch {
        this.$refs.toast.show("Không thể xóa phiếu.", "error");
      } finally {
        this.processingDelete = false;
      }
    }
  }
};
</script>

<style scoped>
/* Layout */
.manager-borrows-page {
  --mb-ink: #202b3c;
  --mb-muted: #737d8b;
  --mb-line: #e9e7e1;
  --mb-paper: #fff;
  --mb-soft: #f8f7f3;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  padding: clamp(1rem, 2.2vw, 2rem) 0 clamp(2rem, 4vw, 4rem);
  color: var(--mb-ink);
}

.manager-borrows-page,
.manager-borrows-page * {
  box-sizing: border-box;
}

.vg-page {
  min-width: 0;
  width: 100%;
}

.vg-page-header {
  margin-bottom: 1.5rem;
  gap: 1rem;
}

.page-title {
  font-family: var(--font-serif, Georgia, serif);
  font-size: clamp(1.45rem, 2vw, 2rem);
  line-height: 1.25;
  font-weight: 700;
  color: var(--ink-primary, var(--mb-ink));
  margin: .35rem 0 0;
  letter-spacing: -.025em;
  text-wrap: balance;
}

.vg-page-header>button {
  flex-shrink: 0;
}

/* Summary cards */
.stats-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(.75rem, 1.3vw, 1.15rem);
  margin: 0 0 1.5rem;
}

.stats-row>* {
  min-width: 0;
}

.vg-stat-card {
  min-width: 0;
  padding: 3px !important;
  border-radius: 10px !important;
  box-shadow: 4px 4px 0 var(--neo-ink, #111) !important;
  cursor: pointer;
  transition: transform .28s cubic-bezier(.2, .75, .25, 1), box-shadow .28s cubic-bezier(.2, .75, .25, 1);
}

.vg-stat-card:hover {
  transform: translateY(-2px);
}

.vg-stat-card:focus-visible {
  outline: 3px solid rgba(48, 111, 224, .28);
  outline-offset: 3px;
}

.vg-stat-inner {
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: "label number" "sub number";
  align-items: center;
  column-gap: 12px;
  padding: 12px 14px;
  border-radius: 7px !important;
  background: var(--neo-paper, #fffdf2) !important;
  box-shadow: none !important;
}

.vg-stat-label {
  grid-area: label;
  margin: 0 0 3px !important;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.vg-stat-sub {
  grid-area: sub;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.vg-stat-number {
  grid-area: number;
  justify-self: end;
  margin: 0 !important;
  font-size: clamp(1.45rem, 2vw, 1.8rem);
  line-height: 1;
}

/* Main panel and toolbar */
.vg-shell {
  min-width: 0;
  width: 100%;
  overflow: hidden;
  border-radius: 1.25rem;
  background: var(--mb-paper);
  box-shadow: 0 0 0 1px rgba(55, 65, 81, .07), 0 12px 34px rgba(40, 48, 60, .045);
}

.vg-section-body {
  min-width: 0;
  padding: clamp(.85rem, 1.7vw, 1.4rem);
}

.vg-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}

.vg-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: .4rem;
  min-width: 0;
}

.vg-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .45rem;
  min-height: 40px;
  padding: .6rem .9rem;
  border-radius: .75rem;
  white-space: nowrap;
  transition: color .22s cubic-bezier(.2, .75, .25, 1), background .22s cubic-bezier(.2, .75, .25, 1), transform .22s cubic-bezier(.2, .75, .25, 1);
}

.vg-tab:focus-visible {
  outline: 3px solid rgba(48, 111, 224, .24);
  outline-offset: 2px;
}

.tc {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.35rem;
  height: 1.25rem;
  padding: 0 .35rem;
  border-radius: 999px;
  font-size: .7rem;
  font-variant-numeric: tabular-nums;
}

.vg-tab.is-active .tc {
  background: rgba(255, 255, 255, .22);
}

.vg-tab:not(.is-active) .tc {
  background: var(--paper-border, #e8e6df);
  color: var(--ink-muted, #737d8b);
}

.filter-row {
  display: flex;
  flex: 1 1 320px;
  align-items: center;
  justify-content: flex-end;
  gap: .75rem;
  flex-wrap: wrap;
  min-width: 0;
}

.overdue-check-label {
  display: inline-flex;
  align-items: center;
  gap: .5rem;
  font-size: .85rem;
  font-weight: 600;
  color: var(--status-out, #b54743);
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}

.overdue-check-input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
}

.overdue-check-input:focus-visible+.overdue-dot {
  outline: 3px solid rgba(181, 71, 67, .22);
  outline-offset: 3px;
}

.overdue-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  transition: background .22s cubic-bezier(.2, .75, .25, 1);
  flex: 0 0 auto;
}

.overdue-check-input:checked+.overdue-dot {
  background: currentColor;
  box-shadow: 0 0 0 3px rgba(181, 71, 67, .12);
}

.table-search-wrap {
  display: flex;
  flex: 1 1 290px;
  align-items: center;
  gap: .6rem;
  width: auto;
  min-width: 0;
  padding: .65rem .9rem;
  border-radius: .8rem;
  border: 1px solid var(--paper-border, #e8e6df);
  background: var(--paper-subtle, #faf9f6);
  transition: border-color .22s cubic-bezier(.2, .75, .25, 1), box-shadow .22s cubic-bezier(.2, .75, .25, 1);
}

.table-search-wrap:focus-within {
  border-color: rgba(48, 111, 224, .5);
  box-shadow: 0 0 0 3px rgba(48, 111, 224, .09);
}

.table-search-input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  font: inherit;
  font-size: .86rem;
  color: var(--ink-primary, var(--mb-ink));
}

.table-search-input::placeholder {
  color: var(--ink-muted, #8a929d);
}

/* Table: keep native table layout intact; scroll only inside this wrapper */
.table-wrap {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  border: 1px solid var(--mb-line);
  border-radius: 1rem;
  background: #fff;
  scrollbar-width: thin;
  scrollbar-color: #c9c9c2 transparent;
  -webkit-overflow-scrolling: touch;
}

.table-wrap .ath-table {
  width: 100%;
  min-width: 1120px;
  margin: 0;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}

.table-wrap .ath-table th,
.table-wrap .ath-table td {
  padding: 1rem 1.05rem;
  vertical-align: middle;
  text-align: left;
  border-bottom: 1px solid var(--mb-line);
  overflow-wrap: anywhere;
  word-break: normal;
}

.table-wrap .ath-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: #f7f6f1;
  color: #77796f;
  font-size: .7rem;
  line-height: 1.35;
  font-weight: 700;
  letter-spacing: .075em;
  text-transform: uppercase;
  white-space: normal;
}

.table-wrap .ath-table tbody tr {
  transition: background .2s cubic-bezier(.2, .75, .25, 1);
}

.table-wrap .ath-table tbody tr:hover {
  background: #fbfaf7;
}

.table-wrap .ath-table tbody tr:last-child td {
  border-bottom: 0;
}

.table-wrap .ath-table th:nth-child(1) {
  width: 16%;
}

.table-wrap .ath-table th:nth-child(2) {
  width: 19%;
}

.table-wrap .ath-table th:nth-child(3) {
  width: 11%;
}

.table-wrap .ath-table th:nth-child(4) {
  width: 10%;
}

.table-wrap .ath-table th:nth-child(5) {
  width: 11%;
}

.table-wrap .ath-table th:nth-child(6) {
  width: 16%;
}

.table-wrap .ath-table th:nth-child(7) {
  width: 17%;
  text-align: right;
}

.table-wrap .ath-table td:last-child {
  text-align: right;
}

.table-wrap .ath-table td.row-sub {
  display: table-cell;
  font-size: .8rem;
  line-height: 1.5;
  color: var(--ink-muted, #737d8b);
}

.row-name {
  display: block;
  font-size: .9rem;
  line-height: 1.4;
  font-weight: 700;
  color: var(--ink-primary, var(--mb-ink));
}

.row-book {
  display: block;
  font-size: .95rem;
  line-height: 1.45;
  font-weight: 700;
  color: var(--ink-primary, var(--mb-ink));
}

.row-sub {
  display: block;
  margin-top: .35rem;
  font-size: .76rem;
  line-height: 1.55;
  color: var(--ink-muted, #737d8b);
}

.row-date {
  font-size: .8rem;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  white-space: normal;
}

.font-mono-code {
  overflow-wrap: anywhere;
}

.overdue-text {
  color: var(--status-out, #b54743);
  font-weight: 700;
}

.boi-thuong {
  margin-top: .35rem;
  font-size: .84rem;
  font-weight: 700;
  color: var(--status-out, #b54743);
}

.ath-table .ath-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  white-space: normal;
  text-align: center;
  line-height: 1.35;
}

.row-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: .4rem;
  width: calc(100% - .75rem);
  margin-inline: auto;
  min-width: 0;
}

.row-actions .ath-action-btn {
  width: 100%;
  max-width: 10.5rem;
  min-width: 0;
  min-height: 2.35rem;
  margin: 0;
  padding: .42rem .55rem;
  justify-content: center;
  white-space: normal;
  text-align: center;
  line-height: 1.3;
}

.row-actions .ath-action-btn svg {
  flex: 0 0 auto;
}

.borrows-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: clamp(2.5rem, 6vw, 4rem) 1.5rem;
  gap: .75rem;
  text-align: center;
}

.state-text {
  margin: 0;
  font-size: .88rem;
  line-height: 1.6;
  color: var(--ink-muted, #737d8b);
}

/* Dialog */
.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--paper-border, #e8e6df);
}

.modal-title {
  display: flex;
  align-items: center;
  gap: .55rem;
  font-family: var(--font-serif, Georgia, serif);
  font-size: 1.05rem;
  line-height: 1.4;
  font-weight: 700;
  margin: 0;
}

.modal-close {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--paper-border, #e8e6df);
  background: #fff;
  cursor: pointer;
  color: var(--ink-secondary, #596273);
  transition: background .22s cubic-bezier(.2, .75, .25, 1), transform .22s cubic-bezier(.2, .75, .25, 1);
}

.modal-close:hover {
  background: var(--paper-subtle, #f8f7f3);
  transform: rotate(4deg);
}

.modal-body {
  padding: 1.35rem 1.5rem;
}

.modal-sub {
  margin-bottom: 1rem;
  font-size: .88rem;
  line-height: 1.65;
  color: var(--ink-muted, #737d8b);
}

.modal-footer-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: .75rem;
  margin-top: 1.25rem;
  padding-top: 1.1rem;
  border-top: 1px solid var(--paper-border, #e8e6df);
}

.form-label-sm {
  display: block;
  margin-bottom: .45rem;
  font-size: .82rem;
  font-weight: 650;
  color: var(--ink-secondary, #596273);
}

.warning-box {
  display: flex;
  align-items: flex-start;
  gap: .65rem;
  padding: 1rem;
  margin-bottom: 1.1rem;
  border-radius: .9rem;
  background: #fff8ed;
  color: var(--status-scarce, #925b18);
  font-size: .84rem;
  line-height: 1.65;
  box-shadow: inset 0 0 0 1px rgba(154, 91, 24, .16);
}

.warning-box svg {
  flex: 0 0 auto;
  margin-top: .15rem;
}

.payos-admin-pill {
  display: inline-block;
  padding: 2px 7px;
  font-size: 0.65rem;
  font-weight: 800;
  border: 1.5px solid #111111;
  border-radius: 5px;
}

.payos-admin-pill.is-approved {
  background: #d1fae5;
  color: #065f46;
}

.payos-admin-pill.is-waiting {
  background: #fef3c7;
  color: #92400e;
}

.payos-admin-pill.is-rejected {
  background: #fee2e2;
  color: #991b1b;
}

.payos-admin-pill.is-pending-pay {
  background: #e0e7ff;
  color: #1e3a8a;
}

.payos-tx-meta {
  margin-top: 4px;
  padding: 4px 6px;
  background: #fffdf2;
  border: 1px solid #111111;
  border-radius: 5px;
  font-size: 0.72rem;
  color: #111111;
}

.payos-admin-summary {
  display: grid;
  gap: 0.45rem;
  padding: 0.85rem;
  background: #fffdf2;
  border: 2px solid #111111;
  border-radius: 8px;
  box-shadow: 3px 3px 0 #111111;
  font-size: 0.84rem;
}

@media (max-width: 1100px) {
  .stats-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .vg-section-header {
    align-items: stretch;
  }

  .filter-row {
    justify-content: flex-start;
  }
}

@media (max-width: 700px) {
  .manager-borrows-page {
    padding-top: 1rem;
  }

  .vg-page-header {
    align-items: flex-start !important;
  }

  .page-title {
    font-size: 1.45rem;
  }

  .vg-section-body {
    padding: .75rem;
  }

  .vg-tabs {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .vg-tab {
    padding: .6rem .35rem;
    gap: .3rem;
    font-size: .78rem;
    white-space: normal;
  }

  .filter-row,
  .table-search-wrap {
    width: 100%;
  }

  .table-search-wrap {
    min-width: 0;
  }

  .modal-head,
  .modal-body {
    padding-inline: 1rem;
  }

  .modal-footer-actions {
    align-items: stretch;
    flex-direction: column-reverse;
  }

  .modal-footer-actions button {
    width: 100%;
  }
}

@media (max-width: 420px) {
  .stats-row {
    gap: .6rem;
  }

  .vg-stat-inner {
    column-gap: 8px;
    padding: .65rem .7rem;
  }

  .vg-stat-label {
    font-size: .7rem;
    letter-spacing: .08em;
  }

  .vg-stat-sub {
    font-size: .68rem;
  }

  .vg-stat-number {
    font-size: clamp(1.2rem, 5.5vw, 1.5rem);
  }

  .vg-tabs {
    grid-template-columns: 1fr;
  }

  .vg-tab {
    justify-content: flex-start;
    padding-inline: .8rem;
  }

  .modal-title {
    font-size: .95rem;
  }
}

@media (prefers-reduced-motion: reduce) {

  .manager-borrows-page *,
  .manager-borrows-page *::before,
  .manager-borrows-page *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
}
</style>
