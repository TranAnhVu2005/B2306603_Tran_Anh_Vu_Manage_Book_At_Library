/**
 * @file backend/app/middleware/auth.middleware.js
 * @description Hệ thống Middleware xác thực danh tính (Authentication) và phân quyền theo vai trò (RBAC Authorization).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Đứng chắn trước các Route/Controller trong `app/routes/*.route.js`.
 * - Không chỉ giải mã chữ ký JWT đơn thuần, middleware `authenticate` còn đối chiếu trực tiếp với
 *   cơ sở dữ liệu MongoDB trên mỗi request để kiểm tra:
 *   1. Token đã bị đăng xuất/thu hồi trong `jwt_revocations` chưa.
 *   2. Tài khoản còn tồn tại hay đã bị xóa mềm (`deleted: true`).
 *   3. Tài khoản nhân viên có đang bị khóa (`TrangThaiThe: "Khoa"`) hay không.
 *   4. Phiên bản token (`sessionVersion` trong JWT so với `PhienBanToken` trong DB) có khớp không —
 *      giúp vô hiệu hóa ngay lập tức mọi JWT cũ khi tài khoản bị khóa hoặc thu hồi phiên.
 * - Cung cấp các bộ lọc phân quyền chuyên biệt: `authorize`, `authorizeStaff`, `authorizeReader`, `authorizeAdmin` và `optionalAuth`.
 */

const JwtUtil = require("../utils/jwt.util");
const ApiError = require("../api-error");
const TokenRevocation = require("../utils/token-revocation.util");
const MongoDB = require("../utils/mongodb.util");
const { ObjectId } = require("mongodb");

/**
 * Middleware xác thực người dùng bắt buộc qua JWT (`Authorization: Bearer <token>`).
 * - Đầu vào: Header `req.headers["authorization"]`.
 * - Luồng xử lý:
 *   + Kiểm tra định dạng Bearer token -> giải mã JWT bằng `JwtUtil.verify`.
 *   + Kiểm tra danh sách đen thu hồi token (`TokenRevocation.isRevoked`).
 *   + Truy vấn tài khoản thực tế trong `nhanvien` hoặc `docgia` để kiểm tra trạng thái xóa mềm, khóa thẻ,
 *     và đối khớp `PhienBanToken` (`sessionVersion`).
 * - Thành công: Gắn `req.user` (gồm `id`, `username`, `type`, `role`, `sessionVersion`) và `req.authToken`, gọi `next()`.
 * - Thất bại: Trả về HTTP 401 Unauthorized kèm thông báo lý do cụ thể.
 */
async function authenticate(req, res, next) {
    const authHeader = req.headers["authorization"];
    // Kiểm tra sự tồn tại và tiền tố chuẩn "Bearer " của Authorization Header
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return next(new ApiError(401, "Yêu cầu đăng nhập. Vui lòng cung cấp token xác thực."));
    }

    //Cắt chuỗi từ vị trí thứ 7 trở đi, bỏ "Bearer " 
    const token = authHeader.substring(7).trim();
    if (!token) {
        return next(new ApiError(401, "Token xác thực bị thiếu."));
    }

    try {
        // Giải mã và kiểm tra chữ ký, hạn dùng, issuer, audience của JWT
        const decoded = JwtUtil.verify(token);
        if (!["reader", "staff"].includes(decoded.type) || !decoded.id) {
            return next(new ApiError(401, "Token xác thực không hợp lệ."));
        }
        // Kiểm tra xem token này đã bị người dùng đăng xuất (nằm trong collection jwt_revocations) hay chưa
        if (await TokenRevocation.isRevoked(token)) {
            return next(new ApiError(401, "Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại."));
        }
        // Xác định collection tương ứng với loại tài khoản trong token ("staff" -> nhanvien, "reader" -> docgia)
        const collection = decoded.type === "staff" ? "nhanvien" : "docgia";
        const id = ObjectId.isValid(decoded.id) ? new ObjectId(decoded.id) : null;
        // Chỉ lấy các trường trạng thái tối thiểu (projection) để tối ưu tốc độ truy vấn trên mỗi request
        const currentAccount = id
            ? await MongoDB.client.db().collection(collection).findOne({ _id: id }, {
                projection: decoded.type === "staff"
                    ? { ChucVu: 1, TrangThaiThe: 1, PhienBanToken: 1, deleted: 1 }
                    : { VaiTro: 1, TrangThaiThe: 1, PhienBanToken: 1, deleted: 1 },
            })
            : null;
        // Từ chối ngay nếu tài khoản không tồn tại hoặc đã bị Admin xóa mềm (deleted === true)
        if (!currentAccount || currentAccount.deleted === true) return next(new ApiError(401, "Tài khoản không còn hợp lệ hoặc đã bị xóa."));
        // Nhân viên bị khóa tài khoản sẽ bị chặn hoàn toàn khỏi mọi API yêu cầu xác thực
        if (decoded.type === "staff" && currentAccount.TrangThaiThe === "Khoa") {
            return next(new ApiError(401, "Tài khoản nhân viên đã bị khóa. Vui lòng liên hệ quản trị viên."));
        }
        // Đối chiếu PhienBanToken: khi Admin khóa/xóa mềm tài khoản, PhienBanToken trong DB tăng lên, làm các JWT cũ mất hiệu lực ngay
        if (decoded.type === "staff" && (decoded.sessionVersion || 0) !== (currentAccount.PhienBanToken || 0)) {
            return next(new ApiError(401, "Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại."));
        }
        if (decoded.type === "reader" && (decoded.sessionVersion || 0) !== (currentAccount.PhienBanToken || 0)) {
            return next(new ApiError(401, "Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại."));
        }
        // Đảm bảo chức vụ nhân viên trong DB vẫn nằm trong tập hợp hợp lệ (STAFF hoặc ADMIN)
        if (decoded.type === "staff" && !["STAFF", "ADMIN"].includes(currentAccount.ChucVu)) {
            return next(new ApiError(401, "Vai trò tài khoản nhân viên không hợp lệ. Vui lòng đăng nhập lại."));
        }
        // Cập nhật lại vai trò (role) mới nhất từ DB thay vì chỉ tin tưởng hoàn toàn vào payload cũ trong token
        decoded.role = decoded.type === "staff" ? currentAccount.ChucVu : "USER";
        req.user = decoded; // Gắn thông tin user vào request để các middleware sau sử dụng
        req.authToken = token;
        next();
    } catch (err) {
        if (err.name === "TokenExpiredError") {
            return next(new ApiError(401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."));
        }
        return next(new ApiError(401, "Token xác thực không hợp lệ."));
    }
}

/**
 * Middleware phân quyền tổng quát theo danh sách vai trò (`USER`, `STAFF`, `ADMIN`).
 * - Đầu vào: Danh sách `roles` được phép truy cập endpoint.
 * - Kết quả: Cho qua (`next()`) nếu `req.user.role` nằm trong danh sách; trả về HTTP 401 nếu chưa đăng nhập hoặc HTTP 403 nếu không đủ quyền.
 */
// Phân quyền, roles được truyền trong lúc gọi các hàm xử lý, nếu không có quyền trả về 403
function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            return next(new ApiError(401, "Chưa xác thực danh tính."));
        }
        if (!roles.includes(req.user.role)) {
            return next(new ApiError(403, `Bạn không có quyền thực hiện thao tác này. Yêu cầu quyền: ${roles.join(", ")}.`));
        }
        next();
    };
}

/**
 * Middleware phân quyền dành riêng cho phân hệ Nhân viên (`req.user.type === "staff"`).
 * Dùng cho các nghiệp vụ quản lý sách, NXB, duyệt/giao/nhận trả sách màทั้ง Thủ thư (`STAFF`) và Quản trị viên (`ADMIN`) đều thực hiện được.
 *
 * @param {...string} roles - Các chức vụ nhân viên được phép (thường là `"STAFF", "ADMIN"`).
 */
function authorizeStaff(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            return next(new ApiError(401, "Chưa xác thực danh tính."));
        }
        if (req.user.type !== "staff" || !roles.includes(req.user.role)) {
            return next(new ApiError(403, `Chỉ nhân viên có quyền ${roles.join(" hoặc ")} mới được thực hiện thao tác này.`));
        }
        next();
    };
}

/**
 * Middleware phân quyền chỉ cho phép Độc giả (`type === "reader"` và `role === "USER"`).
 * Dùng cho các thao tác cá nhân của bạn đọc như: đăng ký mượn sách, hủy phiếu chờ duyệt, gia hạn, báo mất sách hoặc tạo giao dịch đền bù PayOS.
 */
function authorizeReader(req, res, next) {
    if (!req.user) return next(new ApiError(401, "Chưa xác thực danh tính."));
    if (req.user.type !== "reader" || req.user.role !== "USER") {
        return next(new ApiError(403, "Chức năng này chỉ dành cho độc giả."));
    }
    next();
}

/**
 * Middleware phân quyền nghiêm ngặt chỉ dành cho Quản trị viên tối cao (`type === "staff"` và `role === "ADMIN"`).
 * Dùng cho các thao tác nhạy cảm: quản lý nhân viên, duyệt đơn đăng ký nhân viên, khóa/mở khóa thẻ, gỡ danh sách đen, xóa mềm/khôi phục và xem nhật ký kiểm toán.
 */
function authorizeAdmin(req, res, next) {
    if (!req.user) return next(new ApiError(401, "Chưa xác thực danh tính."));
    if (req.user.type !== "staff" || req.user.role !== "ADMIN") {
        return next(new ApiError(403, "Chỉ quản trị viên mới được thực hiện thao tác này."));
    }
    next();
}

/**
 * Middleware xác thực tùy chọn (Optional Authentication) cho các tính năng công khai có cá nhân hóa (ví dụ: Chatbot thư viện `/api/chatbot/ask`).
 * - Nếu client gửi kèm Bearer Token hợp lệ và chưa bị thu hồi: gắn `req.user` để Chatbot có thể tư vấn dựa trên lịch sử mượn của độc giả đó.
 * - Nếu không có token hoặc token hết hạn/không hợp lệ: không báo lỗi mà tiếp tục xử lý như khách vãng lai (`req.user = undefined`).
 */
// Hàm xác thực cho các chức năng khách vãng lai có thể truy cập, không có token thì bỏ qua, không lỗi.
async function optionalAuth(req, res, next) {
    const authHeader = req.headers["authorization"];
    if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.substring(7).trim();
        try {
            req.user = JwtUtil.verify(token);
            if (await TokenRevocation.isRevoked(token)) req.user = undefined;
        } catch (_) {
            // Token sai hoặc hết hạn → bỏ qua, tiếp tục như anonymous
        }
    }
    next();
}

module.exports = { authenticate, authorize, authorizeStaff, authorizeReader, authorizeAdmin, optionalAuth };
