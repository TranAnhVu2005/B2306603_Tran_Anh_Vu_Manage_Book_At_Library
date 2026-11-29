<template>
  <!-- =====================================================================================
       DROPDOWN BỘ LỌC DANH MỤC TÙY CHỈNH (CATALOG FILTER SELECT)
       Thay thế thẻ `<select>` mặc định của trình duyệt bằng listbox Neo-brutalism có hỗ trợ
       đầy đủ Accessibility (ARIA listbox/option) và điều hướng bàn phím (Mũi tên Lên/Xuống,
       Home, End, Escape). Dùng cho bộ lọc Tình trạng kho, Thể loại và Nhà xuất bản ở HomeView.
       ===================================================================================== -->
  <div ref="root" class="filter-picker" @focusout="handleFocusOut">
    <!-- Nút bấm mở menu lựa chọn -->
    <button
      ref="trigger"
      class="catalog-filter-select filter-picker-trigger"
      type="button"
      :aria-label="`${ariaLabel}: ${selectedLabel}`"
      aria-haspopup="listbox"
      :aria-expanded="isOpen"
      @click="toggleMenu"
      @keydown.down.prevent="openMenu"
      @keydown.up.prevent="openMenu"
      @keydown.esc.prevent="closeMenu(true)"
    >
      <span>{{ selectedLabel }}</span>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" /></svg>
    </button>

    <!-- Danh sách các tùy chọn xổ xuống (Listbox) -->
    <div
      v-if="isOpen"
      class="filter-picker-menu"
      role="listbox"
      :aria-label="ariaLabel"
      @keydown.down.prevent="moveActiveOption(1)"
      @keydown.up.prevent="moveActiveOption(-1)"
      @keydown.home.prevent="focusOption(0)"
      @keydown.end.prevent="focusOption(options.length - 1)"
      @keydown.esc.prevent.stop="closeMenu(true)"
    >
      <button
        v-for="(option, index) in options"
        :key="option.value"
        :ref="(element) => setOptionRef(element, index)"
        class="filter-picker-option"
        :class="{ 'is-selected': option.value === modelValue }"
        type="button"
        role="option"
        :aria-selected="option.value === modelValue"
        @click="chooseOption(option.value)"
      >
        {{ option.label }}
      </button>
    </div>
  </div>
</template>

<script>
/**
 * =========================================================================================
 * COMPONENT BỘ LỌC DROPDOWN NEO-BRUTALISM (CATALOG FILTER SELECT)
 * =========================================================================================
 * Hỗ trợ `v-model` thông qua cặp prop `modelValue` và sự kiện `update:modelValue`.
 * Tự động đóng menu khi người dùng click ra ngoài (`pointerdown`) hoặc di chuyển tiêu điểm
 * bàn phím (`focusout`) ra khỏi component.
 * =========================================================================================
 */
export default {
  name: "CatalogFilterSelect",
  props: {
    /** Giá trị đang được chọn (liên kết 2 chiều với `v-model`). */
    modelValue: { type: String, default: "all" },
    /** Mảng các tùy chọn có cấu trúc `[{ value: string, label: string }]`. */
    options: { type: Array, default: () => [] },
    /** Nhãn mô tả ngữ nghĩa cho trình đọc màn hình (Screen Reader). */
    ariaLabel: { type: String, required: true },
  },
  emits: ["update:modelValue"],
  data() {
    return { isOpen: false, activeIndex: 0, optionRefs: [] };
  },
  computed: {
    /** Tìm nhãn (`label`) tương ứng với `modelValue` hiện tại để hiển thị trên nút bấm. */
    selectedLabel() {
      return this.options.find((option) => option.value === this.modelValue)?.label || this.options[0]?.label || "Chọn";
    },
  },
  /** Lắng nghe sự kiện nhấn chuột bên ngoài để tự đóng dropdown. */
  mounted() {
    document.addEventListener("pointerdown", this.handleOutsidePointer);
  },
  /** Gỡ bỏ sự kiện `pointerdown` khi component bị hủy. */
  beforeUnmount() {
    document.removeEventListener("pointerdown", this.handleOutsidePointer);
  },
  methods: {
    /** Đảo trạng thái đóng/mở menu. */
    toggleMenu() {
      if (this.isOpen) this.closeMenu(true);
      else this.openMenu();
    },
    /** Mở menu và tự động đưa focus bàn phím tới vị trí tùy chọn đang được chọn. */
    openMenu() {
      if (this.isOpen || !this.options.length) return;
      this.isOpen = true;
      const selectedIndex = this.options.findIndex((option) => option.value === this.modelValue);
      this.activeIndex = selectedIndex < 0 ? 0 : selectedIndex;
      this.$nextTick(() => this.optionRefs[this.activeIndex]?.focus());
    },
    /** Đóng menu; nếu `returnFocus = true` thì trả focus về nút trigger. */
    closeMenu(returnFocus = false) {
      this.isOpen = false;
      if (returnFocus) this.$nextTick(() => this.$refs.trigger?.focus());
    },
    /** Chọn một giá trị mới, phát sự kiện cập nhật `v-model` và đóng menu. */
    chooseOption(value) {
      this.$emit("update:modelValue", value);
      this.closeMenu(true);
    },
    /** Lưu tham chiếu DOM của từng nút option để phục vụ điều hướng bằng phím mũi tên. */
    setOptionRef(element, index) {
      if (element) this.optionRefs[index] = element;
    },
    /** Đưa focus bàn phím tới option ở chỉ số `index`. */
    focusOption(index) {
      if (!this.options.length) return;
      this.activeIndex = Math.max(0, Math.min(index, this.options.length - 1));
      this.$nextTick(() => this.optionRefs[this.activeIndex]?.focus());
    },
    /** Di chuyển focus lên/xuống theo vòng tròn (`direction = 1` hoặc `-1`). */
    moveActiveOption(direction) {
      const nextIndex = (this.activeIndex + direction + this.options.length) % this.options.length;
      this.focusOption(nextIndex);
    },
    /** Đóng menu khi người dùng click ra ngoài vùng `root`. */
    handleOutsidePointer(event) {
      if (this.isOpen && !this.$refs.root?.contains(event.target)) this.closeMenu();
    },
    /** Đóng menu khi focus bàn phím (Tab) rời khỏi toàn bộ component. */
    handleFocusOut(event) {
      if (this.isOpen && !this.$refs.root?.contains(event.relatedTarget)) this.closeMenu();
    },
  },
};
</script>

<style scoped>
.filter-picker, .filter-picker * { box-sizing: border-box; }
.filter-picker { position: relative; width: 100%; min-width: 0; }
.filter-picker-trigger { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; width: 100%; min-width: 0; min-height: 44px; padding: 0.55rem 0.75rem; border: 2px solid var(--ink-primary); border-radius: 0.65rem; background: var(--paper-subtle); color: var(--ink-primary); box-shadow: 2px 2px 0 var(--ink-primary); font: inherit; font-size: 0.82rem; font-weight: 600; text-align: left; cursor: pointer; transition: box-shadow 160ms ease, transform 160ms ease, border-color 160ms ease; }
.filter-picker-trigger:hover { border-color: var(--neo-violet); }
.filter-picker-trigger:focus-visible { outline: 2px solid var(--neo-violet); outline-offset: 2px; box-shadow: 1px 1px 0 var(--ink-primary); transform: translate(1px, 1px); }
.filter-picker-trigger span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.filter-picker-trigger svg { flex: 0 0 auto; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.filter-picker-menu { position: absolute; z-index: 30; top: calc(100% + 6px); left: 0; display: grid; width: 100%; max-height: min(280px, 45vh); overflow-y: auto; overscroll-behavior: contain; padding: 4px; border: 2px solid var(--ink-primary); border-radius: 10px; background: var(--paper); box-shadow: 3px 3px 0 var(--ink-primary); }
.filter-picker-option { width: 100%; min-height: 38px; padding: 8px 10px; border: 0; border-radius: 5px; background: transparent; color: var(--ink-primary); font: inherit; font-size: 0.82rem; font-weight: 600; line-height: 1.35; text-align: left; cursor: pointer; }
.filter-picker-option:hover, .filter-picker-option.is-selected { background: var(--neo-yellow); color: var(--ink-primary); }
.filter-picker-option:focus-visible { outline: 2px solid var(--neo-violet); outline-offset: -2px; }
</style>
