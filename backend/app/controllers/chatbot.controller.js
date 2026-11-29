/**
 * @file backend/app/controllers/chatbot.controller.js
 * @description Bộ điều khiển xử lý yêu cầu hỏi đáp với Trợ lý ảo thư viện (AI Chatbot Controller Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Controller (`app/controllers/`), nhận request từ `chatbot.route.js`.
 * - Kiểm tra tính hợp lệ của payload hội thoại (`message`, `history`) trước khi chuyển xuống
 *   `ChatbotService` (`app/services/chatbot.service.js`) để truy xuất dữ liệu MongoDB (RAG) và gọi Gemini API.
 */

const ChatbotService = require("../services/chatbot.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");

/**
 * Xử lý POST `/api/chatbot/ask` — Nhận câu hỏi từ độc giả/khách và trả về phản hồi tư vấn của AI.
 * - Đầu vào:
 *   + `req.body.message` (string, bắt buộc): Nội dung câu hỏi của người dùng.
 *   + `req.body.history` (array, tùy chọn): Lịch sử các lượt hội thoại trước đó để giữ ngữ cảnh.
 *   + `req.user` (object | null): Thông tin người dùng từ `optionalAuth` (nếu đã đăng nhập).
 * - Kiểm tra bảo mật & dữ liệu:
 *   + Chỉ cho phép 2 khóa `message` và `history` trong `req.body` (chống gửi trường lạ).
 *   + Bắt buộc `message` phải là chuỗi khác rỗng và `history` (nếu có) phải là một mảng (`Array.isArray`).
 * - Kết quả trả về: HTTP 200 OK kèm `{ message: "Trợ lý thư viện đã phản hồi.", data: result }`.
 */
exports.ask = async (req, res, next) => {
    try {
        const body = req.body;
        // Đảm bảo req.body là một đối tượng JSON hợp lệ (không phải mảng hay null)
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return next(new ApiError(400, "Dữ liệu yêu cầu không hợp lệ."));
        }
        // Kiểm tra allowlist trường: chỉ cho phép "message" và "history"
        const allowedKeys = new Set(["message", "history"]);
        if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
            return next(new ApiError(400, "Request chứa trường không được phép."));
        }
        // Không cho phép gửi câu hỏi rỗng hoặc sai kiểu dữ liệu
        if (typeof body.message !== "string" || !body.message.trim()) {
            return next(new ApiError(400, "Vui lòng nhập nội dung câu hỏi cho trợ lý thư viện."));
        }
        if (body.history !== undefined && !Array.isArray(body.history)) {
            return next(new ApiError(400, "Lịch sử hội thoại (history) phải là một mảng hợp lệ."));
        }

        const service = new ChatbotService(MongoDB.client);
        // Truyền cả thông tin người dùng (nếu đã đăng nhập) để Chatbot có thể tra cứu phiếu mượn cá nhân của độc giả đó
        const result = await service.ask(
            { message: body.message, history: body.history || [] },
            req.user || null
        );
        return res.json({
            message: "Trợ lý thư viện đã phản hồi.",
            data: result,
        });
    } catch (error) {
        return next(new ApiError(error.statusCode || 400, error.message));
    }
};
