const { ObjectId } = require("mongodb");
const PasswordUtil = require("../utils/password.util");
const { dateFromCalendarKey } = require("../utils/date.util");

//Các trường được phép lấy ra, không thể nào đưa mật khẩu qua api được
const publicFields = {
    _id: 1,
    MaDocGia: 1,
    HoLot: 1,
    Ten: 1,
    NgaySinh: 1,
    Phai: 1,
    DiaChi: 1,
    DienThoai: 1,
    VaiTro: 1,
    SoLanViPham: 1,
    TrangThaiThe: 1,
    AnhDaiDien: 1,
};

/**
 * =========================================================================================
 * SCHEMA MÔ TẢ DỮ LIỆU: ĐỘC GIẢ (DOCGIA COLLECTION)
 * =========================================================================================
 * | Thuộc tính     | Kiểu dữ liệu | Khóa chính | Khóa ngoại | Mô tả                                       |
 * | :--------------| :----------- | :--------: | :--------: | :------------------------------------------ |
 * | `_id`          | ObjectId     |     x      |            | Định danh duy nhất tự sinh bởi MongoDB      |
 * | `MaDocGia`     | String       |            |            | Mã số định danh độc giả                     |
 * | `HoLot`        | String       |            |            | Họ và tên đệm của độc giả                   |
 * | `Ten`          | String       |            |            | Tên của độc giả                             |
 * | `NgaySinh`     | Date         |            |            | Ngày tháng năm sinh                         |
 * | `Phai`         | Integer      |            |            | Giới tính (Nam / Nữ)                        |
 * | `DiaChi`       | String       |            |            | Địa chỉ cư trú của độc giả                  |
 * | `DienThoai`    | String       |            |            | Số điện thoại liên hệ (Dùng để đăng nhập)   |
 * | `MatKhau`      | String       |            |            | Mật khẩu tài khoản (Đã mã hóa an toàn)      |
 * | `VaiTro`       | String       |            |            | Vai trò độc giả (USER)                      |
 * | `SoLanViPham`  | Number       |            |            | Số lần vi phạm nội quy (trả trễ, mất sách)  |
 * | `TrangThaiThe` | String       |            |            | Trạng thái thẻ (HoatDong, Khoa, DanhSachDen)|
 * =========================================================================================
 */
class DocGiaService {

    //Trong service này có cả bảng docgia và theodoimuonsach - Completed
    constructor(client) {
        this.DocGia = client.db().collection("docgia");
        this.NhanVien = client.db().collection("nhanvien");
        this.YeuCauNhanVien = client.db().collection("yeucaunhanvien");
        this.TheoDoi = client.db().collection("theodoimuonsach");
    }

    /**
     * Tự động sinh mã độc giả tiếp theo theo định dạng `DG-000001`.
     * Truy vấn mã lớn nhất hiện có và cộng thêm 1.
     */
    async generateMaDocGia() {
        const last = await this.DocGia.find(
            { MaDocGia: { $regex: /^DG-\d{6}$/ } }, //Đúng mẫu
            { projection: { MaDocGia: 1 } } //Chỉ 1 trường, tăng tốc truy vấn
        ).sort({ MaDocGia: -1 }).limit(1).toArray(); //Sắp xếp ngược

        let nextNum = 1; //Mặc định không có last thì là số 1
        if (last.length > 0) {
            const lastNum = parseInt(last[0].MaDocGia.replace("DG-", ""), 10); //Bỏ DG-, chuyển về số
            if (!isNaN(lastNum)) { //Bắt buộc là số
                nextNum = lastNum + 1;
            }
        }
        return `DG-${String(nextNum).padStart(6, "0")}`; //Thêm padding cho đủ theo mẫu
    }

    // Chuẩn hóa giới tính: 1 - Nam, 0 - Nữ, 2 - Khác - Completed
    // Chuẩn hóa + xử lý thêm nếu 1 thằng nào đó dùng postman nhập giới tính = 99 lên thì nổ cơ sở dữ liệu à! :<<
    normalizePhai(val) {
        if (val === undefined || val === null) return 1; // Mặc định Nam

        // Ép mọi thứ về chuỗi, loại bỏ khoảng trắng và chuyển về chữ thường
        const str = String(val).trim().toLowerCase();

        if (str === "nam" || str === "1") return 1;
        if (str === "nữ" || str === "nu" || str === "0") return 0;
        if (str === "khac" || str === "khác" || str === "2") return 2;

        // Nếu gửi lên một giá trị linh tinh khác, bạn có thể quăng lỗi hoặc trả về mặc định
        throw new Error("Giới tính không hợp lệ (chỉ chấp nhận Nam/Nữ/Khác.");
    }

    /**
     * Chuẩn hóa dữ liệu đầu vào theo whitelist trường CDM; băm mật khẩu bằng Bcrypt nếu có.
     * Khi tạo mới (`isCreating = true`), gán mặc định VaiTro = "USER", TrangThaiThe = "HoatDong",
     * SoLanViPham = 0 và PhienBanToken = 0 (dùng để thu hồi JWT khi khóa hoặc xóa mềm).
     */
    async extractData(payload, isCreating = false) {
        const data = {};
        if (payload.HoLot !== undefined) data.HoLot = String(payload.HoLot).trim();
        if (payload.Ten !== undefined) data.Ten = String(payload.Ten).trim();
        if (payload.NgaySinh !== undefined) data.NgaySinh = payload.NgaySinh === "" || payload.NgaySinh === null
            ? null
            : dateFromCalendarKey(payload.NgaySinh);
        if (payload.Phai !== undefined) data.Phai = this.normalizePhai(payload.Phai);
        if (payload.DiaChi !== undefined) data.DiaChi = String(payload.DiaChi).trim();
        if (payload.DienThoai !== undefined) data.DienThoai = String(payload.DienThoai).trim();
        if (payload.SoLanViPham !== undefined) data.SoLanViPham = Number(payload.SoLanViPham);
        if (payload.TrangThaiThe !== undefined) {
            const trangThaiThe = String(payload.TrangThaiThe).trim();
            if (!["HoatDong", "Khoa", "DanhSachDen"].includes(trangThaiThe)) {
                throw new Error("Trạng thái thẻ không hợp lệ. Chỉ chấp nhận HoatDong, Khoa hoặc DanhSachDen.");
            }
            data.TrangThaiThe = trangThaiThe;
        }
        if (payload.AnhDaiDien !== undefined) data.AnhDaiDien = String(payload.AnhDaiDien).trim();
        if (payload.MaAnhCloudinary !== undefined) data.MaAnhCloudinary = String(payload.MaAnhCloudinary).trim();


        // Xử lý mật khẩu
        const rawPassword = payload.MatKhau;
        if (rawPassword) {
            data.MatKhau = await PasswordUtil.hash(rawPassword);
        }

        // Giá trị mặc định khi tạo mới
        if (isCreating) {
            if (data.Phai === undefined) data.Phai = 1;
            if (data.VaiTro === undefined) data.VaiTro = "USER";
            if (data.SoLanViPham === undefined) data.SoLanViPham = 0;
            if (data.TrangThaiThe === undefined) data.TrangThaiThe = "HoatDong";
            if (data.DiaChi === undefined) data.DiaChi = "";
            data.PhienBanToken = 0;
        }
        return data;
    }

    /**
     * Đăng ký thẻ bạn đọc mới bằng Số điện thoại Việt Nam (`0[35789]xxxxxxxx`).
     * Kiểm tra trùng SĐT trên cả 3 collection: `docgia`, `nhanvien` và `yeucaunhanvien`.
     */
    async create(payload) {
        const data = await this.extractData(payload, true);
        if (!data.HoLot || !data.Ten || !data.DienThoai || !data.MatKhau) {
            throw new Error("Vui lòng điền đầy đủ các thông tin bắt buộc: Họ lót, Tên, Số điện thoại và Mật khẩu.");
        }

        // Tài khoản độc giả hiện chỉ hỗ trợ đăng nhập bằng số điện thoại Việt Nam.
        const phoneRegex = /^0[35789][0-9]{8}$/;
        if (!phoneRegex.test(data.DienThoai)) {
            throw new Error("Số điện thoại không đúng định dạng chuẩn.");
        }

        // Kiểm tra trùng số điện thoại
        const existingPhone = await this.DocGia.findOne({ DienThoai: data.DienThoai });
        if (existingPhone) {
            throw new Error(`Số điện thoại '${data.DienThoai}' đã được sử dụng để đăng ký.`);
        }
        if (await this.NhanVien.findOne({ SoDienThoai: data.DienThoai }, { projection: { _id: 1 } }) ||
            await this.YeuCauNhanVien.findOne({ SoDienThoai: data.DienThoai }, { projection: { _id: 1 } })) {
            throw new Error(`Số điện thoại '${data.DienThoai}' đã được sử dụng trong hồ sơ nhân viên.`);
        }

        // Tự động sinh mã độc giả
        data.MaDocGia = await this.generateMaDocGia();


        data.CreatedAt = new Date();
        data.UpdatedAt = new Date();

        const result = await this.DocGia.insertOne(data);

        //Trả về dữ liệu vừa thêm mới
        return await this.findById(result.insertedId);
    }

    /**
     * Tìm hồ sơ Google đã liên kết (`MaTaiKhoanGoogle`) hoặc liên kết theo ThuDienTu đã xác minh;
     * nếu chưa có sẽ tạo mới tài khoản độc giả (`VaiTro: "USER"`) mà không tự sinh SĐT giả.
     * Chặn đăng nhập (403) nếu tài khoản đã bị xóa mềm.
     */
    async findOrCreateGoogleReader(profile) {
        const googleId = String(profile?.googleId || "").trim();
        const email = String(profile?.email || "").trim().toLowerCase();
        if (!googleId || !email) throw new Error("Thông tin Google không đầy đủ.");

        let reader = await this.DocGia.findOne({ MaTaiKhoanGoogle: googleId });
        if (reader?.DaXoa === true) {
            const error = new Error("Tài khoản độc giả đã bị xóa mềm. Vui lòng liên hệ thư viện.");
            error.statusCode = 403;
            throw error;
        }
        if (reader) return reader;

        // ThuDienTu đã được Google xác minh nên có thể liên kết với hồ sơ cũ chưa gắn MaTaiKhoanGoogle.
        const emailOwners = await this.DocGia.find({ ThuDienTu: email }).limit(2).toArray();
        if (emailOwners.length > 1) {
            const error = new Error("ThuDienTu Google đang gắn với nhiều hồ sơ. Vui lòng liên hệ thư viện.");
            error.statusCode = 409;
            throw error;
        }
        if (emailOwners.length === 1) {
            const owner = emailOwners[0];
            if (owner.DaXoa === true) {
                const error = new Error("Tài khoản độc giả đã bị xóa mềm. Vui lòng liên hệ thư viện.");
                error.statusCode = 403;
                throw error;
            }
            if (owner.MaTaiKhoanGoogle && owner.MaTaiKhoanGoogle !== googleId) {
                const error = new Error("ThuDienTu Google đã được liên kết với hồ sơ khác.");
                error.statusCode = 409;
                throw error;
            }
            const linked = await this.DocGia.updateOne(
                {
                    _id: owner._id,
                    DaXoa: { $ne: true },
                    $or: [{ MaTaiKhoanGoogle: { $exists: false } }, { MaTaiKhoanGoogle: null }, { MaTaiKhoanGoogle: "" }],
                },
                { $set: { MaTaiKhoanGoogle: googleId, ThuDienTu: email, UpdatedAt: new Date() } }
            );
            reader = await this.DocGia.findOne({ _id: owner._id, MaTaiKhoanGoogle: googleId });
            if (reader) return reader;
            if (linked.matchedCount === 0) {
                const error = new Error("Hồ sơ vừa được liên kết với tài khoản khác. Vui lòng thử lại.");
                error.statusCode = 409;
                throw error;
            }
        }

        const nameParts = String(profile.fullName || "").trim().split(/\s+/).filter(Boolean);
        const ten = nameParts.pop() || email.split("@")[0];
        const now = new Date();
        const data = {
            MaDocGia: await this.generateMaDocGia(),
            HoLot: nameParts.join(" "),
            Ten: ten,
            ThuDienTu: email,
            MaTaiKhoanGoogle: googleId,
            AnhDaiDien: String(profile.picture || ""),
            Phai: 2,
            DiaChi: "",
            VaiTro: "USER",
            SoLanViPham: 0,
            TrangThaiThe: "HoatDong",
            PhienBanToken: 0,
            CreatedAt: now,
            UpdatedAt: now,
        };
        try {
            const result = await this.DocGia.insertOne(data);
            return await this.DocGia.findOne({ _id: result.insertedId });
        } catch (error) {
            if (error.code === 11000) {
                reader = await this.DocGia.findOne({ MaTaiKhoanGoogle: googleId });
                if (reader && reader.DaXoa !== true) return reader;
            }
            throw error;
        }
    }

    /**
     * Lấy danh sách độc giả (mặc định ẩn tài khoản xóa mềm; chỉ trả metadata xóa khi `includeDeleted` = true).
     * Hỗ trợ lọc theo từ khóa `search` (tên, mã thẻ, SĐT) và `trangThai` (HoatDong, Khoa, DanhSachDen).
     * Luôn ép `VaiTro: "USER"` trong dữ liệu trả về.
     */
    async find(filter = {}) {
        const query = filter.includeDeleted ? {} : { DaXoa: { $ne: true } };
        if (filter.search) {
            const regex = { $regex: new RegExp(filter.search, "i") };
            query.$or = [{ Ten: regex }, { HoLot: regex }, { MaDocGia: regex }, { DienThoai: regex }];
        }
        if (filter.trangThai && filter.trangThai !== "all") {
            query.TrangThaiThe = filter.trangThai;
        }

        const projection = filter.includeDeleted
            ? { ...publicFields, DaXoa: 1, ThoiGianXoa: 1, MaNguoiXoa: 1 }
            : publicFields;
        const cursor = await this.DocGia.find(query, { projection }).sort({ CreatedAt: -1, _id: -1 });
        const list = await cursor.toArray();
        return list.map((reader) => ({ ...reader, VaiTro: "USER" }));
    }

    // Tìm kiếm hồ sơ độc giả theo mã, id hoặc số điện thoại, chưa sử dụng trong đồ án - Completed
    async findById(id) {
        let query = {};
        if (ObjectId.isValid(id)) {
            query = { $or: [{ _id: new ObjectId(id) }, { MaDocGia: id }, { DienThoai: id }], DaXoa: { $ne: true } };
        } else {
            query = { $or: [{ MaDocGia: id }, { DienThoai: id }], DaXoa: { $ne: true } };
        }

        const reader = await this.DocGia.findOne(query, { projection: publicFields });
        return reader ? { ...reader, VaiTro: "USER" } : null;
    }

    async findImageMetadata(id) {
        const query = ObjectId.isValid(id)
            ? { $or: [{ _id: new ObjectId(id) }, { MaDocGia: id }] }
            : { MaDocGia: id };
        return this.DocGia.findOne({ ...query, DaXoa: { $ne: true } }, { projection: { _id: 1, MaAnhCloudinary: 1 } });
    }

    //Đăng nhập của độc giả - Completed
    async login(phone, password) {
        const accountPhone = String(phone || "").trim();
        if (!/^\+?[0-9]{9,15}$/.test(accountPhone)) return null;
        const user = await this.DocGia.findOne({ DienThoai: accountPhone, DaXoa: { $ne: true } });

        if (!user) return null; // Không thấy user :<<, trả về null thôi

        // Xác thực mật khẩu thông qua Bcrypt
        const passwordHash = user.MatKhau;
        const isValid = await PasswordUtil.compare(password, passwordHash);
        if (!isValid) return null;
        return user;
    }

    // Cho phép cập nhật thông tin cá nhân, dùng được cho mã và object id - Completed
    async update(id, payload) {
        const editableFields = ["HoLot", "Ten", "NgaySinh", "Phai", "DiaChi", "DienThoai", "AnhDaiDien", "MaAnhCloudinary"];
        const editablePayload = Object.fromEntries(
            editableFields
                .filter((field) => payload[field] !== undefined)
                .map((field) => [field, payload[field]])
        );
        if (Object.keys(editablePayload).length === 0) {
            throw new Error("Không có thông tin cá nhân hợp lệ để cập nhật.");
        }
        const data = await this.extractData(editablePayload, false);

        data.UpdatedAt = new Date();

        let filter = {};
        if (ObjectId.isValid(id)) {
            filter = { $or: [{ _id: new ObjectId(id) }, { MaDocGia: id }] };
        } else {
            filter = { MaDocGia: id };
        }

        filter.DaXoa = { $ne: true };
        const current = await this.DocGia.findOne(filter, { projection: { _id: 1, DienThoai: 1, MaTaiKhoanGoogle: 1 } });
        if (!current) return null;

        if (data.HoLot !== undefined && !data.HoLot) {
            throw new Error("Họ và tên đệm không được để trống.");
        }
        if (data.Ten !== undefined && !data.Ten) {
            throw new Error("Tên không được để trống.");
        }
        if (data.DienThoai !== undefined) {
            const phoneRegex = /^(0[35789])([0-9]{8})$/;
            if (!data.DienThoai && !current.DienThoai && current.MaTaiKhoanGoogle) {
                // Google-only reader may save other profile fields without supplying a phone.
                delete data.DienThoai;
            }
        }
        if (data.DienThoai !== undefined) {
            const phoneRegex = /^(0[35789])([0-9]{8})$/;
            if (data.DienThoai !== current.DienThoai && !phoneRegex.test(data.DienThoai)) {
                throw new Error("Số điện thoại không đúng định dạng chuẩn.");
            }
            const existingPhone = await this.DocGia.findOne({
                DienThoai: data.DienThoai,
                _id: { $ne: current._id },
            });
            const isChangingPhone = data.DienThoai !== current.DienThoai;
            const staffWithPhone = isChangingPhone
                ? await this.NhanVien.findOne({ SoDienThoai: data.DienThoai }, { projection: { _id: 1 } })
                : null;
            const applicationWithPhone = isChangingPhone
                ? await this.YeuCauNhanVien.findOne({ SoDienThoai: data.DienThoai }, { projection: { _id: 1 } })
                : null;
            if (existingPhone || staffWithPhone || applicationWithPhone) {
                throw new Error(`Số điện thoại '${data.DienThoai}' đã được sử dụng để đăng ký.`);
            }
        }

        const result = await this.DocGia.findOneAndUpdate(
            filter,
            { $set: data },
            { returnDocument: "after" }
        );
        return result ? this.findById(id) : null;
    }

    // Hàm này xử lý id cho mã hay cho object id (Dùng chung) - Completed
    buildIdFilter(id) {
        if (ObjectId.isValid(id)) {
            return { $or: [{ _id: new ObjectId(id) }, { MaDocGia: id }], DaXoa: { $ne: true } };
        }
        return { MaDocGia: id, DaXoa: { $ne: true } };
    }

    /**
     * Khóa thẻ khẩn cấp: chỉ áp dụng cho thẻ đang `HoatDong` -> chuyển sang `Khoa` và tăng
     * `PhienBanToken` (+1) để vô hiệu hóa ngay mọi JWT đang lưu hành của độc giả này.
     * Không làm thay đổi `SoLanViPham`.
     */
    async lock(id) {
        const filter = this.buildIdFilter(id);
        const current = await this.DocGia.findOne(filter, {
            projection: { _id: 1, TrangThaiThe: 1 } //Lấy 2 trường id và trạng thái thẻ thôi
        });
        if (!current) return null;
        if (current.TrangThaiThe !== "HoatDong") {
            throw new Error("Chỉ có thể khóa thẻ đang hoạt động. Thẻ Khoa và DanhSachDen cần xử lý riêng.");
        }

        const result = await this.DocGia.findOneAndUpdate(
            { _id: current._id, TrangThaiThe: "HoatDong", DaXoa: { $ne: true } },
            {
                $set: { TrangThaiThe: "Khoa", UpdatedAt: new Date() },
                $inc: { PhienBanToken: 1 },
            },
            { returnDocument: "after" }
        );
        return result ? this.findById(id) : null;
    }

    /**
     * Mở khóa khẩn cấp cho thẻ đang ở trạng thái `Khoa`.
     * Không reset `SoLanViPham`: nếu độc giả đã có >= 3 lần vi phạm, trạng thái sau mở khóa
     * sẽ tự động chuyển về `DanhSachDen` thay vì `HoatDong`.
     */
    async unblock(id) {
        const filter = this.buildIdFilter(id);
        const current = await this.DocGia.findOne(filter, {
            projection: { _id: 1, SoLanViPham: 1, TrangThaiThe: 1 }
        });
        if (!current) return null;
        if (current.TrangThaiThe !== "Khoa") {
            throw new Error("Chỉ mở khóa khẩn cấp cho thẻ đang ở trạng thái Khoa. DanhSachDen phải được xử lý riêng.");
        }

        const trangThaiThe = (current.SoLanViPham || 0) >= 3 ? "DanhSachDen" : "HoatDong";
        const result = await this.DocGia.findOneAndUpdate(
            { _id: current._id, TrangThaiThe: "Khoa", DaXoa: { $ne: true } },
            { $set: { TrangThaiThe: trangThaiThe, UpdatedAt: new Date() } },
            { returnDocument: "after" }
        );
        return result ? this.findById(id) : null;
    }

    /**
     * ADMIN xét gỡ độc giả khỏi `DanhSachDen`: đưa trạng thái thẻ về `HoatDong`
     * và đặt lại `SoLanViPham = 0` cho chu kỳ mượn mới (lịch sử cũ được lưu ở AuditLog).
     */
    async reinstate(id) {
        const filter = this.buildIdFilter(id);
        const result = await this.DocGia.findOneAndUpdate(
            { ...filter, TrangThaiThe: "DanhSachDen", DaXoa: { $ne: true } },
            { $set: { TrangThaiThe: "HoatDong", SoLanViPham: 0, UpdatedAt: new Date() } },
            { returnDocument: "after" }
        );
        return result ? this.findById(id) : null;
    }

    /**
     * Xóa mềm hồ sơ độc giả (`DaXoa: true`, `ThoiGianXoa`, `MaNguoiXoa`) và tăng `PhienBanToken`
     * để thu hồi mọi JWT hiện tại. Từ chối nếu độc giả còn phiếu `ChoDuyet`, `ChoNhan` hoặc `DangMuon`.
     */
    async delete(id, actorCode) {
        let filter = {};
        if (ObjectId.isValid(id)) {
            filter = { $or: [{ _id: new ObjectId(id) }, { MaDocGia: id }] };
        } else {
            filter = { MaDocGia: id };
        }

        filter.DaXoa = { $ne: true };
        const current = await this.DocGia.findOne(filter);
        if (!current) {
            return null;
        }

        // Ràng buộc toàn vẹn: Không được xóa nếu còn đơn mượn đang xử lý hoặc đang mượn
        const activeBorrows = await this.TheoDoi.countDocuments({
            MaDocGia: current.MaDocGia,
            TrangThai: { $in: ["DangMuon", "ChoDuyet", "ChoNhan"] }
        });

        if (activeBorrows > 0) {
            throw new Error(`Không thể xóa độc giả '${current.MaDocGia}' vì đang có ${activeBorrows} phiếu mượn chưa hoàn tất.`);
        }

        const now = new Date();
        const result = await this.DocGia.updateOne(
            { _id: current._id, DaXoa: { $ne: true } },
            {
                $set: { DaXoa: true, ThoiGianXoa: now, MaNguoiXoa: String(actorCode || ""), UpdatedAt: now },
                $inc: { PhienBanToken: 1 },
            }
        );
        return result.modifiedCount
            ? { ...current, DaXoa: true, ThoiGianXoa: now, MaNguoiXoa: String(actorCode || "") }
            : null;
    }

    /** ADMIN khôi phục hồ sơ độc giả đã xóa mềm (xóa các cờ `DaXoa`, `ThoiGianXoa`, `MaNguoiXoa`). */
    async restore(id) {
        const filter = ObjectId.isValid(id)
            ? { $or: [{ _id: new ObjectId(id) }, { MaDocGia: id }] }
            : { MaDocGia: id };
        const result = await this.DocGia.findOneAndUpdate(
            { ...filter, DaXoa: true },
            { $unset: { DaXoa: "", ThoiGianXoa: "", MaNguoiXoa: "" }, $set: { UpdatedAt: new Date() } },
            { returnDocument: "after" }
        );
        return result ? this.findById(String(result._id)) : null;
    }
}

module.exports = DocGiaService;
