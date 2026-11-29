/**
 * @file backend/app/controllers/auth.controller.js
 * @description Bộ điều khiển xử lý các luồng Xác thực, Đăng ký, Phát hành và Thu hồi JWT (Authentication Controller Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Controller (`app/controllers/`), được gọi bởi `auth.route.js`.
 * - Phối hợp với `NhanVienService`, `DocGiaService`, `YeuCauNhanVienService`, `GoogleAuthService`,
 *   `JwtUtil` và `TokenRevocation` để xử lý 6 luồng nghiệp vụ xác thực cốt lõi:
 *   1. `staffLogin`: Đăng nhập cổng quản lý (`frontend_manage`) dành riêng cho Thủ thư (`STAFF`) và Quản trị viên (`ADMIN`).
 *   2. `login`: Đăng nhập tổng quát bằng số điện thoại và mật khẩu.
 *   3. `loginWithGoogle`: Đăng nhập hoặc tự động tạo thẻ Độc giả qua Google Identity Services (chỉ cấp quyền `USER`).
 *   4. `registerDocGia`: Đăng ký thẻ bạn đọc trực tuyến mới.
 *   5. `getMe`: Truy xuất thông tin hồ sơ hiện tại từ JWT (chỉ trả các trường CDM chuẩn, không bao giờ trả `MatKhau`).
 *   6. `logout`: Thu hồi phiên đăng nhập bằng cách đưa hash của JWT vào danh sách đen `jwt_revocations`.
 */

const DocGiaService = require("../services/docgia.service");
const NhanVienService = require("../services/nhanvien.service");
const JwtUtil = require("../utils/jwt.util");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");
const TokenRevocation = require("../utils/token-revocation.util");
const YeuCauNhanVienService = require("../services/yeu-cau-nhan-vien.service");
const GoogleAuthService = require("../services/google-auth.service");

/**
 * POST /api/auth/login    - Đăng nhập => trả JWT
 * POST /api/auth/register - Đăng ký thẻ độc giả mới
 * GET  /api/auth/me       - Lấy thông tin người dùng hiện tại từ JWT (yêu cầu authenticate)
 */
class AuthController {

    /**
     * Xử lý POST `/api/auth/staff-login` — Đăng nhập dành riêng cho Nhân viên và Quản trị viên trên cổng `frontend_manage`.
     * - Đầu vào (`req.body`): `{ phone, password }`.
     * - Luồng kiểm tra nghiệp vụ & bảo mật:
     *   1. Kiểm tra bắt buộc có nhập số điện thoại và mật khẩu (thiếu -> HTTP 400).
     *   2. Gọi `NhanVienService.loginWithStatus(phone, password)` để xác thực.
     *   3. Nếu tài khoản nhân viên đang bị khóa (`status === "locked"`), trả về HTTP 403 Forbidden.
     *   4. Nếu đúng tài khoản nhân viên đang hoạt động: xây dựng đối tượng `data` chỉ gồm các trường CDM chuẩn
     *      (không chứa `MatKhau`), ký JWT với `type: "staff"`, `role: "ADMIN" | "STAFF"`, `sessionVersion: PhienBanToken`
     *      và trả về HTTP 200 OK.
     *   5. Nếu không khớp nhân viên chính thức, kiểm tra xem số điện thoại/mật khẩu đó có đang nằm trong danh sách
     *      đơn xin làm nhân viên chờ duyệt hoặc bị từ chối (`YeuCauNhanVienService.matchLoginStatus`) hay không để trả HTTP 403 báo rõ trạng thái đơn.
     *   6. Ngược lại trả về HTTP 401 Unauthorized.
     */
    async staffLogin(req, res, next) {
        try {
            const { phone, password } = req.body;
            if (!phone || !password) return next(new ApiError(400, "Vui lòng nhập số điện thoại và mật khẩu."));
            const staffAuth = await new NhanVienService(MongoDB.client).loginWithStatus(phone, password);
            // Tài khoản đúng mật khẩu nhưng đã bị Admin khóa -> trả 403 Forbidden
            if (staffAuth.status === "locked") {
                return next(new ApiError(403, "Tài khoản thủ thư của bạn đang bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ."));
            }
            const staff = staffAuth.staff;
            if (staff) {
                const role = staff.ChucVu === "ADMIN" ? "ADMIN" : "STAFF";
                // Chỉ chọn lọc đúng các trường hồ sơ nhân viên theo chuẩn CDM (loại bỏ hoàn toàn MatKhau và metadata nội bộ)
                const data = {
                    _id: String(staff._id), MSNV: staff.MSNV, HoTenNV: staff.HoTenNV,
                    ChucVu: staff.ChucVu, SoDienThoai: staff.SoDienThoai, DiaChi: staff.DiaChi,
                    TrangThaiThe: staff.TrangThaiThe || "HoatDong",
                };
                // Ký JWT đính kèm sessionVersion (PhienBanToken) để hỗ trợ thu hồi phiên tức thì khi tài khoản bị khóa/xóa mềm
                const token = JwtUtil.sign({ id: String(staff._id), username: staff.MSNV, role, type: "staff", sessionVersion: staff.PhienBanToken || 0 });
                return res.json({ message: `Đăng nhập thành công với vai trò ${role === "ADMIN" ? "Quản trị viên" : "Thủ thư"}.`, token, data });
            }
            // Kiểm tra trường hợp ứng viên đã nộp đơn đăng ký nhân viên nhưng đang chờ Admin duyệt hoặc đã bị từ chối
            const status = await new YeuCauNhanVienService(MongoDB.client).matchLoginStatus(phone, password);
            if (status) return next(new ApiError(403, status.message));
            return next(new ApiError(401, "Số điện thoại hoặc mật khẩu không chính xác."));
        } catch (error) {
            return next(new ApiError(500, "Lỗi xảy ra trong quá trình xác thực đăng nhập."));
        }
    }

    /**
     * Xử lý POST `/api/auth/login` — Đăng nhập bằng số điện thoại và mật khẩu.
     * - Đầu vào (`req.body`): `{ phone, password }`.
     * - Luồng xử lý:
     *   1. Ưu tiên kiểm tra trong bảng Nhân viên (`nhanvien`). Nếu bị khóa trả 403; nếu hợp lệ cấp JWT `type: "staff"`.
     *   2. Nếu không phải nhân viên, kiểm tra tiếp trong bảng Độc giả (`docgia`).
     *      + Lưu ý nghiệp vụ: Độc giả có thẻ bị khóa khẩn cấp (`TrangThaiThe === "Khoa"`) bị chặn đăng nhập (HTTP 403).
     *        Độc giả thuộc `DanhSachDen` vẫn được đăng nhập để xem lịch sử mượn và thanh toán đền bù, nhưng sẽ bị chặn ở bước đăng ký mượn sách mới.
     *   3. Nếu khớp đơn ứng tuyển nhân viên chờ duyệt/từ chối thì trả về thông báo trạng thái đơn (HTTP 403).
     *   4. Nếu không khớp bất kỳ tài khoản nào: trả về thông báo chung (HTTP 401) để không tiết lộ số điện thoại có tồn tại hay không.
     */
    // Xử lý đăng nhập - Completed
    async login(req, res, next) {
        try {
            const { phone, password } = req.body;
            if (!phone || !password) {
                return next(new ApiError(400, "Vui lòng nhập số điện thoại và mật khẩu."));
            }

            const nhanVienService = new NhanVienService(MongoDB.client);
            const docGiaService = new DocGiaService(MongoDB.client);

            // 1. Kiểm tra tài khoản Nhân viên / Quản trị viên trước
            const staffAuth = await nhanVienService.loginWithStatus(phone, password);
            if (staffAuth.status === "locked") {
                return next(new ApiError(403, "Tài khoản nhân viên của bạn đang bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ."));
            }
            const staff = staffAuth.staff;
            if (staff) {
                const vaiTro = (staff.ChucVu === "ADMIN") ? "ADMIN" : "STAFF";
                const userData = {
                    _id: String(staff._id),
                    MSNV: staff.MSNV,
                    HoTenNV: staff.HoTenNV,
                    ChucVu: staff.ChucVu,
                    SoDienThoai: staff.SoDienThoai,
                    DiaChi: staff.DiaChi,
                    TrangThaiThe: staff.TrangThaiThe || "HoatDong",
                };

                const token = JwtUtil.sign({
                    id: String(staff._id),
                    username: staff.MSNV,
                    role: vaiTro,
                    type: "staff",
                    sessionVersion: staff.PhienBanToken || 0,
                });

                return res.json({
                    message: `Đăng nhập thành công với vai trò ${vaiTro === "ADMIN" ? "Quản trị viên" : "Thủ thư"}.`,
                    token,
                    data: userData,
                });
            }

            // 2. Kiểm tra tài khoản Độc giả
            const reader = await docGiaService.login(phone, password);
            if (reader) {
                // Nếu thẻ độc giả đang bị khóa khẩn cấp ("Khoa") -> từ chối đăng nhập với mã 403
                if (reader.TrangThaiThe === "Khoa") {
                    return next(new ApiError(403, "Tài khoản độc giả của bạn đang bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ."));
                }
                const userData = {
                    _id: String(reader._id),
                    MaDocGia: reader.MaDocGia,
                    HoLot: reader.HoLot,
                    Ten: reader.Ten,
                    Phai: reader.Phai,
                    NgaySinh: reader.NgaySinh,
                    DiaChi: reader.DiaChi,
                    DienThoai: reader.DienThoai,
                    VaiTro: "USER",
                    SoLanViPham: reader.SoLanViPham || 0,
                    TrangThaiThe: reader.TrangThaiThe,
                };

                const token = JwtUtil.sign({
                    id: String(reader._id),
                    username: reader.MaDocGia,
                    role: "USER",
                    type: "reader",
                    sessionVersion: reader.PhienBanToken || 0,
                });

                return res.json({
                    message: "Đăng nhập thành công với vai trò Độc giả.",
                    token,
                    data: userData,
                });
            }

            // 3. Kiểm tra xem thông tin đăng nhập có thuộc về một hồ sơ xin làm nhân viên đang chờ duyệt hay không
            const applicationStatus = await new YeuCauNhanVienService(MongoDB.client).matchLoginStatus(phone, password);
            if (applicationStatus) return next(new ApiError(403, applicationStatus.message));

            // 4. Thông báo lỗi chung (HTTP 401) để chống dò tài khoản (Account Enumeration)
            return next(new ApiError(401, "Tài khoản hoặc mật khẩu không chính xác."));
        } catch (error) {
            return next(new ApiError(500, "Lỗi xảy ra trong quá trình xác thực đăng nhập."));
        }
    }

    /**
     * Xử lý POST `/api/auth/google` — Đăng nhập Độc giả bằng Google ID Token (Google Identity Services).
     * - Đầu vào (`req.body`): `{ idToken }`.
     * - Bảo mật & Nghiệp vụ:
     *   1. Gọi `GoogleAuthService.verifyIdToken` để xác minh chữ ký số, `issuer`, `audience` (khớp `GOOGLE_CLIENT_ID`),
     *      thời hạn token và trạng thái `email_verified` trực tiếp với khóa công khai của Google.
     *   2. Chỉ tìm hoặc tạo hồ sơ trong bảng Độc giả (`docgia`), tuyệt đối không cấp quyền nhân viên qua Google.
     *   3. Không tự sinh số điện thoại giả cho tài khoản Google; nếu thẻ đang bị khóa (`Khoa`) thì trả về HTTP 403.
     *   4. Cấp JWT `role: "USER", type: "reader"` và trả về HTTP 200 OK.
     */
    // Google ID Token chỉ được dùng để xác thực độc giả, không dò hồ sơ nhân viên.
    async loginWithGoogle(req, res, next) {
        try {
            const googleProfile = await GoogleAuthService.verifyIdToken(req.body.idToken);
            const docGiaService = new DocGiaService(MongoDB.client);
            const reader = await docGiaService.findOrCreateGoogleReader(googleProfile);
            if (reader.TrangThaiThe === "Khoa") {
                return next(new ApiError(403, "Tài khoản độc giả của bạn đang bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ."));
            }
            const data = {
                _id: String(reader._id),
                MaDocGia: reader.MaDocGia,
                HoLot: reader.HoLot || "",
                Ten: reader.Ten || "",
                Phai: reader.Phai,
                NgaySinh: reader.NgaySinh,
                DiaChi: reader.DiaChi || "",
                DienThoai: reader.DienThoai || "",
                VaiTro: "USER",
                SoLanViPham: reader.SoLanViPham || 0,
                TrangThaiThe: reader.TrangThaiThe || "HoatDong",
                AnhDaiDien: reader.AnhDaiDien || "",
            };
            const token = JwtUtil.sign({
                id: String(reader._id),
                username: reader.MaDocGia,
                role: "USER",
                type: "reader",
                sessionVersion: reader.PhienBanToken || 0,
                authProvider: "google",
            });
            return res.json({ message: "Đăng nhập bằng tài khoản Google thành công.", token, data });
        } catch (error) {
            const status = error.statusCode || 500;
            const message = status === 401
                ? "Không thể xác thực tài khoản Google. Vui lòng thử lại."
                : (error.statusCode ? error.message : "Đăng nhập Google tạm thời không khả dụng.");
            return next(new ApiError(status, message));
        }
    }

    /**
     * Xử lý POST `/api/auth/register` — Đăng ký thẻ độc giả mới trực tuyến.
     * - Đầu vào (`req.body`): `{ HoLot, Ten, NgaySinh, Phai, DiaChi, DienThoai, MatKhau }`.
     * - Kết quả trả về: HTTP 201 Created kèm dữ liệu hồ sơ độc giả vừa khởi tạo (mã `MaDocGia` tự động sinh, mật khẩu đã băm Bcrypt).
     */
    // Xử lý đăng ký thẻ độc giả - Completed
    async registerDocGia(req, res, next) {
        try {
            const service = new DocGiaService(MongoDB.client);
            const result = await service.create(req.body);
            return res.status(201).json({
                message: "Đăng ký thẻ bạn đọc trực tuyến thành công!",
                data: result,
            });
        } catch (error) {
            return next(new ApiError(400, error.message));
        }
    }

    /**
     * Xử lý GET `/api/auth/me` — Lấy thông tin hồ sơ của người dùng hiện tại từ JWT.
     * - Đầu vào (`req.user`): Được gắn bởi middleware `authenticate`, chứa `{ id, type }`.
     * - Luồng xử lý:
     *   + Nếu `type === "staff"`: Truy vấn `NhanVienService.findById(id)` và trả về đúng schema CDM của nhân viên (dùng `ChucVu`, không có `VaiTro`).
     *   + Nếu `type === "reader"`: Truy vấn `DocGiaService.findById(id)` và trả về đúng schema CDM của độc giả (có `VaiTro: "USER"`).
     * - Kết quả trả về: HTTP 200 OK kèm `{ data: userData }`, hoặc HTTP 404 nếu không tìm thấy hồ sơ.
     */
    // Lấy thông tin người dùng hiện tại từ JWT - Completed
    async getMe(req, res, next) {
        try {
            const { id, type } = req.user; // Lúc đăng nhập thành công, trong token có lưu thông tin về id và type
            let userData = null;

            if (type === "staff") {
                const nhanVienService = new NhanVienService(MongoDB.client);
                const staff = await nhanVienService.findById(id);
                if (!staff) return next(new ApiError(404, "Không tìm thấy tài khoản nhân viên."));
                userData = {
                    _id: String(staff._id),
                    MSNV: staff.MSNV,
                    HoTenNV: staff.HoTenNV,
                    ChucVu: staff.ChucVu,
                    SoDienThoai: staff.SoDienThoai,
                    DiaChi: staff.DiaChi,
                    AnhDaiDien: staff.AnhDaiDien,
                    TrangThaiThe: staff.TrangThaiThe || "HoatDong",
                };
            } else {
                const docGiaService = new DocGiaService(MongoDB.client);
                const reader = await docGiaService.findById(id);
                if (!reader) return next(new ApiError(404, "Không tìm thấy tài khoản độc giả."));

                userData = {
                    _id: String(reader._id),
                    MaDocGia: reader.MaDocGia,
                    HoLot: reader.HoLot,
                    Ten: reader.Ten,
                    Phai: reader.Phai,
                    NgaySinh: reader.NgaySinh,
                    DiaChi: reader.DiaChi,
                    DienThoai: reader.DienThoai,
                    VaiTro: "USER",
                    SoLanViPham: reader.SoLanViPham || 0,
                    TrangThaiThe: reader.TrangThaiThe,
                    AnhDaiDien: reader.AnhDaiDien,
                };
            }

            return res.json({ data: userData });
        } catch (error) {
            return next(new ApiError(500, "Không thể lấy thông tin người dùng."));
        }
    }

    /**
     * Xử lý POST `/api/auth/logout` — Đăng xuất và thu hồi JWT hiện tại.
     * - Đầu vào: `req.authToken` (chuỗi JWT) và `req.user.exp` (thời điểm hết hạn của token).
     * - Kết quả: Lưu hash của token vào collection `jwt_revocations` và trả về HTTP 200 OK.
     */
    async logout(req, res, next) {
        try {
            await TokenRevocation.revoke(req.authToken, req.user.exp);
            return res.json({ message: "Đăng xuất thành công." });
        } catch (error) {
            return next(new ApiError(500, "Không thể thu hồi phiên đăng nhập."));
        }
    }
}

module.exports = new AuthController();
