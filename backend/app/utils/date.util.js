/**
 * @file backend/app/utils/date.util.js
 * @description Bộ tiện ích chuẩn hóa và tính toán ngày tháng theo lịch (Date & Calendar Utility).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Utility (`app/utils/`), được gọi bởi các Service nghiệp vụ (đặc biệt là `DocGiaService`
 *   khi kiểm tra ngày sinh và `TheoDoiMuonSachService` khi tính hạn lấy sách, hạn trả sách 14 ngày,
 *   gia hạn mượn và kiểm tra quá hạn).
 * - Giải quyết triệt để sai lệch múi giờ (Timezone Drift): Chuẩn hóa mọi mốc ngày lịch về mốc
 *   `00:00:00 UTC` ứng với chuỗi `YYYY-MM-DD`, đồng thời xác định ngày hiện tại theo đúng múi giờ
 *   Việt Nam (`Asia/Ho_Chi_Minh`).
 */

// Biểu thức chính quy kiểm tra định dạng chuỗi ngày thuần túy YYYY-MM-DD
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Kiểm tra bộ ba (năm, tháng, ngày) có tạo thành một ngày dương lịch thực sự tồn tại hay không.
 * Ví dụ: Chặn các ngày không hợp lệ như 2025-02-30 hoặc 2025-13-01 (do JS Date mặc định tự tràn sang tháng sau).
 *
 * @param {number} year - Năm (4 chữ số).
 * @param {number} month - Tháng (1 - 12).
 * @param {number} day - Ngày trong tháng (1 - 31).
 * @returns {boolean} `true` nếu ngày hợp lệ, ngược lại `false`.
 */
function isValidParts(year, month, day) {
    const check = new Date(Date.UTC(year, month - 1, day));
    return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

/**
 * Chuyển đổi một đối tượng Date, chuỗi `YYYY-MM-DD` hoặc chuỗi ISO 8601 thành đối tượng `Date` chuẩn ở mốc 00:00:00 UTC.
 * - Đầu vào: `value` (Date | string).
 * - Kết quả trả về: Đối tượng `Date` tại mốc `UTC(year, month - 1, day)`.
 * - Ngoại lệ: Ném `Error("Ngày không hợp lệ.")` hoặc `Error("Ngày phải theo định dạng YYYY-MM-DD.")` nếu sai định dạng.
 */
function dateFromCalendarKey(value) {
    // Trường hợp đầu vào đã là đối tượng Date của JavaScript
    if (value instanceof Date) {
        if (!Number.isFinite(value.getTime())) throw new Error("Ngày không hợp lệ.");
        return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
    }
    const text = String(value ?? "").trim();
    const match = text.match(DATE_ONLY_PATTERN);
    // Trường hợp chuỗi đúng định dạng YYYY-MM-DD từ form Frontend gửi lên
    if (match) {
        const [, yearText, monthText, dayText] = match;
        const year = Number(yearText), month = Number(monthText), day = Number(dayText);
        if (!isValidParts(year, month, day)) throw new Error("Ngày không hợp lệ.");
        return new Date(Date.UTC(year, month - 1, day));
    }
    // Accept ISO values returned by this API as well as date-only form values.
    // Chấp nhận cả chuỗi ISO (ví dụ: "2026-04-15T00:00:00.000Z") do chính API trả về trước đó
    if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
        const instant = new Date(text);
        if (!Number.isFinite(instant.getTime())) throw new Error("Ngày không hợp lệ.");
        return new Date(Date.UTC(instant.getUTCFullYear(), instant.getUTCMonth(), instant.getUTCDate()));
    }
    throw new Error("Ngày phải theo định dạng YYYY-MM-DD.");
}

/**
 * Trích xuất khóa ngày dạng chuỗi `YYYY-MM-DD` từ một đối tượng Date hoặc chuỗi ISO.
 * Rất hữu ích khi cần so sánh hai mốc ngày lịch (ví dụ: ngày trả thực tế > ngày hẹn trả) mà không bị ảnh hưởng bởi giờ/phút/giây.
 *
 * @param {Date|string} value - Giá trị ngày cần trích xuất.
 * @returns {string} Chuỗi `YYYY-MM-DD` hoặc chuỗi rỗng `""` nếu đầu vào không hợp lệ.
 */
function calendarKey(value) {
    if (value instanceof Date) {
        if (!Number.isFinite(value.getTime())) return "";
        return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
    }
    const text = String(value ?? "").trim();
    const match = text.match(/^(\d{4}-\d{2}-\d{2})(?:T|$)/);
    return match ? match[1] : "";
}

/**
 * Lấy chuỗi ngày hiện tại (`YYYY-MM-DD`) theo đúng múi giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7).
 * Đảm bảo nghiệp vụ mượn-trả sách của thư viện hoạt động chính xác theo giờ địa phương bất kể máy chủ đặt ở đâu.
 *
 * @param {Date} [date=new Date()] - Thời điểm cần chuyển đổi (mặc định là thời điểm hiện tại).
 * @returns {string} Chuỗi ngày định dạng `YYYY-MM-DD` tại múi giờ Việt Nam.
 */
function localCalendarKey(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Cộng thêm (hoặc trừ đi) một số ngày lịch vào mốc ngày cho trước.
 * Dùng để tính hạn nhận sách (ví dụ +2 ngày), hạn trả sách tiêu chuẩn (+14 ngày) hoặc gia hạn (+7 ngày).
 *
 * @param {Date|string} value - Ngày gốc.
 * @param {number} days - Số ngày cần cộng thêm.
 * @returns {Date} Đối tượng Date mới ở mốc 00:00:00 UTC sau khi đã cộng số ngày.
 */
function addCalendarDays(value, days) {
    const result = dateFromCalendarKey(value);
    result.setUTCDate(result.getUTCDate() + Number(days));
    return result;
}

module.exports = { dateFromCalendarKey, calendarKey, localCalendarKey, addCalendarDays };
