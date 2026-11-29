/**
 * Idempotent migration from legacy English/mixed MongoDB field names to the
 * Vietnamese schema used by the application. Dry-run is the default.
 * Run with: node scripts/migrate-vietnamese-schema.js --apply
 */
require("dotenv").config();
const { MongoClient } = require("mongodb");

const COLLECTION_RENAMES = { jwt_revocations: "phienbithuhoi" };
const FIELD_RENAMES = {
    docgia: {
        deleted: "DaXoa",
        DeletedAt: "ThoiGianXoa",
        DeletedBy: "MaNguoiXoa",
        GoogleId: "MaTaiKhoanGoogle",
        Email: "ThuDienTu",
        AnhDaiDienPublicId: "MaAnhCloudinary",
    },
    nhanvien: {
        deleted: "DaXoa",
        DeletedAt: "ThoiGianXoa",
        DeletedBy: "MaNguoiXoa",
        AnhDaiDienPublicId: "MaAnhCloudinary",
    },
    sach: {
        deleted: "DaXoa",
        DeletedAt: "ThoiGianXoa",
        DeletedBy: "MaNguoiXoa",
        HinhAnhPublicId: "MaAnhCloudinary",
    },
    nhaxuatban: { TENNXB: "TenNXB" },
    giaodichboithuong: {
        OrderCode: "MaDonThanhToan",
        PaymentLinkId: "MaLienKetThanhToan",
        CheckoutUrl: "UrlThanhToan",
        QrCode: "DuLieuMaQR",
        VietQrImageUrl: "UrlAnhMaVietQR",
        Bin: "MaNganHang",
        AccountNumber: "SoTaiKhoan",
        AccountName: "TenChuTaiKhoan",
        TrangThaiPayOS: "TrangThaiCongThanhToan",
    },
    phienbithuhoi: { tokenHash: "MaBamToken", expiresAt: "ThoiGianHetHan" },
    theloai: {},
    theodoimuonsach: {},
    yeucaunhanvien: {},
    nhatkykiemtoan: {},
    thongbao: {},
};

const NESTED_FIELD_RENAMES = {
    from: "Tu",
    to: "Den",
    changes: "ThayDoi",
    createdFields: "TruongDuocTao",
    reason: "LyDo",
    overdue: "QuaHan",
    compensation: "GiaTriBoiThuong",
    OrderCode: "MaDonThanhToan",
    CheckoutUrl: "UrlThanhToan",
    PaymentLinkId: "MaLienKetThanhToan",
    QrCode: "DuLieuMaQR",
    VietQrImageUrl: "UrlAnhMaVietQR",
    Bin: "MaNganHang",
    AccountNumber: "SoTaiKhoan",
    AccountName: "TenChuTaiKhoan",
    TrangThaiPayOS: "TrangThaiCongThanhToan",
    GoogleId: "MaTaiKhoanGoogle",
    Email: "ThuDienTu",
    deleted: "DaXoa",
    DeletedAt: "ThoiGianXoa",
    DeletedBy: "MaNguoiXoa",
    TENNXB: "TenNXB",
    AnhDaiDienPublicId: "MaAnhCloudinary",
    HinhAnhPublicId: "MaAnhCloudinary",
};

function renameObjectFields(value, map, path = "") {
    let changed = false;
    if (!value || typeof value !== "object" || value instanceof Date || value._bsontype) return { value, changed };
    if (Array.isArray(value)) {
        const items = value.map((item, index) => {
            const result = renameObjectFields(item, map, `${path}[${index}]`);
            changed ||= result.changed;
            return result.value;
        });
        return { value: items, changed };
    }
    const output = {};
    for (const [key, child] of Object.entries(value)) {
        const nextKey = map[key] || key;
        if (nextKey !== key && Object.hasOwn(value, nextKey) && JSON.stringify(value[key]) !== JSON.stringify(value[nextKey])) {
            throw new Error(`Xung đột trường tại ${path || "document"}: ${key} và ${nextKey} cùng có giá trị khác nhau.`);
        }
        const nested = renameObjectFields(child, map, `${path}.${nextKey}`);
        changed ||= nested.changed || nextKey !== key;
        if (nextKey !== key && Object.hasOwn(value, nextKey)) continue;
        output[nextKey] = nested.value;
    }
    return { value: output, changed };
}

async function renameCollectionIfNeeded(db, from, to, apply) {
    const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    if (!names.has(from)) return;
    if (names.has(to)) throw new Error(`Cả collection ${from} và ${to} đều tồn tại; dừng để tránh gộp/mất dữ liệu.`);
    console.log(`${apply ? "Đổi tên" : "Sẽ đổi tên"} collection ${from} -> ${to}`);
    if (apply) await db.collection(from).rename(to);
}

async function migrateCollection(db, collectionName, fieldMap, apply) {
    const exists = (await db.listCollections({ name: collectionName }, { nameOnly: true }).toArray()).length > 0;
    if (!exists) return;
    const collection = db.collection(collectionName);
    let changedCount = 0;
    let scanned = 0;
    for await (const document of collection.find({})) {
        scanned += 1;
        const result = renameObjectFields(document, { ...NESTED_FIELD_RENAMES, ...fieldMap });
        if (!result.changed) continue;
        changedCount += 1;
    }
    console.log(`${apply ? "Dự kiến cập nhật" : "Sẽ cập nhật"} ${collectionName}: ${changedCount}/${scanned} documents`);
    return { collectionName, fieldMap, changedCount, scanned };
}

async function applyCollection(db, collectionName, fieldMap) {
    const collection = db.collection(collectionName);
    const writes = [];
    for await (const document of collection.find({})) {
        const result = renameObjectFields(document, { ...NESTED_FIELD_RENAMES, ...fieldMap });
        if (!result.changed) continue;
        writes.push({ replaceOne: { filter: { _id: document._id }, replacement: result.value } });
        if (writes.length >= 300) await collection.bulkWrite(writes.splice(0), { ordered: true });
    }
    if (writes.length) await collection.bulkWrite(writes, { ordered: true });
}

async function dropRenamedFieldIndexes(db, collectionName) {
    const collection = db.collection(collectionName);
    const renamedKeys = { ...NESTED_FIELD_RENAMES, ...(FIELD_RENAMES[collectionName] || {}) };
    const indexes = await collection.listIndexes().toArray().catch(() => []);
    for (const index of indexes) {
        if (index.name === "_id_") continue;
        if (Object.keys(index.key || {}).some((key) => renamedKeys[key])) await collection.dropIndex(index.name);
    }
}

async function createRenamedFieldIndexes(db, collectionName) {
    const collection = db.collection(collectionName);
    if (collectionName === "phienbithuhoi") {
        await collection.createIndex({ ThoiGianHetHan: 1 }, { expireAfterSeconds: 0 });
    } else if (collectionName === "docgia") {
        await collection.createIndex({ MaTaiKhoanGoogle: 1 }, { unique: true, sparse: true, name: "uq_docgia_google_id" });
    } else if (collectionName === "giaodichboithuong") {
        await collection.createIndex({ MaDonThanhToan: 1 }, { unique: true });
    }
}

async function main() {
    const apply = process.argv.includes("--apply");
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) throw new Error("Thiếu MONGODB_URI.");
    const dbName = process.env.MONGODB_DB_NAME || "quanlymuonsach";
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(dbName);
        const host = new URL(uri).hostname;
        console.log(`Chế độ: ${apply ? "GHI DỮ LIỆU" : "XEM TRƯỚC (không ghi)"}; MongoDB: ${host}/${dbName}`);
        const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
        const migrationPlans = [];
        for (const [from, to] of Object.entries(COLLECTION_RENAMES)) {
            if (names.has(from) && names.has(to)) throw new Error(`Cả collection ${from} và ${to} đều tồn tại; dừng để tránh gộp/mất dữ liệu.`);
            const source = names.has(to) ? to : names.has(from) ? from : to;
            migrationPlans.push({ source, target: to, fieldMap: FIELD_RENAMES[to] || {} });
        }
        for (const [name, fieldMap] of Object.entries(FIELD_RENAMES)) {
            if (COLLECTION_RENAMES[name] || Object.values(COLLECTION_RENAMES).includes(name)) continue;
            migrationPlans.push({ source: name, target: name, fieldMap });
        }
        // Preflight every document before the first write/collection rename.
        for (const plan of migrationPlans) await migrateCollection(db, plan.source, plan.fieldMap, false);
        if (apply) {
            for (const plan of migrationPlans) {
                if (plan.source !== plan.target) await renameCollectionIfNeeded(db, plan.source, plan.target, true);
                // Remove indexes on legacy names before replacing documents; a unique
                // index on the old key would treat renamed-away values as duplicate nulls.
                await dropRenamedFieldIndexes(db, plan.target);
                await applyCollection(db, plan.target, plan.fieldMap);
                await createRenamedFieldIndexes(db, plan.target);
                console.log(`Đã chuẩn hóa ${plan.target}.`);
            }
        }
        if (!apply) console.log("Chưa thay đổi dữ liệu. Dùng --apply để thực hiện sau khi xem lại kết quả.");
    } finally {
        await client.close();
    }
}

main().catch((error) => {
    console.error(`Migration dừng: ${error.message}`);
    process.exitCode = 1;
});
