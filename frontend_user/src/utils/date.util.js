/**
 * =========================================================================================
 * TIỆN ÍCH XỬ LÝ NGÀY THÁNG CHUẨN MÚI GIỜ VIỆT NAM (DATE UTILITIES)
 * =========================================================================================
 * Chuẩn hóa toàn bộ thao tác hiển thị và tính toán ngày mượn / hạn trả sách theo định dạng
 * ISO ngắn `YYYY-MM-DD` và múi giờ `Asia/Ho_Chi_Minh` (GMT+7).
 *
 * Việc dùng chuỗi `YYYY-MM-DD` giúp so sánh thứ tự từ điển (lexicographical comparison)
 * chính xác tuyệt đối khi kiểm tra quá hạn (`todayKey() > dateKey(HanTra)`), tránh lỗi lệch
 * ngày do múi giờ trình duyệt hoặc giờ mùa hè (DST).
 * =========================================================================================
 */

/**
 * Trích xuất khóa ngày dạng `YYYY-MM-DD` từ đối tượng Date hoặc chuỗi ISO 8601.
 * @param {Date|string|null|undefined} value - Giá trị ngày đầu vào
 * @returns {string} Chuỗi `YYYY-MM-DD` hoặc chuỗi rỗng `""` nếu không hợp lệ
 */
export function dateKey(value) {
  if (!value) return "";
  // Chuyển đối tượng Date về chuỗi ISO, hoặc ép kiểu sang String nếu là chuỗi từ API trả về
  const text = value instanceof Date ? value.toISOString() : String(value);
  // Bắt đúng 10 ký tự đầu tiên theo mẫu YYYY-MM-DD
  const match = text.match(/^(\d{4}-\d{2}-\d{2})(?:T|$)/);
  return match ? match[1] : "";
}

/**
 * Lấy ngày hiện tại theo đúng múi giờ Việt Nam (`Asia/Ho_Chi_Minh`) dưới dạng `YYYY-MM-DD`.
 * Sử dụng locale `en-CA` của `Intl.DateTimeFormat` để tách riêng năm, tháng (2 chữ số), ngày (2 chữ số).
 * @returns {string} Ngày hôm nay tại Việt Nam (ví dụ: `"2026-11-28"`)
 */
export function todayKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Định dạng giá trị ngày chỉ hiển thị phần `YYYY-MM-DD` trên giao diện, hoặc dấu gạch ngang `"—"` nếu trống.
 * @param {Date|string|null|undefined} value - Giá trị ngày cần hiển thị
 * @returns {string} Chuỗi ngày đã định dạng hoặc `"—"`
 */
export function formatDateOnly(value) {
  return dateKey(value) || "—";
}

/**
 * Cộng thêm một số ngày lịch (`days`) vào ngày gốc (`value`) theo chuẩn UTC để tính ngày hẹn trả dự kiến
 * (ví dụ: quy định thư viện mượn tối đa 14 ngày -> `addCalendarDays(todayKey(), 14)`).
 * @param {Date|string} value - Ngày bắt đầu
 * @param {number} days - Số ngày cần cộng thêm
 * @returns {string} Ngày kết quả dạng `YYYY-MM-DD`
 */
export function addCalendarDays(value, days) {
  const key = dateKey(value);
  if (!key) return "";
  // Khởi tạo mốc 00:00:00 UTC để phép cộng ngày không bị ảnh hưởng bởi lệch múi giờ cục bộ
  const date = new Date(`${key}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + Number(days));
  return date.toISOString().slice(0, 10);
}
