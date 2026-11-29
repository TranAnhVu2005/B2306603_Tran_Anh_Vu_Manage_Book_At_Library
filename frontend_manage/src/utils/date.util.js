/**
 * =========================================================================================
 * TIỆN ÍCH XỬ LÝ NGÀY THÁNG (DATE UTILITY)
 * =========================================================================================
 * Cung cấp các hàm chuẩn hóa định dạng ngày (`YYYY-MM-DD`) theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`)
 * để phục vụ việc hiển thị ngày mượn, hạn nhận sách (3 ngày), hạn trả sách (14 ngày) và so sánh
 * tình trạng quá hạn (Overdue) trên giao diện Cổng Quản Lý.
 * =========================================================================================
 */

/**
 * Trích xuất chuỗi khóa ngày chuẩn `YYYY-MM-DD` từ đối tượng Date hoặc chuỗi ISO 8601.
 * @param {Date|string|null|undefined} value - Giá trị ngày đầu vào
 * @returns {string} Chuỗi `YYYY-MM-DD` hoặc chuỗi rỗng nếu không hợp lệ
 */
export function dateKey(value) {
  if (!value) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  const match = text.match(/^(\d{4}-\d{2}-\d{2})(?:T|$)/);
  return match ? match[1] : "";
}

/**
 * Lấy chuỗi ngày hiện tại (`YYYY-MM-DD`) tính theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`).
 * Dùng làm mốc chuẩn để kiểm tra phiếu mượn đã quá hạn trả hay chưa.
 * @returns {string} Chuỗi `YYYY-MM-DD` của ngày hôm nay
 */
export function todayKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Định dạng giá trị ngày chỉ hiển thị phần `YYYY-MM-DD`, hoặc dấu gạch ngang `—` nếu trống.
 * @param {Date|string|null|undefined} value - Giá trị ngày cần hiển thị
 * @returns {string} Chuỗi ngày hoặc `—`
 */
export function formatDateOnly(value) {
  return dateKey(value) || "—";
}

/**
 * Cộng thêm một số ngày lịch (`days`) vào ngày gốc và trả về chuỗi `YYYY-MM-DD`.
 * Thường dùng để tính hạn giữ sách tại quầy (+3 ngày) hoặc hạn trả sách tiêu chuẩn (+14 ngày).
 * @param {Date|string} value - Ngày bắt đầu
 * @param {number} days - Số ngày cần cộng thêm
 * @returns {string} Chuỗi ngày kết quả `YYYY-MM-DD`
 */
export function addCalendarDays(value, days) {
  const key = dateKey(value);
  if (!key) return "";
  const date = new Date(`${key}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + Number(days));
  return date.toISOString().slice(0, 10);
}
